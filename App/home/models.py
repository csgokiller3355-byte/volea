from django.db import models
from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator, URLValidator


class Product(models.Model):
    name = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    specifications = models.JSONField(default=dict, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, validators=[MinValueValidator(0)])
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', 'name']

    def __str__(self):
        return self.name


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
