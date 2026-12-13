import { useEffect, useState } from 'react';
import axios from 'axios';
import { formatearCLP } from '../utils/precio';
import {
    obtenerResumen,
    type AlertaStock,
    type ResumenProducto,
    type ResumenDashboard,
} from '../services/dashboard.service';
import CountUp from '../components/brand/CountUp';
import PaginationControls from '../components/PaginationControls';
import AdminSectionHeader from '../components/AdminSectionHeader';
import MobileFilterSheet, {
    MobileAppliedFilterChips,
    MobileFilterAccordion,
    MobileFilterChoices,
    MobileFilterEmptyState,
} from '../components/MobileFilterSheet';

const botonSecundarioCls = 'vcm-btn vcm-btn--surface vcm-btn--sm';

function num(n: number): string {
    return n.toLocaleString('es-CL');
}

function pct(n: number): string {
    return `${n.toLocaleString('es-CL', { maximumFractionDigits: 1 })} %`;
}

interface KpiCardProps {
    etiqueta: string;
    valor: string;
    acento?: boolean;
    /** 0–100: muestra una barra de avance animada bajo el valor. */
    progreso?: number;
}

function KpiCard({ etiqueta, valor, acento, progreso }: KpiCardProps) {
    return (
        <div className={`vcm-kpi${acento ? ' vcm-kpi--accent' : ''}`}>
            <p className="vcm-kpi__label">{etiqueta}</p>
            <p className="vcm-kpi__value"><CountUp texto={valor} /></p>
            {progreso !== undefined && (
                <div className="vcm-kpi__bar" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, Math.max(0, progreso))}%` }} />
                </div>
            )}
        </div>
    );
}

function badgeEstado(estado: AlertaStock['estado'] | 'AGOTADO') {
    const estilos: Record<AlertaStock['estado'], string> = {
        CRITICO: 'border-red-400/40 bg-red-500/20 text-red-200',
        BAJO: 'border-amber-400/40 bg-amber-500/20 text-amber-200',
        NORMAL: 'border-emerald-400/40 bg-emerald-500/20 text-emerald-200',
        ALTO: 'border-cyan-400/40 bg-cyan-500/20 text-cyan-200',
    };
    if (estado === 'AGOTADO') return 'rounded-full border px-2.5 py-1 text-xs font-bold admin-inventory-status--empty';
    return `rounded-full border px-2.5 py-1 text-xs font-bold ${estilos[estado]}`;
}

function TituloSeccion({ children }: { children: string }) {
    return <AdminSectionHeader titulo={children} />;
}

function mensajeError(e: unknown): string {
    if (axios.isAxiosError(e)) {
        const msg = (e.response?.data as { message?: string | string[] })?.message;
        if (Array.isArray(msg)) return msg.join(', ');
        if (msg) return msg;
    }
    return 'No se pudo cargar el resumen. Revisa tu conexión.';
}

interface DashboardTabProps {
    tema: 'dark' | 'light';
    onToggleTema: () => void;
}

function TablaProductos({
    productos,
    filtrosActivos,
    onLimpiarFiltros,
}: {
    productos: ResumenProducto[];
    filtrosActivos: boolean;
    onLimpiarFiltros: () => void;
}) {
    return (
        <>
            <div className="vcm-admin-table-shell mt-3 overflow-x-auto rounded-lg border border-[var(--border)]">
                <table className="vcm-admin-table vcm-admin-table--dashboard-products w-full min-w-[650px] border-collapse text-left text-sm">
                        <thead className="vcm-thead border-y border-[var(--border)] text-[11px] font-bold uppercase tracking-wide">
                            <tr>
                                <th className="px-3 py-2 font-semibold">Producto</th>
                                <th className="px-3 py-2 text-center font-semibold">Stock</th>
                                <th className="px-3 py-2 text-center font-semibold">Cant. inicial</th>
                                <th className="px-3 py-2 text-center font-semibold">Vendidos</th>
                                <th className="px-3 py-2 text-center font-semibold">% vendido</th>
                                <th className="px-3 py-2 text-center font-semibold">Ingreso normal</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--border)]">
                            {productos.map((prod) => (
                                <tr className="hover:bg-[var(--primary-soft)]" key={prod.codigoProducto}>
                                    <td className="px-3 py-2">
                                        <p className="font-medium text-[var(--text)]">{prod.nombre}</p>
                                        <p className="font-mono text-[10px] text-[var(--text-muted)]">{prod.codigoProducto}</p>
                                    </td>
                                    <td className="px-3 py-2 text-center tabular-nums text-[var(--text-soft)]">{num(prod.stock)}</td>
                                    <td className="px-3 py-2 text-center tabular-nums text-[var(--text-soft)]">{num(prod.cantInicial)}</td>
                                    <td className="px-3 py-2 text-center tabular-nums text-[var(--text-soft)]">{num(prod.vendidos)}</td>
                                    <td className="px-3 py-2 text-center tabular-nums text-[var(--text-soft)]">{pct(prod.porcentajeVendido)}</td>
                                    <td className="px-3 py-2 text-center tabular-nums text-[var(--text-soft)]">{formatearCLP(prod.ingresoNormal)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                {productos.length === 0 && (
                    <>
                        <p className="admin-desktop-empty py-6 text-center text-sm text-[var(--text-muted)]">No hay productos que coincidan.</p>
                        <MobileFilterEmptyState active={filtrosActivos} onClear={onLimpiarFiltros} />
                    </>
                )}
            </div>
        </>
    );
}

function TablaAlertas({
    alertas,
    filtrosActivos,
    onLimpiarFiltros,
}: {
    alertas: AlertaStock[];
    filtrosActivos: boolean;
    onLimpiarFiltros: () => void;
}) {
    if (alertas.length === 0) {
        return (
            <>
                <p className="admin-desktop-empty mt-3 border-y border-[var(--border)] py-6 text-center text-sm text-[var(--text-muted)]">No hay alertas para estos filtros.</p>
                <MobileFilterEmptyState active={filtrosActivos} onClear={onLimpiarFiltros} />
            </>
        );
    }
    return (
        <>
            <div className="vcm-admin-table-shell mt-3 overflow-x-auto rounded-lg border border-[var(--border)]">
                <table className="vcm-admin-table vcm-admin-table--dashboard-alerts w-full min-w-[560px] border-collapse text-left text-sm">
                            <thead className="vcm-thead border-y border-[var(--border)] text-[11px] font-bold uppercase tracking-wide">
                                <tr>
                                    <th className="px-3 py-2 font-semibold">Producto</th>
                                    <th className="px-3 py-2 text-center font-semibold">Talla / Color</th>
                                    <th className="px-3 py-2 text-center font-semibold">Stock</th>
                                    <th className="px-3 py-2 text-center font-semibold">Estado</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-[var(--border)]">
                                {alertas.map((alerta) => {
                                    const agotado = alerta.stock === 0;
                                    return (
                                        <tr className="hover:bg-[var(--primary-soft)]" key={alerta.sku}>
                                            <td className="px-3 py-2">
                                                <p className="font-medium text-[var(--text)]">{alerta.nombre}</p>
                                                <p className="font-mono text-[10px] text-[var(--text-muted)]">{alerta.codigoProducto}</p>
                                            </td>
                                            <td className="px-3 py-2 text-center text-[var(--text-soft)]">{[alerta.talla && alerta.talla.toLowerCase() !== 'unica' ? alerta.talla : '', alerta.color].filter(Boolean).join(' / ') || '—'}</td>
                                            <td className={`px-3 py-2 text-center font-semibold tabular-nums ${agotado ? 'text-red-400' : 'text-[var(--text-soft)]'}`}>{num(alerta.stock)}</td>
                                            <td className="px-3 py-2 text-center"><span className={badgeEstado(agotado ? 'AGOTADO' : alerta.estado)}>{agotado ? 'Agotado' : alerta.estado}</span></td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
            </div>
        </>
    );
}

export default function DashboardTab({ tema, onToggleTema }: DashboardTabProps) {
    const [resumen, setResumen] = useState<ResumenDashboard | null>(null);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [busquedaProducto, setBusquedaProducto] = useState('');
    const [ordenProducto, setOrdenProducto] = useState('nombre');
    const [busquedaAlerta, setBusquedaAlerta] = useState('');
    const [filtroAlerta, setFiltroAlerta] = useState('todos');
    const [ordenAlerta, setOrdenAlerta] = useState('prioridad');
    const [paginaProductos, setPaginaProductos] = useState(1);
    const [limiteProductos, setLimiteProductos] = useState(10);
    const [paginaAlertas, setPaginaAlertas] = useState(1);
    const [limiteAlertas, setLimiteAlertas] = useState(10);

    const cargar = async () => {
        setError('');
        setCargando(true);
        try {
            setResumen(await obtenerResumen({
                productoPage: paginaProductos, productoLimit: limiteProductos, productoSearch: busquedaProducto, productoOrder: ordenProducto,
                alertaPage: paginaAlertas, alertaLimit: limiteAlertas, alertaSearch: busquedaAlerta, alertaEstado: filtroAlerta, alertaOrder: ordenAlerta,
            }));
        } catch (e) {
            setError(mensajeError(e));
        } finally {
            setCargando(false);
        }
    };

    useEffect(() => {
        let activo = true;
        setError('');
        obtenerResumen({
            productoPage: paginaProductos, productoLimit: limiteProductos, productoSearch: busquedaProducto, productoOrder: ordenProducto,
            alertaPage: paginaAlertas, alertaLimit: limiteAlertas, alertaSearch: busquedaAlerta, alertaEstado: filtroAlerta, alertaOrder: ordenAlerta,
        })
            .then((datos) => {
                if (activo) setResumen(datos);
            })
            .catch((e: unknown) => {
                if (activo) setError(mensajeError(e));
            })
            .finally(() => {
                if (activo) setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, [paginaProductos, limiteProductos, busquedaProducto, ordenProducto, paginaAlertas, limiteAlertas, busquedaAlerta, filtroAlerta, ordenAlerta]);

    if (cargando) {
        return (
            <div className="vcm-spinner mt-8">
                Cargando indicadores...
            </div>
        );
    }

    if (error) {
        return (
            <div className="mt-4 flex flex-col items-center gap-3">
                <p className="vcm-alert w-full text-center" role="alert">{error}</p>
                <button type="button" className={botonSecundarioCls} onClick={() => void cargar()}>
                    Reintentar
                </button>
            </div>
        );
    }

    if (!resumen) return null;

    const { general, ventas, controlTac } = resumen;
    const productosFiltrados = resumen.resumenPorProducto;
    const alertasFiltradas = resumen.alertasStockBajo;
    const ordenesProducto = [
        { value: 'ingreso', label: 'Mayor ingreso' },
        { value: 'stock', label: 'Menor stock' },
        { value: 'vendidos', label: 'Más vendidos' },
        { value: 'porcentaje', label: 'Mayor % vendido' },
        { value: 'nombre', label: 'Nombre A-Z' },
    ] as const;
    const ordenesAlerta = [
        { value: 'prioridad', label: 'Prioridad' },
        { value: 'stock', label: 'Menor stock' },
        { value: 'nombre-az', label: 'Nombre A-Z' },
        { value: 'nombre-za', label: 'Nombre Z-A' },
    ] as const;
    const limpiarFiltrosProducto = () => {
        setBusquedaProducto('');
        setOrdenProducto('nombre');
        setPaginaProductos(1);
    };
    const limpiarFiltrosAlerta = () => {
        setBusquedaAlerta('');
        setFiltroAlerta('todos');
        setOrdenAlerta('prioridad');
        setPaginaAlertas(1);
    };

    return (
        <div>
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[var(--text-soft)]">Indicadores calculados por el servicio de analítica.</p>
                <button type="button" className={botonSecundarioCls} onClick={() => void cargar()}>
                    Refrescar
                </button>
            </div>

            <section className="mt-6">
                <TituloSeccion>Resumen general</TituloSeccion>
                <div className="admin-kpi-grid mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    <KpiCard etiqueta="Productos activos" valor={num(general.totalProductos)} />
                    <KpiCard etiqueta="Unidades iniciales" valor={num(general.totalUnidadesIniciales)} />
                    <KpiCard etiqueta="Stock actual" valor={num(general.stockActualTotal)} />
                    <KpiCard etiqueta="Unidades vendidas" valor={num(general.unidadesVendidas)} />
                    <KpiCard etiqueta="% Vendido" valor={pct(general.porcentajeVendido)} acento progreso={general.porcentajeVendido} />
                </div>
            </section>

            <section className="mt-8 border-t border-[var(--border)] pt-5">
                <TituloSeccion>Ventas</TituloSeccion>
                <div className="admin-kpi-grid mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <KpiCard etiqueta="Total ventas" valor={num(ventas.totalVentas)} />
                    <KpiCard etiqueta="Ventas normales" valor={num(ventas.ventasNormales)} />
                    <KpiCard etiqueta="Ventas TAC" valor={num(ventas.ventasTac)} />
                    <KpiCard etiqueta="Ingreso normal" valor={formatearCLP(ventas.ingresoNormal)} acento />
                    <KpiCard etiqueta="Ingreso TAC" valor={formatearCLP(ventas.ingresoTac)} />
                    <KpiCard etiqueta="Ingreso total" valor={formatearCLP(ventas.ingresoTotal)} acento />
                    <KpiCard etiqueta="Ganancia total" valor={formatearCLP(ventas.gananciaTotal)} acento />
                </div>
            </section>

            <section className="mt-8 border-t border-[var(--border)] pt-5">
                <TituloSeccion>Control TAC</TituloSeccion>
                <div className="admin-kpi-grid mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <KpiCard etiqueta="Total documentos" valor={num(controlTac.totalDocumentos)} />
                    <KpiCard etiqueta="Aprobados" valor={num(controlTac.aprobados)} />
                    <KpiCard etiqueta="Pendientes" valor={num(controlTac.pendientes)} />
                    <KpiCard etiqueta="Monto total" valor={formatearCLP(controlTac.montoTotal)} />
                </div>
            </section>

            <section className="mt-8 border-t border-[var(--border)] pt-5">
                <AdminSectionHeader titulo="Resumen por producto">
                    <div className="admin-toolbar admin-filter-desktop">
                        <button
                            aria-checked={tema === 'dark'}
                            aria-label="Modo oscuro"
                            className="inline-flex items-center gap-2 px-1 py-2 text-xs text-[var(--text-muted)]"
                            onClick={onToggleTema}
                            role="switch"
                            type="button"
                        >
                            Modo oscuro
                            <span className={`relative inline-flex h-5 w-9 shrink-0 rounded-full transition-colors ${tema === 'dark' ? 'bg-[var(--primary)]' : 'bg-[color-mix(in_srgb,var(--text)_28%,transparent)]'}`}>
                                <span
                                    className="pointer-events-none absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform"
                                    style={{ transform: tema === 'dark' ? 'translateX(16px)' : 'translateX(0)' }}
                                />
                            </span>
                        </button>
                        <input
                            aria-label="Buscar producto"
                            className="vcm-input vcm-input--sm"
                            onChange={(event) => { setBusquedaProducto(event.target.value); setPaginaProductos(1); }}
                            placeholder="Buscar producto"
                            type="search"
                            value={busquedaProducto}
                        />
                        <select aria-label="Ordenar productos" className="vcm-select vcm-select--sm" onChange={(event) => { setOrdenProducto(event.target.value); setPaginaProductos(1); }} value={ordenProducto}>
                            {ordenesProducto.map((opcion) => (
                                <option key={opcion.value} value={opcion.value}>{opcion.label}</option>
                            ))}
                        </select>
                    </div>
                </AdminSectionHeader>
                <div className="admin-mobile-filters">
                    <input
                        aria-label="Buscar producto"
                        className="vcm-input admin-mobile-filter-search"
                        onChange={(event) => { setBusquedaProducto(event.target.value); setPaginaProductos(1); }}
                        placeholder="Buscar producto"
                        type="search"
                        value={busquedaProducto}
                    />
                    <MobileFilterSheet
                        title="Filtros de productos"
                        values={{ orden: ordenProducto }}
                        emptyValue={{ orden: 'nombre' }}
                        activeCount={Number(Boolean(busquedaProducto.trim())) + Number(ordenProducto !== 'nombre')}
                        sortLabel={ordenesProducto.find((opcion) => opcion.value === ordenProducto)?.label}
                        onApply={(filters) => {
                            setOrdenProducto(filters.orden);
                            setPaginaProductos(1);
                        }}
                    >
                        {(draft, update, section) => (
                            <MobileFilterAccordion title="Ordenar por" open={section === 'sort' || section === 'filters'}>
                                <MobileFilterChoices
                                    value={draft.orden}
                                    options={[...ordenesProducto]}
                                    onChange={(value) => update('orden', value)}
                                />
                            </MobileFilterAccordion>
                        )}
                    </MobileFilterSheet>
                    <MobileAppliedFilterChips
                        chips={[
                            ...(busquedaProducto.trim()
                                ? [{ id: 'producto-search', label: `Búsqueda: ${busquedaProducto.trim()}`, onRemove: () => { setBusquedaProducto(''); setPaginaProductos(1); } }]
                                : []),
                            ...(ordenProducto !== 'nombre'
                                ? [{ id: 'producto-order', label: `Orden: ${ordenesProducto.find((opcion) => opcion.value === ordenProducto)?.label ?? ''}`, onRemove: () => { setOrdenProducto('nombre'); setPaginaProductos(1); } }]
                                : []),
                        ]}
                    />
                </div>
                <TablaProductos
                    productos={productosFiltrados}
                    filtrosActivos={Boolean(busquedaProducto.trim()) || ordenProducto !== 'nombre'}
                    onLimpiarFiltros={limpiarFiltrosProducto}
                />
                <div className="mt-2 overflow-hidden rounded-lg border border-[var(--border)]">
                    <PaginationControls page={resumen.productoPage} limit={resumen.productoLimit} total={resumen.resumenPorProductoTotal} totalPages={resumen.productoTotalPages} onPageChange={setPaginaProductos} onLimitChange={(limite) => { setPaginaProductos(1); setLimiteProductos(limite); }} />
                </div>
            </section>

            <section className="mt-6 border-t border-[var(--border)] pt-5">
                <AdminSectionHeader
                    titulo="Alertas de stock bajo"
                    descripcion={`${num(resumen.alertasStockBajoTotal)} variantes requieren atención`}
                >
                    <div className="admin-toolbar admin-filter-desktop">
                        <input
                            aria-label="Buscar alerta"
                            className="vcm-input vcm-input--sm"
                            onChange={(event) => { setBusquedaAlerta(event.target.value); setPaginaAlertas(1); }}
                            placeholder="Buscar alerta"
                            type="search"
                            value={busquedaAlerta}
                        />
                        <select aria-label="Filtrar alertas por estado" className="vcm-select vcm-select--sm" onChange={(event) => { setFiltroAlerta(event.target.value); setPaginaAlertas(1); }} value={filtroAlerta}>
                            <option value="todos">Todos los estados</option>
                            <option value="agotado">Agotado</option>
                            <option value="critico">Crítico</option>
                            <option value="bajo">Bajo</option>
                        </select>
                        <select aria-label="Ordenar alertas" className="vcm-select vcm-select--sm" onChange={(event) => { setOrdenAlerta(event.target.value); setPaginaAlertas(1); }} value={ordenAlerta}>
                            <option value="prioridad">Prioridad</option>
                            <option value="stock">Menor stock</option>
                            <option value="nombre-az">Nombre A-Z</option>
                            <option value="nombre-za">Nombre Z-A</option>
                        </select>
                    </div>
                </AdminSectionHeader>
                <div className="admin-mobile-filters">
                    <input
                        aria-label="Buscar alerta"
                        className="vcm-input admin-mobile-filter-search"
                        onChange={(event) => { setBusquedaAlerta(event.target.value); setPaginaAlertas(1); }}
                        placeholder="Buscar alerta"
                        type="search"
                        value={busquedaAlerta}
                    />
                    <MobileFilterSheet
                        title="Filtros de alertas"
                        values={{ estado: filtroAlerta, orden: ordenAlerta }}
                        emptyValue={{ estado: 'todos', orden: 'prioridad' }}
                        activeCount={Number(Boolean(busquedaAlerta.trim())) + Number(filtroAlerta !== 'todos') + Number(ordenAlerta !== 'prioridad')}
                        sortLabel={ordenesAlerta.find((opcion) => opcion.value === ordenAlerta)?.label}
                        onApply={(filters) => {
                            setFiltroAlerta(filters.estado);
                            setOrdenAlerta(filters.orden);
                            setPaginaAlertas(1);
                        }}
                    >
                        {(draft, update, section) => (
                            <>
                                <MobileFilterAccordion title="Estado" open={section === 'filters'}>
                                    <MobileFilterChoices
                                        value={draft.estado}
                                        options={[
                                            { value: 'todos', label: 'Todos los estados' },
                                            { value: 'agotado', label: 'Agotado' },
                                            { value: 'critico', label: 'Crítico' },
                                            { value: 'bajo', label: 'Bajo' },
                                        ]}
                                        onChange={(value) => update('estado', value)}
                                    />
                                </MobileFilterAccordion>
                                <MobileFilterAccordion title="Ordenar por" open={section === 'sort'}>
                                    <MobileFilterChoices
                                        value={draft.orden}
                                        options={[...ordenesAlerta]}
                                        onChange={(value) => update('orden', value)}
                                    />
                                </MobileFilterAccordion>
                            </>
                        )}
                    </MobileFilterSheet>
                    <MobileAppliedFilterChips
                        chips={[
                            ...(busquedaAlerta.trim()
                                ? [{ id: 'alerta-search', label: `Búsqueda: ${busquedaAlerta.trim()}`, onRemove: () => { setBusquedaAlerta(''); setPaginaAlertas(1); } }]
                                : []),
                            ...(filtroAlerta !== 'todos'
                                ? [{ id: 'alerta-status', label: `Estado: ${filtroAlerta}`, onRemove: () => { setFiltroAlerta('todos'); setPaginaAlertas(1); } }]
                                : []),
                            ...(ordenAlerta !== 'prioridad'
                                ? [{ id: 'alerta-order', label: `Orden: ${ordenesAlerta.find((opcion) => opcion.value === ordenAlerta)?.label ?? ''}`, onRemove: () => { setOrdenAlerta('prioridad'); setPaginaAlertas(1); } }]
                                : []),
                        ]}
                    />
                </div>
                <TablaAlertas
                    alertas={alertasFiltradas}
                    filtrosActivos={Boolean(busquedaAlerta.trim()) || filtroAlerta !== 'todos' || ordenAlerta !== 'prioridad'}
                    onLimpiarFiltros={limpiarFiltrosAlerta}
                />
                <div className="mt-2 overflow-hidden rounded-lg border border-[var(--border)]">
                    <PaginationControls page={resumen.alertaPage} limit={resumen.alertaLimit} total={resumen.alertasStockBajoTotal} totalPages={resumen.alertaTotalPages} onPageChange={setPaginaAlertas} onLimitChange={(limite) => { setPaginaAlertas(1); setLimiteAlertas(limite); }} />
                </div>
            </section>
        </div>
    );
}
