# Volea Store

A small Django storefront and product admin backed by SQLite, with a FastAPI catalog API. Product photos can be uploaded or entered as image URLs; multiple photos are supported for each product.

## Run with Docker

Install Docker Desktop, then from the repository root run:

```powershell
docker compose up --build
```

Open the storefront at <http://localhost:8000>, Django admin at <http://localhost:8000/admin/>, and the catalog API docs at <http://localhost:8001/docs>. The API list endpoint is <http://localhost:8001/api/products/>. SQLite data and uploaded media persist in the `store_data` Docker volume.

Create the first admin user in another terminal:

```powershell
docker compose exec web python manage.py createsuperuser
```

In admin, create a product and add one or more inline photos. For each photo, provide an uploaded image or an image URL. Deleting a product also deletes its photo records. The storefront only displays active products.

Stop the containers with `Ctrl+C`; run `docker compose down` to stop and remove them. Product data remains in the volume. To intentionally remove saved products and uploads as well, use `docker compose down --volumes`.

Set `DJANGO_SECRET_KEY` in the environment before deploying beyond local development.

## Deploy to Render

For a native Python deployment, create a Render **Web Service** with the repository root as its Root Directory and attach a Render PostgreSQL database. Enter these commands exactly:

**Build Command**

```sh
pip install -r requirements.txt && python App/manage.py collectstatic --noinput
```

**Start Command**

```sh
gunicorn --chdir App App.wsgi:application --bind 0.0.0.0:$PORT --workers ${WEB_CONCURRENCY:-1}
```

Run migrations separately from the web server startup, using Render's **Pre-Deploy Command**:

```sh
python App/manage.py migrate --noinput
```

If Pre-Deploy Commands aren't available for the service, run that migration command from the Render Shell before deploying schema changes. The `--chdir App` option is important: it makes the existing `App.settings` import path resolve from this repository layout. The container uses its own `/app` working directory and starts the equivalent `App.wsgi:application` entrypoint. Do not use `App.App.wsgi:application` from the repository root; this layout requires the Django app directory on the import path.

Set these Render environment variables for the Django service:

| Key | Value |
| --- | --- |
| `DJANGO_SECRET_KEY` | Generate a unique secret in Render; never use the local fallback in production. |
| `DJANGO_DEBUG` | `False` |
| `DATABASE_URL` | The linked Render PostgreSQL database's **Internal Database URL**. |
| `DJANGO_ALLOWED_HOSTS` | `.onrender.com` (add any custom domain hostname, comma-separated). |
| `DJANGO_CSRF_TRUSTED_ORIGINS` | `https://*.onrender.com` (add each custom domain as an `https://` origin). |
| `MEDIA_ROOT` | `/var/data/media` when a persistent disk is mounted at `/var/data`; otherwise leave unset for the default local path. |
| `MEDIA_URL` | `https://<your-django-service>.onrender.com/media/` when using a persistent disk and the separate API service. |

Render supplies `RENDER_EXTERNAL_HOSTNAME`; the settings add it automatically to allowed hosts and trusted origins. `localhost`, `127.0.0.1`, and `testserver` are also included for local and test use. Static files are collected into `App/staticfiles` during the build and served by WhiteNoise. For durable uploaded photos, attach a persistent disk to the Django service at `/var/data`; Django serves that configured media URL. The disk is service-local, so keep `MEDIA_URL` pointed at the Django service when the catalog API is deployed separately.

To deploy FastAPI as a second Render **Web Service**, use the same repository and environment values for `DJANGO_SECRET_KEY`, `DJANGO_DEBUG`, `DATABASE_URL`, and `MEDIA_URL`. Use this **Build Command**:

```sh
pip install -r requirements.txt
```

Use this **Start Command**:

```sh
uvicorn --app-dir App catalog_api.main:app --host 0.0.0.0 --port $PORT --workers 1
```

Deploy the Django service first so it applies migrations. The API is then available at `/docs` and `/api/products/` on its Render hostname; product photo URLs use the Django service's `MEDIA_URL`.

For Render's Docker runtime, leave the Render Build Command and Start Command overrides empty: the `Dockerfile` installs dependencies and collects static files at build time, then directly execs Gunicorn on `$PORT` with `${WEB_CONCURRENCY:-1}` workers. Set the Docker service's Pre-Deploy Command to `python manage.py migrate --noinput` when available, or run it from the Render Shell before deploying schema changes. The container start command deliberately does not wait on or modify the database. Deploy a second Docker Web Service for FastAPI only if needed, overriding its Start Command to `uvicorn catalog_api.main:app --host 0.0.0.0 --port $PORT --workers 1`; the image's `/app` working directory is already correct for that import. `docker-compose.yml` remains the local two-container setup; Render does not run Compose as one service.

## Run locally

Use Python 3.12 or newer. From the repository root:

```powershell
py -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Set-Location App
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

In a second terminal, from `App`, start the catalog API:

```powershell
..\.venv\Scripts\python.exe -m uvicorn catalog_api.main:app --host 127.0.0.1 --port 8001
```

Open the same storefront and API URLs listed above. In local development, Django serves uploaded media; the FastAPI process provides `/media/` as well.

## Verify

From `App`, run:

```powershell
..\.venv\Scripts\python.exe manage.py test home
..\.venv\Scripts\python.exe manage.py check
..\.venv\Scripts\python.exe manage.py makemigrations --check --dry-run
```

The tests cover storefront and product-detail rendering, structured specifications, inactive-product filtering, multi-photo API serialization, and photo-record cleanup when a product is deleted. In admin, enter specifications as a JSON object and add multiple photos; on the storefront, open the product detail, select photos, and test the fullscreen viewer with its buttons, Left/Right arrows, Close button, backdrop, and Escape key. Switch themes on the detail page and reload to confirm the selection persists.