import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import type { Usuario } from '../services/auth.service';
import BackToStore from '../components/BackToStore';
import AdminSectionHeader from '../components/AdminSectionHeader';
import ConfirmModal from '../components/admin/ConfirmModal';
import RoleSelect from '../components/admin/RoleSelect';
import RowMenu from '../components/admin/RowMenu';
import type { AdminRole } from '../components/admin/adminRoles';
import { BrandBlocks } from '../components/brand/BrandFigures';
import { listarUsuariosPagina, cambiarRol, eliminarUsuario, type AdminUsuario } from '../services/admin.service';
import PaginationControls from '../components/PaginationControls';
import type { PaginatedResponse } from '../services/pagination';
import { exportarTodo, exportarUsuarios } from '../services/export.service';
import PrecargarUsuarioModal from './PrecargarUsuarioModal';
import UserAvatarMenu from '../components/UserAvatarMenu';
import MobileScrollableBar from '../components/MobileScrollableBar';
import MobileFilterSheet, {
    MobileAppliedFilterChips,
    MobileFilterAccordion,
    MobileFilterChoices,
} from '../components/MobileFilterSheet';
import { ADMIN_TABS, type AdminTabId } from './adminTabs';
const InventarioTab = lazy(() => import('./InventarioTab'));
const DashboardTab = lazy(() => import('./DashboardTab'));
const VentasTab = lazy(() => import('./VentasTab'));
const ControlTacTab = lazy(() => import('./ControlTacTab'));
const ReservasPanel = lazy(() => import('../reservas/ReservasPanel'));
const VendedoresTab = lazy(() => import('./VendedoresTab'));
const AnalistaTab = lazy(() => import('./AnalistaTab'));

interface AdminPanelProps {
    tema: 'dark' | 'light';
    onToggleTema: () => void;
    usuario: Usuario;
    onLogout: () => void;
}

const CONTENIDO_TAB: Record<AdminTabId, { titulo: string; descripcion: string }> = {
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
    vendedores: {
        titulo: 'Vendedores de biblioteca',
        descripcion: 'Administra vendedores y asigna horarios para las ventas presenciales.',
    },
    analista: {
        titulo: 'Análisis predictivo',
        descripcion: 'Explora ingresos históricos y proyecciones de ventas.',
    },
    usuarios: {
        titulo: 'Usuarios',
        descripcion: 'Busca usuarios por nombre o correo y gestiona sus roles.',
    },
};

function mensajeError(e: unknown): string {
    if (axios.isAxiosError(e)) {
        const msg = (e.response?.data as { message?: string | string[] })?.message;
        if (Array.isArray(msg)) return msg.join(', ');
        if (msg) return msg;
    }
    if (e instanceof Error && e.message) return e.message;
    return 'Ocurrió un error inesperado.';
}

type FiltroRol = AdminRole | 'todos';
type ClaveOrden = 'nombre' | 'rol';
type OrdenUsuarioMovil = 'nombre-asc' | 'nombre-desc' | 'rol-asc' | 'rol-desc';
interface FiltrosUsuarioMovil { rol: FiltroRol; orden: OrdenUsuarioMovil }
type Confirmacion =
    | { tipo: 'borrar'; usuario: AdminUsuario }
    | { tipo: 'rol'; usuario: AdminUsuario; nuevoRol: AdminRole };
type ToastAdmin = {
    id: number;
    mensaje: string;
    tono: 'success' | 'error';
    deshacer?: () => Promise<void>;
};

function obtenerRol(persona: AdminUsuario): AdminRole {
    if (persona.esAdmin) return 'admin';
    if (persona.esVendedor) return 'vendedor';
    return 'usuario';
}

