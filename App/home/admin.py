from django.contrib import admin
from .models import Product, ProductContentBlock, ProductPhoto

admin.site.site_header = 'Volea Studio'
admin.site.site_title = 'Volea admin'
admin.site.index_title = 'Store management'


class ProductPhotoInline(admin.TabularInline):
    model = ProductPhoto
    extra = 1
    min_num = 1
    validate_min = True
    fields = ('image', 'image_url', 'caption', 'position')


class ProductContentBlockInline(admin.StackedInline):
    model = ProductContentBlock
    extra = 0
    fields = ('block_type', 'text', 'image', 'image_url', 'alt_text', 'caption', 'order')
    ordering = ('order', 'id')
    verbose_name = 'Content block'
    verbose_name_plural = 'Content blocks — use arrows to reorder'

    class Media:
        js = ('home/admin.js',)


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    change_form_template = 'admin/home/product/change_form.html'
    list_display = ('name', 'price', 'is_active', 'content_block_count', 'created_at')
    list_filter = ('is_active',)
    search_fields = ('name', 'description')
    fieldsets = (
        ('Product details', {'fields': ('name', 'category', 'sku', 'badge', 'is_active')}),
        ('Pricing', {'fields': ('price', 'compare_at_price', 'currency', 'installment_note')}),
        ('Ratings and demand', {'fields': ('rating', 'review_count', 'order_count')}),
        ('Description and specifications', {'fields': ('description', 'specifications')}),
        ('Delivery and pickup', {'fields': ('delivery_note', 'pickup_note')}),
    )
    inlines = (ProductPhotoInline, ProductContentBlockInline)

    @admin.display(description='Content blocks')
    def content_block_count(self, product):
        return product.content_blocks.count()
