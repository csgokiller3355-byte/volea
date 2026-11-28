from django.contrib import admin
from .models import Product, ProductPhoto


class ProductPhotoInline(admin.TabularInline):
    model = ProductPhoto
    extra = 1
    min_num = 1
    validate_min = True
    fields = ('image', 'image_url', 'caption', 'position')


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ('name', 'price', 'is_active', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'description')
    fields = ('name', 'description', 'specifications', 'price', 'is_active')
    inlines = (ProductPhotoInline,)
