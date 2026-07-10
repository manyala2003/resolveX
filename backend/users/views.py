from rest_framework import generics, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.conf import settings
import random
import string
from .serializers import RegisterSerializer, VerifyEmailSerializer, UserSerializer
from audit.models import AuditLog

User = get_user_model()


class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)
        user = self.user
        requested_role = self.context['request'].data.get('role')
        if requested_role and requested_role != 'any' and user.role != requested_role:
            from rest_framework.exceptions import AuthenticationFailed
            raise AuthenticationFailed(f'This account is registered as "{user.role}". Please select the correct role.')
        data['role'] = user.role
        return data


class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]


class VerifyEmailView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        serializer = VerifyEmailSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=400)
        email = serializer.validated_data['email']
        code = serializer.validated_data['code']
        user = User.objects.filter(email=email).order_by('-id').first()
        if not user:
            return Response({'error': 'User not found.'}, status=404)
        if user.is_email_verified:
            return Response({'message': 'Already verified.'})
        if user.verification_code != code:
            return Response({'error': 'Invalid verification code.'}, status=400)
        user.is_email_verified = True
        user.is_active = True
        user.verification_code = ''
        user.save()
        AuditLog.objects.create(user=user, action='Account verified')
        return Response({'message': 'Email verified successfully.'})


class ResendCodeView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        email = request.data.get('email')
        user = User.objects.filter(email=email).order_by('-id').first()
        if not user:
            return Response({'error': 'User not found.'}, status=404)
        if user.is_email_verified:
            return Response({'message': 'Already verified.'})
        code = ''.join(random.choices(string.digits, k=6))
        user.verification_code = code
        user.save()
        try:
            send_mail(
                subject='Your new ResolveX verification code',
                message=f'Your new code is: {code}\n\nExpires in 2 minutes.',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception as e:
            print(f"Email error: {e}")
        return Response({'message': 'New code sent.'})


class MeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)


class UpdateProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def patch(self, request):
        user = request.user
        for field in ['first_name', 'last_name', 'phone']:
            if field in request.data:
                setattr(user, field, request.data[field])
        if 'profile_photo' in request.FILES:
            user.profile_photo = request.FILES['profile_photo']
        user.save()
        return Response(UserSerializer(user).data)


class UserListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = User.objects.all().order_by('-date_joined')
        role = self.request.query_params.get('role')
        if role:
            qs = qs.filter(role=role)
        return qs


class UserUpdateView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, pk):
        try:
            user = User.objects.get(pk=pk)
        except User.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)
        for field in ['is_active', 'department', 'role']:
            if field in request.data:
                setattr(user, field, request.data[field])
        user.save()
        AuditLog.objects.create(user=request.user, action=f'Updated user {user.username}', details=str(request.data))
        return Response(UserSerializer(user).data)


class TechnicianListView(generics.ListAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = User.objects.filter(role='technician', is_active=True)

class ToggleAvailabilityView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request):
        user = request.user
        user.is_available = not user.is_available
        user.save()
        return Response({'is_available': user.is_available})


class UpdateThemeView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request):
        user = request.user
        theme = request.data.get('theme', 'light')
        if theme not in ['light', 'dark']:
            return Response({'error': 'Invalid theme'}, status=400)
        user.theme = theme
        user.save()
        return Response({'theme': user.theme})


class SendDigestView(APIView):
    """Send digest email to the requesting user."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from tickets.models import Ticket
        from django.core.mail import send_mail
        from django.conf import settings
        user = request.user
        tickets = Ticket.objects.filter(created_by=user).exclude(status__in=['resolved', 'closed'])
        breached = tickets.filter(sla_breached=True).count()
        lines = [
            f'Hello {user.first_name or user.username},',
            '',
            'Here is your ResolveX ticket summary:',
            f'  Open tickets: {tickets.count()}',
            f'  SLA breached: {breached}',
            '',
        ]
        for t in tickets[:10]:
            lines.append(f'  • {t.ticket_number} [{t.priority.upper()}] {t.title} — {t.status.replace("_", " ")}')
        lines += ['', 'Log in to ResolveX to view and manage your tickets.', '', 'ResolveX ICT Support']
        try:
            send_mail(
                subject='Your ResolveX Ticket Digest',
                message='\n'.join(lines),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
            return Response({'message': 'Digest sent to ' + user.email})
        except Exception as e:
            return Response({'error': str(e)}, status=500)