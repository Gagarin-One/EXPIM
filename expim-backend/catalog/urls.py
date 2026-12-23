from rest_framework.routers import SimpleRouter

from . import api as catalog

router = SimpleRouter()
router.register("products", catalog.ProductAPI, basename="products")
router.register("variants", catalog.VariantAPI, basename="variants")
router.register("listings", catalog.ListingAPI, basename="listings")
router.register("brands", catalog.BrandAPI, basename="brands")
router.register("categories", catalog.CategoryAPI, basename="categories")
router.register("barcodes", catalog.BarcodeAPI, basename="barcodes")
router.register("suppliers", catalog.SupplierAPI, basename="suppliers")
router.register("warehouses", catalog.WarehouseAPI, basename="warehouses")
router.register("cabinets", catalog.CabinetAPI, basename="cabinets")

urlpatterns = router.urls
