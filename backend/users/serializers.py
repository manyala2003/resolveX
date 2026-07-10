from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.conf import settings
import random
import string

User = get_user_model()


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, min_length=6)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'password', 'first_name', 'last_name', 'role', 'phone']

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def create(self, validated_data):
        password = validated_data.pop('password')
        code = ''.join(random.choices(string.digits, k=6))
        user = User(**validated_data)
        user.set_password(password)
        user.is_email_verified = False
        user.verification_code = code
        user.is_active = False
        user.save()
        try:
            send_mail(
                subject='Verify your ResolveX account',
                message=f'Your verification code is: {code}\n\nExpires in 2 minutes.\n\nResolveX ICT Support',
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[user.email],
                fail_silently=False,
            )
        except Exception as e:
            print(f"Email error: {e}")
        return user


class VerifyEmailSerializer(serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.CharField(max_length=6)


class UserSerializer(serializers.ModelSerializer):
    department_name = serializers.CharField(source='department.name', read_only=True)

    class Meta:
        model = User
        fields = ['id', 'username', 'email', 'first_name', 'last_name', 'role',
            'phone', 'department', 'department_name', 'profile_photo',
            'is_email_verified', 'date_joined', 'is_available', 'theme']