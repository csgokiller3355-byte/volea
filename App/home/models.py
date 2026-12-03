from django.db import models
from django.core.exceptions import ValidationError
from django.core.validators import MaxValueValidator, MinValueValidator, URLValidator


class Product(models.Model):
    CURRENCY_CHOICES = [
        ('USD', 'US dollar'),
        ('CAD', 'Canadian dollar'),
        ('AUD', 'Australian dollar'),
        ('NZD', 'New Zealand dollar'),
        ('EUR', 'Euro'),
        ('GBP', 'British pound'),
        ('JPY', 'Japanese yen'),
    ]
    CURRENCY_SYMBOLS = {
        'USD': '$', 'CAD': 'CA$', 'AUD': 'A$', 'NZD': 'NZ$',
        'EUR': '€', 'GBP': '£', 'JPY': '¥',
    }

    name = models.CharField(max_length=160)
    category = models.CharField(max_length=120, blank=True)
    sku = models.CharField(max_length=80, blank=True)
    badge = models.CharField(max_length=80, blank=True)
    description = models.TextField(blank=True)
    specifications = models.JSONField(default=dict, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    compare_at_price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        blank=True,
        null=True,
        validators=[MinValueValidator(0)],
    )
    currency = models.CharField(max_length=3, choices=CURRENCY_CHOICES, default='USD')
    rating = models.DecimalField(
        max_digits=2,
        decimal_places=1,
        blank=True,
        null=True,
        validators=[MinValueValidator(0), MaxValueValidator(5)],
    )
    review_count = models.PositiveIntegerField(blank=True, null=True)
    order_count = models.PositiveIntegerField(blank=True, null=True)
    installment_note = models.CharField(max_length=160, blank=True)
    delivery_note = models.CharField(max_length=255, blank=True)
    pickup_note = models.CharField(max_length=255, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', 'name']

    def __str__(self):
        return self.name

    def format_price(self, price):
        amount = f'{price:,.2f}'
        symbol = self.CURRENCY_SYMBOLS.get(self.currency)
        return f'{symbol}{amount}' if symbol else f'{self.currency} {amount}'

    @property
    def formatted_price(self):
        return self.format_price(self.price)

    @property
    def formatted_compare_at_price(self):
        if self.compare_at_price is None:
            return ''
        return self.format_price(self.compare_at_price)

    @property
    def discount_percentage(self):
        if self.compare_at_price and self.compare_at_price > self.price:
            return round((self.compare_at_price - self.price) * 100 / self.compare_at_price)
        return 0

    def clean(self):
        super().clean()
        if self.compare_at_price is not None and self.compare_at_price <= self.price:
            raise ValidationError({'compare_at_price': 'The original price must be greater than the current price.'})


class ProductPhoto(models.Model):
    product = models.ForeignKey(Product, related_name='photos', on_delete=models.CASCADE)
    image = models.ImageField(upload_to='product_photos/', blank=True)
    image_url = models.URLField(max_length=1000, blank=True, validators=[URLValidator()])
    caption = models.CharField(max_length=160, blank=True)
    position = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['position', 'id']

    def clean(self):
        super().clean()
        if not self.image and not self.image_url:
            raise ValidationError({'image_url': 'Add an uploaded image or an image URL.'})

    def __str__(self):
        return self.caption or f'Photo for {self.product}'


class ProductContentBlock(models.Model):
    HEADING = 'heading'
    SUBHEADING = 'subheading'
    TEXT = 'text'
    IMAGE = 'image'
    BLOCK_TYPES = [
        (HEADING, 'Heading'),
        (SUBHEADING, 'Subheading'),
        (TEXT, 'Text / paragraph'),
        (IMAGE, 'Image'),
    ]

    product = models.ForeignKey(Product, related_name='content_blocks', on_delete=models.CASCADE)
    block_type = models.CharField(max_length=16, choices=BLOCK_TYPES)
    text = models.TextField(blank=True)
    image = models.ImageField(upload_to='product_content/', blank=True)
    image_url = models.URLField(max_length=1000, blank=True, validators=[URLValidator()])
    caption = models.CharField(max_length=160, blank=True)
    alt_text = models.CharField(max_length=255, blank=True)
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ['order', 'id']

    def clean(self):
        super().clean()
        if self.block_type in {self.HEADING, self.SUBHEADING, self.TEXT} and not self.text.strip():
            raise ValidationError({'text': 'Add text for this content block.'})
        if self.block_type == self.IMAGE and not (self.image or self.image_url):
            raise ValidationError({'image_url': 'Add an uploaded image or an image URL.'})

    def __str__(self):
        if self.block_type == self.IMAGE:
            return self.caption or f'Image for {self.product}'
        return self.text[:60] or f'{self.get_block_type_display()} for {self.product}'
