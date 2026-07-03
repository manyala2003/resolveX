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
]

urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
urlpatterns += static('/assets/', document_root=str(settings.BASE_DIR.parent / 'frontend' / 'dist' / 'assets'))
urlpatterns += [re_path(r'^(?!api|admin|media|assets|static).*$', TemplateView.as_view(template_name='index.html'))]