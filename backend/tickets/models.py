from django.db import models
from django.utils import timezone
import secrets
from users.models import User
from departments.models import Department


class Ticket(models.Model):
    CATEGORIES = [
        ('hardware', 'Hardware Issues'),
        ('software', 'Software Issues'),
        ('network', 'Network Problems'),
        ('email', 'Email Problems'),
        ('access', 'System Access Issues'),
        ('printer', 'Printer Issues'),
        ('cybersecurity', 'Cybersecurity Issues'),
        ('other', 'Other ICT Problems'),
    ]
    PRIORITIES = [
        ('low', 'Low'),
        ('medium', 'Medium'),
        ('high', 'High'),
        ('critical', 'Critical'),
    ]
    STATUSES = [
        ('new', 'New'),
        ('assigned', 'Assigned'),
        ('in_progress', 'In Progress'),
        ('resolved', 'Resolved'),
        ('closed', 'Closed'),
    ]

    # SLA hours by priority
    SLA_HOURS = {
        'low': 48,
        'medium': 24,
        'high': 8,
        'critical': 2,
    }

    ticket_number = models.CharField(max_length=20, unique=True, blank=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=20, choices=CATEGORIES)
    priority = models.CharField(max_length=20, choices=PRIORITIES, default='medium')
    status = models.CharField(max_length=20, choices=STATUSES, default='new')
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='tickets')

    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tickets_created')
    assigned_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='tickets_assigned')

    reported_for_self = models.BooleanField(default=True)
    reported_for_name = models.CharField(max_length=200, blank=True)
    reported_for_location = models.CharField(max_length=200, blank=True)

    resolution_notes = models.TextField(blank=True)
    ai_summary = models.TextField(blank=True)
    ai_suggested_resolution = models.TextField(blank=True)

    rating = models.IntegerField(null=True, blank=True)
    rating_comment = models.TextField(blank=True)
    rated_at = models.DateTimeField(null=True, blank=True)

    # SLA fields
    sla_deadline = models.DateTimeField(null=True, blank=True)
    sla_breached = models.BooleanField(default=False)
    escalated = models.BooleanField(default=False)
    escalated_at = models.DateTimeField(null=True, blank=True)
    # Tracking
    first_response_at = models.DateTimeField(null=True, blank=True)
    merged_into = models.ForeignKey('self', on_delete=models.SET_NULL, null=True, blank=True, related_name='merged_tickets')
    is_duplicate = models.BooleanField(default=False)
    view_token = models.CharField(max_length=64, blank=True, unique=True, null=True)

    # Template
    template_name = models.CharField(max_length=100, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        if not self.ticket_number:
            last = Ticket.objects.order_by('-id').first()
            next_id = (last.id + 1) if last else 1
            self.ticket_number = f"TCK-{next_id:05d}"
        if not self.sla_deadline and self.priority:
            hours = self.SLA_HOURS.get(self.priority, 24)
            self.sla_deadline = timezone.now() + timezone.timedelta(hours=hours)
        if self.status == 'resolved' and not self.resolved_at:
            self.resolved_at = timezone.now()
        if self.status == 'closed' and not self.closed_at:
            self.closed_at = timezone.now()
        if not self.view_token:
            self.view_token = secrets.token_urlsafe(32)
        super().save(*args, **kwargs)

    @property
    def queue_position(self):
        if self.status != 'new':
            return None
        return Ticket.objects.filter(status='new', created_at__lt=self.created_at).count() + 1

    @property
    def sla_status(self):
        if self.status in ['resolved', 'closed']:
            return 'met'
        if not self.sla_deadline:
            return 'unknown'
        now = timezone.now()
        if now > self.sla_deadline:
            return 'breached'
        remaining = (self.sla_deadline - now).total_seconds() / 3600
        if remaining < 1:
            return 'critical'
        if remaining < self.SLA_HOURS.get(self.priority, 24) * 0.25:
            return 'at_risk'
        return 'on_track'

    @property
    def sla_remaining_hours(self):
        if not self.sla_deadline:
            return None
        remaining = (self.sla_deadline - timezone.now()).total_seconds() / 3600
        return round(remaining, 1)

    def __str__(self):
        return f"{self.ticket_number} - {self.title}"


class Comment(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name='comments')
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='comments')
    message = models.TextField()
    timestamp = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['timestamp']


class Attachment(models.Model):
    ticket = models.ForeignKey(Ticket, on_delete=models.CASCADE, related_name='attachments')
    file = models.FileField(upload_to='ticket_attachments/')
    uploaded_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='uploaded_attachments')
    upload_date = models.DateTimeField(auto_now_add=True)