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
    return {
        'id': product.id,
        'name': product.name,
        'description': product.description,
        'specifications': product.specifications,
        'price': str(product.price),
        'photos': photos,
    }


@app.get('/health')
def health():
    return {'status': 'ok'}


@app.get('/api/products/')
def list_products():
    products = Product.objects.filter(is_active=True).prefetch_related('photos')
    return [serialize_product(product) for product in products]


@app.get('/api/products/{product_id}')
def product_detail(product_id: int):
    product = Product.objects.filter(is_active=True, id=product_id).prefetch_related('photos').first()
    if product is None:
        raise HTTPException(status_code=404, detail='Product not found')
    return serialize_product(product)