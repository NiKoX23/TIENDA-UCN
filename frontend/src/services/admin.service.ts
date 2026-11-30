import { api } from './api';
import type { PaginatedResponse } from './pagination';

export interface AdminUsuario {
    uid: number;
    nombre: string;
    email: string;
    proveedorAuth: string;
    esAdmin: boolean;
    fechaRegistro: string;
}

export async function listarUsuarios(): Promise<AdminUsuario[]> {
    const { data } = await api.get<AdminUsuario[]>('/auth/admin/usuarios');
    return data;
}

export async function listarUsuariosPagina(page: number, limit: number): Promise<PaginatedResponse<AdminUsuario>> {
    const { data } = await api.get<PaginatedResponse<AdminUsuario>>('/auth/admin/usuarios/paginado', { params: { page, limit } });
    return data;
}

export async function cambiarRol(uid: number, esAdmin: boolean): Promise<{ uid: number; esAdmin: boolean }> {
    const { data } = await api.patch<{ uid: number; esAdmin: boolean }>(`/auth/admin/usuarios/${uid}/rol`, { esAdmin });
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
    codigoActivacion?: string;
}

export async function precargarUsuario(email: string, esAdmin: boolean): Promise<ResultadoPrecarga> {
    const { data } = await api.post<ResultadoPrecarga>('/auth/admin/usuarios/precarga', { email, esAdmin });
    return data;
}
