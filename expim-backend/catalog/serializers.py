from rest_framework import serializers as s

from access.common import PublicRelation

from .models import (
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


class Channel(s.ModelSerializer):
    market = s.CharField(source="cabinet.market")

    class Meta:
        model = Listing
        fields = ("market", "external_id", "id_type")


class Article(s.ModelSerializer):
    listings = Channel(source="listing_set", many=True, read_only=True)

    class Meta:
        model = Variant
        fields = ("sku", "listings")


class Products(s.ModelSerializer):
    articles = Article(source="variant_set", many=True, read_only=True)
    brand_name = s.CharField(source="brand.name", read_only=True, allow_null=True)
    category_name = s.CharField(source="category.name", read_only=True, allow_null=True)
    brand = PublicRelation(Brand, required=False, allow_null=True)
    category = PublicRelation(Category, required=False, allow_null=True)

    class Meta:
        model = Product
        fields = (
            "public_id",
            "name",
            "brand",
            "category",
            "brand_name",
            "category_name",
            "articles",
        )


class Variants(Article):
    product_name = s.CharField(source="product.name", read_only=True)
    product = PublicRelation(Product)

    class Meta:
        model = Variant
        fields = ("public_id", "product_name", "sku", "product", "listings")


class Listings(s.ModelSerializer):
    cabinet = PublicRelation(Cabinet)
    variant = PublicRelation(Variant)

    class Meta:
        model = Listing
        fields = ("public_id", "cabinet", "variant", "external_id", "id_type")


class Barcodes(s.ModelSerializer):
    variant = PublicRelation(Variant)

    class Meta:
        model = Barcode
        fields = ("public_id", "variant", "code")


class Warehouses(s.ModelSerializer):
    class Meta:
        model = Warehouse
        fields = ("public_id", "code", "kind")


class Cabinets(s.ModelSerializer):
    warehouses = PublicRelation(Warehouse, many=True)

    class Meta:
        model = Cabinet
        fields = ("public_id", "market", "code", "warehouses")


class Brands(s.ModelSerializer):
    class Meta:
        model = Brand
        fields = ("public_id", "name")


class Categories(s.ModelSerializer):
    parent_id = PublicRelation(
        Category, source="parent", required=False, allow_null=True
    )

    class Meta:
        model = Category
        fields = ("public_id", "name", "parent_id")


class Suppliers(s.ModelSerializer):
    class Meta:
        model = Supplier
        fields = ("public_id", "name")
