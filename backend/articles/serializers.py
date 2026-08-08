from rest_framework import serializers
from .models import Article, ArticleFile


class ArticleFileSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleFile
        fields = ['id', 'article', 'name', 'file', 'file_size', 'uploaded_at']
        read_only_fields = ['uploaded_at', 'file_size']


class ArticleSerializer(serializers.ModelSerializer):
    author_name = serializers.CharField(source='author.get_full_name', read_only=True)
    files = ArticleFileSerializer(many=True, read_only=True)
    article_type_display = serializers.CharField(source='get_article_type_display', read_only=True)

    class Meta:
        model = Article
        fields = '__all__'
        read_only_fields = ['author', 'views', 'created_at', 'updated_at']