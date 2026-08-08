from django.db import models
from users.models import User
from tickets.models import Ticket


class RemoteSession(models.Model):
    STATUS = [
        ('pending', 'Pending Approval'),
        ('active', 'Active'),
        ('ended', 'Ended'),
        ('declined', 'Declined'),
    ]

    session_id = models.CharField(max_length=64, unique=True)
    ticket = models.ForeignKey(Ticket, on_delete=models.SET_NULL, null=True, blank=True, related_name='remote_sessions')
    employee = models.ForeignKey(User, on_delete=models.CASCADE, related_name='remote_sessions_as_employee')
    technician = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='remote_sessions_as_technician')
    status = models.CharField(max_length=20, choices=STATUS, default='pending')
    started_at = models.DateTimeField(null=True, blank=True)
    ended_at = models.DateTimeField(null=True, blank=True)
    duration_seconds = models.IntegerField(default=0)
    recording = models.FileField(upload_to='session_recordings/', null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"Session {self.session_id} — {self.status}"


class SessionMessage(models.Model):
    session = models.ForeignKey(RemoteSession, on_delete=models.CASCADE, related_name='messages')
    sender = models.ForeignKey(User, on_delete=models.CASCADE, related_name='session_messages')
    message = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['timestamp']