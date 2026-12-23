from rest_framework.routers import SimpleRouter

from . import api as stock
from .warehouse import Holds, Layers

router = SimpleRouter()
router.register("purchase-prices", stock.PurchasePrices, basename="purchase-prices")
router.register("receipts", stock.Receipts, basename="receipts")
router.register("sales", stock.Sales, basename="sales")
router.register("returns", stock.Returns, basename="returns")
router.register("inventory", stock.Stocks, basename="inventory")
router.register("inventory/lots", Layers, basename="inventory-lots")
router.register("inventory/holds", Holds, basename="inventory-holds")
router.register("inventory/movements", stock.Moves, basename="inventory-movements")
router.register("inventory/transfers", stock.Transfers, basename="inventory-transfers")
router.register(
    "inventory/reservations", stock.Reserves, basename="inventory-reservations"
)
router.register("inventory/releases", stock.Releases, basename="inventory-releases")
router.register("finance/expenses", stock.Expenses, basename="finance-expenses")
router.register("finance/reversals", stock.Cancellations, basename="finance-reversals")

urlpatterns = router.urls
