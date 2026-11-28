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
```

The tests cover storefront and product-detail rendering, structured specifications, inactive-product filtering, multi-photo API serialization, and photo-record cleanup when a product is deleted. In admin, enter specifications as a JSON object and add multiple photos; on the storefront, open the product detail, select photos, and test the fullscreen viewer with its buttons, Left/Right arrows, Close button, backdrop, and Escape key. Switch themes on the detail page and reload to confirm the selection persists.