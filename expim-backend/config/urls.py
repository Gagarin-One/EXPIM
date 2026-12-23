from django.contrib import admin
from django.urls import URLPattern, URLResolver, include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

api: list[URLPattern | URLResolver] = [
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema")),
    path("", include("diagnostics.urls")),
    path("", include("access.urls")),
    path("", include("catalog.urls")),
    path("", include("inventory.urls")),
    path("", include("finance.urls")),
    path("", include("integrations.urls")),
]
urlpatterns = [path("admin/", admin.site.urls), path("api/v1/", include(api))]
