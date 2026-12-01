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

Los servicios se coordinan mediante Podman Compose. La aplicación queda disponible en `http://localhost`.

## Requisitos

- Podman y Podman Compose.
- Un archivo `.env` en la raíz del proyecto con la configuración de base de datos y autenticación.

## Configuración

El archivo `.env` debe definir:

| Variable | Uso |
| --- | --- |
| `DB_NAME` | Nombre de la base de datos |
| `DB_USER` | Usuario administrador de PostgreSQL, solo para inicialización y gestión de la base |
| `DB_PASSWORD` | Contraseña del usuario administrador; no se entrega al backend ni a analítica |
| `APP_DB_USER` | Usuario de mínimo privilegio usado por el backend |
| `APP_DB_PASSWORD` | Contraseña única del usuario del backend |
| `JWT_SECRET` | Clave usada para firmar las sesiones |
| `CORS_ORIGIN` | Orígenes autorizados para el backend, separados por comas |
| `FRONTEND_URL` | Origen del frontend; úsalo también para validar mutaciones con cookie |
| `ADMIN_EMAILS` | Correos que pueden ser administradores después de iniciar sesión con Google y verificar su correo; el registro local no otorga ese rol |
| `ANALYTICS_DB_USER` | Usuario de solo lectura para analítica; por defecto `tienda_analytics` |
| `ANALYTICS_DB_PASSWORD` | Contraseña del usuario PostgreSQL de solo lectura usado por analítica |

`DB_PORT` usa `5432` por defecto y `BACKEND_PORT` usa `3000`. Para habilitar el inicio de sesión con Google, se deben definir también `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.

El inicio de sesión con credenciales permite cinco fallos por combinación de IP y correo cada 15 minutos; Google permite cinco inicios por IP en la misma ventana y limpia el contador al completar un acceso correcto. Al superar el límite, el backend responde `429` e informa el tiempo de espera en `Retry-After`. Los contadores son locales al proceso del backend y se reinician al reiniciarlo. `CORS_ORIGIN` y `FRONTEND_URL` aceptan orígenes HTTP/HTTPS absolutos (sin rutas), separados por comas; al menos uno debe estar configurado y en producción todos deben usar HTTPS. No se acepta `*` con credenciales. Las mutaciones con cookie de sesión exigen un origen configurado. Google OAuth valida además un estado temporal vinculado a una cookie `HttpOnly`.

## Base de datos

Al crear una base de datos nueva, PostgreSQL carga `docs/DB.sql` y `docs/catalogo.sql` como esquema base y catálogo inicial. Estos scripts solo se ejecutan cuando el volumen está vacío. Los cambios incrementales se administran mediante migraciones SQL versionadas en `backend/migrations`; el servicio `db-migrations` las ejecuta en orden y registra cada versión en `schema_migrations`.

Antes de iniciar la app, agrega `APP_DB_USER` y `APP_DB_PASSWORD` al `.env`. Usa un nombre distinto de `DB_USER` y genera una contraseña única que no reutilice la del administrador. El servicio `db-roles` crea o actualiza los roles y permisos antes de iniciar el backend y analítica, incluso con un volumen ya existente. El backend recibe solo credenciales de `APP_DB_USER`, con permisos de lectura/escritura y uso de secuencias; no puede crear tablas, roles ni bases de datos. Analítica recibe solo su usuario de lectura.

El puerto PostgreSQL queda enlazado a `127.0.0.1:5432` en desarrollo. El overlay de producción elimina esa publicación; backend, analítica y PostgreSQL se comunican únicamente por la red interna de Compose. La app sigue disponible públicamente a través de Nginx.

El backend, el frontend y analítica se ejecutan sin privilegios de root, con el sistema de archivos de la imagen en solo lectura y sin capacidades Linux innecesarias. Las imágenes existentes en `frontend/public/productos` se copian al volumen persistente `product_images` en el primer inicio; los nuevos archivos se guardan en ese volumen y Nginx los sirve desde allí. No elimines ese volumen al detener la app si quieres conservar las imágenes subidas.

Al iniciar Compose, `db-migrations` usa temporalmente `DB_USER` y `DB_PASSWORD` para aplicar cambios de esquema antes de configurar los permisos de roles y arrancar backend/analítica. El backend no recibe esas credenciales. Esto también actualiza volúmenes existentes sin borrar sus datos. Cada archivo se ejecuta una sola vez; si una migración falla, el servicio termina con error y Compose no inicia la aplicación. La primera ejecución aplica las migraciones incluidas, que son idempotentes para las columnas, tablas y datos que actualizan.

Las migraciones requieren que la base conserve las tablas base de `docs/DB.sql`; si falta alguna, el ejecutor informa el error y no marca esa versión como aplicada. La migración de imágenes solo reemplaza valores vacíos o `/productos/sin-imagen.svg`, preservando las URL personalizadas existentes.

Para un cambio de esquema nuevo, agrega un archivo con el siguiente número disponible y el formato `NNN_nombre.sql`; no edites una migración que ya se aplicó.

## Ejecución

Desde la raíz del repositorio:

```bash
podman compose -f podman-compose.yml run --rm db-migrations
podman compose -f podman-compose.yml up --build -d
```

Ejecuta el primer comando también después de incorporar migraciones nuevas. El registro evita repetir las versiones ya aplicadas y permite que el ejecutor vuelva a revisar las pendientes aunque Compose conserve un contenedor de migraciones que terminó anteriormente.

Para consultar los registros:

```bash
podman compose -f podman-compose.yml logs -f
```

La aplicación se sirve en `http://localhost`. Nginx enruta las solicitudes de `/api` al backend y las solicitudes de `/prediccion` al servicio de análisis. Las rutas `/prediccion/resumen` y `/prediccion/registro-ventas` se bloquean en el proxy público; el dashboard accede a esos datos por la red interna de contenedores.

