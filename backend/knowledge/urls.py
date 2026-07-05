from django.urls import path
from .views import CategoryListCreate, ArticleListCreate, ArticleDetailView, MarkHelpfulView

urlpatterns = [
    path('knowledge/categories/', CategoryListCreate.as_view()),
    path('knowledge/articles/', ArticleListCreate.as_view()),
    path('knowledge/articles/<int:pk>/', ArticleDetailView.as_view()),
    path('knowledge/articles/<int:pk>/helpful/', MarkHelpfulView.as_view()),
]