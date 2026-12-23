from django.urls import include, path
from rest_framework.routers import SimpleRouter

from . import views as finance

router = SimpleRouter()
router.register("finance", finance.Journal, basename="finance")

urlpatterns = [
    path("reports/profit/", finance.Summary.as_view()),
    path("finance/periods/", finance.Periods.as_view()),
    path("finance/accounts/", finance.Accounts.as_view()),
    path("finance/fifo/", finance.Fifo.as_view()),
    path("", include(router.urls)),
]
