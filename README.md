# Tienda UCN

Aplicación web para la venta y reserva de productos oficiales de la Universidad Católica del Norte. Permite consultar el catálogo, comprar productos, reservar unidades para retiro y gestionar ventas e inventario.

## Funcionalidades

- Catálogo de productos con variantes, tallas, colores y disponibilidad.
- Carrito de compras y lista de favoritos.
- Registro e inicio de sesión con correo y contraseña. El acceso con Google está disponible cuando se configuran sus credenciales.
- Reservas para retiro en sede, con seguimiento de estado y consulta del historial personal.
- Panel de administración para inventario, ventas, documentos TAC, reservas y usuarios.
- Exportación de información a Excel.
- Indicadores y análisis de ventas e inventario.

## Componentes

- `frontend`: aplicación de cliente construida con React, TypeScript y Vite.
- `backend`: API construida con NestJS y TypeScript.
- `analitica`: servicio de análisis construido con FastAPI.
- `postgres`: base de datos PostgreSQL.
- `nginx`: punto de entrada para la aplicación, la API y el servicio de análisis.

En desarrollo local los servicios se pueden coordinar mediante Podman Compose. En producción, si se crean como servicios separados en Dokploy, configura cada servicio con su propio contexto de construcción, variables y red privada compartida. Expón públicamente solo el punto de entrada web; PostgreSQL y analítica deben permanecer internos.

## Requisitos

- Podman y Podman Compose.
- Un archivo `.env` en la raíz del proyecto con la configuración de base de datos y autenticación.

## Configuración

Para ejecución local con Compose, copia `.env.example` a `.env` y reemplaza los valores de ejemplo. Esa plantilla usa HTTP local y no sirve como configuración de producción. En Dokploy, crea las variables en el servicio correspondiente y usa secretos reales fuera del repositorio.

```bash
cp .env.example .env
```

| Variable | Uso |
| --- | --- |
| `DB_NAME` | Nombre de la base de datos |
| `DB_USER` | Usuario de PostgreSQL |
| `DB_PASSWORD` | Contraseña de PostgreSQL |
| `JWT_SECRET` | Clave usada para firmar las sesiones |
| `CORS_ORIGIN` | Origen autorizado para las solicitudes del backend |
| `NODE_ENV` | Usa `production` en el backend desplegado |
| `COOKIE_SECURE` | Usa `true` en producción con HTTPS |
| `FRONTEND_URL` | URL pública del frontend; se usa en el retorno de Google OAuth |
| `GOOGLE_CALLBACK_URL` | URL pública del callback OAuth del backend, si habilitas Google |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | Credenciales OAuth de Google, si habilitas Google |
| `ADMIN_EMAILS` | Correos que deben recibir rol de administrador |
| `ANALITICA_URL` | URL interna del servicio `analitica` accesible desde el backend |
| `BACKEND_PORT` | Puerto interno del backend (por defecto `3000`) |

`DB_PORT` usa `5432` por defecto y `BACKEND_PORT` usa `3000`. En Dokploy, `DB_HOST` debe apuntar al nombre DNS interno del servicio PostgreSQL. `COOKIE_SECURE` se activa en las cookies de sesión; además, el backend fuerza `Secure` cuando `NODE_ENV=production`. Para habilitar Google, define sus credenciales y usa como callback público `https://<dominio>/api/auth/google/callback` si el router elimina el prefijo `/api` antes de enviar la petición al backend.

No se deben guardar credenciales reales en el repositorio.

## Base de datos

`docs/DB.sql` es un esquema inicial reconstruido desde las entidades actuales y el esquema de reservas; no es un respaldo ni una copia exacta de una base histórica. `docs/catalogo.sql` agrega y actualiza el catálogo inicial. Ambos archivos sirven para inicializar una base nueva; el proceso Compose los ejecuta automáticamente solo cuando el volumen de PostgreSQL está vacío. Para una base creada manualmente en Dokploy, ejecútalos en ese orden antes de conectar el backend. No los vuelvas a ejecutar sobre una base con datos sin respaldo y revisión.

`backend/src/reservas/reserva-schema.sql` se conserva como migración idempotente para bases anteriores que todavía no tengan tablas de reservas. Las reservas descuentan las unidades disponibles; al cancelar una reserva pendiente o marcarla como vencida, el stock se devuelve.

## Ejecución local con Compose

Desde la raíz del repositorio:

```bash
kiri compose -f podman-compose.yml up -d --build
```

Para consultar los registros:

```bash
kiri compose -f podman-compose.yml logs -f
```

La aplicación se sirve en `http://localhost`. Nginx enruta las solicitudes de `/api` al backend y las solicitudes de `/prediccion` al servicio de análisis. Esta configuración es para ejecución local; el despliegue en Dokploy puede definir los servicios individualmente y debe configurar el enrutamiento público e interno allí.

## Despliegue con Docker Compose en Dokploy

