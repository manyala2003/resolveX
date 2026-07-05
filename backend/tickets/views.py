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
        AuditLog.objects.create(user=request.user, action=f'Assigned {ticket.ticket_number} to {technician.username}')
        notify(technician.email, f'New ticket: {ticket.ticket_number}', f'You have been assigned "{ticket.title}".\nPriority: {ticket.priority}\n\nResolveX')
        notify(ticket.created_by.email, f'Ticket {ticket.ticket_number} assigned', f'Your ticket is being handled by a technician.\n\nResolveX')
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
               f'Status changed to: {new_status.replace("_", " ").title()}\n\n{"Resolution: " + resolution_notes if resolution_notes else ""}\n\nResolveX')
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
            'printer': ['Check if printer is powered on and connected', 'Clear any paper jams', 'Restart the print spooler service', 'Reinstall printer drivers'],
            'network': ['Check network cable connections', 'Restart your router/switch', 'Run ipconfig /release and /renew', 'Contact ISP if issue persists'],
            'email': ['Check internet connection', 'Verify email credentials', 'Clear browser cache', 'Check email server settings with IT'],
            'access': ['Verify caps lock is off', 'Try password reset', 'Contact admin to unlock account', 'Check VPN connection if remote'],
            'hardware': ['Restart the device', 'Check all cable connections', 'Run hardware diagnostics', 'Check device manager for errors'],
            'software': ['Restart the application', 'Clear application cache', 'Run as administrator', 'Reinstall the application if issue persists'],
            'cybersecurity': ['Do not click any suspicious links', 'Disconnect from network immediately', 'Contact ICT security team', 'Do not turn off the computer'],
            'other': ['Restart your device', 'Check for Windows updates', 'Contact ICT helpdesk with details', 'Document the error message'],
        }

        summary = f"User is experiencing a {category.replace('_', ' ')} issue: {title[:100]}{'...' if len(title) > 100 else ''}"

        return Response({
            'category': category,
            'priority': priority,
            'troubleshooting_steps': steps.get(category, steps['other']),
            'summary': summary,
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

        headers = ['Ticket #', 'Title', 'Category', 'Priority', 'Status', 'Created By', 'Assigned To', 'Department', 'Created At', 'Resolved At', 'Rating']
        header_fill = PatternFill(start_color='1E3A5F', end_color='1E3A5F', fill_type='solid')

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
        NAVY = colors.HexColor('#1E3A5F')

        story.append(Paragraph('<b>ResolveX — Tickets Report</b>', styles['Title']))
        story.append(Spacer(1, 0.4*cm))
        story.append(Paragraph(f'Generated: {timezone.now().strftime("%Y-%m-%d %H:%M")}', styles['Normal']))
        story.append(Spacer(1, 0.6*cm))

        tickets = Ticket.objects.all().select_related('created_by', 'assigned_to')[:100]
        data = [['Ticket #', 'Title', 'Category', 'Priority', 'Status', 'Assigned To', 'Created At']]
        for t in tickets:
            data.append([
                t.ticket_number,
                t.title[:40] + ('...' if len(t.title) > 40 else ''),
                t.category, t.priority,
                t.status.replace('_', ' '),
                t.assigned_to.get_full_name() if t.assigned_to else 'Unassigned',
                t.created_at.strftime('%Y-%m-%d') if t.created_at else '',
            ])

        table = Table(data, colWidths=[3*cm, 7*cm, 3*cm, 2.5*cm, 3*cm, 4*cm, 3*cm])
        table.setStyle(TableStyle([
            ('BACKGROUND', (0,0), (-1,0), NAVY),
            ('TEXTCOLOR', (0,0), (-1,0), colors.white),
            ('FONTNAME', (0,0), (-1,0), 'Helvetica-Bold'),
            ('FONTSIZE', (0,0), (-1,-1), 8),
            ('ROWBACKGROUNDS', (0,1), (-1,-1), [colors.white, colors.HexColor('#F1F5F9')]),
            ('GRID', (0,0), (-1,-1), 0.5, colors.HexColor('#CBD5E1')),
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

        headers = ['Technician', 'Email', 'Total Assigned', 'Resolved', 'Pending', 'Avg Resolution (hrs)', 'Avg Rating', 'Resolution Rate']
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = PatternFill(start_color='1E3A5F', end_color='1E3A5F', fill_type='solid')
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

            ws.cell(row=row, column=1, value=tech.get_full_name() or tech.username)
            ws.cell(row=row, column=2, value=tech.email)
            ws.cell(row=row, column=3, value=assigned.count())
            ws.cell(row=row, column=4, value=resolved.count())
            ws.cell(row=row, column=5, value=assigned.filter(status__in=['assigned', 'in_progress']).count())
            ws.cell(row=row, column=6, value=avg_time)
            ws.cell(row=row, column=7, value=avg_rating)
            ws.cell(row=row, column=8, value=rate)

        response = HttpResponse(content_type='application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
        response['Content-Disposition'] = 'attachment; filename=technician_performance.xlsx'
        wb.save(response)
        return response