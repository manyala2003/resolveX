from django.db import models
from users.models import User


class KnowledgeCategory(models.Model):
    name = models.CharField(max_length=100)
    icon = models.CharField(max_length=10, default='📄')
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class KnowledgeArticle(models.Model):
    title = models.CharField(max_length=200)
    content = models.TextField()
    category = models.ForeignKey(
        KnowledgeCategory,
        on_delete=models.SET_NULL,
        null=True,
        related_name='articles'
    )
    tags = models.CharField(max_length=500, blank=True)
    author = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name='knowledge_articles'
    )
    views = models.IntegerField(default=0)
    helpful_count = models.IntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-helpful_count', '-views']

    def __str__(self):
        return self.title
