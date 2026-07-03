from django.urls import path
from .views import (
    TicketCreateView, MyTicketsView, AllTicketsView, TechnicianTicketsView,
    UnassignedTicketsView, TicketDetailView, AssignTicketView, SelfAssignTicketView,
    UpdateTicketStatusView, ResolveTicketView, RateTicketView, QueuePositionView,
    CommentCreateView, AttachmentUploadView, TechnicianStatsView, AdminStatsView
)

urlpatterns = [
    path('tickets/', TicketCreateView.as_view(), name='ticket-create'),
    path('tickets/mine/', MyTicketsView.as_view(), name='my-tickets'),
    path('tickets/all/', AllTicketsView.as_view(), name='all-tickets'),
    path('tickets/technician/', TechnicianTicketsView.as_view(), name='technician-tickets'),
    path('tickets/unassigned/', UnassignedTicketsView.as_view(), name='unassigned-tickets'),
    path('tickets/<int:pk>/', TicketDetailView.as_view(), name='ticket-detail'),
    path('tickets/<int:pk>/assign/', AssignTicketView.as_view(), name='ticket-assign'),
    path('tickets/<int:pk>/self-assign/', SelfAssignTicketView.as_view(), name='ticket-self-assign'),
    path('tickets/<int:pk>/status/', UpdateTicketStatusView.as_view(), name='ticket-status'),
    path('tickets/<int:pk>/resolve/', ResolveTicketView.as_view(), name='ticket-resolve'),
    path('tickets/<int:pk>/rate/', RateTicketView.as_view(), name='ticket-rate'),
    path('tickets/<int:pk>/queue/', QueuePositionView.as_view(), name='ticket-queue'),
    path('comments/', CommentCreateView.as_view(), name='comment-create'),
    path('attachments/', AttachmentUploadView.as_view(), name='attachment-upload'),
    path('stats/technician/', TechnicianStatsView.as_view(), name='technician-stats'),
    path('stats/admin/', AdminStatsView.as_view(), name='admin-stats'),
]