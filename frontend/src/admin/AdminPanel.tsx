import { useEffect, useState } from 'react';
import axios from 'axios';
import type { Usuario } from '../services/auth.service';
import BackToStore from '../components/BackToStore';
import { BrandBlocks } from '../components/brand/BrandFigures';
import { listarUsuariosPagina, cambiarRol, eliminarUsuario, type AdminUsuario } from '../services/admin.service';
import PaginationControls from '../components/PaginationControls';
import type { PaginatedResponse } from '../services/pagination';
import InventarioTab from './InventarioTab';
import DashboardTab from './DashboardTab';
import VentasTab from './VentasTab';
import ControlTacTab from './ControlTacTab';
import { exportarTodo, exportarUsuarios } from '../services/export.service';
import ReservasPanel from '../reservas/ReservasPanel';
import PrecargarUsuarioModal from './PrecargarUsuarioModal';

interface AdminPanelProps {
    tema: 'dark' | 'light';
    onToggleTema: () => void;
    usuario: Usuario;
}

type TabId = 'inicio' | 'inventario' | 'ventas' | 'tac' | 'reservas' | 'usuarios';

const TABS: { id: TabId; label: string }[] = [
    { id: 'inicio', label: 'Inicio' },
    { id: 'inventario', label: 'Inventario' },
    { id: 'ventas', label: 'Ventas' },
    { id: 'tac', label: 'Control TAC' },
    { id: 'reservas', label: 'Reservas' },
    { id: 'usuarios', label: 'Usuarios' },
];

const CONTENIDO_TAB: Record<TabId, { titulo: string; descripcion: string }> = {
    inicio: {
        titulo: 'Panel de administración',
        descripcion: 'Indicadores del negocio, productos y alertas de inventario.',
    },
    inventario: {
        titulo: 'Inventario',
        descripcion: 'Revisa y administra productos, tallas y stock replicando la planilla de la tienda.',
    },
    ventas: {
        titulo: 'Registro de ventas',
        descripcion: 'Registra y revisa las ventas de la tienda con separación normal vs TAC.',
    },
    tac: {
        titulo: 'Control TAC',
        descripcion: 'Documentos TAC con el estado de las firmas de comprador y vendedor.',
    },
    reservas: {
        titulo: 'Reservas de productos',
        descripcion: 'Consulta las reservas, sus productos, usuarios y estado de retiro.',
    },
    usuarios: {
        titulo: 'Usuarios',
        descripcion: 'Gestiona los permisos de administrador de los usuarios.',
    },
};

function mensajeError(e: unknown): string {
    if (axios.isAxiosError(e)) {
        const msg = (e.response?.data as { message?: string | string[] })?.message;
        if (Array.isArray(msg)) return msg.join(', ');
        if (msg) return msg;
    }
    return 'Ocurrió un error inesperado.';
}

