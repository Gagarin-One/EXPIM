import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.environ["DJANGO_SECRET_KEY"]
DEBUG = False
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "api"]
INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "rest_framework",
    "drf_spectacular",
    "diagnostics",
    "catalog",
    "inventory",
    "finance",
    "integrations",
]
MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]
ROOT_URLCONF = "config.urls"
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "expim",
        "USER": "expim",
        "PASSWORD": os.environ["POSTGRES_PASSWORD"],
        "HOST": os.getenv("POSTGRES_HOST", "localhost"),
        "PORT": os.getenv("POSTGRES_PORT", "5432"),
        "OPTIONS": {"connect_timeout": 2},
    }
}
TIME_ZONE = "UTC"
USE_TZ = True
REST_FRAMEWORK: dict[str, object] = {
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_AUTHENTICATION_CLASSES": [],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
}
SPECTACULAR_SETTINGS: dict[str, object] = {"TITLE": "EXPIM", "VERSION": "1.0.0"}
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", "redis://localhost:6379/0")
CELERY_RESULT_BACKEND = CELERY_BROKER_URL.rsplit("/", 1)[0] + "/1"
CELERY_RESULT_EXPIRES = 300
CELERY_BEAT_SCHEDULE = {
    "check-stock": {
        "task": "integrations.reconcile",
        "schedule": 60.0,
        "options": {"queue": "maintenance", "expires": 55},
    },
    "probe-sources": {
        "task": "diagnostics.probe",
        "schedule": 60.0,
        "options": {"queue": "maintenance", "expires": 55},
    },
}
MARKETPLACE_URL = os.getenv("MARKETPLACE_URL", "http://localhost:8080")
EXPIM_DEMO = os.getenv("EXPIM_DEMO") == "1"

INSTALLED_APPS += [
    "django.contrib.admin",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
]
MIDDLEWARE.insert(1, "django.contrib.sessions.middleware.SessionMiddleware")
MIDDLEWARE.extend(
    [
        "django.contrib.auth.middleware.AuthenticationMiddleware",
        "django.contrib.messages.middleware.MessageMiddleware",
    ]
)
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ]
        },
    }
]
STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
LANGUAGE_CODE = "ru"

INSTALLED_APPS += ["access", "axes", "django_filters", "drf_spectacular_sidecar"]
REST_FRAMEWORK.update(
    DEFAULT_AUTHENTICATION_CLASSES=[
        "rest_framework.authentication.SessionAuthentication"
    ],
    DEFAULT_FILTER_BACKENDS=[
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    DEFAULT_PAGINATION_CLASS="access.pagination.Pages",
    EXCEPTION_HANDLER="access.common.errors",
    DEFAULT_PARSER_CLASSES=["rest_framework.parsers.JSONParser"],
    COERCE_DECIMAL_TO_STRING=True,
)
SPECTACULAR_SETTINGS.update(
    SWAGGER_UI_DIST="SIDECAR",
    SWAGGER_UI_FAVICON_HREF="SIDECAR",
    COMPONENT_SPLIT_REQUEST=True,
)
AUTHENTICATION_BACKENDS = [
    "axes.backends.AxesStandaloneBackend",
    "django.contrib.auth.backends.ModelBackend",
]
MIDDLEWARE.extend(["access.middleware.ApiAudit", "axes.middleware.AxesMiddleware"])
AXES_FAILURE_LIMIT = 5
AXES_COOLOFF_TIME = 0.25
AXES_LOCKOUT_PARAMETERS = ["username", ["username", "ip_address"]]
AXES_LOCKOUT_CALLABLE = "access.middleware.locked"
AXES_RESET_ON_SUCCESS = True
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in (
        "UserAttributeSimilarityValidator",
        "MinimumLengthValidator",
        "CommonPasswordValidator",
        "NumericPasswordValidator",
    )
]
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = 8 * 3600
SESSION_COOKIE_SECURE = not EXPIM_DEMO
CSRF_COOKIE_SECURE = not EXPIM_DEMO
CSRF_COOKIE_SAMESITE = "Lax"
CSRF_FAILURE_VIEW = "access.middleware.csrf_failure"
SPECTACULAR_SETTINGS["ENUM_NAME_OVERRIDES"] = {
    "DemoRole": "access.roles.DEMO",
    "StaffRole": ["owner", "admin", "finance", "manager", "warehouse"],
}
