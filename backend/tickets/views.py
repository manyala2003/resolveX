from rest_framework import generics, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from django.core.mail import send_mail
from django.conf import settings
from django.db.models import Count, Avg, F
from django.utils import timezone
from channels.layers import get_channel_layer
from asgiref.sync import async_to_sync
from .models import Ticket, Comment, Attachment
from .serializers import TicketSerializer, CommentSerializer, AttachmentSerializer
from audit.models import AuditLog
import json


def notify(email, subject, message):
    try:
        send_mail(subject=subject, message=message,
                  from_email=settings.DEFAULT_FROM_EMAIL,
                  recipient_list=[email], fail_silently=True)
    except Exception as e:
        print(f"Email error: {e}")


def broadcast_ticket_update(ticket, event_type='ticket_update'):
    """Broadcast ticket changes via WebSocket to all connected clients."""
    try:
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            'tickets',
            {
                'type': 'ticket_update',
                'data': {
                    'type': event_type,
                    'ticket': {
                        'id': ticket.id,
                        'ticket_number': ticket.ticket_number,
                        'title': ticket.title,
                        'status': ticket.status,
                        'priority': ticket.priority,
                        'sla_status': ticket.sla_status,
                        'sla_remaining_hours': ticket.sla_remaining_hours,
                        'assigned_to_name': ticket.assigned_to.get_full_name() if ticket.assigned_to else None,
                        'updated_at': ticket.updated_at.isoformat(),
                    }
                }
            }
        )
    except Exception as e:
        print(f"WebSocket broadcast error: {e}")


def notify_user_ws(user_id, message, ticket_number=None):
    """Send real-time notification to a specific user."""
    try:
        channel_layer = get_channel_layer()
        async_to_sync(channel_layer.group_send)(
            f'notifications_{user_id}',
            {
                'type': 'send_notification',
                'data': {
                    'message': message,
                    'ticket_number': ticket_number,
                    'timestamp': timezone.now().isoformat(),
                }
            }
        )
    except Exception as e:
        print(f"WS notify error: {e}")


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
            f'Your ticket "{ticket.title}" has been submitted.\n\nTicket: {ticket.ticket_number}\nPriority: {ticket.priority}\nSLA Deadline: {ticket.sla_deadline.strftime("%Y-%m-%d %H:%M") if ticket.sla_deadline else "N/A"}\n\nResolveX ICT Support'
        )
        broadcast_ticket_update(ticket, 'new_ticket')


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
        sla = self.request.query_params.get('sla')
        if status_param:
            qs = qs.filter(status=status_param)
        if category:
            qs = qs.filter(category=category)
        if priority:
            qs = qs.filter(priority=priority)
        if search:
            qs = qs.filter(title__icontains=search) | qs.filter(ticket_number__icontains=search)
        if sla == 'breached':
            qs = qs.filter(sla_breached=True)
        if sla == 'escalated':
            qs = qs.filter(escalated=True)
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
        AuditLog.objects.create(user=request.user, action=f'Assigned {ticket.ticket_number} to {technician.username}')
        notify(technician.email, f'New ticket: {ticket.ticket_number}', f'You have been assigned "{ticket.title}".\nPriority: {ticket.priority}\nSLA Deadline: {ticket.sla_deadline.strftime("%Y-%m-%d %H:%M") if ticket.sla_deadline else "N/A"}\n\nResolveX')
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} assigned', f'Your ticket is being handled by a technician.\n\nResolveX')
        notify_user_ws(technician.id, f'New ticket assigned: {ticket.ticket_number} — {ticket.title}', ticket.ticket_number)
        notify_user_ws(ticket.created_by.id, f'Ticket {ticket.ticket_number} has been assigned to a technician.', ticket.ticket_number)
        broadcast_ticket_update(ticket, 'ticket_assigned')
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
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} picked up', f'A technician has picked up your ticket.\n\nResolveX')
        notify_user_ws(ticket.created_by.id, f'Ticket {ticket.ticket_number} has been picked up by a technician.', ticket.ticket_number)
        broadcast_ticket_update(ticket, 'ticket_assigned')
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
        AuditLog.objects.create(user=request.user, action=f'Status: {ticket.ticket_number} {old_status} → {new_status}')
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} updated',
               f'Status: {new_status.replace("_", " ").title()}\n\n{"Resolution: " + resolution_notes if resolution_notes else ""}\n\nResolveX')
        notify_user_ws(ticket.created_by.id, f'Ticket {ticket.ticket_number} status updated to {new_status.replace("_", " ")}.', ticket.ticket_number)
        broadcast_ticket_update(ticket, 'status_update')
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
        AuditLog.objects.create(user=request.user, action=f'Resolved {ticket.ticket_number}', details=resolution_notes)
        notify(ticket.created_by.email, f'✅ Ticket {ticket.ticket_number} resolved',
               f'Your ticket "{ticket.title}" has been resolved.\n\nResolution: {resolution_notes}\n\nPlease log in to rate the support you received.\n\nResolveX ICT Support')
        notify_user_ws(ticket.created_by.id, f'✅ Ticket {ticket.ticket_number} has been resolved! Please rate the support.', ticket.ticket_number)
        broadcast_ticket_update(ticket, 'ticket_resolved')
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
        AuditLog.objects.create(user=request.user, action=f'Rated ticket {ticket.ticket_number}: {rating}/5')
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
        position = Ticket.objects.filter(status='new', created_at__lt=ticket.created_at).count() + 1
        total = Ticket.objects.filter(status='new').count()
        return Response({'position': position, 'total_new': total, 'ahead': position - 1})


