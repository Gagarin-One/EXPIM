from django.conf import settings
from django.urls import path

from . import auth, people

urlpatterns = [
    path("auth/csrf/", auth.Csrf.as_view()),
    path("auth/login/", auth.SignIn.as_view()),
    path("auth/logout/", auth.SignOut.as_view()),
    path("auth/me/", auth.Me.as_view()),
    path("auth/password/", auth.Password.as_view()),
    path("auth/sessions/", auth.Sessions.as_view()),
    path("auth/sessions/<uuid:public_id>/", auth.Revoke.as_view()),
    path("users/", people.People.as_view()),
    path("users/<uuid:public_id>/", people.Edit.as_view()),
    path("audit/", people.Events.as_view()),
]
if settings.EXPIM_DEMO:
    urlpatterns.append(path("auth/demo/", auth.DemoSignIn.as_view()))
