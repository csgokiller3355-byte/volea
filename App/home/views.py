import logging

from django.db import DatabaseError
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from .models import Product

logger = logging.getLogger(__name__)


def storefront(request):
    try:
        products = list(Product.objects.filter(is_active=True).prefetch_related('photos'))
    except DatabaseError:
        logger.exception('Unable to load storefront products')
        products = []
    return render(request, 'home/storefront.html', {'products': products})


def product_detail(request, product_id):
    product = get_object_or_404(
        Product.objects.filter(is_active=True).prefetch_related('photos', 'content_blocks'),
        pk=product_id,
    )
    content_blocks = list(product.content_blocks.all())
    return render(request, 'home/product_detail.html', {
        'product': product,
        'photos': list(product.photos.all()),
        'content_blocks': content_blocks,
    })


def health(request):
    return JsonResponse({'status': 'ok'})