class CommentCreateView(generics.CreateAPIView):
    serializer_class = CommentSerializer
    permission_classes = [permissions.IsAuthenticated]

    def perform_create(self, serializer):
        comment = serializer.save(user=self.request.user)
        ticket = comment.ticket
        recipient = ticket.created_by if self.request.user != ticket.created_by else ticket.assigned_to
        if recipient:
            notify(recipient.email, f'New comment on {ticket.ticket_number}',
                   f'{self.request.user.get_full_name() or self.request.user.username} commented:\n\n"{comment.message}"\n\nResolveX')
            notify_user_ws(recipient.id, f'New comment on ticket {ticket.ticket_number}.', ticket.ticket_number)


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
        durations = [(t.resolved_at - t.created_at).total_seconds() / 3600 for t in resolved if t.resolved_at]
        avg_time = round(sum(durations) / len(durations), 1) if durations else None
        ratings = [t.rating for t in resolved if t.rating]
        avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None
        sla_breached = tickets.filter(sla_breached=True).count()
        return Response({
            'assigned': tickets.count(),
            'pending': tickets.filter(status__in=['assigned', 'in_progress']).count(),
            'completed': resolved.count(),
            'avg_resolution_hours': avg_time,
            'avg_rating': avg_rating,
            'sla_breached': sla_breached,
        })


class AdminStatsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tickets = Ticket.objects.all()
        by_category = list(tickets.values('category').annotate(count=Count('id')))
        by_priority = list(tickets.values('priority').annotate(count=Count('id')))
        by_status = list(tickets.values('status').annotate(count=Count('id')))

        # SLA stats
        total = tickets.count()
        breached = tickets.filter(sla_breached=True).count()
        escalated = tickets.filter(escalated=True).count()

        # Tickets over time (last 7 days)
        from datetime import timedelta
        today = timezone.now().date()
        daily = []
        for i in range(6, -1, -1):
            day = today - timedelta(days=i)
            count = tickets.filter(created_at__date=day).count()
            resolved_count = tickets.filter(resolved_at__date=day).count()
            daily.append({'date': day.strftime('%a'), 'created': count, 'resolved': resolved_count})

        from django.contrib.auth import get_user_model
        User = get_user_model()
        technicians = User.objects.filter(role='technician')
        tech_performance = []
        for tech in technicians:
            assigned = Ticket.objects.filter(assigned_to=tech)
            resolved = assigned.filter(status__in=['resolved', 'closed'])
            durations = [(t.resolved_at - t.created_at).total_seconds() / 3600 for t in resolved if t.resolved_at]
            avg_time = round(sum(durations) / len(durations), 1) if durations else None
            ratings = [t.rating for t in resolved if t.rating]
            avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else None
            sla_b = assigned.filter(sla_breached=True).count()
            tech_performance.append({
                'name': tech.get_full_name() or tech.username,
                'username': tech.username,
                'assigned': assigned.count(),
                'resolved': resolved.count(),
                'pending': assigned.filter(status__in=['assigned', 'in_progress']).count(),
                'avg_resolution_hours': avg_time,
                'avg_rating': avg_rating,
                'sla_breached': sla_b,
                'resolution_rate': round((resolved.count() / assigned.count()) * 100) if assigned.count() > 0 else 0,
            })

        return Response({
            'total': total,
            'open': tickets.exclude(status__in=['resolved', 'closed']).count(),
            'resolved': tickets.filter(status__in=['resolved', 'closed']).count(),
            'by_category': by_category,
            'by_priority': by_priority,
            'by_status': by_status,
            'sla_breached': breached,
            'escalated': escalated,
            'daily_trend': daily,
            'technician_performance': tech_performance,
        })


