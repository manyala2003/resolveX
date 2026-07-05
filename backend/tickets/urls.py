from django.urls import path
from .views import (
    TicketCreateView, MyTicketsView, AllTicketsView, TechnicianTicketsView,
    UnassignedTicketsView, TicketDetailView, AssignTicketView, SelfAssignTicketView,
    UpdateTicketStatusView, ResolveTicketView, RateTicketView, QueuePositionView,
    CommentCreateView, AttachmentUploadView, TechnicianStatsView, AdminStatsView,
    AIAssistantView, ExportTicketsExcelView, ExportTicketsPDFView,
    TechnicianPerformanceReportView,
)

urlpatterns = [
    path('tickets/', TicketCreateView.as_view()),
    path('tickets/mine/', MyTicketsView.as_view()),
    path('tickets/all/', AllTicketsView.as_view()),
    path('tickets/technician/', TechnicianTicketsView.as_view()),
    path('tickets/unassigned/', UnassignedTicketsView.as_view()),
    path('tickets/<int:pk>/', TicketDetailView.as_view()),
    path('tickets/<int:pk>/assign/', AssignTicketView.as_view()),
    path('tickets/<int:pk>/self-assign/', SelfAssignTicketView.as_view()),
    path('tickets/<int:pk>/status/', UpdateTicketStatusView.as_view()),
    path('tickets/<int:pk>/resolve/', ResolveTicketView.as_view()),
    path('tickets/<int:pk>/rate/', RateTicketView.as_view()),
    path('tickets/<int:pk>/queue/', QueuePositionView.as_view()),
    path('comments/', CommentCreateView.as_view()),
    path('attachments/', AttachmentUploadView.as_view()),
    path('stats/technician/', TechnicianStatsView.as_view()),
    path('stats/admin/', AdminStatsView.as_view()),
    path('ai/assist/', AIAssistantView.as_view()),
    path('reports/tickets/excel/', ExportTicketsExcelView.as_view()),
    path('reports/tickets/pdf/', ExportTicketsPDFView.as_view()),
    path('reports/technicians/', TechnicianPerformanceReportView.as_view()),
]