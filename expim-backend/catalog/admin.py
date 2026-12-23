from django.contrib import admin

from .models import (
    Attribute,
    AttributeValue,
    Barcode,
    Brand,
    Cabinet,
    Category,
    Listing,
    Product,
    Supplier,
    Variant,
    Warehouse,
)

admin.site.register(
    [
        Attribute,
        AttributeValue,
        Barcode,
        Brand,
        Cabinet,
        Category,
        Listing,
        Product,
        Supplier,
        Variant,
        Warehouse,
    ]
)
