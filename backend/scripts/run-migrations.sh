#!/bin/sh
set -eu

: "${POSTGRES_DB:?POSTGRES_DB es requerido}"
: "${POSTGRES_USER:?POSTGRES_USER es requerido}"
: "${PGPASSWORD_FILE:=}"
if [ -n "$PGPASSWORD_FILE" ]; then
  [ -r "$PGPASSWORD_FILE" ] || {
    echo "No se puede leer PGPASSWORD_FILE." >&2
    exit 1
  }
  PGPASSWORD=$(cat "$PGPASSWORD_FILE")
  export PGPASSWORD
fi
: "${PGPASSWORD:?PGPASSWORD es requerido}"
: "${PGHOST:?PGHOST es requerido}"

found=0
for migration in /migrations/*.sql; do
  [ -f "$migration" ] || continue
  found=1

  version=${migration##*/}
  case "$version" in
    [0-9][0-9][0-9]_[a-zA-Z0-9_-]*.sql) ;;
    *)
      echo "Nombre de migración inválido: $version (usa NNN_nombre.sql)." >&2
      exit 1
      ;;
  esac

  script=$(mktemp)
  cat >"$script" <<SQL
BEGIN;
SELECT pg_advisory_xact_lock(184206, 1);
CREATE TABLE IF NOT EXISTS schema_migrations (
    version varchar(255) PRIMARY KEY,
    applied_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
);
SELECT CASE WHEN EXISTS (
    SELECT 1 FROM schema_migrations WHERE version = '$version'
) THEN 'true' ELSE 'false' END AS migration_applied \\gset
\\if :migration_applied
\\echo Migration $version ya aplicada.
\\else
\\echo Aplicando migración $version.
\\i $migration
INSERT INTO schema_migrations (version) VALUES ('$version');
\\endif
COMMIT;
SQL

  psql \
    --host "$PGHOST" \
    --port "${PGPORT:-5432}" \
    --username "$POSTGRES_USER" \
    --dbname "$POSTGRES_DB" \
    --set=ON_ERROR_STOP=1 \
    --file "$script"

  rm -f "$script"
done

if [ "$found" -eq 0 ]; then
  echo "No se encontraron migraciones SQL en /migrations." >&2
  exit 1
fi
