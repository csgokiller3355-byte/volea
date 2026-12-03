FROM python:3.13-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=False

WORKDIR /app

COPY requirements.txt /app/requirements.txt
RUN pip install --no-cache-dir -r /app/requirements.txt

COPY App/ /app/
RUN DJANGO_SECRET_KEY=static-build-only-key python manage.py collectstatic --noinput
RUN adduser --disabled-password --gecos '' app \
    && mkdir -p /data \
    && chown -R app:app /app /data

USER app
EXPOSE 8000 8001
CMD ["sh", "-c", "echo Starting Gunicorn on 0.0.0.0:${PORT:-8000} with workers=${WEB_CONCURRENCY:-1}; exec gunicorn App.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers ${WEB_CONCURRENCY:-1} --timeout 30 --capture-output --enable-stdio-inheritance --log-level info --access-logfile - --error-logfile -"]