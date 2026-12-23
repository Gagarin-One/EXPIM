from django.conf import settings
from django.contrib.auth import logout
from django.http import JsonResponse
from django.utils.cache import add_never_cache_headers

from .models import Audit, Profile


def locked(request, *args, **kwargs):
    return JsonResponse(
        {
            "error": {
                "code": "locked",
                "detail": "Слишком много попыток. Повторите через 15 минут.",
            }
        },
        status=429,
    )


def csrf_failure(request, reason=""):
    return JsonResponse(
        {"error": {"code": "csrf", "detail": "Обновите страницу и повторите запрос."}},
        status=403,
    )


class ApiAudit:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        if (
            request.user.is_authenticated
            and not settings.EXPIM_DEMO
            and Profile.objects.filter(
                user=request.user, demo_role__isnull=False
            ).exists()
        ):
            logout(request)
        before = request.user.get_username()
        response = self.get_response(request)
        if request.path.startswith("/api/"):
            add_never_cache_headers(response)
            if request.method not in (
                "GET",
                "OPTIONS",
                "HEAD",
            ) or response.status_code in (401, 403, 429):
                match = request.resolver_match
                if match:
                    Audit.objects.create(
                        actor=before or request.user.get_username() or "anonymous",
                        action=f"{request.method} {match.route}"[:160],
                        status=response.status_code,
                        target=str(match.kwargs.get("public_id", ""))[:150],
                    )
        return response
