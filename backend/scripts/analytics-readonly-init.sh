#!/bin/sh
set -eu

: "${POSTGRES_USER:?POSTGRES_USER es requerido}"
: "${POSTGRES_DB:?POSTGRES_DB es requerido}"
: "${ANALYTICS_DB_USER:=tienda_analytics}"
: "${PGPASSWORD_FILE:=}"
if [ -n "$PGPASSWORD_FILE" ]; then
  [ -r "$PGPASSWORD_FILE" ] || {
    echo "No se puede leer PGPASSWORD_FILE." >&2
    exit 1
  }
  PGPASSWORD=$(cat "$PGPASSWORD_FILE")
  export PGPASSWORD
fi
: "${ANALYTICS_DB_PASSWORD_FILE:=}"
if [ -n "$ANALYTICS_DB_PASSWORD_FILE" ]; then
  [ -r "$ANALYTICS_DB_PASSWORD_FILE" ] || {
    echo "No se puede leer ANALYTICS_DB_PASSWORD_FILE." >&2
    exit 1
  }
  ANALYTICS_DB_PASSWORD=$(cat "$ANALYTICS_DB_PASSWORD_FILE")
  export ANALYTICS_DB_PASSWORD
fi
: "${ANALYTICS_DB_PASSWORD:?ANALYTICS_DB_PASSWORD es requerido}"

run_psql() {
  if [ -n "${PGHOST:-}" ]; then
    psql --host "$PGHOST" --port "${PGPORT:-5432}" \
      --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
      --set=ON_ERROR_STOP=1 "$@"
  else
    psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
      --set=ON_ERROR_STOP=1 "$@"
  fi
}

if [ "$ANALYTICS_DB_USER" = "$POSTGRES_USER" ]; then
  echo "ANALYTICS_DB_USER no puede ser el usuario administrador de PostgreSQL." >&2
  exit 1
fi

run_psql <<'SQL'
\getenv analytics_user ANALYTICS_DB_USER
\getenv analytics_password ANALYTICS_DB_PASSWORD
\getenv database POSTGRES_DB
\o /dev/null
SELECT format(
    'CREATE ROLE %I WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS',
    :'analytics_user',
    :'analytics_password'
)
WHERE NOT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = :'analytics_user'
);
\gexec
\o

ALTER ROLE :"analytics_user"
    WITH LOGIN PASSWORD :'analytics_password'
    NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM :"analytics_user";
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM :"analytics_user";
REVOKE CREATE ON SCHEMA public FROM :"analytics_user";
GRANT CONNECT ON DATABASE :"database" TO :"analytics_user";
GRANT USAGE ON SCHEMA public TO :"analytics_user";
SELECT format('GRANT SELECT ON TABLE %I.%I TO %I', schemaname, tablename, :'analytics_user')
FROM pg_tables
WHERE schemaname = 'public'
  AND tablename = ANY (ARRAY[
      'facturas', 'salidas', 'variantes_producto', 'productos',
      'categorias', 'documentos_tac'
  ]);
\gexec
SQL
