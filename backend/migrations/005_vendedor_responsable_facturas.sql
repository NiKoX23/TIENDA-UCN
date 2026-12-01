ALTER TABLE documentos_tac
    ADD COLUMN IF NOT EXISTS responsable varchar(50);

ALTER TABLE vendedores_biblioteca
    ADD COLUMN IF NOT EXISTS uid INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_vendedores_biblioteca_usuario'
    ) THEN
        ALTER TABLE vendedores_biblioteca
            ADD CONSTRAINT fk_vendedores_biblioteca_usuario
            FOREIGN KEY (uid) REFERENCES usuarios(uid) ON DELETE SET NULL;
    END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vendedores_biblioteca_uid
    ON vendedores_biblioteca(uid) WHERE uid IS NOT NULL;

ALTER TABLE facturas
    ADD COLUMN IF NOT EXISTS id_vendedor INTEGER;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'fk_facturas_vendedor_responsable'
    ) THEN
        ALTER TABLE facturas
            ADD CONSTRAINT fk_facturas_vendedor_responsable
            FOREIGN KEY (id_vendedor)
            REFERENCES vendedores_biblioteca(id_vendedor)
            ON DELETE SET NULL;
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_facturas_id_vendedor
    ON facturas(id_vendedor);

WITH coincidencias AS (
    SELECT f.id_factura, MIN(v.id_vendedor) AS id_vendedor
    FROM facturas f
    JOIN documentos_tac d ON d.id_tac = f.id_tac
    JOIN vendedores_biblioteca v ON v.uid IS NOT NULL
    LEFT JOIN usuarios u ON u.uid = v.uid
    WHERE f.id_vendedor IS NULL
      AND NULLIF(TRIM(d.responsable), '') IS NOT NULL
      AND (
          LOWER(TRIM(d.responsable)) = LOWER(TRIM(COALESCE(u.nombre, v.nombre)))
          OR LOWER(TRIM(d.responsable)) = LOWER(TRIM(u.email))
      )
    GROUP BY f.id_factura
    HAVING COUNT(DISTINCT v.id_vendedor) = 1
)
UPDATE facturas f
SET id_vendedor = coincidencias.id_vendedor
FROM coincidencias
WHERE f.id_factura = coincidencias.id_factura;
