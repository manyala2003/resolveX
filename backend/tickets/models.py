from django.db import models
from django.utils import timezone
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

    ticket_number = models.CharField(max_length=20, unique=True, blank=True)
    title = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(max_length=20, choices=CATEGORIES)
    priority = models.CharField(max_length=20, choices=PRIORITIES, default='medium')
    status = models.CharField(max_length=20, choices=STATUSES, default='new')
    department = models.ForeignKey(Department, on_delete=models.SET_NULL, null=True, blank=True, related_name='tickets')

    created_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='tickets_created')
    assigned_to = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, blank=True, related_name='tickets_assigned')

    # New: reporter info
    reported_for_self = models.BooleanField(default=True)
    reported_for_name = models.CharField(max_length=200, blank=True)
    reported_for_location = models.CharField(max_length=200, blank=True)

    resolution_notes = models.TextField(blank=True)

    # Rating
    rating = models.IntegerField(null=True, blank=True)
    rating_comment = models.TextField(blank=True)
    rated_at = models.DateTimeField(null=True, blank=True)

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
        if self.status == 'resolved' and not self.resolved_at:
            self.resolved_at = timezone.now()
        if self.status == 'closed' and not self.closed_at:
            self.closed_at = timezone.now()
        super().save(*args, **kwargs)

    @property
    def queue_position(self):
        if self.status != 'new':
            return None
        return Ticket.objects.filter(
            status='new', created_at__lt=self.created_at
        ).count() + 1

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