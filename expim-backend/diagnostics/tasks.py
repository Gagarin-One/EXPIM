import httpx
from celery import shared_task
from django.conf import settings


@shared_task(
    name="diagnostics.probe",
    autoretry_for=(httpx.HTTPError,),
    retry_backoff=True,
    max_retries=3,
)
def probe() -> list[str]:
    verified = []
    with httpx.Client(base_url=settings.MARKETPLACE_URL, timeout=3) as client:
        for source in ("ozon", "wb"):
            response = client.get(f"/{source}/status")
            response.raise_for_status()
            if response.json() != {"source": source, "status": "ok"}:
                raise ValueError(f"Unexpected response from {source}")
            verified.append(source)
    return verified