1. Crea un servicio **Docker Compose**, conecta el repositorio y la rama, y configura `./compose.production.yml` como **Compose Path**.
2. En **Environment**, configura `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `MINIO_ACCESS_KEY` y `MINIO_SECRET_KEY` con valores propios. Define `CORS_ORIGIN` y `FRONTEND_URL` con la URL HTTPS de la tienda. Puedes usar `.env.example` como referencia. El Compose configura los puertos internos, `NODE_ENV=production` y las cookies seguras.
3. En **Domains**, asigna el dominio al servicio `nginx`, puerto interno `80`, ruta `/`, y habilita HTTPS. Traefik recibe el tráfico público y Nginx enruta `/api` al backend. PostgreSQL, MinIO y analítica se usan dentro de la red del stack.
4. Despliega y comprueba el catálogo, el inicio de sesión y la subida de imágenes. PostgreSQL ejecuta los dos SQL al inicializar un volumen vacío. Conserva `db_data` y `minio_data` entre despliegues.

Si habilitas Google, configura `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_CALLBACK_URL=https://<dominio>/api/auth/google/callback`. Para el alta inicial de un administrador con contraseña, configura `ADMIN_EMAILS` y `ADMIN_BOOTSTRAP_CODE` temporalmente como se explica en la sección de precarga de usuarios.

Para publicar bajo una subruta, por ejemplo `/fasol/tienda-ucn`, define `FRONTEND_URL=https://<dominio>/fasol/tienda-ucn/` y `CORS_ORIGIN=https://<dominio>`. El build toma la subruta de `FRONTEND_URL`. En **Domains**, configura el prefijo como **Path** y activa **Strip Path** si Dokploy recibe las peticiones con el prefijo puesto. Si usas Google, incluye el mismo prefijo en `GOOGLE_CALLBACK_URL`.

## Variables por servicio en Dokploy para despliegues separados

### Imágenes de productos con MinIO

En el inventario de administración, el formulario **Nuevo producto** permite elegir o arrastrar una imagen JPG, PNG o WebP de hasta 5 MB. El backend guarda el archivo en MinIO y registra su URL en PostgreSQL. El bucket permanece privado y el catálogo obtiene las imágenes desde `/api/productos/imagenes/…`.

- **Kiri / Compose:** incorpora las variables `MINIO_*` de `.env.example` en tu `.env` y usa un secreto propio. Compose construye MinIO Community a partir del código fuente, lo levanta en la red interna y conserva los archivos en el volumen `minio_data`. El backend crea el bucket al subir la primera imagen.
- **Dokploy:** crea un servicio MinIO separado con contexto `minio` y su Dockerfile, en la misma red privada, con puerto interno `9000` y un volumen persistente en `/data`. Configura `MINIO_ROOT_USER` y `MINIO_ROOT_PASSWORD` en MinIO. Crea el bucket privado `productos` y asigna al backend credenciales propias con permisos `s3:GetObject`, `s3:PutObject` y `s3:DeleteObject` sobre `productos/*`.
- **Backend en Dokploy:** configura `MINIO_ENDPOINT=http://<dns-interno-minio>:9000`, `MINIO_BUCKET=productos`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY` y `MINIO_CREATE_BUCKET=false`. El proxy público debe aceptar al menos 6 MB en `POST /api/productos/admin/inventario/con-imagen` y mantener el enrutamiento existente de `/api/*`.

- **PostgreSQL:** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`; conserva su volumen persistente y no publiques el puerto en Internet.
- **Backend:** `NODE_ENV=production`, `BACKEND_PORT=3000`, `DB_HOST`, `DB_PORT=5432`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `JWT_SECRET`, `COOKIE_SECURE=true`, `CORS_ORIGIN`, `FRONTEND_URL`, `ANALITICA_URL` y `ADMIN_EMAILS`. Agrega `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` y `GOOGLE_CALLBACK_URL` solo si habilitas OAuth.
- **Frontend:** no requiere variables adicionales si comparte dominio con el backend; su URL de API predeterminada es `/api`.
- **Analítica:** `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`; mantenla en la red privada y permite acceso público solo si existe una necesidad concreta.
- **Nginx (si se usa como entrada en Dokploy):** construye desde el contexto `nginx` con `nginx/Dockerfile`, puerto interno `80`, y conéctalo a una red privada donde sean resolubles los upstreams `frontend`, `backend` y `analitica` definidos en `nginx.conf`.

Los nombres DNS internos dependen de cómo se creen y conecten los servicios en Dokploy. Configura `DB_HOST` y `ANALITICA_URL` con los nombres accesibles desde la red privada compartida. Al enrutar el mismo dominio, configura el proxy de Dokploy para servir el frontend en `/` y enviar `/api/*` al backend quitando el prefijo `/api`, porque Nest expone rutas como `/auth/login`. No hace falta publicar analítica: el backend la consulta por la red interna.

## Desarrollo y validación

### Precarga de usuarios

En **Admin → Usuarios → Precargar usuario**, indica el correo y el rol. Si la cuenta existe, el rol cambia inmediatamente. Si todavía no existe, se aplica al registrarse. Para una precarga de administrador con contraseña, copia y comparte en privado el código de un solo uso. Con Google se requiere el correo verificado.

En una instalación nueva sin administradores y sin Google, configura el correo inicial en `ADMIN_EMAILS` y un secreto aleatorio de hasta 48 caracteres en `ADMIN_BOOTSTRAP_CODE`. Úsalo al registrar esa cuenta y retira el secreto del entorno cuando termine el alta. El backend crea la tabla `roles_pendientes` al iniciar. Si el usuario de PostgreSQL del backend carece de permisos de creación, aplica previamente la sentencia correspondiente de `docs/DB.sql`.

El frontend y el backend se pueden ejecutar por separado desde sus directorios, después de instalar sus dependencias:

```bash
cd frontend
npm install
npm run dev
```

```bash
cd backend
npm install
npm run start:dev
```

Para compilar el frontend:

```bash
cd frontend
npm run build
```

Para compilar y ejecutar las pruebas unitarias del backend:

```bash
cd backend
npm run build
npm test
```
