# API de analítica de ventas

La API conserva los endpoints operativos existentes y añade:

- `GET /analytics/ingresos?meses_hist=12&categoria=&producto_id=`
- `GET /analytics/prediccion?meses=3&categoria=&producto_id=`
- `GET /analytics/resumen?meses=3&categoria=&producto_id=`

Los tres requieren el JWT de la aplicación mediante cookie `access_token` o
`Authorization: Bearer`. Se autoriza únicamente `esAdmin: true` (claim emitida
por el backend actual).

## PostgreSQL de solo lectura

Configura `ANALYTICS_DB_PASSWORD` en `.env`. Compose crea el usuario dedicado
`tienda_analytics` al inicializar una base nueva y le concede lectura únicamente
sobre las tablas requeridas por el análisis. Cada transacción analítica también
se marca como de solo lectura.

En un volumen existente, aplica el mismo aprovisionamiento y recrea el servicio
de analítica desde la raíz del proyecto:

```powershell
podman cp .\backend\scripts\analytics-readonly-init.sh tienda-db:/tmp/analytics-readonly-init.sh
podman exec tienda-db sh /tmp/analytics-readonly-init.sh
podman compose -f podman-compose.yml up -d --no-build --force-recreate analitica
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
