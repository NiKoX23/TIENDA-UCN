BEGIN;

CREATE TABLE IF NOT EXISTS roles_pendientes (
  email VARCHAR(100) PRIMARY KEY,
  es_admin BOOLEAN NOT NULL,
  codigo_hash VARCHAR(64)
);

COMMIT;
