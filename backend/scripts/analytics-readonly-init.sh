#!/bin/sh
set -eu

: "${ANALYTICS_DB_PASSWORD:?ANALYTICS_DB_PASSWORD es requerido}"

psql \
  --username "$POSTGRES_USER" \
  --dbname "$POSTGRES_DB" \
  --set=ON_ERROR_STOP=1 \
  --set=analytics_user=tienda_analytics \
  --set=analytics_password="$ANALYTICS_DB_PASSWORD" \
  --set=database="$POSTGRES_DB" <<'SQL'
  \o /dev/null
SELECT format('CREATE ROLE %I LOGIN PASSWORD %L', :'analytics_user', :'analytics_password')
WHERE NOT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = :'analytics_user'
);
\gexec
  \o

ALTER ROLE :"analytics_user" LOGIN PASSWORD :'analytics_password';
GRANT CONNECT ON DATABASE :"database" TO :"analytics_user";
GRANT USAGE ON SCHEMA public TO :"analytics_user";
GRANT SELECT ON facturas, salidas, variantes_producto, productos, categorias,
    documentos_tac TO :"analytics_user";
SQL