class SLAMonitorView(APIView):
    """Check and update SLA status for all open tickets."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        now = timezone.now()
        open_tickets = Ticket.objects.exclude(status__in=['resolved', 'closed'])

        breached_count = 0
        escalated_count = 0
        at_risk = []

        for ticket in open_tickets:
            if ticket.sla_deadline and now > ticket.sla_deadline:
                if not ticket.sla_breached:
                    ticket.sla_breached = True
                    ticket.save()
                    breached_count += 1
                    notify(
                        ticket.created_by.email,
                        f'⚠️ SLA Breached: {ticket.ticket_number}',
                        f'Your ticket "{ticket.title}" has exceeded its SLA deadline.\n\nWe apologise for the delay. The issue has been escalated.\n\nResolveX ICT Support'
                    )
                    notify_user_ws(ticket.created_by.id, f'⚠️ SLA breached for ticket {ticket.ticket_number}. Issue escalated.', ticket.ticket_number)

                    # Auto-escalate: notify admin
                    from django.contrib.auth import get_user_model
                    User = get_user_model()
                    admins = User.objects.filter(role='admin', is_active=True)
                    for admin in admins:
                        notify_user_ws(admin.id, f'🚨 SLA Breached: {ticket.ticket_number} ({ticket.priority} priority)', ticket.ticket_number)

                if not ticket.escalated:
                    ticket.escalated = True
                    ticket.escalated_at = now
                    ticket.save()
                    escalated_count += 1

            elif ticket.sla_status in ['at_risk', 'critical']:
                at_risk.append({
                    'ticket_number': ticket.ticket_number,
                    'title': ticket.title,
                    'priority': ticket.priority,
                    'sla_remaining_hours': ticket.sla_remaining_hours,
                    'sla_status': ticket.sla_status,
                })

        return Response({
            'checked': open_tickets.count(),
            'newly_breached': breached_count,
            'newly_escalated': escalated_count,
            'at_risk': at_risk,
        })


class LiveDashboardStatsView(APIView):
    """Real-time stats for live dashboard WebSocket polling."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        tickets = Ticket.objects.all()
        now = timezone.now()
        return Response({
            'total': tickets.count(),
            'new': tickets.filter(status='new').count(),
            'in_progress': tickets.filter(status='in_progress').count(),
            'resolved_today': tickets.filter(resolved_at__date=now.date()).count(),
            'sla_breached': tickets.filter(sla_breached=True, status__in=['new','assigned','in_progress']).count(),
            'escalated': tickets.filter(escalated=True, status__in=['new','assigned','in_progress']).count(),
            'critical_open': tickets.filter(priority='critical').exclude(status__in=['resolved','closed']).count(),
            'updated_at': now.isoformat(),
        })


class AIAssistantView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        title = request.data.get('title', '')
        description = request.data.get('description', '')
        text = (title + ' ' + description).lower()

        category = 'other'
        if any(w in text for w in ['printer', 'print', 'toner', 'paper jam']): category = 'printer'
        elif any(w in text for w in ['network', 'internet', 'wifi', 'vpn', 'connection', 'lan']): category = 'network'
        elif any(w in text for w in ['email', 'outlook', 'mail', 'inbox', 'smtp']): category = 'email'
        elif any(w in text for w in ['password', 'login', 'access', 'locked', 'account', 'permission']): category = 'access'
        elif any(w in text for w in ['laptop', 'computer', 'pc', 'monitor', 'keyboard', 'mouse', 'hardware', 'screen']): category = 'hardware'
        elif any(w in text for w in ['software', 'app', 'install', 'crash', 'error', 'update', 'program']): category = 'software'
        elif any(w in text for w in ['virus', 'malware', 'hack', 'security', 'phishing', 'ransomware']): category = 'cybersecurity'

        priority = 'medium'
        if any(w in text for w in ['urgent', 'critical', 'down', 'not working', 'cannot', "can't", 'failed', 'emergency', 'everyone', 'all staff']): priority = 'critical'
        elif any(w in text for w in ['slow', 'intermittent', 'sometimes', 'occasionally']): priority = 'low'
        elif any(w in text for w in ['important', 'affecting', 'productivity', 'multiple']): priority = 'high'

        steps = {
            'printer': ['Check if printer is powered on and connected', 'Clear any paper jams', 'Restart the print spooler service', 'Reinstall printer drivers if issue persists'],
            'network': ['Check network cable connections', 'Restart your router/switch', 'Run ipconfig /release and /renew', 'Contact ISP if issue persists'],
            'email': ['Check internet connection', 'Verify email credentials', 'Clear browser cache', 'Check email server settings with IT'],
            'access': ['Verify caps lock is off', 'Try password reset', 'Contact admin to unlock account', 'Check VPN connection if remote'],
            'hardware': ['Restart the device', 'Check all cable connections', 'Run hardware diagnostics', 'Check device manager for errors'],
            'software': ['Restart the application', 'Clear application cache', 'Run as administrator', 'Reinstall the application if issue persists'],
            'cybersecurity': ['Do not click any suspicious links', 'Disconnect from network immediately', 'Contact ICT security team', 'Do not turn off the computer — preserve evidence'],
            'other': ['Restart your device', 'Check for Windows updates', 'Contact ICT helpdesk with details', 'Document the error message'],
        }

        suggested_resolution = {
            'printer': 'Most printer issues resolve by restarting the print spooler (services.msc → Print Spooler → Restart) and ensuring printer drivers are current.',
            'network': 'Release and renew IP (ipconfig /release, ipconfig /renew), flush DNS (ipconfig /flushdns), and restart network adapter.',
            'email': 'Repair Outlook profile via Control Panel → Mail → Email Accounts, or recreate the profile if repairs fail.',
            'access': 'Unlock via Active Directory, reset password via admin portal, or re-provision VPN credentials as needed.',
            'hardware': 'Run Windows Memory Diagnostic and CrystalDiskInfo for HDD health. Replace hardware if diagnostics show failure.',
            'software': 'Uninstall, run CCleaner to clear residual files, then reinstall latest version from official source.',
            'cybersecurity': 'Isolate machine, run Malwarebytes full scan offline, change all credentials from a clean device.',
            'other': 'Check Windows Event Viewer (eventvwr.msc) for error logs, then cross-reference with known issues in the knowledge base.',
        }

        sla_hours = {'low': 48, 'medium': 24, 'high': 8, 'critical': 2}

        return Response({
            'category': category,
            'priority': priority,
            'troubleshooting_steps': steps.get(category, steps['other']),
            'suggested_resolution': suggested_resolution.get(category, ''),
            'sla_hours': sla_hours.get(priority, 24),
            'summary': f"Likely a {category.replace('_', ' ')} issue with {priority} priority. SLA: {sla_hours.get(priority, 24)}h.",
        })


