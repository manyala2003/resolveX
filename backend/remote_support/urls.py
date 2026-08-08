from django.urls import path
from .views import (
    RequestSessionView, ActiveSessionsView, SessionDetailView,
    AcceptSessionView, DeclineSessionView, EndSessionView,
    UploadRecordingView, SessionHistoryView,
)

urlpatterns = [
    path('remote/request/', RequestSessionView.as_view()),
    path('remote/sessions/', ActiveSessionsView.as_view()),
    path('remote/sessions/history/', SessionHistoryView.as_view()),
    path('remote/sessions/<str:session_id>/', SessionDetailView.as_view()),
    path('remote/sessions/<str:session_id>/accept/', AcceptSessionView.as_view()),
    path('remote/sessions/<str:session_id>/decline/', DeclineSessionView.as_view()),
    path('remote/sessions/<str:session_id>/end/', EndSessionView.as_view()),
    path('remote/sessions/<str:session_id>/recording/', UploadRecordingView.as_view()),
]