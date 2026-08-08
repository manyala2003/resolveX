import secrets
from rest_framework import generics, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework.parsers import MultiPartParser, FormParser
from django.utils import timezone
from .models import RemoteSession, SessionMessage
from .serializers import RemoteSessionSerializer, SessionMessageSerializer
from tickets.models import Ticket, Comment
from audit.models import AuditLog
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync


def notify_session(session_id, data):
    try:
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f'remote_{session_id}',
            {'type': 'session_event', 'data': data}
        )
    except Exception as e:
        print(f'Session notify error: {e}')


class RequestSessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ticket_id = request.data.get('ticket_id')
        ticket = None
        if ticket_id:
            try:
                ticket = Ticket.objects.get(pk=ticket_id)
            except Ticket.DoesNotExist:
                pass

        session_id = secrets.token_urlsafe(16)
        session = RemoteSession.objects.create(
            session_id=session_id,
            ticket=ticket,
            employee=request.user,
            status='pending',
        )

        # Notify technicians via WebSocket
        try:
            channel_layer = get_channel_layer()
            async_to_sync(channel_layer.group_send)(
                'tickets',
                {
                    'type': 'ticket_update',
                    'data': {
                        'type': 'remote_session_request',
                        'session_id': session_id,
                        'employee_name': request.user.get_full_name() or request.user.username,
                        'ticket_number': ticket.ticket_number if ticket else None,
                        'created_at': session.created_at.isoformat(),
                    }
                }
            )
        except Exception as e:
            print(f'Notify error: {e}')

        AuditLog.objects.create(
            user=request.user,
            action=f'Requested remote support session {session_id}',
        )
        return Response(RemoteSessionSerializer(session).data)


class ActiveSessionsView(generics.ListAPIView):
    serializer_class = RemoteSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role in ['technician', 'admin']:
            return RemoteSession.objects.filter(status__in=['pending', 'active'])
        return RemoteSession.objects.filter(employee=self.request.user)


class SessionDetailView(generics.RetrieveAPIView):
    serializer_class = RemoteSessionSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = RemoteSession.objects.all()
    lookup_field = 'session_id'


class AcceptSessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, session_id):
        if request.user.role not in ['technician', 'admin']:
            return Response({'error': 'Only technicians can accept sessions.'}, status=403)
        try:
            session = RemoteSession.objects.get(session_id=session_id, status='pending')
        except RemoteSession.DoesNotExist:
            return Response({'error': 'Session not found or already accepted.'}, status=404)

        session.technician = request.user
        session.status = 'active'
        session.started_at = timezone.now()
        session.save()

        notify_session(session_id, {
            'type': 'session_accepted',
            'technician_name': request.user.get_full_name() or request.user.username,
            'session_id': session_id,
        })

        AuditLog.objects.create(user=request.user, action=f'Accepted remote session {session_id}')
        return Response(RemoteSessionSerializer(session).data)


class DeclineSessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, session_id):
        try:
            session = RemoteSession.objects.get(session_id=session_id)
        except RemoteSession.DoesNotExist:
            return Response({'error': 'Session not found.'}, status=404)

        session.status = 'declined'
        session.ended_at = timezone.now()
        session.save()

        notify_session(session_id, {'type': 'session_declined'})
        return Response({'message': 'Session declined.'})


class EndSessionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, session_id):
        try:
            session = RemoteSession.objects.get(session_id=session_id)
        except RemoteSession.DoesNotExist:
            return Response({'error': 'Session not found.'}, status=404)

        session.status = 'ended'
        session.ended_at = timezone.now()
        if session.started_at:
            session.duration_seconds = int((session.ended_at - session.started_at).total_seconds())
        session.save()

        # Auto-update ticket with session note
        if session.ticket:
            duration_str = f'{session.duration_seconds // 60}m {session.duration_seconds % 60}s'
            tech_name = session.technician.get_full_name() if session.technician else 'Technician'
            Comment.objects.create(
                ticket=session.ticket,
                user=request.user,
                message=f'Remote support session completed.\nTechnician: {tech_name}\nDuration: {duration_str}\nSession ID: {session_id}'
            )

        notify_session(session_id, {'type': 'session_ended', 'duration': session.duration_seconds})
        AuditLog.objects.create(user=request.user, action=f'Ended remote session {session_id}')
        return Response(RemoteSessionSerializer(session).data)


class UploadRecordingView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request, session_id):
        try:
            session = RemoteSession.objects.get(session_id=session_id)
        except RemoteSession.DoesNotExist:
            return Response({'error': 'Session not found.'}, status=404)

        if 'recording' not in request.FILES:
            return Response({'error': 'No recording file provided.'}, status=400)

        session.recording = request.FILES['recording']
        session.save()

        # Attach recording to ticket if exists
        if session.ticket:
            from tickets.models import Attachment
            Attachment.objects.create(
                ticket=session.ticket,
                file=session.recording,
                uploaded_by=request.user,
            )

        return Response({'message': 'Recording saved.', 'recording': request.build_absolute_uri(session.recording.url)})


class SessionHistoryView(generics.ListAPIView):
    serializer_class = RemoteSessionSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        if self.request.user.role in ['technician', 'admin']:
            return RemoteSession.objects.filter(status='ended')
        return RemoteSession.objects.filter(employee=self.request.user, status='ended')