class TechnicianAIResolutionView(APIView):
    """AI suggests resolution steps for technicians — runs in thread to avoid timeout."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        # Check if already generated
        if request.data.get('force') != 'true' and ticket.ai_suggested_resolution:
            return Response({
                'ticket_number': ticket.ticket_number,
                'ai_suggested_resolution': ticket.ai_suggested_resolution,
                'cached': True,
            })

        from .chatbot import ask_ollama_fast, build_resolution_messages
        messages = build_resolution_messages(
            ticket.title,
            ticket.category,
            ticket.priority,
            ticket.description,
        )

        suggestion = ask_ollama_fast(messages, timeout=30)

        if not suggestion:
            # Fallback to rule-based resolution if Ollama is slow
            fallbacks = {
                'printer': '1. Check printer power and connections\n2. Clear paper jams\n3. Restart print spooler (services.msc)\n4. Update/reinstall printer drivers\n5. Test with a different document',
                'network': '1. Check physical cable connections\n2. Run: ipconfig /release && ipconfig /renew\n3. Flush DNS: ipconfig /flushdns\n4. Restart network adapter\n5. Escalate to network team if unresolved',
                'email': '1. Verify internet connectivity\n2. Check email credentials in account settings\n3. Repair Outlook profile via Control Panel > Mail\n4. Clear Outlook cache (%localappdata%/Microsoft/Outlook)\n5. Recreate profile if repair fails',
                'access': '1. Verify caps lock is off\n2. Reset password via admin portal\n3. Unlock account in Active Directory\n4. Check VPN connection for remote users\n5. Re-provision credentials if needed',
                'hardware': '1. Restart the device\n2. Check all cable connections\n3. Run Windows Memory Diagnostic (mdsched.exe)\n4. Check Device Manager for errors\n5. Run CrystalDiskInfo for disk health',
                'software': '1. Restart the application\n2. Run as administrator\n3. Clear application cache\n4. Uninstall and reinstall latest version\n5. Check Windows Event Viewer for errors',
                'cybersecurity': '1. Isolate machine from network immediately\n2. Do NOT turn off — preserve evidence\n3. Contact security team\n4. Run Malwarebytes offline scan\n5. Change all credentials from clean device',
                'other': '1. Restart the device\n2. Check Windows Event Viewer (eventvwr.msc)\n3. Run Windows Update\n4. Check disk space (min 10% free)\n5. Escalate if issue persists after basic troubleshooting',
            }
            suggestion = fallbacks.get(ticket.category, fallbacks['other'])

        ticket.ai_suggested_resolution = suggestion
        ticket.save()

        return Response({
            'ticket_number': ticket.ticket_number,
            'ai_suggested_resolution': suggestion,
            'cached': False,
        })

class ExportTicketsExcelView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        import openpyxl
        from django.http import HttpResponse
        from openpyxl.styles import Font, PatternFill, Alignment
        from openpyxl.utils import get_column_letter

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = 'Tickets Report'

        headers = ['Ticket #', 'Title', 'Category', 'Priority', 'Status', 'Created By', 'Assigned To', 'Department', 'Created At', 'Resolved At', 'Rating', 'SLA Status', 'SLA Breached', 'Escalated']
        header_fill = PatternFill(start_color='1A56DB', end_color='1A56DB', fill_type='solid')

        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = Font(color='FFFFFF', bold=True)
            cell.alignment = Alignment(horizontal='center')
            ws.column_dimensions[get_column_letter(col)].width = 18

        tickets = Ticket.objects.all().select_related('created_by', 'assigned_to', 'department')
        for row, ticket in enumerate(tickets, 2):
            ws.cell(row=row, column=1, value=ticket.ticket_number)
            ws.cell(row=row, column=2, value=ticket.title)
            ws.cell(row=row, column=3, value=ticket.category)
            ws.cell(row=row, column=4, value=ticket.priority)
            ws.cell(row=row, column=5, value=ticket.status)
            ws.cell(row=row, column=6, value=ticket.created_by.get_full_name() if ticket.created_by else '')
            ws.cell(row=row, column=7, value=ticket.assigned_to.get_full_name() if ticket.assigned_to else 'Unassigned')
            ws.cell(row=row, column=8, value=ticket.department.name if ticket.department else '')
            ws.cell(row=row, column=9, value=ticket.created_at.strftime('%Y-%m-%d %H:%M') if ticket.created_at else '')
            ws.cell(row=row, column=10, value=ticket.resolved_at.strftime('%Y-%m-%d %H:%M') if ticket.resolved_at else '')
            ws.cell(row=row, column=11, value=ticket.rating or '')
            ws.cell(row=row, column=12, value=ticket.sla_status)
            ws.cell(row=row, column=13, value='Yes' if ticket.sla_breached else 'No')
            ws.cell(row=row, column=14, value='Yes' if ticket.escalated else 'No')

        response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename=tickets_report.xlsx'
        wb.save(response)
        return response


class ExportTicketsPDFView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.units import cm
        from django.http import HttpResponse
        import io

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=landscape(A4), leftMargin=1.5*cm, rightMargin=1.5*cm, topMargin=2*cm, bottomMargin=2*cm)
        styles = getSampleStyleSheet()
        story = []
        BLUE = colors.HexColor('#1A56DB')

        story.append(Paragraph('<b>ResolveX — Tickets Report</b>', styles['Title']))
        story.append(Spacer(1, 0.4*cm))
        story.append(Paragraph(f'Generated: {timezone.now().strftime("%Y-%m-%d %H:%M")}', styles['Normal']))
        story.append(Spacer(1, 0.6*cm))

        tickets = Ticket.objects.all().select_related('created_by', 'assigned_to')[:100]
        data = [['Ticket #', 'Title', 'Category', 'Priority', 'Status', 'Assigned To', 'SLA', 'Created At']]
        for t in tickets:
            data.append([
                t.ticket_number,
                t.title[:35] + ('...' if len(t.title) > 35 else ''),
                t.category, t.priority,
                t.status.replace('_', ' '),
                t.assigned_to.get_full_name() if t.assigned_to else 'Unassigned',
                '⚠️ Breached' if t.sla_breached else t.sla_status,
                t.created_at.strftime('%Y-%m-%d') if t.created_at else '',
            ])

        table = Table(data, colWidths=[2.8*cm, 6*cm, 2.5*cm, 2.2*cm, 2.8*cm, 3.5*cm, 2.5*cm, 2.7*cm])
        table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), BLUE),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 8),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F8FAFC')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
            ('TOPPADDING', (0,0), (-1,-1), 4),
            ('BOTTOMPADDING', (0,0), (-1,-1), 4),
        ]))
        story.append(table)
        doc.build(story)
        buffer.seek(0)

        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = 'attachment; filename=tickets_report.pdf'
        response.write(buffer.getvalue())
        return response


class TechnicianPerformanceReportView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        import openpyxl
        from django.http import HttpResponse
        from openpyxl.styles import Font, PatternFill, Alignment
        import openpyxl.utils
        from django.contrib.auth import get_user_model
        User = get_user_model()

        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = 'Technician Performance'

        headers = ['Technician', 'Email', 'Assigned', 'Resolved', 'Pending', 'Resolution Rate', 'Avg Resolution (hrs)', 'Avg Rating', 'SLA Breaches']
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = PatternFill(start_color='1A56DB', end_color='1A56DB', fill_type='solid')
            cell.font = Font(color='FFFFFF', bold=True)
            cell.alignment = Alignment(horizontal='center')
            ws.column_dimensions[openpyxl.utils.get_column_letter(col)].width = 20

        for row, tech in enumerate(User.objects.filter(role='technician'), 2):
            assigned = Ticket.objects.filter(assigned_to=tech)
            resolved = assigned.filter(status__in=['resolved', 'closed'])
            durations = [(t.resolved_at - t.created_at).total_seconds() / 3600 for t in resolved if t.resolved_at]
            avg_time = round(sum(durations) / len(durations), 1) if durations else 'N/A'
            ratings = [t.rating for t in resolved if t.rating]
            avg_rating = round(sum(ratings) / len(ratings), 1) if ratings else 'N/A'
            rate = f"{round((resolved.count() / assigned.count()) * 100)}%" if assigned.count() > 0 else 'N/A'
            sla_b = assigned.filter(sla_breached=True).count()

            ws.cell(row=row, column=1, value=tech.get_full_name() or tech.username)
            ws.cell(row=row, column=2, value=tech.email)
            ws.cell(row=row, column=3, value=assigned.count())
            ws.cell(row=row, column=4, value=resolved.count())
            ws.cell(row=row, column=5, value=assigned.filter(status__in=['assigned', 'in_progress']).count())
            ws.cell(row=row, column=6, value=rate)
            ws.cell(row=row, column=7, value=avg_time)
            ws.cell(row=row, column=8, value=avg_rating)
            ws.cell(row=row, column=9, value=sla_b)

        response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename=technician_performance.xlsx'
        wb.save(response)
        return response


class ChatbotView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .chatbot import ask_ollama, build_messages
        user_message = request.data.get('message', '').strip()
        history = request.data.get('history', [])
        if not user_message:
            return Response({'error': 'Message is required.'}, status=400)
        messages = build_messages(history, user_message)
        reply = ask_ollama(messages)
        return Response({'reply': reply})

class PublicTicketStatusView(APIView):
    """Public endpoint — no auth needed. Access via view_token."""
    permission_classes = [permissions.AllowAny]

    def get(self, request, token):
        try:
            ticket = Ticket.objects.get(view_token=token)
        except Ticket.DoesNotExist:
            return Response({'error': 'Ticket not found.'}, status=404)
        return Response({
            'ticket_number': ticket.ticket_number,
            'title': ticket.title,
            'status': ticket.status,
            'priority': ticket.priority,
            'category': ticket.category,
            'sla_status': ticket.sla_status,
            'sla_remaining_hours': ticket.sla_remaining_hours,
            'created_at': ticket.created_at,
            'resolved_at': ticket.resolved_at,
            'assigned': bool(ticket.assigned_to),
        })


class MergeTicketsView(APIView):
    """Merge a duplicate ticket into a primary ticket."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        primary_id = request.data.get('primary_id')
        duplicate_id = request.data.get('duplicate_id')
        try:
            primary = Ticket.objects.get(pk=primary_id)
            duplicate = Ticket.objects.get(pk=duplicate_id)
        except Ticket.DoesNotExist:
            return Response({'error': 'Ticket not found.'}, status=404)
        # Move comments and attachments to primary
        duplicate.comments.all().update(ticket=primary)
        duplicate.attachments.all().update(ticket=primary)
        duplicate.merged_into = primary
        duplicate.is_duplicate = True
        duplicate.status = 'closed'
        duplicate.save()
        # Add merge note as comment
        Comment.objects.create(
            ticket=primary,
            user=request.user,
            message=f'Ticket {duplicate.ticket_number} was merged into this ticket by {request.user.get_full_name() or request.user.username}.'
        )
        AuditLog.objects.create(user=request.user, action=f'Merged {duplicate.ticket_number} into {primary.ticket_number}')
        return Response(TicketSerializer(primary).data)


