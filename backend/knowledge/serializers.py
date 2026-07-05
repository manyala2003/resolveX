from rest_framework import serializers
from .models import KnowledgeCategory, KnowledgeArticle


class KnowledgeCategorySerializer(serializers.ModelSerializer):
    article_count = serializers.SerializerMethodField()

    class Meta:
        model = KnowledgeCategory
        fields = '__all__'

    def get_article_count(self, obj):
        return obj.articles.filter(is_published=True).count()


class KnowledgeArticleSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source='category.name', read_only=True)
    author_name = serializers.CharField(source='author.get_full_name', read_only=True)

    class Meta:
        model = KnowledgeArticle
        fields = '__all__'
        read_only_fields = ['author', 'views', 'helpful_count']