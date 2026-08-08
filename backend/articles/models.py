from django.db import models
from users.models import User


class Article(models.Model):
    TYPES = [
        ('update', 'System Update'),
        ('maintenance', 'Maintenance Notice'),
        ('security', 'Security Advisory'),
        ('feature', 'New Feature'),
        ('general', 'General Announcement'),
    ]

    title = models.CharField(max_length=200)
    summary = models.CharField(max_length=400, blank=True)
    content = models.TextField()
    article_type = models.CharField(max_length=20, choices=TYPES, default='general')
    is_published = models.BooleanField(default=True)
    is_pinned = models.BooleanField(default=False)
    author = models.ForeignKey(User, on_delete=models.SET_NULL, null=True, related_name='articles')
    views = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-is_pinned', '-created_at']

    def __str__(self):
        return self.title


class ArticleFile(models.Model):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name='files')
    name = models.CharField(max_length=200)
    file = models.FileField(upload_to='article_files/')
    file_size = models.IntegerField(default=0)
    uploaded_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.file:
            try:
                self.file_size = self.file.size
            except Exception:
                pass
        super().save(*args, **kwargs)

    def __str__(self):
        return self.name