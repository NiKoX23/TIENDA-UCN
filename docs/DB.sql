-- Esquema inicial de Tienda UCN, reconstruido desde las entidades TypeORM
-- actuales y el esquema existente de reservas. Se aplica en una base vacía.

CREATE TABLE IF NOT EXISTS categorias (
    id_categoria SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS usuarios (
    uid SERIAL PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL,
    email VARCHAR(100) NOT NULL UNIQUE,
    password_hash VARCHAR(60),
    google_id VARCHAR(50) UNIQUE,
    proveedor_auth VARCHAR(20) NOT NULL DEFAULT 'local',
    es_admin BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_registro TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS roles_pendientes (
    email VARCHAR(100) PRIMARY KEY,
    es_admin BOOLEAN NOT NULL,
    codigo_hash VARCHAR(64)
);

CREATE TABLE IF NOT EXISTS productos (
    codigo_producto VARCHAR(15) PRIMARY KEY,
    id_categoria INTEGER NOT NULL REFERENCES categorias(id_categoria),
    nombre VARCHAR(50) NOT NULL,
    descripcion VARCHAR(150),
    marca VARCHAR(50),
    costo_adquisicion INTEGER NOT NULL,
    precio_venta INTEGER NOT NULL,
    precio_tac INTEGER,
    imagen_url VARCHAR(200),
    activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS variantes_producto (
    id_variante SERIAL PRIMARY KEY,
    codigo_producto VARCHAR(15) NOT NULL REFERENCES productos(codigo_producto),
    talla VARCHAR(10) NOT NULL,
    color VARCHAR(30),
    imagen_url VARCHAR(200),
    sku VARCHAR(30) NOT NULL UNIQUE,
    stock INTEGER NOT NULL DEFAULT 0,
    stock_minimo INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS clientes (
    id_cliente SERIAL PRIMARY KEY,
    uid INTEGER UNIQUE REFERENCES usuarios(uid) ON DELETE SET NULL,
    nombre VARCHAR(50) NOT NULL,
    rut VARCHAR(15) UNIQUE,
    email VARCHAR(100) NOT NULL UNIQUE,
    telefono VARCHAR(20),
    direccion VARCHAR(150)
);

CREATE TABLE IF NOT EXISTS documentos_tac (
    id_tac SERIAL PRIMARY KEY,
    n_tac VARCHAR(30) NOT NULL,
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    id_variante INTEGER NOT NULL REFERENCES variantes_producto(id_variante),
    cantidad INTEGER NOT NULL,
    precio_tac INTEGER NOT NULL,
    total INTEGER NOT NULL,
    responsable VARCHAR(50),
    firma_comprador VARCHAR(10) NOT NULL DEFAULT 'Pendiente',
    firma_vendedor VARCHAR(10) NOT NULL DEFAULT 'Pendiente'
);

CREATE TABLE IF NOT EXISTS facturas (
    id_factura SERIAL PRIMARY KEY,
    id_cliente INTEGER NOT NULL REFERENCES clientes(id_cliente),
    tipo_documento VARCHAR(10) NOT NULL,
    numero_documento VARCHAR(20) NOT NULL UNIQUE,
    rut_facturacion VARCHAR(15),
    razon_social VARCHAR(100),
    metodo_pago VARCHAR(30) NOT NULL,
    tipo_venta VARCHAR(10) NOT NULL DEFAULT 'normal',
    id_tac INTEGER REFERENCES documentos_tac(id_tac),
    observaciones VARCHAR(200),
    fecha TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    total INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS salidas (
    id_salida SERIAL PRIMARY KEY,
    id_factura INTEGER NOT NULL REFERENCES facturas(id_factura),
    id_variante INTEGER NOT NULL REFERENCES variantes_producto(id_variante),
    cantidad INTEGER NOT NULL,
    precio_unitario INTEGER NOT NULL,
    subtotal INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS reservas (
    id_reserva SERIAL PRIMARY KEY,
    codigo_reserva VARCHAR(30) NOT NULL UNIQUE,
    uid INTEGER NOT NULL REFERENCES usuarios(uid) ON DELETE RESTRICT,
    fecha_retiro DATE NOT NULL,
    bloque_horario VARCHAR(50),
    observaciones TEXT,
    estado VARCHAR(30) NOT NULL DEFAULT 'PENDIENTE'
        CHECK (estado IN ('PENDIENTE', 'LISTA_PARA_RETIRO', 'RETIRADA', 'CANCELADA', 'VENCIDA')),
    total INTEGER NOT NULL CHECK (total >= 0),
    fecha_creacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_actualizacion TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS items_reserva (
    id_item SERIAL PRIMARY KEY,
    id_reserva INTEGER NOT NULL REFERENCES reservas(id_reserva) ON DELETE CASCADE,
    id_variante INTEGER NOT NULL REFERENCES variantes_producto(id_variante) ON DELETE RESTRICT,
    cantidad INTEGER NOT NULL CHECK (cantidad > 0),
    precio_unitario INTEGER NOT NULL CHECK (precio_unitario >= 0),
    subtotal INTEGER NOT NULL CHECK (subtotal >= 0)
);

CREATE INDEX IF NOT EXISTS idx_productos_id_categoria ON productos(id_categoria);
CREATE INDEX IF NOT EXISTS idx_variantes_codigo_producto ON variantes_producto(codigo_producto);
CREATE INDEX IF NOT EXISTS idx_clientes_uid ON clientes(uid);
CREATE INDEX IF NOT EXISTS idx_documentos_tac_id_variante ON documentos_tac(id_variante);
CREATE INDEX IF NOT EXISTS idx_facturas_id_cliente ON facturas(id_cliente);
CREATE INDEX IF NOT EXISTS idx_facturas_id_tac ON facturas(id_tac);
CREATE INDEX IF NOT EXISTS idx_salidas_id_factura ON salidas(id_factura);
CREATE INDEX IF NOT EXISTS idx_salidas_id_variante ON salidas(id_variante);
CREATE INDEX IF NOT EXISTS idx_reservas_uid ON reservas(uid);
CREATE INDEX IF NOT EXISTS idx_reservas_estado ON reservas(estado);
CREATE INDEX IF NOT EXISTS idx_reservas_fecha_retiro ON reservas(fecha_retiro);
CREATE INDEX IF NOT EXISTS idx_items_reserva_id_reserva ON items_reserva(id_reserva);