class BulkActionView(APIView):
    """Bulk assign, close, or escalate tickets."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ids = request.data.get('ticket_ids', [])
        action = request.data.get('action')
        technician_id = request.data.get('technician_id')

        tickets = Ticket.objects.filter(id__in=ids)
        count = 0

        for ticket in tickets:
            if action == 'close':
                ticket.status = 'closed'
                ticket.closed_at = timezone.now()
                ticket.save()
                count += 1
            elif action == 'assign' and technician_id:
                from django.contrib.auth import get_user_model
                User = get_user_model()
                try:
                    tech = User.objects.get(pk=technician_id, role='technician')
                    ticket.assigned_to = tech
                    ticket.status = 'assigned'
                    ticket.save()
                    count += 1
                except User.DoesNotExist:
                    pass
            elif action == 'escalate':
                ticket.escalated = True
                ticket.escalated_at = timezone.now()
                ticket.save()
                count += 1
            elif action == 'reopen':
                ticket.status = 'new'
                ticket.resolved_at = None
                ticket.save()
                count += 1

        AuditLog.objects.create(user=request.user, action=f'Bulk {action} on {count} tickets')
        return Response({'message': f'{count} tickets updated.', 'count': count})


class ExportSingleTicketPDFView(APIView):
    """Export a single ticket as a detailed PDF."""
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, pk):
        from reportlab.lib.pagesizes import A4
        from reportlab.lib import colors
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
        from reportlab.lib.units import cm
        from django.http import HttpResponse
        import io

        try:
            ticket = Ticket.objects.get(pk=pk)
        except Ticket.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)

        buffer = io.BytesIO()
        doc = SimpleDocTemplate(buffer, pagesize=A4, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
        styles = getSampleStyleSheet()
        BLUE = colors.HexColor('#1A56DB')
        NAVY = colors.HexColor('#0A0F1E')
        story = []

        # Header
        story.append(Paragraph(f'<b>ResolveX ICT Support</b>', ParagraphStyle('h', fontSize=18, textColor=NAVY, spaceAfter=4)))
        story.append(Paragraph(f'Ticket Report — {ticket.ticket_number}', ParagraphStyle('sub', fontSize=12, textColor=BLUE, spaceAfter=12)))
        story.append(HRFlowable(width='100%', thickness=2, color=BLUE))
        story.append(Spacer(1, 0.4*cm))

        # Ticket details table
        data = [
            ['Ticket Number', ticket.ticket_number, 'Status', ticket.status.replace('_', ' ').title()],
            ['Title', ticket.title, 'Priority', ticket.priority.title()],
            ['Category', ticket.category.title(), 'Department', ticket.department.name if ticket.department else 'N/A'],
            ['Created by', ticket.created_by.get_full_name() if ticket.created_by else 'N/A', 'Assigned to', ticket.assigned_to.get_full_name() if ticket.assigned_to else 'Unassigned'],
            ['Created at', ticket.created_at.strftime('%Y-%m-%d %H:%M') if ticket.created_at else 'N/A', 'Resolved at', ticket.resolved_at.strftime('%Y-%m-%d %H:%M') if ticket.resolved_at else 'Pending'],
            ['SLA Status', ticket.sla_status.replace('_', ' ').title(), 'SLA Deadline', ticket.sla_deadline.strftime('%Y-%m-%d %H:%M') if ticket.sla_deadline else 'N/A'],
        ]
        t = Table(data, colWidths=[4*cm, 6.5*cm, 4*cm, 4.5*cm])
        t.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (0,-1), colors.HexColor('#F8FAFC')),
            ('BACKGROUND', (2,0), (2,-1), colors.HexColor('#F8FAFC')),
            ('FONTNAME', (0,0), (0,-1), 'Helvetica-Bold'),
            ('FONTNAME', (2,0), (2,-1), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 9),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#E2E8F0')),
            ('TOPPADDING', (0,0), (-1,-1), 5),
            ('BOTTOMPADDING', (0,0), (-1,-1), 5),
            ('LEFTPADDING', (0,0), (-1,-1), 8),
        ]))
        story.append(t)
        story.append(Spacer(1, 0.4*cm))

        # Description
        story.append(Paragraph('<b>Description</b>', ParagraphStyle('h2', fontSize=11, textColor=NAVY, spaceBefore=8, spaceAfter=4)))
        story.append(HRFlowable(width='100%', thickness=0.5, color=colors.HexColor('#E2E8F0')))
        story.append(Spacer(1, 0.2*cm))
        story.append(Paragraph(ticket.description.replace('\n', '<br/>'), ParagraphStyle('body', fontSize=9, leading=14, spaceAfter=8)))

        # Resolution
        if ticket.resolution_notes:
            story.append(Paragraph('<b>Resolution Notes</b>', ParagraphStyle('h2', fontSize=11, textColor=BLUE, spaceBefore=8, spaceAfter=4)))
            story.append(HRFlowable(width='100%', thickness=0.5, color=BLUE))
            story.append(Spacer(1, 0.2*cm))
            story.append(Paragraph(ticket.resolution_notes.replace('\n', '<br/>'), ParagraphStyle('body', fontSize=9, leading=14, spaceAfter=8)))

        # Comments
        comments = ticket.comments.all()
        if comments:
            story.append(Paragraph(f'<b>Comments ({comments.count()})</b>', ParagraphStyle('h2', fontSize=11, textColor=NAVY, spaceBefore=8, spaceAfter=4)))
            story.append(HRFlowable(width='100%', thickness=0.5, color=colors.HexColor('#E2E8F0')))
            story.append(Spacer(1, 0.2*cm))
            for c in comments:
                story.append(Paragraph(f'<b>{c.user.get_full_name() or c.user.username}</b> · {c.timestamp.strftime("%Y-%m-%d %H:%M")}',
                    ParagraphStyle('cm', fontSize=8, textColor=colors.HexColor('#64748B'), spaceAfter=2)))
                story.append(Paragraph(c.message.replace('\n', '<br/>'), ParagraphStyle('cmb', fontSize=9, leading=13, spaceAfter=6, leftIndent=8)))

        # Footer
        story.append(Spacer(1, 0.5*cm))
        story.append(HRFlowable(width='100%', thickness=0.5, color=colors.HexColor('#E2E8F0')))
        story.append(Paragraph(f'Generated by ResolveX · {timezone.now().strftime("%Y-%m-%d %H:%M")}',
            ParagraphStyle('footer', fontSize=8, textColor=colors.HexColor('#94A3B8'), spaceBefore=6)))

        doc.build(story)
        buffer.seek(0)
        response = HttpResponse(content_type='application/pdf')
        response['Content-Disposition'] = f'attachment; filename=ticket_{ticket.ticket_number}.pdf'
        response.write(buffer.getvalue())
        return response


class DuplicateDetectionView(APIView):
    """Detect if similar tickets exist for the same user."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        title = request.data.get('title', '')
        category = request.data.get('category', '')
        user = request.user

        if not title:
            return Response({'duplicates': []})

        words = [w for w in title.lower().split() if len(w) > 3]
        similar = []
        for ticket in Ticket.objects.filter(created_by=user).exclude(status='closed')[:50]:
            ticket_words = ticket.title.lower().split()
            matches = sum(1 for w in words if any(w in tw for tw in ticket_words))
            if matches >= 2 or ticket.category == category:
                similar.append({
                    'id': ticket.id,
                    'ticket_number': ticket.ticket_number,
                    'title': ticket.title,
                    'status': ticket.status,
                    'created_at': ticket.created_at.isoformat(),
                })

        return Response({'duplicates': similar[:3]})


