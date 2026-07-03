from rest_framework import generics, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Count
from django.utils import timezone
from .models import Ticket, Comment, Attachment
from .serializers import TicketSerializer, CommentSerializer, AttachmentSerializer
from audit.models import AuditLog


def notify(email, subject, message):
    try:
        send_mail(subject=subject, message=message,
                  from_email=settings.DEFAULT_FROM_EMAIL,
                  recipient_list=[email], fail_silently=True)
    except Exception as e:
        print(f"Email error: {e}")


class TicketCreateView(generics.CreateAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        ticket = serializer.save(created_by=self.request.user)
        AuditLog.objects.create(
            user=self.request.user,
            action=f'Created ticket {ticket.ticket_number}',
            details=ticket.title
        )
        notify(
            self.request.user.email,
            f'Ticket {ticket.ticket_number} created',
            f'Your ticket "{ticket.title}" has been submitted.\n\nTicket: {ticket.ticket_number}\nPriority: {ticket.priority}\n\nResolveX ICT Support'
        )


class MyTicketsView(generics.ListAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Ticket.objects.filter(created_by=self.request.user)


class AllTicketsView(generics.ListAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Ticket.objects.all()
        status_param = self.request.query_params.get('status')
        category = self.request.query_params.get('category')
        priority = self.request.query_params.get('priority')
        search = self.request.query_params.get('search')
        if status_param:
            qs = qs.filter(status=status_param)
        if category:
            qs = qs.filter(category=category)
        if priority:
            qs = qs.filter(priority=priority)
        if search:
            qs = qs.filter(title__icontains=search) | qs.filter(ticket_number__icontains=search)
        return qs


class TechnicianTicketsView(generics.ListAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Ticket.objects.filter(assigned_to=self.request.user)


class UnassignedTicketsView(generics.ListAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Ticket.objects.filter(assigned_to__isnull=True, status='new')


class TicketDetailView(generics.RetrieveAPIView):
    serializer_class = TicketSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Ticket.objects.all()


class AssignTicketView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        technician_id = request.data.get('technician_id')
        from django.contrib.auth import get_user_model
        User = get_user_model()
        try:
            technician = User.objects.get(pk=technician_id, role='technician')
        except User.DoesNotExist:
            return Response({'error': 'Technician not found.'}, status=404)

        ticket.assigned_to = technician
        ticket.status = 'assigned'
        ticket.save()

        AuditLog.objects.create(
            user=request.user,
            action=f'Assigned {ticket.ticket_number} to {technician.username}',
        )
        notify(technician.email, f'New ticket: {ticket.ticket_number}',
               f'You have been assigned "{ticket.title}".\nPriority: {ticket.priority}\n\nResolveX')
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} assigned',
               f'Your ticket is being handled by a technician.\n\nResolveX')
        return Response(TicketSerializer(ticket).data)


class SelfAssignTicketView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        if request.user.role != 'technician':
            return Response({'error': 'Only technicians can self-assign.'}, status=403)
        try:
            ticket = Ticket.objects.get(pk=pk, assigned_to__isnull=True)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found or already assigned.'}, status=404)

        ticket.assigned_to = request.user
        ticket.status = 'assigned'
        ticket.save()
        AuditLog.objects.create(user=request.user, action=f'Self-assigned {ticket.ticket_number}')
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} picked up',
               f'A technician has picked up your ticket.\n\nResolveX')
        return Response(TicketSerializer(ticket).data)


class UpdateTicketStatusView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        new_status = request.data.get('status')
        resolution_notes = request.data.get('resolution_notes', '')
        old_status = ticket.status
        ticket.status = new_status
        if resolution_notes:
            ticket.resolution_notes = resolution_notes
        ticket.save()

        AuditLog.objects.create(
            user=request.user,
            action=f'Status: {ticket.ticket_number} {old_status} → {new_status}',
        )
        notify(
            ticket.created_by.email,
            f'Ticket {ticket.ticket_number} updated',
            f'Status changed to: {new_status.replace("_", " ").title()}\n\n{"Resolution: " + resolution_notes if resolution_notes else ""}\n\nResolveX'
        )
        return Response(TicketSerializer(ticket).data)


class ResolveTicketView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        resolution_notes = request.data.get('resolution_notes', '')
        ticket.status = 'resolved'
        ticket.resolution_notes = resolution_notes
        ticket.resolved_at = timezone.now()
        ticket.save()

        AuditLog.objects.create(
            user=request.user,
            action=f'Resolved {ticket.ticket_number}',
            details=resolution_notes
        )
        notify(
            ticket.created_by.email,
            f'✅ Ticket {ticket.ticket_number} resolved',
            f'Your ticket "{ticket.title}" has been resolved.\n\n'
            f'Resolution: {resolution_notes}\n\n'
            f'Please log in to ResolveX to rate the support you received.\n\nResolveX ICT Support'
        )
        return Response(TicketSerializer(ticket).data)


class RateTicketView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk, created_by=request.user)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        if ticket.status not in ['resolved', 'closed']:
            return Response({'error': 'Can only rate resolved tickets.'}, status=400)
        if ticket.rating:
            return Response({'error': 'Already rated.'}, status=400)

        rating = request.data.get('rating')
        comment = request.data.get('comment', '')
        if not rating or int(rating) not in range(1, 6):
            return Response({'error': 'Rating must be 1-5.'}, status=400)

        ticket.rating = int(rating)
        ticket.rating_comment = comment
        ticket.rated_at = timezone.now()
        ticket.save()

        AuditLog.objects.create(
            user=request.user,
            action=f'Rated ticket {ticket.ticket_number}: {rating}/5'
        )
        return Response(TicketSerializer(ticket).data)


class QueuePositionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        if ticket.status != 'new':
            return Response({'position': None, 'total_new': 0})

        position = Ticket.objects.filter(
            status='new', created_at__lt=ticket.created_at
        ).count() + 1
        total = Ticket.objects.filter(status='new').count()
        ahead = position - 1

        return Response({
            'position': position,
            'total_new': total,
            'ahead': ahead,
        })


class CommentCreateView(generics.CreateAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        comment = serializer.save(user=self.request.user)
        ticket = comment.ticket
        recipient = ticket.created_by if self.request.user != ticket.created_by else ticket.assigned_to
        if recipient:
            notify(
                recipient.email,
                f'New comment on {ticket.ticket_number}',
                f'{self.request.user.get_full_name() or self.request.user.username} commented:\n\n"{comment.message}"\n\nResolveX'
            )


class AttachmentUploadView(generics.CreateAPIView):
    serializer_class = AttachmentSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        serializer.save(uploaded_by=self.request.user)


class TechnicianStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tickets = Ticket.objects.filter(assigned_to=request.user)
        resolved = tickets.filter(status__in=['resolved', 'closed'])
        durations = []
        for t in resolved:
            if t.resolved_at:
                durations.append((t.resolved_at - t.created_at).total_seconds() / 3600)
        avg_time = round(sum(durations) / len(durations), 1) if durations else None
        ratings = [t.rating for t in resolved if t.rating]
        avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None

        return Response({
            'assigned': tickets.count(),
            'pending': tickets.filter(status__in=['assigned', 'in_progress']).count(),
            'completed': resolved.count(),
            'avg_resolution_hours': avg_time,
            'avg_rating': avg_rating,
        })


class AdminStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tickets = Ticket.objects.all()
        by_category = list(tickets.values('category').annotate(count=Count('id')))
        by_priority = list(tickets.values('priority').annotate(count=Count('id')))
        by_status = list(tickets.values('status').annotate(count=Count('id')))

        from django.contrib.auth import get_user_model
        User = get_user_model()
        technicians = User.objects.filter(role='technician')
        tech_performance = []
        for tech in technicians:
            assigned = Ticket.objects.filter(assigned_to=tech)
            resolved = assigned.filter(status__in=['resolved', 'closed'])
            ratings = [t.rating for t in resolved if t.rating]
            avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None
            tech_performance.append({
                'name': tech.get_full_name() or tech.username,
                'assigned': assigned.count(),
                'resolved': resolved.count(),
                'avg_rating': avg_rating,
            })

        return Response({
            'total': tickets.count(),
            'open': tickets.exclude(status__in=['resolved', 'closed']).count(),
            'resolved': tickets.filter(status__in=['resolved', 'closed']).count(),
            'by_category': by_category,
            'by_priority': by_priority,
            'by_status': by_status,
            'technician_performance': tech_performance,
        })