from drf_spectacular.utils import extend_schema
from rest_framework import mixins, viewsets

from access.common import KEY, Capability, once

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
from .serializers import (
    Barcodes,
    Brands,
    Cabinets,
    Categories,
    Listings,
    Products,
    Suppliers,
    Variants,
    Warehouses,
)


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