export default function AdminPanel({ tema, onToggleTema, usuario }: AdminPanelProps) {
    const [tab, setTab] = useState<TabId>('inicio');
    const [usuarios, setUsuarios] = useState<AdminUsuario[]>([]);
    const [paginaUsuarios, setPaginaUsuarios] = useState<PaginatedResponse<AdminUsuario>>({ items: [], page: 1, limit: 10, total: 0, totalPages: 1 });
    const [paginaUsuario, setPaginaUsuario] = useState(1);
    const [limiteUsuarios, setLimiteUsuarios] = useState(10);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [exito, setExito] = useState('');
    const [cambiandoUid, setCambiandoUid] = useState<number | null>(null);
    const [exportandoTodo, setExportandoTodo] = useState(false);
    const [exportandoUsuarios, setExportandoUsuarios] = useState(false);
    const [precargaAbierta, setPrecargaAbierta] = useState(false);

    const manejarExportarTodo = async () => {
        try {
            setError('');
            setExito('');
            setExportandoTodo(true);
            await exportarTodo();
            setExito('Reporte unificado exportado correctamente.');
        } catch (e: unknown) {
            setError(mensajeError(e));
        } finally {
            setExportandoTodo(false);
        }
    };

    const manejarExportarUsuarios = async () => {
        try {
            setError('');
            setExito('');
            setExportandoUsuarios(true);
            await exportarUsuarios();
            setExito('Usuarios exportados correctamente.');
        } catch (e: unknown) {
            setError(mensajeError(e));
        } finally {
            setExportandoUsuarios(false);
        }
    };

    useEffect(() => {
        let activo = true;
        setCargando(true);
        listarUsuariosPagina(paginaUsuario, limiteUsuarios)
            .then((datos) => {
                if (!activo) return;
                setPaginaUsuarios(datos);
                setUsuarios(datos.items);
            })
            .catch(() => {
                if (activo) setError('No se pudo cargar la lista de usuarios. Revisa tu conexión.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, [paginaUsuario, limiteUsuarios]);

    const alternarRol = async (target: AdminUsuario) => {
        try {
            setError('');
            setCambiandoUid(target.uid);
            await cambiarRol(target.uid, !target.esAdmin);
            setUsuarios((actuales) =>
                actuales.map((u) => (u.uid === target.uid ? { ...u, esAdmin: !target.esAdmin } : u)),
            );
        } catch {
            setError(`No se pudo cambiar el rol de ${target.nombre}.`);
        } finally {
            setCambiandoUid(null);
        }
    };

    const borrarUsuario = async (target: AdminUsuario) => {
        const confirmado = window.confirm(`¿Eliminar permanentemente a ${target.nombre} (${target.email})?`);
        if (!confirmado) return;

        try {
            setError('');
            setCambiandoUid(target.uid);
            await eliminarUsuario(target.uid);
            setUsuarios((actuales) => actuales.filter((u) => u.uid !== target.uid));
            const total = Math.max(0, paginaUsuarios.total - 1);
            const totalPages = Math.max(1, Math.ceil(total / limiteUsuarios));
            setPaginaUsuarios((actual) => ({ ...actual, total, totalPages }));
            if (paginaUsuario > totalPages) setPaginaUsuario(totalPages);
        } catch {
            setError(`No se pudo eliminar a ${target.nombre}.`);
        } finally {
            setCambiandoUid(null);
        }
    };

    return (
        <main className="vcm-page flex flex-col items-center px-5 pb-12 pt-8">
            <BackToStore className="mb-8 self-start" />

            <div className="vcm-card w-full max-w-6xl overflow-hidden shadow-2xl">
                <div className="vcm-hero vcm-admin-hero px-8 py-9 max-[480px]:px-5">
                    <BrandBlocks variant="hero" />
                    <div key={tab} className="vcm-hero__content max-w-2xl pr-[12%]">
                        <span className="vcm-eyebrow">Tienda UCN · Administración</span>
                        <h1 className="mt-3 text-3xl font-extrabold tracking-tight max-[480px]:text-2xl">{CONTENIDO_TAB[tab].titulo}</h1>
                        <p className="mt-2 text-sm opacity-90">{CONTENIDO_TAB[tab].descripcion}</p>
                        <div className="mt-4 flex flex-wrap items-center gap-3">
                            <p className="text-xs opacity-80">Sesión: {usuario.email}</p>
                            <button
                                type="button"
                                className="vcm-btn vcm-btn--surface vcm-btn--sm"
                                onClick={() => void manejarExportarTodo()}
                                disabled={exportandoTodo}
                            >
                                {exportandoTodo ? 'Exportando...' : 'Exportar todo'}
                            </button>
                        </div>
                    </div>
                </div>
                <div className="vcm-bar" aria-hidden="true" />

                <div className="p-8 max-[480px]:p-5">
                    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Secciones del panel">
                        {TABS.map((t) => (
                            <button
                                key={t.id}
                                type="button"
                                role="tab"
                                aria-selected={tab === t.id}
                                onClick={() => setTab(t.id)}
                                className={`vcm-chip${tab === t.id ? ' vcm-chip--active' : ''}`}
                            >
                                {t.label}
                            </button>
                        ))}
                    </div>

                    {error && <p className="vcm-alert mt-4 text-center" role="alert">{error}</p>}
                    {exito && <p className="vcm-alert vcm-alert--success mt-4 text-center" role="status">{exito}</p>}

                    <div key={tab} className="vcm-tab-panel" role="tabpanel">
                        {tab === 'inicio' && (
                            <div className="mt-6">
                                <DashboardTab tema={tema} onToggleTema={onToggleTema} />
                            </div>
                        )}

                        {tab === 'inventario' && <InventarioTab />}

                        {tab === 'ventas' && <VentasTab />}

                        {tab === 'tac' && <ControlTacTab />}

                        {tab === 'reservas' && <ReservasPanel administrador />}

                        {tab === 'usuarios' && (
                            <>
                                <div className="mt-6 flex flex-wrap justify-end gap-2">
                                    <button type="button" className="vcm-btn vcm-btn--primary vcm-btn--sm" onClick={() => setPrecargaAbierta(true)}>
                                        Precargar usuario
                                    </button>
                                    <button
                                        type="button"
                                        className="vcm-btn vcm-btn--surface vcm-btn--sm"
                                        onClick={() => void manejarExportarUsuarios()}
                                        disabled={exportandoUsuarios}
                                    >
                                        {exportandoUsuarios ? 'Exportando...' : 'Exportar Excel'}
                                    </button>
                                </div>
                                {precargaAbierta && (
                                    <PrecargarUsuarioModal
                                        onCerrar={() => setPrecargaAbierta(false)}
                                        onGuardar={(resultado) => {
                                            if (resultado.estado === 'actualizado') {
                                                setUsuarios((actuales) => actuales.map((cuenta) =>
                                                    cuenta.email.toLowerCase() === resultado.email ? { ...cuenta, esAdmin: resultado.esAdmin } : cuenta,
                                                ));
                                            }
                                        }}
                                    />
                                )}

                                {cargando ? (
                                    <div className="vcm-spinner mt-8">Cargando usuarios...</div>
                                ) : (
                                    <div className="mt-6 overflow-hidden rounded-[var(--radius)] border border-[var(--border)]">
                                        <table className="w-full text-left text-sm">
                                            <thead className="vcm-thead text-xs uppercase tracking-wider">
                                                <tr>
                                                    <th className="px-4 py-3">Usuario</th>
                                                    <th className="hidden px-4 py-3 sm:table-cell">Proveedor</th>
                                                    <th className="px-4 py-3">Rol</th>
                                                    <th className="px-4 py-3 text-right">Acción</th>
                                                </tr>
                                            </thead>
                                            <tbody className="divide-y divide-[var(--border)]">
                                                {usuarios.map((u) => {
                                                    const esTu = u.uid === usuario.uid;
                                                    const deshabilitado = esTu || cambiandoUid !== null;
                                                    return (
                                                        <tr key={u.uid} className="transition hover:bg-[var(--primary-soft)]">
                                                            <td className="px-4 py-3">
                                                                <p className="font-semibold">{u.nombre}</p>
                                                                <p className="text-xs text-[var(--text-soft)]">{u.email}</p>
                                                            </td>
                                                            <td className="hidden px-4 py-3 capitalize text-[var(--text-soft)] sm:table-cell">{u.proveedorAuth}</td>
                                                            <td className="px-4 py-3">
                                                                <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${u.esAdmin ? 'bg-[var(--primary-soft)] text-[var(--primary)]' : 'bg-[color-mix(in_srgb,var(--text)_10%,transparent)] text-[var(--text-soft)]'}`}>
                                                                    {u.esAdmin ? 'Admin' : 'Usuario'}
                                                                </span>
                                                            </td>
                                                            <td className="px-4 py-3 text-right">
                                                                {esTu ? (
                                                                    <span className="text-xs text-[var(--text-muted)]">Tú</span>
                                                                ) : (
                                                                    <div className="flex justify-end gap-2">
                                                                        <button
                                                                            type="button"
                                                                            className="vcm-btn vcm-btn--danger vcm-btn--sm"
                                                                            disabled={deshabilitado}
                                                                            onClick={() => void borrarUsuario(u)}
                                                                        >
                                                                            {cambiandoUid === u.uid ? '...' : 'Borrar usuario'}
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            className={`vcm-btn vcm-btn--sm ${u.esAdmin ? 'vcm-btn--surface' : 'vcm-btn--primary'}`}
                                                                            disabled={deshabilitado}
                                                                            onClick={() => alternarRol(u)}
                                                                        >
                                                                            {cambiandoUid === u.uid ? '...' : u.esAdmin ? 'Revocar admin' : 'Hacer admin'}
                                                                        </button>
                                                                    </div>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                        {usuarios.length === 0 && (
                                            <p className="px-4 py-6 text-center text-sm text-[var(--text-soft)]">No hay usuarios registrados.</p>
                                        )}
                                        <PaginationControls
                                            page={paginaUsuario}
                                            limit={limiteUsuarios}
                                            total={paginaUsuarios.total}
                                            totalPages={paginaUsuarios.totalPages}
                                            onPageChange={setPaginaUsuario}
                                            onLimitChange={(limit) => { setLimiteUsuarios(limit); setPaginaUsuario(1); }}
                                        />
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}
