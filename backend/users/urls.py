from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import (
    RegisterView,
    VerifyEmailView,
    ResendCodeView,
    MeView,
    UpdateProfileView,
    CustomTokenObtainPairView,
    UserListView,
    UserUpdateView,
    TechnicianListView,
    ToggleAvailabilityView,
    UpdateThemeView,
    SendDigestView,
    SecurityInfoView,
    SendSMSCodeView,
    SendPasswordResetSMSView,
)

urlpatterns = [
    path("register/", RegisterView.as_view()),
    path("verify-email/", VerifyEmailView.as_view()),
    path("resend-code/", ResendCodeView.as_view()),
    path("send-sms-code/", SendSMSCodeView.as_view()),
    path("send-sms-reset/", SendPasswordResetSMSView.as_view()),
    path("login/", CustomTokenObtainPairView.as_view()),
    path("token/refresh/", TokenRefreshView.as_view()),
    path("me/", MeView.as_view()),
    path("me/update/", UpdateProfileView.as_view()),
    path("me/availability/", ToggleAvailabilityView.as_view()),
    path("me/theme/", UpdateThemeView.as_view()),
    path("me/digest/", SendDigestView.as_view()),
    path("me/security/", SecurityInfoView.as_view()),
    path("users/", UserListView.as_view()),
    path("users/<int:pk>/", UserUpdateView.as_view()),
    path("technicians/", TechnicianListView.as_view()),
]