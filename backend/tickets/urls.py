from django.urls import path
from .views import (
    TicketCreateView, MyTicketsView, AllTicketsView, TechnicianTicketsView,
    UnassignedTicketsView, TicketDetailView, AssignTicketView, SelfAssignTicketView,
    UpdateTicketStatusView, ResolveTicketView, RateTicketView, QueuePositionView,
    CommentCreateView, AttachmentUploadView, TechnicianStatsView, AdminStatsView,
    AIAssistantView, TechnicianAIResolutionView, SLAMonitorView, LiveDashboardStatsView,
    ExportTicketsExcelView, ExportTicketsPDFView, TechnicianPerformanceReportView,
    ChatbotView, PublicTicketStatusView, MergeTicketsView, BulkActionView,
    ExportSingleTicketPDFView, DuplicateDetectionView, TicketTemplatesView,
    BiometricChallengeView, BiometricVerifyView, AIClassifyView,
    IncidentDetectionView, GroupIncidentTicketsView,
    PredictiveAnalyticsView, TechnicianAnalyticsView,
)

urlpatterns = [
    # Tickets
    path('tickets/', TicketCreateView.as_view()),
    path('tickets/mine/', MyTicketsView.as_view()),
    path('tickets/all/', AllTicketsView.as_view()),
    path('tickets/technician/', TechnicianTicketsView.as_view()),
    path('tickets/unassigned/', UnassignedTicketsView.as_view()),
    path('tickets/templates/', TicketTemplatesView.as_view()),
    path('tickets/bulk/', BulkActionView.as_view()),
    path('tickets/merge/', MergeTicketsView.as_view()),
    path('tickets/duplicate-check/', DuplicateDetectionView.as_view()),
    path('tickets/public/<str:token>/', PublicTicketStatusView.as_view()),
    path('tickets/<int:pk>/', TicketDetailView.as_view()),
    path('tickets/<int:pk>/assign/', AssignTicketView.as_view()),
    path('tickets/<int:pk>/self-assign/', SelfAssignTicketView.as_view()),
    path('tickets/<int:pk>/status/', UpdateTicketStatusView.as_view()),
    path('tickets/<int:pk>/resolve/', ResolveTicketView.as_view()),
    path('tickets/<int:pk>/rate/', RateTicketView.as_view()),
    path('tickets/<int:pk>/queue/', QueuePositionView.as_view()),
    path('tickets/<int:pk>/ai-resolution/', TechnicianAIResolutionView.as_view()),
    path('tickets/<int:pk>/export-pdf/', ExportSingleTicketPDFView.as_view()),
    # Comments & Attachments
    path('comments/', CommentCreateView.as_view()),
    path('attachments/', AttachmentUploadView.as_view()),
    # Stats
    path('stats/technician/', TechnicianStatsView.as_view()),
    path('stats/admin/', AdminStatsView.as_view()),
    path('stats/live/', LiveDashboardStatsView.as_view()),
    # SLA
    path('sla/monitor/', SLAMonitorView.as_view()),
    # AI
    path('ai/assist/', AIAssistantView.as_view()),
    path('ai/classify/', AIClassifyView.as_view()),
    path('ai/incidents/', IncidentDetectionView.as_view()),
    path('ai/incidents/group/', GroupIncidentTicketsView.as_view()),
    path('ai/predictive/', PredictiveAnalyticsView.as_view()),
    path('ai/technician-analytics/', TechnicianAnalyticsView.as_view()),
    # Biometric
    path('auth/biometric/challenge/', BiometricChallengeView.as_view()),
    path('auth/biometric/verify/', BiometricVerifyView.as_view()),
    # Reports
    path('reports/tickets/excel/', ExportTicketsExcelView.as_view()),
    path('reports/tickets/pdf/', ExportTicketsPDFView.as_view()),
    path('reports/technicians/', TechnicianPerformanceReportView.as_view()),
    # Chatbot
    path('chatbot/', ChatbotView.as_view()),
]