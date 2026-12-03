from unittest.mock import patch

from django.db import OperationalError
from django.test import TransactionTestCase
from django.urls import reverse
from fastapi.testclient import TestClient
from .models import Product, ProductPhoto
from catalog_api.main import app


class StorefrontTests(TransactionTestCase):
    def setUp(self):
        self.product = Product.objects.create(
            name='Ceramic vase',
            description='Hand-finished stoneware.',
            specifications={'Material': 'Stoneware', 'Capacity': '700 ml'},
            price='48.00',
        )
        ProductPhoto.objects.create(
            product=self.product,
            image_url='https://images.example.test/vase-front.jpg',
            caption='Front view',
        )
        ProductPhoto.objects.create(
            product=self.product,
            image_url='https://images.example.test/vase-side.jpg',
            caption='Side view',
        )

    def test_storefront_displays_products_and_all_photos(self):
        response = self.client.get(reverse('storefront'))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Ceramic vase')
        self.assertContains(response, 'vase-front.jpg')
        self.assertContains(response, 'vase-side.jpg')
        self.assertContains(response, 'localStorage')

    def test_product_detail_displays_description_and_multiple_photos(self):
        response = self.client.get(f'/products/{self.product.pk}/')

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Ceramic vase')
        self.assertContains(response, 'Hand-finished stoneware.')
        self.assertContains(response, '$48.00')
        self.assertContains(response, 'Stoneware')
        self.assertContains(response, '700 ml')
        self.assertContains(response, 'vase-front.jpg')
        self.assertContains(response, 'vase-side.jpg')
        self.assertContains(response, 'data-lightbox')

    def test_inactive_product_detail_returns_not_found(self):
        self.product.is_active = False
        self.product.save()

        response = self.client.get(f'/products/{self.product.pk}/')

        self.assertEqual(response.status_code, 404)

    def test_inactive_products_are_not_shown(self):
        self.product.is_active = False
        self.product.save()

        response = self.client.get(reverse('storefront'))

        self.assertNotContains(response, 'Ceramic vase')

    def test_storefront_returns_200_without_products(self):
        Product.objects.all().delete()

        response = self.client.get(reverse('storefront'))

        self.assertEqual(response.status_code, 200)

    def test_storefront_returns_200_when_database_is_unavailable(self):
        with patch(
            'home.views.Product.objects.filter',
            side_effect=OperationalError('database unavailable'),
        ):
            response = self.client.get(reverse('storefront'))

        self.assertEqual(response.status_code, 200)

    def test_catalog_api_returns_products_with_multiple_photos(self):
        with TestClient(app) as client:
            response = client.get('/api/products/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)
        self.assertEqual(len(response.json()[0]['photos']), 2)
        self.assertEqual(response.json()[0]['specifications']['Material'], 'Stoneware')

    def test_deleting_product_deletes_its_photos(self):
        product_id = self.product.id

        self.product.delete()

        self.assertFalse(ProductPhoto.objects.filter(product_id=product_id).exists())
