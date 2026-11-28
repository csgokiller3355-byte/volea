FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY App/ /app/
RUN adduser --disabled-password --gecos '' app \
    && mkdir -p /data \
    && chown -R app:app /app /data

USER app
EXPOSE 8000 8001