# Tienda UCN

Aplicación para consultar y vender productos oficiales de la Universidad Católica del Norte. Incluye catálogo, reservas, compras, control de inventario, gestión de vendedores y usuarios, documentos TAC y análisis predictivo.

## Componentes y funcionalidades

- `frontend`: React, TypeScript y Vite; incluye paginación en servidor, formato CLP, metadatos SEO y navegación compatible con despliegues bajo una subruta.
- `backend`: API NestJS para autenticación, productos, ventas, reservas, usuarios y administración.
- `analitica`: servicio FastAPI para indicadores y pronósticos de venta.
- `postgres`: base de datos PostgreSQL.
- `minio`: almacenamiento privado de imágenes de productos.
- `nginx`: punto de entrada para frontend, API y analítica.

Compose conserva las imágenes heredadas en el volumen persistente `product_images`, que Nginx sirve para rutas antiguas `/productos/...`. `product-images-init` agrega los archivos iniciales sin sobrescribir los existentes. Las imágenes nuevas se almacenan en MinIO y se entregan mediante la API; el bucket no se publica directamente.

## Configuración

Para desarrollo local, copia `.env.example` a `.env` y reemplaza los valores de ejemplo. En PowerShell:

```powershell
Copy-Item .env.example .env
```

En Linux o macOS:

```bash
cp .env.example .env
```

| Variable | Uso |
| --- | --- |
| `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Base de datos y cuenta administrativa; esta cuenta se reserva para inicialización y migraciones. |
| `APP_DB_USER`, `APP_DB_PASSWORD` | Cuenta de mínimo privilegio usada por el backend. Debe ser distinta de `DB_USER`. |
| `ANALYTICS_DB_USER`, `ANALYTICS_DB_PASSWORD` | Cuenta de solo lectura para el servicio analítico. |
| `JWT_SECRET` | Secreto para sesiones y comunicación autenticada con analítica. |
| `CORS_ORIGIN`, `FRONTEND_URL` | Orígenes permitidos y URL pública del frontend. En producción deben usar HTTPS. |
| `ADMIN_EMAILS` | Lista de correos que pueden recibir rol de administrador mediante Google OAuth con correo verificado. |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Credenciales opcionales de Google OAuth. |
| `MINIO_ENDPOINT`, `MINIO_BUCKET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` | Endpoint, bucket y credenciales del almacenamiento de imágenes. |
| `FILE_ENCRYPTION_KEY` | Clave hexadecimal de 64 caracteres para cifrar documentos TAC. |
| `extensiones_permitidas`, `max_size` | Tipos y tamaño máximo en MB para archivos subidos. |

Los valores de `.env.example` son solo de muestra. Sustitúyelos antes de usar la aplicación y nunca subas `.env`, `.secrets/` ni credenciales al repositorio. La clave de cifrado debe ser estable: perderla impide descifrar documentos TAC ya guardados.

## Base de datos y permisos

En una base nueva, PostgreSQL inicializa `docs/DB.sql` y `docs/catalogo.sql`. El healthcheck comprueba que PostgreSQL acepte conexiones TCP antes de iniciar `db-migrations`, también durante el arranque inicial. Las migraciones incrementales versionadas de `backend/migrations` se registran en `schema_migrations` y las ejecuta `db-migrations`. No vuelvas a ejecutar los scripts iniciales sobre una base con datos.

`db-roles` configura el usuario de aplicación con permisos de lectura y escritura sobre las tablas existentes, sin permisos para crear tablas, roles o bases de datos. Analítica recibe una cuenta de solo lectura. Las migraciones usan temporalmente la cuenta administrativa; el backend y analítica no la reciben. Conserva los volúmenes `db_data`, `minio_data` y `product_images` al detener o actualizar el stack.

En desarrollo, PostgreSQL solo se publica en `127.0.0.1:5432`. Los archivos Compose de producción no publican el puerto 5432. Backend, PostgreSQL, MinIO y analítica se comunican por redes internas.

Para una nueva migración, agrega el siguiente archivo `NNN_nombre.sql` en `backend/migrations`; no edites migraciones que ya se aplicaron. La migración de imágenes solo completa valores vacíos o `/productos/sin-imagen.svg` y preserva las URL personalizadas existentes.

## Ejecución local con Podman Compose

Requisitos: Podman y su proveedor Compose. Ejecuta los comandos desde la raíz del repositorio y usa `podman compose` de forma consistente:

```powershell
podman compose -f podman-compose.yml run --rm db-migrations
podman compose -f podman-compose.yml up --build -d
podman compose -f podman-compose.yml ps
```

La aplicación queda disponible en `http://localhost`. Para consultar registros:

