import { api } from './api';
import type { PaginatedResponse } from './pagination';

export type EstadoInventario = 'CRITICO' | 'BAJO' | 'NORMAL' | 'ALTO';

export interface ItemInventario {
    codigoProducto: string;
    nombre: string;
    marca: string | null;
    categoria: string;
    descripcion: string | null;
    imagenUrl: string | null;
    imagenVarianteUrl: string | null;
    imagenUrlProducto: string | null;
    talla: string;
    color: string | null;
    sku: string;
    activo: boolean;
    costoAdquisicion: number;
    precioVenta: number;
    precioTac: number;
    stock: number;
    stockMinimo: number;
    vendidas: number;
    inicial: number;
    margen: number;
    ingresoVenta: number;
    ingresoTac: number;
    estado: EstadoInventario;
}

export interface CategoriaOpcion {
    idCategoria: number;
    nombre: string;
}

export interface VariantePayload {
    talla: string;
    color?: string;
    sku: string;
    stock: number;
    stockMinimo: number;
}

export interface ActualizarVariantePayload {
    talla: string;
    color: string;
    imagenUrl: string;
    stock: number;
}

export interface NuevoProductoPayload {
    codigoProducto: string;
    idCategoria: number;
    nombre: string;
    descripcion?: string;
    marca?: string;
    costoAdquisicion: number;
    precioVenta: number;
    precioTac?: number;
    imagenUrl?: string;
    activo?: boolean;
    variante: VariantePayload;
}

export type ActualizarProductoPayload = Partial<Omit<NuevoProductoPayload, 'codigoProducto' | 'variante'>>;

export async function listarInventario(): Promise<ItemInventario[]> {
    const { data } = await api.get<ItemInventario[]>('/productos/admin/inventario');
    return data;
}

export async function listarInventarioPagina(
    page: number,
    limit: number,
    filters: { search?: string; categoria?: string; estado?: string } = {},
): Promise<PaginatedResponse<ItemInventario>> {
    const { data } = await api.get<PaginatedResponse<ItemInventario>>('/productos/admin/inventario/paginado', { params: { page, limit, ...filters } });
    return data;
}

export async function listarCategorias(): Promise<CategoriaOpcion[]> {
    const { data } = await api.get<CategoriaOpcion[]>('/productos/categorias');
    return data;
}

export async function crearCategoria(nombre: string): Promise<CategoriaOpcion> {
    const { data } = await api.post<CategoriaOpcion>('/productos/admin/categorias', { nombre });
    return data;
}

export async function ajustarStock(sku: string, stock: number): Promise<{ sku: string; stock: number }> {
    const { data } = await api.patch(`/productos/admin/inventario/${encodeURIComponent(sku)}/stock`, { stock });
    return data;
}

export async function crearProducto(payload: NuevoProductoPayload, imagen?: File): Promise<{ codigoProducto: string; nombre: string }> {
    if (imagen) {
        const formulario = new FormData();
        formulario.set('producto', JSON.stringify(payload));
        formulario.set('imagen', imagen);
        const { data } = await api.post('/productos/admin/inventario/con-imagen', formulario);
        return data;
    }
    const { data } = await api.post('/productos/admin/inventario', payload);
    return data;
}

export async function actualizarProducto(
    codigoProducto: string,
    payload: ActualizarProductoPayload,
): Promise<{ codigoProducto: string; nombre: string; activo: boolean }> {
    const { data } = await api.patch(`/productos/admin/inventario/${encodeURIComponent(codigoProducto)}`, payload);
    return data;
}

export async function agregarVariante(codigoProducto: string, payload: VariantePayload): Promise<{ idVariante: number; sku: string; stock: number }> {
    const { data } = await api.post(`/productos/admin/inventario/${encodeURIComponent(codigoProducto)}/variantes`, payload);
    return data;
}

export async function actualizarVariante(sku: string, payload: ActualizarVariantePayload) {
    const { data } = await api.patch(`/productos/admin/inventario/variantes/${encodeURIComponent(sku)}`, payload);
    return data as { sku: string; talla: string; color: string | null; imagenUrl: string | null; stock: number; stockMinimo: number };
}