class TicketTemplatesView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        templates = [
            {
                'id': 1,
                'name': 'Password Reset Request',
                'category': 'access',
                'priority': 'medium',
                'title': 'Password Reset Request',
                'description': 'I am unable to log in to my account and need a password reset.\n\nAffected system: \nLast successful login: \nError message (if any): ',
            },
            {
                'id': 2,
                'name': 'New Employee Setup',
                'category': 'access',
                'priority': 'high',
                'title': 'New Employee Account Setup',
                'description': 'Please set up ICT accounts and access for a new employee.\n\nEmployee name: \nDepartment: \nStart date: \nSystems needed: \nSupervisor: ',
            },
            {
                'id': 3,
                'name': 'Software Installation',
                'category': 'software',
                'priority': 'low',
                'title': 'Software Installation Request',
                'description': 'Request to install software on my workstation.\n\nSoftware name: \nVersion: \nBusiness justification: \nUrgency: ',
            },
            {
                'id': 4,
                'name': 'Hardware Replacement',
                'category': 'hardware',
                'priority': 'high',
                'title': 'Hardware Replacement/Repair Request',
                'description': 'My hardware is faulty and requires replacement or repair.\n\nDevice type: \nAsset tag/Serial number: \nFault description: \nImpact on work: ',
            },
            {
                'id': 5,
                'name': 'Network Issue',
                'category': 'network',
                'priority': 'high',
                'title': 'Network Connectivity Issue',
                'description': 'I am experiencing network connectivity problems.\n\nLocation: \nAffected devices: \nError message: \nWhen did it start: \nOthers affected: ',
            },
            {
                'id': 6,
                'name': 'Email Problem',
                'category': 'email',
                'priority': 'medium',
                'title': 'Email Issue',
                'description': 'I am experiencing an issue with my email.\n\nEmail client: \nIssue type (cannot send/receive/access): \nError message: \nWhen did it start: ',
            },
        ]
        return Response(templates)    
    # ── Biometric Auth ────────────────────────────────────────────────────────────
