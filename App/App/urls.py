"""
URL configuration for App project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from urllib.parse import urlsplit

from django.contrib import admin
from django.conf import settings
from django.conf.urls.static import static
from django.urls import path
from home import views

urlpatterns = [
    path('', views.storefront, name='storefront'),
    path('products/<int:product_id>/', views.product_detail, name='product_detail'),
    path('health/', views.health, name='health'),
    path('admin/', admin.site.urls),
]

media_url_path = urlsplit(settings.MEDIA_URL).path
if media_url_path.startswith('/'):
    urlpatterns += static(media_url_path, document_root=settings.MEDIA_ROOT)
