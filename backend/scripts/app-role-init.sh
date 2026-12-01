#!/bin/sh
set -eu

: "${POSTGRES_USER:?POSTGRES_USER es requerido}"
: "${POSTGRES_DB:?POSTGRES_DB es requerido}"
: "${APP_DB_USER:?APP_DB_USER es requerido}"
: "${PGPASSWORD_FILE:=}"
if [ -n "$PGPASSWORD_FILE" ]; then
  [ -r "$PGPASSWORD_FILE" ] || {
    echo "No se puede leer PGPASSWORD_FILE." >&2
    exit 1
  }
  PGPASSWORD=$(cat "$PGPASSWORD_FILE")
  export PGPASSWORD
fi
: "${APP_DB_PASSWORD_FILE:=}"
if [ -n "$APP_DB_PASSWORD_FILE" ]; then
  [ -r "$APP_DB_PASSWORD_FILE" ] || {
    echo "No se puede leer APP_DB_PASSWORD_FILE." >&2
    exit 1
  }
  APP_DB_PASSWORD=$(cat "$APP_DB_PASSWORD_FILE")
  export APP_DB_PASSWORD
fi
: "${APP_DB_PASSWORD:?APP_DB_PASSWORD es requerido}"
: "${ANALYTICS_DB_USER:=tienda_analytics}"

if [ "$APP_DB_USER" = "$POSTGRES_USER" ] || [ "$APP_DB_USER" = "$ANALYTICS_DB_USER" ]; then
  echo "APP_DB_USER debe ser distinto de los roles administrador y analítica." >&2
  exit 1
fi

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

run_psql <<'SQL'
\getenv app_user APP_DB_USER
\getenv app_password APP_DB_PASSWORD
\getenv database POSTGRES_DB
\getenv owner POSTGRES_USER
\o /dev/null
SELECT format(
    'CREATE ROLE %I WITH LOGIN PASSWORD %L NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS',
    :'app_user',
    :'app_password'
)
WHERE NOT EXISTS (
    SELECT 1 FROM pg_roles WHERE rolname = :'app_user'
);
\gexec
\o

ALTER ROLE :"app_user"
    WITH LOGIN PASSWORD :'app_password'
    NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
REVOKE CONNECT, TEMPORARY ON DATABASE :"database" FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC;
REVOKE CREATE ON SCHEMA public FROM :"app_user";
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM :"app_user";
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM :"app_user";
GRANT CONNECT ON DATABASE :"database" TO :"app_user";
GRANT USAGE ON SCHEMA public TO :"app_user";
GRANT SELECT, INSERT, UPDATE, DELETE
    ON ALL TABLES IN SCHEMA public TO :"app_user";
GRANT USAGE, SELECT
    ON ALL SEQUENCES IN SCHEMA public TO :"app_user";
SELECT format('REVOKE ALL ON TABLE public.schema_migrations FROM %I', :'app_user')
WHERE to_regclass('public.schema_migrations') IS NOT NULL;
\gexec
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
    REVOKE ALL ON TABLES FROM :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
    REVOKE ALL ON SEQUENCES FROM :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO :"app_user";
ALTER DEFAULT PRIVILEGES FOR ROLE :"owner" IN SCHEMA public
    GRANT USAGE, SELECT ON SEQUENCES TO :"app_user";
SQL
