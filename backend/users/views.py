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
class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def perform_create(self, serializer):
        import random
        import string
        user = serializer.save()
        # Generate 6-digit code
        code = ''.join(random.choices(string.digits, k=6))
        user.verification_code = code
        user.save()

        # Send email OTP
        try:
            send_mail(
                subject='Verify your ResolveX account',
                message=f'Your ResolveX verification code is: {code}\n\nThis code expires in 10 minutes.\n\nResolveX — KPLC ICT Helpdesk',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=True,
            )
        except Exception as e:
            print(f"Email error: {e}")

        # Send SMS OTP if phone number provided
        if user.phone:
            from .sms import send_sms
            phone = user.phone.strip()
            # Normalize Kenyan numbers
            if phone.startswith('0') and len(phone) == 10:
                phone = '+254' + phone[1:]
            elif phone.startswith('7') and len(phone) == 9:
                phone = '+254' + phone
            send_sms(phone, f'Your ResolveX verification code is: {code}. Do not share this code.')


class SendSMSCodeView(APIView):
    """Resend OTP via SMS to a given phone number."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import random
        import string
        email = request.data.get('email')
        phone = request.data.get('phone')

        if not email:
            return Response({'error': 'Email is required.'}, status=400)

        user = User.objects.filter(email=email).order_by('-id').first()
        if not user:
            return Response({'error': 'User not found.'}, status=404)
        if user.is_email_verified:
            return Response({'message': 'Already verified.'})

        # Generate new code
        code = ''.join(random.choices(string.digits, k=6))
        user.verification_code = code

        # Update phone if provided
        if phone:
            user.phone = phone
        user.save()

        # Normalize phone
        target_phone = (phone or user.phone or '').strip()
        if target_phone.startswith('0') and len(target_phone) == 10:
            target_phone = '+254' + target_phone[1:]
        elif target_phone.startswith('7') and len(target_phone) == 9:
            target_phone = '+254' + target_phone

        if not target_phone:
            return Response({'error': 'No phone number on file. Please provide one.'}, status=400)

        from .sms import send_sms
        sent = send_sms(target_phone, f'Your ResolveX verification code is: {code}. Do not share this code.')

        if sent:
            return Response({'message': f'Code sent to {target_phone[-4:].rjust(len(target_phone), "*")}'})
        else:
            return Response({'error': 'SMS delivery failed. Try email verification instead.'}, status=500)


class SendPasswordResetSMSView(APIView):
    """Send password reset code via SMS."""
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        import random
        import string
        phone = request.data.get('phone', '').strip()
        if not phone:
            return Response({'error': 'Phone number required.'}, status=400)

        # Normalize
        if phone.startswith('0') and len(phone) == 10:
            phone = '+254' + phone[1:]
        elif phone.startswith('7') and len(phone) == 9:
            phone = '+254' + phone

        user = User.objects.filter(phone__icontains=phone[-9:], is_active=True).first()
        if not user:
            return Response({'message': 'If that number is registered, a code has been sent.'})

        code = ''.join(random.choices(string.digits, k=6))
        user.verification_code = code
        user.save()

        from .sms import send_sms
        send_sms(phone, f'Your ResolveX password reset code is: {code}. Expires in 10 minutes.')
        return Response({'message': 'If that number is registered, a code has been sent.'})


class SecurityInfoView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user

        return Response({
            "email": user.email,
            "email_verified": getattr(user, "is_email_verified", False),
            "phone": getattr(user, "phone", ""),
            "two_factor_enabled": False,
            "account_active": user.is_active,
            "role": getattr(user, "role", ""),
        })  