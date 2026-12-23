from drf_spectacular.utils import extend_schema
from rest_framework import mixins, viewsets
from rest_framework import serializers as s

from access.common import KEY, Capability, PublicRelation, once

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


class Directory(mixins.CreateModelMixin, viewsets.ReadOnlyModelViewSet):
    lookup_field = "public_id"
    lookup_value_regex = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
    permission_classes = (Capability,)
    read_perm = "catalog_read"
    write_perm = "catalog_write"
    ordering_fields: tuple[str, ...] = ("created_at",)
    ordering: tuple[str, ...] = ("-created_at",)

    @extend_schema(parameters=[KEY])
    def create(self, request, *args, **kwargs):
        return once(
            request, lambda _: super(Directory, self).create(request, *args, **kwargs)
        )


class ProductAPI(Directory, mixins.UpdateModelMixin):
    serializer_class = Products
    queryset = Product.objects.select_related("brand", "category").prefetch_related(
        "variant_set__listing_set__cabinet"
    )
    search_fields = (
        "name",
        "variant__sku",
        "variant__listing__external_id",
        "brand__name",
    )
    ordering = ("name", "pk")
    filterset_fields = ("variant__listing__cabinet__market", "variant__sku")

    def get_queryset(self):
        return super().get_queryset().distinct()

    ordering_fields = ("name", "created_at")


class VariantAPI(Directory):
    serializer_class = Variants
    queryset = Variant.objects.select_related("product").prefetch_related(
        "listing_set__cabinet"
    )
    search_fields = ("sku", "product__name", "listing__external_id")
    filterset_fields = ("product__public_id",)


class ListingAPI(Directory):
    serializer_class = Listings
    queryset = Listing.objects.select_related("cabinet", "variant")
    search_fields = ("external_id", "variant__sku")
    filterset_fields = ("variant__public_id", "cabinet__public_id")


class WarehouseAPI(Directory):
    serializer_class = Warehouses
    queryset = Warehouse.objects.all()
    filterset_fields = ("kind",)
    search_fields = ("code",)


class CabinetAPI(Directory):
    serializer_class = Cabinets
    queryset = Cabinet.objects.prefetch_related("warehouses")
    search_fields = ("market", "code")
    write_perm = "sync"

    def get_permissions(self):
        if self.request.user.has_perm("access.sync"):
            self.read_perm = "sync"
        return super().get_permissions()


class BrandAPI(Directory):
    serializer_class = Brands
    queryset = Brand.objects.all()
    search_fields = ("name",)


class CategoryAPI(Directory):
    serializer_class = Categories
    queryset = Category.objects.select_related("parent")
    search_fields = ("name",)


class BarcodeAPI(Directory):
    serializer_class = Barcodes
    queryset = Barcode.objects.select_related("variant")
    search_fields = ("code",)


class SupplierAPI(Directory):
    serializer_class = Suppliers
    queryset = Supplier.objects.all()
    read_perm = write_perm = "purchases"
    search_fields = ("name",)
