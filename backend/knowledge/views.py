from rest_framework import generics, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import KnowledgeCategory, KnowledgeArticle
from .serializers import KnowledgeCategorySerializer, KnowledgeArticleSerializer


class CategoryListCreate(generics.ListCreateAPIView):
    serializer_class = KnowledgeCategorySerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = KnowledgeCategory.objects.all()


class ArticleListCreate(generics.ListCreateAPIView):
    serializer_class = KnowledgeArticleSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        qs = KnowledgeArticle.objects.filter(is_published=True)
        search = self.request.query_params.get('search')
        category = self.request.query_params.get('category')
        if search:
            qs = qs.filter(title__icontains=search) | qs.filter(content__icontains=search) | qs.filter(tags__icontains=search)
        if category:
            qs = qs.filter(category_id=category)
        return qs

    def perform_create(self, serializer):
        serializer.save(author=self.request.user)


class ArticleDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = KnowledgeArticleSerializer
    permission_classes = [permissions.IsAuthenticated]
    queryset = KnowledgeArticle.objects.all()

    def retrieve(self, request, *args, **kwargs):
        instance = self.get_object()
        instance.views += 1
        instance.save()
        return Response(KnowledgeArticleSerializer(instance).data)


class MarkHelpfulView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            article = KnowledgeArticle.objects.get(pk=pk)
            article.helpful_count += 1
            article.save()
            return Response({'helpful_count': article.helpful_count})
        except KnowledgeArticle.DoesNotExist:
            return Response({'error': 'Not found.'}, status=404)