class BiometricChallengeView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        username = request.data.get('username')
        from django.contrib.auth import get_user_model
        User = get_user_model()
        try:
            user = User.objects.get(username=username, is_active=True)
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=404)
        from .biometric import generate_biometric_challenge
        challenge = generate_biometric_challenge(user.id)
        return Response(challenge)


class BiometricVerifyView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        user_id = request.data.get('user_id')
        credential = request.data.get('credential', {})
        from django.contrib.auth import get_user_model
        User = get_user_model()
        try:
            user = User.objects.get(pk=user_id, is_active=True)
        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=404)
        # In production: verify WebAuthn assertion with py_webauthn
        # For now we validate the credential structure
        if not credential.get('id') or not credential.get('type'):
            return Response({'error': 'Invalid biometric credential.'}, status=400)
        # Issue JWT tokens
        from rest_framework_simplejwt.tokens import RefreshToken
        refresh = RefreshToken.for_user(user)
        ip = request.META.get('REMOTE_ADDR')
        user.record_successful_login(ip=ip)
        AuditLog.objects.create(user=user, action='Biometric login', details=f'IP: {ip}')
        return Response({
            'access': str(refresh.access_token),
            'refresh': str(refresh),
            'role': user.role,
        })


# ── AI Classification ─────────────────────────────────────────────────────────
class AIClassifyView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        from .ml_engine import classify_ticket
        title = request.data.get('title', '')
        description = request.data.get('description', '')
        if not title:
            return Response({'error': 'Title required.'}, status=400)
        result = classify_ticket(title, description)
        return Response(result)