function normalizarNombre(nombre: string): string {
    return nombre
        .toLocaleLowerCase('es-CL')
        .replace(/(^|[\s'-])([a-záéíóúüñ])/g, (_coincidencia, separador: string, letra: string) =>
            `${separador}${letra.toLocaleUpperCase('es-CL')}`,
        );
}

export default function AdminPanel({ tema, onToggleTema, usuario, onLogout }: AdminPanelProps) {
    const navigate = useNavigate();
    const [tab, setTab] = useState<AdminTabId>('inicio');
    const [usuarios, setUsuarios] = useState<AdminUsuario[]>([]);
    const [paginaUsuarios, setPaginaUsuarios] = useState<PaginatedResponse<AdminUsuario>>({ items: [], page: 1, limit: 10, total: 0, totalPages: 1 });
    const [paginaUsuario, setPaginaUsuario] = useState(1);
    const [limiteUsuarios, setLimiteUsuarios] = useState(10);
    const [cargando, setCargando] = useState(true);
    const [busquedaEstable, setBusquedaEstable] = useState('');
    const [busquedaUsuarios, setBusquedaUsuarios] = useState('');
    const [filtroRol, setFiltroRol] = useState<FiltroRol>('todos');
    const [claveOrden, setClaveOrden] = useState<ClaveOrden>('nombre');
    const [ordenAscendente, setOrdenAscendente] = useState(true);
    const [error, setError] = useState('');
    const [errorLista, setErrorLista] = useState('');
    const [exito, setExito] = useState('');
    const [cambiandoUid, setCambiandoUid] = useState<number | null>(null);
    const [confirmacion, setConfirmacion] = useState<Confirmacion | null>(null);
    const [confirmando, setConfirmando] = useState(false);
    const [toast, setToast] = useState<ToastAdmin | null>(null);
    const [deshaciendo, setDeshaciendo] = useState(false);
    const [exportandoTodo, setExportandoTodo] = useState(false);
    const [exportandoUsuarios, setExportandoUsuarios] = useState(false);
    const [precargaAbierta, setPrecargaAbierta] = useState(false);
    const toastTimer = useRef<number | null>(null);
    const nextToastId = useRef(0);
    const [versionLista, setVersionLista] = useState(0);

    const errorVisible = error || errorLista;
    const usuariosFiltrados = useMemo(() => usuarios.slice()
        .sort((a, b) => {
            const valorA = claveOrden === 'nombre' ? normalizarNombre(a.nombre) : obtenerRol(a);
            const valorB = claveOrden === 'nombre' ? normalizarNombre(b.nombre) : obtenerRol(b);
            return valorA.localeCompare(valorB, 'es-CL') * (ordenAscendente ? 1 : -1);
        }), [claveOrden, ordenAscendente, usuarios]);
    const cantidadResultados = paginaUsuarios.total;

    useEffect(() => () => {
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    }, []);

    const mostrarToast = (mensaje: string, tono: ToastAdmin['tono'], deshacer?: () => Promise<void>) => {
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
        const nuevoToast = { id: ++nextToastId.current, mensaje, tono, deshacer };
        setToast(nuevoToast);
        toastTimer.current = window.setTimeout(() => setToast(null), deshacer ? 5000 : 3800);
    };

    const seleccionarFiltroRol = (filtro: FiltroRol) => {
        setFiltroRol(filtro);
        setPaginaUsuario(1);
    };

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
        const temporizador = window.setTimeout(
            () => {
                setBusquedaEstable(busquedaUsuarios.trim());
                setPaginaUsuario(1);
            },
            300,
        );
        return () => window.clearTimeout(temporizador);
    }, [busquedaUsuarios]);

    useEffect(() => {
        let activo = true;
        setCargando(true);
        setErrorLista('');
        listarUsuariosPagina(paginaUsuario, limiteUsuarios, {
            q: busquedaEstable || undefined,
            rol: filtroRol === 'todos' ? undefined : filtroRol,
        })
            .then((datos) => {
                if (!activo) return;
                setPaginaUsuarios(datos);
                setUsuarios(datos.items);
                if (
                    datos.items.length === 0 &&
                    datos.total > 0 &&
                    datos.page > datos.totalPages
                ) {
                    setPaginaUsuario(datos.totalPages);
                }
            })
            .catch((e: unknown) => {
                if (activo) setErrorLista(mensajeError(e));
            })
            .finally(() => {
                if (activo) setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, [busquedaEstable, filtroRol, limiteUsuarios, paginaUsuario, versionLista]);

    const recargarUsuarios = () => setVersionLista((version) => version + 1);

    const cambiarRolDirecto = async (target: AdminUsuario, nuevoRol: AdminRole) => {
        try {
            setError('');
            setCambiandoUid(target.uid);
            await cambiarRol(target.uid, nuevoRol);
            recargarUsuarios();
            mostrarToast(
                `${normalizarNombre(target.nombre)} ahora tiene rol de ${nuevoRol}.`,
                'success',
                async () => {
                    await cambiarRol(target.uid, obtenerRol(target));
                    recargarUsuarios();
                },
            );
        } catch (e: unknown) {
            mostrarToast(mensajeError(e), 'error');
        } finally {
            setCambiandoUid(null);
        }
    };

    const solicitarCambioRol = (target: AdminUsuario, nuevoRol: AdminRole) => {
        if (target.uid === usuario.uid || nuevoRol === obtenerRol(target)) return;
        if (nuevoRol === 'admin' || (target.esVendedor && nuevoRol !== 'vendedor')) {
            setConfirmacion({ tipo: 'rol', usuario: target, nuevoRol });
            return;
        }
        void cambiarRolDirecto(target, nuevoRol);
    };

    const borrarUsuario = (target: AdminUsuario) => {
        setConfirmacion({ tipo: 'borrar', usuario: target });
    };

    const confirmarAccion = async () => {
        if (!confirmacion) return;
        const accion = confirmacion;
        try {
            setError('');
            setCambiandoUid(accion.usuario.uid);
            setConfirmando(true);
            if (accion.tipo === 'rol') {
                await cambiarRol(accion.usuario.uid, accion.nuevoRol);
                recargarUsuarios();
                setConfirmacion(null);
                mostrarToast(
                    `${normalizarNombre(accion.usuario.nombre)} ahora tiene rol de ${accion.nuevoRol}.`,
                    'success',
                );
            } else {
                await eliminarUsuario(accion.usuario.uid);
                recargarUsuarios();
                setConfirmacion(null);
                mostrarToast(`Se eliminó a ${normalizarNombre(accion.usuario.nombre)}.`, 'success');
            }
        } catch (e: unknown) {
            mostrarToast(mensajeError(e), 'error');
        } finally {
            setConfirmando(false);
            setCambiandoUid(null);
        }
    };

    const copiarCorreo = async (target: AdminUsuario) => {
        if (!navigator.clipboard?.writeText) {
            mostrarToast('No se pudo acceder al portapapeles en este navegador.', 'error');
            return;
        }
        try {
            await navigator.clipboard.writeText(target.email);
            mostrarToast('Correo copiado al portapapeles.', 'success');
        } catch {
            mostrarToast('No se pudo copiar el correo.', 'error');
        }
    };

    const deshacerCambio = async () => {
        if (!toast?.deshacer) return;
        const accionDeshacer = toast.deshacer;
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
        setDeshaciendo(true);
        try {
            await accionDeshacer();
            mostrarToast('Cambio deshecho.', 'success');
        } catch (e: unknown) {
            mostrarToast(mensajeError(e), 'error');
        } finally {
            setDeshaciendo(false);
        }
    };

    const alternarOrden = (clave: ClaveOrden) => {
        if (claveOrden === clave) {
            setOrdenAscendente((ascendente) => !ascendente);
        } else {
            setClaveOrden(clave);
            setOrdenAscendente(true);
        }
    };

    const seleccionarTab = (nextTab: string) => {
        const selected = ADMIN_TABS.find((item) => item.id === nextTab);
        if (!selected) return;
        setTab(selected.id);
        if (selected.id === 'usuarios') recargarUsuarios();
    };

    const confirmacionQuitaVendedor =
        confirmacion?.tipo === 'rol' &&
        confirmacion.usuario.esVendedor &&
        confirmacion.nuevoRol !== 'vendedor';

    if (tab === 'analista') {
        return (
            <Suspense fallback={<div className="analista-state" role="status">Cargando análisis…</div>}>
                <AnalistaTab
                    tema={tema}
                    onToggleTema={onToggleTema}
                    usuario={usuario}
                    onLogout={onLogout}
                    onSelectTab={seleccionarTab}
                />
            </Suspense>
        );
    }

    return (
        <main className="vcm-page vcm-admin-page flex flex-col items-center px-5 pb-12 pt-8">
            <div className="admin-mobile-topbar">
                <BackToStore className="admin-mobile-back" />
                <button
                    type="button"
                    className="admin-mobile-theme-toggle"
                    aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                    onClick={onToggleTema}
                >
                    {tema === 'dark' ? '☀' : '☾'}
                </button>
            </div>
            <BackToStore className="admin-desktop-back mb-8 self-start" />

            <div className="vcm-card w-full max-w-[1600px] overflow-hidden shadow-2xl">
                <div className="vcm-hero vcm-admin-hero px-8 py-9 max-[480px]:px-5">
                    <BrandBlocks variant="hero" />
                    <div key={tab} className="vcm-hero__content max-w-2xl pr-[12%]">
                        <span className="vcm-eyebrow">Tienda UCN · Administración</span>
                        <h1 className="mt-3 text-3xl font-extrabold tracking-tight max-[480px]:text-2xl">{CONTENIDO_TAB[tab].titulo}</h1>
                        <p className="mt-2 text-sm opacity-90">{CONTENIDO_TAB[tab].descripcion}</p>
                        <div className="admin-hero-meta mt-4 flex flex-wrap items-center gap-3">
                            <p className="text-xs opacity-80"><span>Sesión</span> · {usuario.email}</p>
                            <button
                                type="button"
                                className="vcm-btn vcm-btn--surface vcm-btn--sm admin-export-button"
                                onClick={() => void manejarExportarTodo()}
                                disabled={exportandoTodo}
                                aria-busy={exportandoTodo}
                            >
                                {exportandoTodo ? 'Exportando...' : 'Exportar todo'}
                            </button>
                            <UserAvatarMenu
                                className="admin-mobile-account"
                                usuario={usuario}
                                tema={tema}
                                onToggleTema={onToggleTema}
                                onLogin={() => navigate('/login')}
                                onPerfil={() => navigate('/perfil')}
                                onReservas={() => navigate('/reservas')}
                                onMisHorarios={() => navigate('/mis-horarios')}
                                onVendedorReservas={() => navigate('/vendedor/reservas')}
                                onMisVentas={() => navigate('/vendedor/ventas')}
                                onAdmin={() => setTab('inicio')}
                                onLogout={onLogout}
                            />
                        </div>
                    </div>
                </div>
                <div className="vcm-bar" aria-hidden="true" />
                <MobileScrollableBar
                    className="admin-mobile-tabs"
                    items={ADMIN_TABS}
                    activeId={tab}
                    ariaLabel="Secciones del panel"
                    role="tablist"
                    itemRole="tab"
                    onSelect={seleccionarTab}
                />

                <div className="p-8 max-[480px]:p-5">
                    <div className="admin-tabs-scroll">
                        <div className="admin-tabs" role="tablist" aria-label="Secciones del panel">
                            {ADMIN_TABS.map((t) => (
                                <button
                                    key={t.id}
                                    type="button"
                                    role="tab"
                                    aria-selected={tab === t.id}
                                    onClick={() => seleccionarTab(t.id)}
                                    className={`vcm-chip${tab === t.id ? ' vcm-chip--active' : ''}`}
                                >
                                    {t.label}
                                </button>
                            ))}
                        </div>
                        <p className="admin-tabs-hint" aria-hidden="true">Desliza para ver todas las secciones →</p>
                    </div>

                    {errorVisible && <p className="vcm-alert mt-4 text-center" role="alert">{errorVisible}</p>}
                    {exito && <p className="vcm-alert vcm-alert--success mt-4 text-center" role="status">{exito}</p>}

                    <Suspense fallback={<div className="vcm-spinner mt-8" role="status">Cargando sección...</div>}>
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

                        {tab === 'vendedores' && <VendedoresTab />}

                        {tab === 'usuarios' && (
                            <>
                                <AdminSectionHeader titulo="Usuarios" className="mt-6">
                                    <div className="admin-users-toolbar">
                                        <label className="admin-users-search">
                                            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                                                <circle cx="8.8" cy="8.8" r="5.8" stroke="currentColor" strokeWidth="1.6" />
                                                <path d="m13.2 13.2 4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                                            </svg>
                                            <input
                                                type="search"
                                                className="vcm-input vcm-input--sm"
                                                placeholder="Buscar usuario o correo..."
                                                aria-label="Buscar usuarios por nombre o correo"
                                                value={busquedaUsuarios}
                                                onChange={(event) => setBusquedaUsuarios(event.target.value)}
                                            />
                                            {busquedaUsuarios && (
                                                <button
                                                    type="button"
                                                    className="admin-users-search__clear"
                                                    aria-label="Limpiar búsqueda"
                                                    title="Limpiar búsqueda"
                                                    onClick={() => setBusquedaUsuarios('')}
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </label>
                                        <div className="admin-users-filters" role="group" aria-label="Filtrar usuarios por rol">
                                            {([
                                                ['todos', 'Todos'],
                                                ['usuario', 'Usuario'],
                                                ['vendedor', 'Vendedor'],
                                                ['admin', 'Admin'],
                                            ] as const).map(([filtro, etiqueta]) => (
                                                <button
                                                    key={filtro}
                                                    type="button"
                                                    className="admin-users-filter"
                                                    aria-pressed={filtroRol === filtro}
                                                    onClick={() => seleccionarFiltroRol(filtro)}
                                                >
                                                    {etiqueta}
                                                </button>
                                            ))}
                                        </div>
                                        <p className="admin-users-result-count" aria-live="polite">
                                            <strong>{cantidadResultados}</strong> {cantidadResultados === 1 ? 'usuario' : 'usuarios'}
                                        </p>
                                        <button
                                            type="button"
                                            className="vcm-btn vcm-btn--primary vcm-btn--sm"
                                            onClick={() => setPrecargaAbierta(true)}
                                        >
                                            Precargar usuario
                                        </button>
                                        <button
                                            type="button"
                                            className="vcm-btn vcm-btn--surface vcm-btn--sm admin-users-export"
                                            onClick={() => void manejarExportarUsuarios()}
                                            disabled={exportandoUsuarios}
                                            aria-busy={exportandoUsuarios}
                                        >
                                            {exportandoUsuarios ? 'Exportando...' : 'Exportar Excel'}
                                        </button>
                                    </div>
                                </AdminSectionHeader>
                                <div className="admin-mobile-filters admin-users-mobile-filters">
                                    <MobileFilterSheet<FiltrosUsuarioMovil>
                                        title="Filtros de usuarios"
                                        values={{
                                            rol: filtroRol,
                                            orden: `${claveOrden}-${ordenAscendente ? 'asc' : 'desc'}` as OrdenUsuarioMovil,
                                        }}
                                        emptyValue={{ rol: 'todos', orden: 'nombre-asc' }}
                                        activeCount={Number(filtroRol !== 'todos') + Number(claveOrden !== 'nombre' || !ordenAscendente) + Number(Boolean(busquedaUsuarios.trim()))}
                                        sortLabel={`${claveOrden === 'nombre' ? 'Nombre' : 'Rol'} · ${ordenAscendente ? 'A-Z' : 'Z-A'}`}
                                        onApply={(filters) => {
                                            seleccionarFiltroRol(filters.rol);
                                            const [campo, direccion] = filters.orden.split('-');
                                            setClaveOrden(campo === 'rol' ? 'rol' : 'nombre');
                                            setOrdenAscendente(direccion === 'asc');
                                        }}
                                    >
                                        {(draft, update, section) => (
                                            <>
                                                <MobileFilterAccordion title="Rol" open={section === 'filters'}>
                                                    <MobileFilterChoices
                                                        value={draft.rol}
                                                        options={[
                                                            { value: 'todos', label: 'Todos' },
                                                            { value: 'usuario', label: 'Usuario' },
                                                            { value: 'vendedor', label: 'Vendedor' },
                                                            { value: 'admin', label: 'Admin' },
                                                        ]}
                                                        onChange={(value) => update('rol', value)}
                                                    />
                                                </MobileFilterAccordion>
                                                <MobileFilterAccordion title="Ordenar por" open={section === 'sort'}>
                                                    <MobileFilterChoices
                                                        value={draft.orden}
                                                        options={[
                                                            { value: 'nombre-asc', label: 'Nombre A-Z' },
                                                            { value: 'nombre-desc', label: 'Nombre Z-A' },
                                                            { value: 'rol-asc', label: 'Rol A-Z' },
                                                            { value: 'rol-desc', label: 'Rol Z-A' },
                                                        ]}
                                                        onChange={(value) => update('orden', value)}
                                                    />
                                                </MobileFilterAccordion>
                                            </>
                                        )}
                                    </MobileFilterSheet>
                                    <MobileAppliedFilterChips
                                        chips={[
                                            ...(busquedaUsuarios.trim()
                                                ? [{ id: 'users-search', label: `Búsqueda: ${busquedaUsuarios.trim()}`, onRemove: () => setBusquedaUsuarios('') }]
                                                : []),
                                            ...(filtroRol !== 'todos'
                                                ? [{ id: 'users-role', label: `Rol: ${filtroRol}`, onRemove: () => seleccionarFiltroRol('todos') }]
                                                : []),
                                            ...(claveOrden !== 'nombre' || !ordenAscendente
                                                ? [{
                                                    id: 'users-order',
                                                    label: `Orden: ${claveOrden === 'nombre' ? 'Nombre' : 'Rol'} ${ordenAscendente ? 'A-Z' : 'Z-A'}`,
                                                    onRemove: () => { setClaveOrden('nombre'); setOrdenAscendente(true); },
                                                }]
                                                : []),
                                        ]}
                                    />
                                </div>
                                {precargaAbierta && (
                                    <PrecargarUsuarioModal
                                        onCerrar={() => setPrecargaAbierta(false)}
                                        onGuardar={recargarUsuarios}
                                    />
                                )}

                                {cargando && usuarios.length === 0 ? (
                                    <div className="vcm-spinner mt-8">Cargando usuarios...</div>
                                ) : (
                                    <>
                                        {usuariosFiltrados.length > 0 ? (
                                            <div
                                                aria-busy={cargando}
                                                className={`vcm-admin-table-shell vcm-admin-table-shell--users mt-3 transition-opacity ${cargando ? 'opacity-60' : ''}`}
                                            >
                                                <table className="vcm-admin-table vcm-admin-table--users">
                                                    <thead className="vcm-thead">
                                                        <tr>
                                                            <th aria-sort={claveOrden === 'nombre' ? (ordenAscendente ? 'ascending' : 'descending') : 'none'}>
                                                                <button type="button" className="admin-users-sort" onClick={() => alternarOrden('nombre')}>
                                                                    Usuario
                                                                    <span aria-hidden="true">{claveOrden === 'nombre' ? (ordenAscendente ? '↑' : '↓') : '↕'}</span>
                                                                </button>
                                                            </th>
                                                            <th>Proveedor</th>
                                                            <th aria-sort={claveOrden === 'rol' ? (ordenAscendente ? 'ascending' : 'descending') : 'none'}>
                                                                <button type="button" className="admin-users-sort" onClick={() => alternarOrden('rol')}>
                                                                    Rol
                                                                    <span aria-hidden="true">{claveOrden === 'rol' ? (ordenAscendente ? '↑' : '↓') : '↕'}</span>
                                                                </button>
                                                            </th>
                                                            <th>Acciones</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {usuariosFiltrados.map((persona) => {
                                                            const esTu = persona.uid === usuario.uid;
                                                            const rolActual = obtenerRol(persona);
                                                            const proveedorGoogle = persona.proveedorAuth.toLowerCase().includes('google');
                                                            const nombre = normalizarNombre(persona.nombre);
                                                            const inhabilitado = esTu || cambiandoUid !== null;
                                                            return (
                                                                <tr key={persona.uid}>
                                                                    <td>
                                                                        <div className="admin-user-identity">
                                                                            <span className="admin-user-avatar" aria-hidden="true">
                                                                                {nombre.trim().charAt(0).toLocaleUpperCase('es-CL')}
                                                                            </span>
                                                                            <span className="admin-user-identity__text">
                                                                                <span className="admin-user-identity__name">
                                                                                    {nombre}
                                                                                    {esTu && <span className="admin-user-self">Tú</span>}
                                                                                </span>
                                                                                <span className="admin-user-identity__email">{persona.email}</span>
                                                                            </span>
                                                                        </div>
                                                                    </td>
                                                                    <td>
                                                                        <span className="admin-user-provider">
                                                                            {proveedorGoogle ? (
                                                                                <span className="admin-user-provider__google" aria-hidden="true">G</span>
                                                                            ) : (
                                                                                <svg className="admin-user-provider__icon" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                                                                                    <rect x="3" y="4" width="14" height="12" rx="2" stroke="currentColor" strokeWidth="1.5" />
                                                                                    <path d="m4 6 6 5 6-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                                                                                </svg>
                                                                            )}
                                                                            {proveedorGoogle ? 'Google' : 'Correo'}
                                                                        </span>
                                                                    </td>
                                                                    <td>
                                                                        <RoleSelect
                                                                            id={`admin-user-role-${persona.uid}`}
                                                                            value={rolActual}
                                                                            disabled={inhabilitado}
                                                                            loading={cambiandoUid === persona.uid}
                                                                            title={esTu ? 'No puedes cambiar tu propio rol' : undefined}
                                                                            onChange={(rol) => solicitarCambioRol(persona, rol)}
                                                                        />
                                                                    </td>
                                                                    <td>
                                                                        <RowMenu
                                                                            label={nombre}
                                                                            onCopyEmail={() => void copiarCorreo(persona)}
                                                                            onChangeRole={!esTu ? () => document.getElementById(`admin-user-role-${persona.uid}`)?.focus() : undefined}
                                                                            onDelete={!esTu ? () => borrarUsuario(persona) : undefined}
                                                                        />
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>
                                        ) : (
                                            <div className="admin-users-empty" role="status">
                                                <span className="admin-users-empty__icon" aria-hidden="true">
                                                    <svg viewBox="0 0 24 24" fill="none">
                                                        <circle cx="10.8" cy="10.8" r="6.8" stroke="currentColor" strokeWidth="1.7" />
                                                        <path d="m16 16 4 4M8 10.8h5.6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                                                    </svg>
                                                </span>
                                                <h3>No encontramos usuarios</h3>
                                                <p>Prueba con otro nombre, correo o filtro de rol.</p>
                                                <button
                                                    type="button"
                                                    className="vcm-btn vcm-btn--surface vcm-btn--sm"
                                                    onClick={() => {
                                                        setBusquedaUsuarios('');
                                                        seleccionarFiltroRol('todos');
                                                    }}
                                                >
                                                    Limpiar búsqueda y filtros
                                                </button>
                                            </div>
                                        )}
                                        <PaginationControls
                                            page={paginaUsuario}
                                            limit={limiteUsuarios}
                                            total={paginaUsuarios.total}
                                            totalPages={paginaUsuarios.totalPages}
                                            onPageChange={setPaginaUsuario}
                                            onLimitChange={(limit) => { setLimiteUsuarios(limit); setPaginaUsuario(1); }}
                                        />
                                    </>
                                )}
                            </>
                        )}
                    </div>
                    </Suspense>
                </div>
            </div>
            {toast && (
                <div
                    key={toast.id}
                    className={`admin-users-toast admin-users-toast--${toast.tono}`}
                    role={toast.tono === 'error' ? 'alert' : 'status'}
                    aria-live={toast.tono === 'error' ? 'assertive' : 'polite'}
                >
                    <span>{toast.mensaje}</span>
                    {toast.deshacer && (
                        <button type="button" disabled={deshaciendo} onClick={() => void deshacerCambio()}>
                            {deshaciendo ? 'Deshaciendo...' : 'Deshacer'}
                        </button>
                    )}
                    <button
                        type="button"
                        className="admin-users-toast__close"
                        aria-label="Cerrar notificación"
                        onClick={() => setToast(null)}
                    >
                        ×
                    </button>
                </div>
            )}
            <ConfirmModal
                open={confirmacion !== null}
                titleId="admin-users-confirm-title"
                title={
                    confirmacion?.tipo === 'borrar'
                        ? 'Eliminar usuario'
                        : confirmacion?.nuevoRol === 'admin'
                            ? 'Confirmar rol de administrador'
                            : 'Quitar rol de vendedor'
                }
                description={
                    confirmacion?.tipo === 'borrar'
                        ? `¿Eliminar a ${normalizarNombre(confirmacion.usuario.nombre)}? Esta acción no se puede deshacer.`
                        : confirmacionQuitaVendedor
                            ? `Al cambiar el rol de ${normalizarNombre(confirmacion!.usuario.nombre)}, también se eliminarán sus horarios asignados.`
                        : confirmacion?.nuevoRol === 'admin'
                            ? `Al hacer administrador a ${normalizarNombre(confirmacion.usuario.nombre)}, obtendrá acceso para gestionar usuarios, ventas, inventario y vendedores.`
                            : ''
                }
                confirmText={
                    confirmacion?.tipo === 'borrar'
                        ? 'Eliminar usuario'
                        : confirmacion?.nuevoRol === 'admin'
                            ? 'Hacer administrador'
                            : 'Quitar rol de vendedor'
                }
                destructive={confirmacion?.tipo === 'borrar' || confirmacionQuitaVendedor}
                loading={confirmando}
                onCancel={() => {
                    if (!confirmando) setConfirmacion(null);
                }}
                onConfirm={() => void confirmarAccion()}
            >
                {confirmacion?.tipo === 'borrar' && (
                    <div className="admin-confirm-user">
                        <span className="admin-user-avatar" aria-hidden="true">
                            {normalizarNombre(confirmacion.usuario.nombre).trim().charAt(0).toLocaleUpperCase('es-CL')}
                        </span>
                        <span>
                            <strong>{normalizarNombre(confirmacion.usuario.nombre)}</strong>
                            <span>{confirmacion.usuario.email}</span>
                        </span>
                    </div>
                )}
            </ConfirmModal>
        </main>
    );
}
