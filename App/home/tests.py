from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import OperationalError
from django.test import TransactionTestCase
from django.urls import reverse
from fastapi.testclient import TestClient
from .models import Product, ProductContentBlock, ProductPhoto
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

    def test_product_detail_uses_marketplace_layout_and_gallery_controls(self):
        response = self.client.get(f'/products/{self.product.pk}/')

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'product-breadcrumbs')
        self.assertContains(response, 'data-gallery-previous')
        self.assertContains(response, 'data-gallery-next')
        self.assertContains(response, 'product-summary')
        self.assertContains(response, 'product-purchase-card')
        self.assertContains(response, 'delivery-card')

    def test_product_detail_displays_optional_marketplace_metadata(self):
        self.product.category = 'Home decor'
        self.product.sku = 'VASE-004'
        self.product.compare_at_price = '60.00'
        self.product.rating = '4.8'
        self.product.review_count = 28
        self.product.order_count = 135
        self.product.installment_note = 'Pay in 4 interest-free installments.'
        self.product.delivery_note = 'Ships in 2–3 business days.'
        self.product.pickup_note = 'Pickup available in studio.'
        self.product.save()

        response = self.client.get(f'/products/{self.product.pk}/')

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Home decor')
        self.assertContains(response, 'VASE-004')
        self.assertContains(response, '$60.00')
        self.assertContains(response, '20% off')
        self.assertContains(response, '4.8 out of 5')
        self.assertContains(response, '28 reviews')
        self.assertContains(response, '135 orders')
        self.assertContains(response, 'Pay in 4 interest-free installments.')
        self.assertContains(response, 'Ships in 2–3 business days.')
        self.assertContains(response, 'Pickup available in studio.')

    def test_product_content_flow_is_after_the_marketplace_showcase(self):
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.TEXT,
            text='Text between the product showcase and image.',
            order=10,
        )
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.IMAGE,
            image_url='https://images.example.test/editorial.jpg',
            order=20,
        )

        response = self.client.get(f'/products/{self.product.pk}/')
        content = response.content.decode()

        self.assertEqual(response.status_code, 200)
        self.assertLess(content.index('product-detail-layout'), content.index('product-content-flow'))
        self.assertLess(content.index('product-content-flow'), content.index('Hand-finished stoneware.'))
        self.assertLess(content.index('Text between the product showcase and image.'), content.index('editorial.jpg'))

    def test_product_detail_renders_content_blocks_in_order_after_legacy_description(self):
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.TEXT,
            text='A paragraph after the heading.',
            order=30,
        )
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.HEADING,
            text='A considered detail',
            order=10,
        )
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.IMAGE,
            image_url='https://images.example.test/detail.jpg',
            alt_text='Handmade details',
            caption='The finishing touch',
            order=20,
        )

        response = self.client.get(f'/products/{self.product.pk}/')
        content = response.content.decode()

        self.assertEqual(response.status_code, 200)
        self.assertLess(content.index('Hand-finished stoneware.'), content.index('A considered detail'))
        self.assertLess(content.index('A considered detail'), content.index('detail.jpg'))
        self.assertLess(content.index('detail.jpg'), content.index('A paragraph after the heading.'))
        self.assertContains(response, 'alt="Handmade details"')
        self.assertContains(response, 'The finishing touch')

    def test_content_blocks_validate_required_content(self):
        with self.assertRaises(ValidationError):
            ProductContentBlock(product=self.product, block_type=ProductContentBlock.HEADING).full_clean()
        with self.assertRaises(ValidationError):
            ProductContentBlock(product=self.product, block_type=ProductContentBlock.IMAGE).full_clean()

    def test_product_admin_loads_block_editor_and_custom_theme(self):
        admin_user = get_user_model().objects.create_superuser(
            username='admin',
            email='admin@example.test',
            password='test-password',
        )
        self.client.force_login(admin_user)

        response = self.client.get(reverse('admin:home_product_change', args=[self.product.pk]))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Volea Studio')
        self.assertContains(response, 'home/admin.css')
        self.assertContains(response, 'home/admin.js')
        self.assertContains(response, 'Content blocks')
        self.assertContains(response, 'product-preview-open')
        self.assertContains(response, 'product-preview-refresh')
        self.assertContains(response, 'home/storefront.css')
        self.assertContains(response, 'data-inline-type="tabular"')
        self.assertContains(response, 'name="photos-0-image_url"')
        self.assertContains(response, 'name="content_blocks-__prefix__-block_type"')
        self.assertContains(response, 'name="category"')
        self.assertContains(response, 'name="compare_at_price"')
        self.assertContains(response, 'name="rating"')

    def test_product_add_form_includes_unsaved_preview(self):
        admin_user = get_user_model().objects.create_superuser(
            username='admin',
            email='admin@example.test',
            password='test-password',
        )
        self.client.force_login(admin_user)

        response = self.client.get(reverse('admin:home_product_add'))

        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'Preview product')
        self.assertContains(response, 'Storefront product preview')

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
        self.product.category = 'Home decor'
        self.product.sku = 'VASE-004'
        self.product.compare_at_price = '60.00'
        self.product.currency = 'EUR'
        self.product.save()
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.TEXT,
            text='Later block',
            order=20,
        )
        ProductContentBlock.objects.create(
            product=self.product,
            block_type=ProductContentBlock.HEADING,
            text='First block',
            order=10,
        )

        with TestClient(app) as client:
            response = client.get('/api/products/')

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.json()), 1)
        self.assertEqual(len(response.json()[0]['photos']), 2)
        self.assertEqual(response.json()[0]['specifications']['Material'], 'Stoneware')
        self.assertEqual(response.json()[0]['category'], 'Home decor')
        self.assertEqual(response.json()[0]['sku'], 'VASE-004')
        self.assertEqual(response.json()[0]['compare_at_price'], '60.00')
        self.assertEqual(response.json()[0]['currency'], 'EUR')
        self.assertEqual([block['text'] for block in response.json()[0]['content_blocks']], ['First block', 'Later block'])

    def test_deleting_product_deletes_its_photos(self):
        product_id = self.product.id

        self.product.delete()

        self.assertFalse(ProductPhoto.objects.filter(product_id=product_id).exists())
        self.assertFalse(ProductContentBlock.objects.filter(product_id=product_id).exists())