# ── Incident Detection ────────────────────────────────────────────────────────
class IncidentDetectionView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from .ml_engine import detect_incidents
        window = int(request.query_params.get('window', 30))
        threshold = int(request.query_params.get('threshold', 3))
        incidents = detect_incidents(window_minutes=window, threshold=threshold)
        return Response({
            'incidents': incidents,
            'total': len(incidents),
            'window_minutes': window,
            'threshold': threshold,
            'checked_at': timezone.now().isoformat(),
        })


class GroupIncidentTicketsView(APIView):
    """Group related tickets under a parent incident ticket."""
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        ticket_ids = request.data.get('ticket_ids', [])
        incident_title = request.data.get('incident_title', '')
        category = request.data.get('category', 'other')

        if not ticket_ids or not incident_title:
            return Response({'error': 'ticket_ids and incident_title required.'}, status=400)

        # Create parent incident ticket
        from django.contrib.auth import get_user_model
        incident = Ticket.objects.create(
            title=f'[INCIDENT] {incident_title}',
            description=f'Automatically detected incident grouping {len(ticket_ids)} related tickets.\n\nAffected tickets: {", ".join([str(i) for i in ticket_ids])}',
            category=category,
            priority='critical',
            status='in_progress',
            created_by=request.user,
        )

        # Link child tickets via comment
        for tid in ticket_ids:
            try:
                ticket = Ticket.objects.get(pk=tid)
                Comment.objects.create(
                    ticket=ticket,
                    user=request.user,
                    message=f'This ticket has been grouped under incident {incident.ticket_number}: {incident_title}'
                )
            except Ticket.DoesNotExist:
                pass

        AuditLog.objects.create(
            user=request.user,
            action=f'Created incident {incident.ticket_number} grouping {len(ticket_ids)} tickets',
        )

        broadcast_ticket_update(incident, 'new_incident')

        return Response({
            'incident_ticket': TicketSerializer(incident).data,
            'grouped_count': len(ticket_ids),
        })


# ── Predictive Analytics ──────────────────────────────────────────────────────
class PredictiveAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from .ml_engine import get_predictive_analytics
        data = get_predictive_analytics()
        return Response(data)


# ── Technician Performance Analytics ─────────────────────────────────────────
class TechnicianAnalyticsView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        from .ml_engine import get_technician_analytics
        data = get_technician_analytics()
        return Response(data)