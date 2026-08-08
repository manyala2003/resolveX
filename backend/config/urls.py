from django.contrib import admin
from django.urls import path, include, re_path
from django.conf import settings
from django.conf.urls.static import static
from django.views.generic import TemplateView

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/auth/', include('users.urls')),
    path('api/', include('departments.urls')),
    path('api/', include('tickets.urls')),
    path('api/', include('audit.urls')),
    path('api/', include('knowledge.urls')),
    path('api/', include('articles.urls')),
    path('api/', include('remote_support.urls')),
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
urlpatterns += [re_path(r'^(?!api|admin|media).*$', TemplateView.as_view(template_name='index.html'))]