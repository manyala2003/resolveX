from django.urls import path
from .views import DepartmentListCreate, DepartmentDetail

urlpatterns = [
    path('departments/', DepartmentListCreate.as_view(), name='departments'),
    path('departments/<int:pk>/', DepartmentDetail.as_view(), name='department-detail'),
]