# EventDesk forecast model. Stateless: no database, no keys, no AI calls.
FROM python:3.13.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

RUN groupadd --system --gid 10001 model \
 && useradd --system --uid 10001 --gid model --no-create-home --shell /usr/sbin/nologin model

WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-compile -r requirements.txt

# Only the service code. Data, evaluation tools and tests stay out (see .dockerignore).
COPY app/ ./app/

USER model:model
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["python", "-c", "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=2).status == 200 else 1)"]

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--no-access-log"]
