from django.urls import path
from .views import (
    ArticleListCreateView, ArticleDetailView,
    ArticleFileUploadView, ArticleFileDeleteView,
)

urlpatterns = [
    path('articles/', ArticleListCreateView.as_view()),
    path('articles/<int:pk>/', ArticleDetailView.as_view()),
    path('articles/files/', ArticleFileUploadView.as_view()),
    path('articles/files/<int:pk>/', ArticleFileDeleteView.as_view()),
]