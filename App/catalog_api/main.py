import os

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'App.settings')

import django

django.setup()

from django.conf import settings
from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles
from home.models import Product

app = FastAPI(title='Store catalog API', version='1.0.0')
app.mount('/media', StaticFiles(directory=str(settings.MEDIA_ROOT), check_dir=False), name='media')


def serialize_product(product):
    photos = []
    for photo in product.photos.all():
        url = photo.image.url if photo.image else photo.image_url
        photos.append({'url': url, 'caption': photo.caption})
    content_blocks = []
    for block in product.content_blocks.all():
        image_url = block.image.url if block.image else block.image_url
        content_blocks.append({
            'type': block.block_type,
            'text': block.text,
            'image_url': image_url,
            'caption': block.caption,
            'alt_text': block.alt_text,
            'order': block.order,
        })
    return {
        'id': product.id,
        'name': product.name,
        'category': product.category,
        'sku': product.sku,
        'badge': product.badge,
        'description': product.description,
        'specifications': product.specifications,
        'price': str(product.price),
        'compare_at_price': str(product.compare_at_price) if product.compare_at_price is not None else None,
        'currency': product.currency,
        'rating': str(product.rating) if product.rating is not None else None,
        'review_count': product.review_count,
        'order_count': product.order_count,
        'installment_note': product.installment_note,
        'delivery_note': product.delivery_note,
        'pickup_note': product.pickup_note,
        'photos': photos,
        'content_blocks': content_blocks,
    }


@app.get('/health')
def health():
    return {'status': 'ok'}


@app.get('/api/products/')
def list_products():
    products = Product.objects.filter(is_active=True).prefetch_related('photos', 'content_blocks')
    return [serialize_product(product) for product in products]


@app.get('/api/products/{product_id}')
def product_detail(product_id: int):
    product = Product.objects.filter(is_active=True, id=product_id).prefetch_related('photos', 'content_blocks').first()
    if product is None:
        raise HTTPException(status_code=404, detail='Product not found')
    return serialize_product(product)