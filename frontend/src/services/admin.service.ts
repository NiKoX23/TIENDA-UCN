import { api } from './api';
import type { PaginatedResponse } from './pagination';

export interface AdminUsuario {
    uid: number;
    nombre: string;
    email: string;
    proveedorAuth: string;
    esAdmin: boolean;
    esVendedor: boolean;
    fechaRegistro: string;
}

export async function listarUsuarios(): Promise<AdminUsuario[]> {
    const { data } = await api.get<AdminUsuario[]>('/auth/admin/usuarios');
    return data;
}

export async function listarUsuariosPagina(
    page: number,
    limit: number,
    filtros: { q?: string; rol?: 'admin' | 'usuario' | 'vendedor' } = {},
): Promise<PaginatedResponse<AdminUsuario>> {
    const { data } = await api.get<PaginatedResponse<AdminUsuario>>('/auth/admin/usuarios/paginado', {
        params: { page, limit, ...filtros },
    });
    return data;
}

export async function cambiarRol(
    uid: number,
    role: 'usuario' | 'vendedor' | 'admin',
): Promise<{ uid: number; role: 'usuario' | 'vendedor' | 'admin'; esAdmin: boolean; esVendedor: boolean }> {
    const { data } = await api.patch<{
        uid: number;
        role: 'usuario' | 'vendedor' | 'admin';
        esAdmin: boolean;
        esVendedor: boolean;
    }>(`/auth/admin/usuarios/${uid}/rol`, { role });
    return data;
}

export async function eliminarUsuario(uid: number): Promise<{ uid: number; eliminado: boolean }> {
    const { data } = await api.delete<{ uid: number; eliminado: boolean }>(`/auth/admin/usuarios/${uid}`);
    return data;
}

export interface ResultadoPrecarga {
    estado: 'pendiente' | 'actualizado';
    email: string;
    esAdmin: boolean;
}

export async function precargarUsuario(email: string, esAdmin: boolean): Promise<ResultadoPrecarga> {
    const { data } = await api.post<ResultadoPrecarga>('/auth/admin/usuarios/precarga', { email, esAdmin });
    return data;
}
