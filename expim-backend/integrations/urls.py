from django.urls import path

from .api import Runs

urlpatterns = [
    path("integrations/", Runs.as_view()),
]
