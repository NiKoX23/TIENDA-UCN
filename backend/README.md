# Backend

API NestJS de Tienda UCN. Desde esta carpeta, instala dependencias con `npm install`, inicia en desarrollo con `npm run start:dev`, compila con `npm run build` y ejecuta pruebas con `npm test`.

Las migraciones SQL versionadas están en `migrations/` y se ejecutan mediante el servicio Compose `db-migrations`. No ejecutes manualmente una migración ya registrada en `schema_migrations`. Las reservas, la asignación de roles y los documentos TAC forman parte del esquema versionado.

El backend debe conectarse con el rol PostgreSQL de aplicación (`APP_DB_USER`), no con la cuenta administrativa usada por las migraciones. Las imágenes de productos se almacenan en MinIO; los documentos TAC se cifran con `FILE_ENCRYPTION_KEY`.
