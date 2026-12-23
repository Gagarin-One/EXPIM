FROM python:3.14-slim-bookworm AS build
WORKDIR /app
RUN pip install --no-cache-dir uv==0.14.0
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev --no-install-project --no-cache

FROM python:3.14-slim-bookworm
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PATH="/app/.venv/bin:$PATH"
RUN useradd --create-home expim && install -d -o expim -g expim /app/staticfiles
COPY --from=build /app/.venv .venv
COPY . .
USER expim
CMD ["gunicorn","config.wsgi:application","--bind","0.0.0.0:8000","--workers","2","--access-logfile","-"]