```powershell
podman compose -f podman-compose.yml logs -f
```

Para detener los servicios sin borrar datos:

```powershell
podman compose -f podman-compose.yml down
```

No agregues `-v` a `down` salvo que quieras eliminar deliberadamente todos los volúmenes persistentes. No alternes con `python -m podman_compose` para esta pila.

## Producción

### Dokploy

Configura `compose.production.yml` como Compose Path. Define las variables requeridas en Dokploy, preferentemente como secretos: `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `APP_DB_USER`, `APP_DB_PASSWORD`, `ANALYTICS_DB_PASSWORD`, `JWT_SECRET`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `CORS_ORIGIN` y `FRONTEND_URL`. PostgreSQL, MinIO y analítica permanecen internos; publica únicamente el servicio `nginx`. El backend usa el rol de aplicación, no las credenciales administrativas de PostgreSQL.

El frontend toma la ruta pública de `FRONTEND_URL` al compilarse. Para publicar bajo una subruta, configura esa URL con el prefijo completo, por ejemplo `https://<dominio>/tienda/`, y configura `CORS_ORIGIN` con el origen HTTPS. El router, las llamadas a la API, las imágenes y la ruta de las cookies mantienen ese prefijo. Para Google OAuth, registra `GOOGLE_CALLBACK_URL` con la ruta pública completa `/api/auth/google/callback`.

Si habilitas Google OAuth, configura sus tres variables y la lista `ADMIN_EMAILS`. Solo un correo de esa lista que inicie sesión mediante Google y esté verificado puede obtener el rol de administrador; el registro local y los códigos de bootstrap no otorgan ese rol.

MinIO usa el volumen persistente `minio_data`. En un despliegue MinIO separado, crea el bucket privado `productos` y limita las credenciales de la aplicación a las operaciones necesarias sobre ese bucket. No publiques el puerto 9000.

### Podman en producción con HTTPS

El overlay `podman-compose.prod.yml` despublica PostgreSQL, activa cookies seguras y configura Nginx con HTTPS, HSTS, CSP y encabezados de seguridad. Antes de iniciar la pila, crea en `.secrets/` los archivos `db_password`, `app_db_password`, `analytics_db_password`, `jwt_secret`, `file_encryption_key`, `google_client_secret`, `minio_access_key` y `minio_secret_key`. La clave de cifrado debe contener 64 caracteres hexadecimales. Mantén esos archivos fuera de Git y protege el directorio en el servidor.

La configuración de producción usa `www.tiendaucn.cl`; apunta el DNS al servidor y permite los puertos 80 y 443. Para obtener el certificado, ejecuta desde Git Bash, WSL o Linux, reemplazando el correo por uno válido:

```bash
podman compose -f podman-compose.yml -f podman-compose.prod.yml stop nginx
podman compose -f podman-compose.yml -f podman-compose.prod.yml --profile certbot run --rm --service-ports certbot certonly --standalone --non-interactive --agree-tos --no-eff-email --email admin@example.com -d www.tiendaucn.cl
podman compose -f podman-compose.yml -f podman-compose.prod.yml run --rm db-migrations
podman compose -f podman-compose.yml -f podman-compose.prod.yml up --build -d
```

Certbot conserva los certificados en el volumen `letsencrypt`. Para renovarlos, ejecuta `bash scripts/renew-certificates.sh`.

## Desarrollo y validación

Frontend:

```powershell
cd frontend
npm install
npm run dev
npm run build
```

Backend:

```powershell
cd backend
npm install
npm run start:dev
npm run build
npm test
```

La precarga de usuarios permite asignar roles antes o después del registro. La asignación de administrador sigue la política de Google OAuth y `ADMIN_EMAILS` descrita arriba.