## Producción con HTTPS

El overlay `podman-compose.prod.yml` activa `COOKIE_SECURE=true`, publica Nginx con HTTP y HTTPS, y monta los certificados de Let's Encrypt. `nginx.prod.conf` redirige HTTP a HTTPS, limita TLS a 1.2/1.3 y agrega HSTS, CSP y los demás encabezados de seguridad. Las cookies de sesión se marcan `Secure` también al cerrar sesión. El HTTP local de desarrollo sigue usando cookies no `Secure`.

En producción, guarda los secretos en archivos locales ignorados por Git dentro de `.secrets/`. Crea un archivo por cada valor: `db_password`, `app_db_password`, `analytics_db_password`, `jwt_secret` y `file_encryption_key`. Cada archivo debe contener el valor correspondiente del `.env` (la clave de cifrado mantiene sus 64 caracteres hexadecimales). `google_client_secret` también se monta como archivo; déjalo vacío y no definas `GOOGLE_CLIENT_ID` si Google OAuth no está habilitado. El overlay monta esos archivos como secretos de solo lectura y la aplicación los lee mediante variables `*_FILE`. En Linux, restringe el directorio (`chmod 700 .secrets`) y permite lectura de los archivos dentro del contenedor (`chmod 644 .secrets/*`); el directorio impide que otros usuarios del host accedan a ellos. Una vez copiados desde tu gestor seguro, quita los valores secretos del `.env` de producción; conserva allí solo la configuración no secreta. No agregues los archivos de `.secrets/` al repositorio.

Antes del primer inicio de producción, apunta el DNS de `www.tiendaucn.cl` al servidor y permite el tráfico entrante por los puertos 80 y 443. Configura `FRONTEND_URL=https://www.tiendaucn.cl` y, si usas Google OAuth, `GOOGLE_CALLBACK_URL=https://www.tiendaucn.cl/api/auth/google/callback`.

Si ya hay un Nginx ocupando el puerto 80, detenlo antes de solicitar el certificado. Sustituye el correo de ejemplo por uno válido:

```bash
podman compose -f podman-compose.yml -f podman-compose.prod.yml stop nginx
podman compose -f podman-compose.yml -f podman-compose.prod.yml --profile certbot run --rm --service-ports certbot certonly --standalone --non-interactive --agree-tos --no-eff-email --email admin@example.com -d www.tiendaucn.cl
podman compose -f podman-compose.yml -f podman-compose.prod.yml run --rm db-migrations
podman compose -f podman-compose.yml -f podman-compose.prod.yml up --build -d
```

Certbot guarda el certificado en el volumen `letsencrypt`; Nginx de producción requiere ese certificado para iniciar. Para renovarlo posteriormente, ejecuta `bash scripts/renew-certificates.sh` desde Git Bash, WSL o Linux.

## Desarrollo y validación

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


### Comandos Podman Compose en PowerShell

Usa siempre el mismo proveedor para esta pila: `podman compose`. No alternes con
`python -m podman_compose`; ambos gestionan los contenedores de forma distinta y
pueden crear conflictos de nombres o de pods. No necesitas activar `.venv` para
estos comandos:

```powershell
podman compose -f podman-compose.yml up --build -d
```

Para ver el estado y los registros:

```powershell
podman compose -f podman-compose.yml ps
podman compose -f podman-compose.yml logs -f
```

Para detener los servicios sin borrar la base ni las imágenes persistentes:

```powershell
podman compose -f podman-compose.yml down
```

No agregues `-v` a `down` salvo que quieras eliminar intencionalmente los
volúmenes persistentes.
