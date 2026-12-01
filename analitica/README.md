# API de analítica de ventas

La API conserva los endpoints operativos existentes y añade:

- `GET /analytics/ingresos?meses_hist=12&categoria=&producto_id=`
- `GET /analytics/prediccion?meses=3&categoria=&producto_id=`
- `GET /analytics/resumen?meses=3&categoria=&producto_id=`

Los tres requieren el JWT de la aplicación mediante cookie `access_token` o
`Authorization: Bearer`. Se autoriza únicamente `esAdmin: true` (claim emitida
por el backend actual).

## PostgreSQL de solo lectura

Configura `ANALYTICS_DB_PASSWORD` y, opcionalmente, `ANALYTICS_DB_USER` en
`.env` (por defecto `tienda_analytics`). El servicio `db-roles` crea o actualiza
el usuario dedicado antes de iniciar analítica y le concede lectura únicamente
sobre las tablas requeridas. Cada transacción analítica también se marca como
de solo lectura. Las credenciales de administración y del backend no se entregan
al contenedor de analítica.

En producción, las contraseñas y el JWT también se pueden leer desde los
archivos montados por Compose mediante `DB_PASSWORD_FILE`,
`ANALYTICS_DB_PASSWORD_FILE` y `JWT_SECRET_FILE`.

En un volumen existente, Compose ejecuta el aprovisionamiento automáticamente
antes de iniciar analítica. Para volver a aplicar manualmente los permisos
desde la raíz del proyecto:

```powershell
podman compose -f podman-compose.yml run --rm db-roles
```

La consulta incluye facturas normales y ventas TAC con ambas firmas en estado
`Firmado`. Los TAC pendientes o rechazados no se consideran ventas. Las
reservas vencidas tampoco se incluyen: solo se consultan las salidas vinculadas
a facturas. Los parámetros de filtro se aplican en la API y no se insertan en
SQL dinámico. Los filtros de categoría y producto se aplican también al resumen;
la baja de un producto compara el promedio mensual proyectado con su último mes
con ventas.

Las respuestas de analítica se mantienen en memoria durante cinco minutos por
combinación de parámetros (configurable con `ANALYTICS_CACHE_SECONDS`). Se usa
Holt-Winters a partir de doce meses no nulos, tendencia lineal con menos datos y
promedio móvil cuando solo hay uno o dos meses; los intervalos se calculan con
la dispersión del histórico reciente. La bandera `pocos_datos` se activa si hay
menos de tres meses con ventas.
