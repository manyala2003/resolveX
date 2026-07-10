from django.contrib.auth.models import AbstractUser
from django.db import models
from departments.models import Department
import random
import string


def generate_otp():
    return ''.join(random.choices(string.digits, k=6))


class User(AbstractUser):
    ROLES = [
        ('employee', 'Employee'),
        ('technician', 'ICT Technician'),
        ('admin', 'Administrator'),
    ]
    role = models.CharField(max_length=20, choices=ROLES, default='employee')
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='members')
    phone = models.CharField(max_length=20, blank=True)
    profile_photo = models.ImageField(upload_to='profiles/', null=True, blank=True)
    is_email_verified = models.BooleanField(default=False)
    is_available = models.BooleanField(default=True)
    theme = models.CharField(max_length=10, default='light')
    verification_code = models.CharField(max_length=6, blank=True)

    def __str__(self):
        return f"{self.username} ({self.role})"