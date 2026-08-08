from django.shortcuts import render

# Create your views here.
from rest_framework import generics, permissions
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Article, ArticleFile
from .serializers import ArticleSerializer, ArticleFileSerializer
from audit.models import AuditLog


class ArticleListCreateView(generics.ListCreateAPIView):
    serializer_class = ArticleSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = Article.objects.filter(is_published=True)
        article_type = self.request.query_params.get('type')
        search = self.request.query_params.get('search')
        if article_type:
            qs = qs.filter(article_type=article_type)
        if search:
            qs = qs.filter(title__icontains=search) | qs.filter(content__icontains=search)
        return qs

    def perform_create(self, serializer):
        article = serializer.save(author=self.request.user)
        AuditLog.objects.create(
            user=self.request.user,
            action=f'Published article: {article.title}',
        )


class ArticleDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = ArticleSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = Article.objects.all()

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.views += 1
        instance.save(update_fields=['views'])
        return Response(ArticleSerializer(instance).data)


class ArticleFileUploadView(generics.CreateAPIView):
    serializer_class = ArticleFileSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [MultiPartParser, FormParser]

    def perform_create(self, serializer):
        serializer.save()


class ArticleFileDeleteView(generics.DestroyAPIView):
    serializer_class = ArticleFileSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = ArticleFile.objects.all()