import { lazy, Suspense, useState } from 'react';
import type { FormEvent } from 'react';
import axios from 'axios';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import {
  obtenerAnalisis,
  type FiltrosAnalisis,
} from '../services/analytics.service';
import BackToStore from '../components/BackToStore';
import AnalistaKpiCards from './AnalistaKpiCards';
import AnalistaForecastTable from './AnalistaForecastTable';
import AnalistaSummaryCard from './AnalistaSummaryCard';
import UserAvatarMenu from '../components/UserAvatarMenu';
import type { Usuario } from '../services/auth.service';
import { useNavigate } from 'react-router-dom';
import MobileScrollableBar from '../components/MobileScrollableBar';
import MobileFilterSheet, {
  MobileAppliedFilterChips,
  MobileFilterAccordion,
  MobileFilterChoices,
  MobileFilterEmptyState,
} from '../components/MobileFilterSheet';
import { ADMIN_TABS, type AdminTabId } from './adminTabs';

const AnalistaMainChart = lazy(() => import('./AnalistaMainChart'));
const AnalistaTopProductsCard = lazy(() => import('./AnalistaTopProductsCard'));

interface Categoria { idCategoria: number; nombre: string }
interface Producto { codigoProducto: string; nombre: string; categoria: string }
type FiltrosBorrador = FiltrosAnalisis;
interface FiltrosEnviados { filtros: FiltrosAnalisis; run: number }
interface FiltrosAnalisisMovil {
  mesesHist: number;
  categoria: string;
  productoId: string;
  meses: number;
}

function mensajeErrorAnalisis(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as { detail?: unknown; message?: unknown } | undefined;
    const detalle = data?.detail ?? data?.message;
    if (Array.isArray(detalle)) return detalle.map(String).join(', ');
    if (typeof detalle === 'string' && detalle.trim()) return detalle;
    if (error.response) return `El servicio de análisis respondió con el código ${error.response.status}.`;
    if (error.code === 'ERR_NETWORK') return 'No se pudo conectar con el servicio de análisis. Comprueba que los servicios estén activos.';
  }
  if (error instanceof Error && error.message) return error.message;
  return 'No se pudo obtener el análisis. Inténtalo nuevamente.';
}

interface AnalistaTabProps {
  tema: 'dark' | 'light';
  onToggleTema: () => void;
  usuario: Usuario;
  onLogout: () => void;
  onSelectTab: (tab: AdminTabId) => void;
}

export default function AnalistaTab({ tema, onToggleTema, usuario, onLogout, onSelectTab }: AnalistaTabProps) {
  const [sidebarOpen, setSidebarOpen] = useState(() => !window.matchMedia('(max-width: 1024px)').matches);
  const [draft, setDraft] = useState<FiltrosBorrador>({ mesesHist: 12, meses: 3 });
  const [enviados, setEnviados] = useState<FiltrosEnviados | null>(null);
  const navigate = useNavigate();

  const catalogo = useQuery({
    queryKey: ['analista-filtros-catalogo'],
    queryFn: async ({ signal }) => {
      const [categorias, productos] = await Promise.all([
        api.get<Categoria[]>('/productos/categorias', { signal }),
        api.get<Producto[]>('/productos', { signal }),
      ]);
      const unicos = new Map<string, Producto>();
      for (const producto of productos.data) unicos.set(producto.codigoProducto, producto);
      return { categorias: categorias.data, productos: [...unicos.values()] };
    },
  });

  const analisis = useQuery({
    queryKey: ['analista-resultado', enviados],
    enabled: enviados !== null,
    queryFn: ({ signal }) => obtenerAnalisis(enviados!.filtros, signal),
  });

  const resultado = analisis.data;
  const tieneVentas = Boolean(resultado && resultado.ingresos.datos.length > 0);

  const aplicarAnalisis = (filtros: FiltrosAnalisis) => {
    setDraft(filtros);
    setEnviados({
      filtros: { ...filtros },
      run: Date.now(),
    });
  };

  const analizar = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    aplicarAnalisis(draft);
  };

  const actualizar = <K extends keyof FiltrosBorrador>(campo: K, valor: FiltrosBorrador[K]) => {
    setDraft((actual) => ({ ...actual, [campo]: valor }));
  };

  return (
    <>
    <div className="admin-mobile-topbar analista-mobile-topbar">
      <BackToStore className="admin-mobile-back" />
      <button
        type="button"
        className="admin-mobile-theme-toggle"
        aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        onClick={onToggleTema}
      >
        {tema === 'dark' ? '☀' : '☾'}
      </button>
      <UserAvatarMenu
        className="analista-mobile-account"
        usuario={usuario}
        tema={tema}
        onToggleTema={onToggleTema}
        onLogin={() => navigate('/login')}
        onPerfil={() => navigate('/perfil')}
        onReservas={() => navigate('/reservas')}
        onMisHorarios={() => navigate('/mis-horarios')}
        onVendedorReservas={() => navigate('/vendedor/reservas')}
        onMisVentas={() => navigate('/vendedor/ventas')}
        onAdmin={() => navigate('/admin')}
        onLogout={onLogout}
      />
    </div>
    <MobileScrollableBar
      className="admin-mobile-tabs analista-mobile-tabs"
      items={ADMIN_TABS}
      activeId="analista"
      ariaLabel="Secciones del panel"
      role="tablist"
      itemRole="tab"
      onSelect={(tab) => {
        const selected = ADMIN_TABS.find((item) => item.id === tab);
        if (selected) onSelectTab(selected.id);
      }}
    />
    <main className={`analista-layout${sidebarOpen ? '' : ' analista-layout--collapsed'}`}>
      <aside className={`analista-sidebar${sidebarOpen ? '' : ' analista-sidebar--collapsed'}`}>
        <div className="analista-sidebar__top">
          {sidebarOpen && <BackToStore className="analista-sidebar__back" />}
          <button
            type="button"
            className="analista-sidebar__toggle"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-expanded={sidebarOpen}
            aria-label={sidebarOpen ? 'Contraer filtros' : 'Expandir filtros'}
            title={sidebarOpen ? 'Contraer filtros' : 'Expandir filtros'}
          >
            <span aria-hidden="true">{sidebarOpen ? '←' : '→'}</span>
          </button>
        </div>

        {sidebarOpen && (
          <form className="analista-filters" onSubmit={analizar}>
            <div>
              <p className="analista-filters__eyebrow">Filtros</p>
              <label className="analista-field">
                <span>Periodo histórico</span>
                <select value={draft.mesesHist} onChange={(event) => actualizar('mesesHist', Number(event.target.value))}>
                  <option value={6}>Últimos 6 meses</option>
                  <option value={12}>Últimos 12 meses</option>
                  <option value={24}>Últimos 24 meses</option>
                  <option value={36}>Últimos 36 meses</option>
                </select>
              </label>
              <label className="analista-field">
                <span>Categoría</span>
                <select value={draft.categoria ?? ''} onChange={(event) => {
                  actualizar('categoria', event.target.value || undefined);
                  actualizar('productoId', undefined);
                }}>
                  <option value="">Todas</option>
                  {(catalogo.data?.categorias ?? []).map((categoria) => <option key={categoria.idCategoria} value={categoria.nombre}>{categoria.nombre}</option>)}
                </select>
              </label>
              <label className="analista-field">
                <span>Producto</span>
                <select value={draft.productoId ?? ''} onChange={(event) => actualizar('productoId', event.target.value || undefined)}>
                  <option value="">Todos</option>
                  {(catalogo.data?.productos ?? []).filter((producto) => !draft.categoria || producto.categoria === draft.categoria).map((producto) => (
                    <option key={producto.codigoProducto} value={producto.codigoProducto}>{producto.nombre}</option>
                  ))}
                </select>
              </label>
              <label className="analista-field">
                <span>Meses a proyectar</span>
                <select value={draft.meses} onChange={(event) => actualizar('meses', Number(event.target.value))}>
                  {[1, 3, 6, 12].map((meses) => <option key={meses} value={meses}>{meses} {meses === 1 ? 'mes' : 'meses'}</option>)}
                </select>
              </label>
              {catalogo.isError && <p className="analista-sidebar__error" role="alert">No se pudieron cargar las categorías y productos.</p>}
            </div>
            <button className="analista-submit" type="submit" disabled={analisis.isFetching}>
              <span aria-hidden="true">↗</span>{analisis.isFetching ? 'Analizando…' : 'Analizar'}
            </button>
          </form>
        )}
      </aside>

      <section className="analista-content" aria-labelledby="analista-title">
        <header className="analista-heading">
          <div>
            <p className="analista-heading__crumb">TIENDA-UCN · Administración · Análisis predictivo</p>
            <h1 id="analista-title">Análisis predictivo</h1>
          </div>
          <div className="analista-mobile-filter-panel">
            <MobileFilterSheet<FiltrosAnalisisMovil>
              title="Filtros de análisis"
              values={{
                mesesHist: draft.mesesHist,
                categoria: draft.categoria ?? '',
                productoId: draft.productoId ?? '',
                meses: draft.meses,
              }}
              emptyValue={{ mesesHist: 12, categoria: '', productoId: '', meses: 3 }}
              activeCount={
                Number(draft.mesesHist !== 12) +
                Number(Boolean(draft.categoria)) +
                Number(Boolean(draft.productoId)) +
                Number(draft.meses !== 3)
              }
              onApply={(filters) => aplicarAnalisis({
                mesesHist: filters.mesesHist,
                categoria: filters.categoria || undefined,
                productoId: filters.productoId || undefined,
                meses: filters.meses,
              })}
            >
              {(filterDraft, update, section) => (
                <>
                  <MobileFilterAccordion title="Periodo histórico" open={section === 'filters'}>
                    <MobileFilterChoices
                      value={filterDraft.mesesHist}
                      options={[
                        { value: 6, label: 'Últimos 6 meses' },
                        { value: 12, label: 'Últimos 12 meses' },
                        { value: 24, label: 'Últimos 24 meses' },
                        { value: 36, label: 'Últimos 36 meses' },
                      ]}
                      onChange={(value) => update('mesesHist', value)}
                    />
                  </MobileFilterAccordion>
                  <MobileFilterAccordion title="Categoría">
                    <MobileFilterChoices
                      value={filterDraft.categoria}
                      options={[
                        { value: '', label: 'Todas' },
                        ...(catalogo.data?.categorias ?? []).map((categoria) => ({
                          value: categoria.nombre,
                          label: categoria.nombre,
                        })),
                      ]}
                      onChange={(value) => {
                        update('categoria', value);
                        update('productoId', '');
                      }}
                    />
                  </MobileFilterAccordion>
                  <MobileFilterAccordion title="Producto">
                    <MobileFilterChoices
                      value={filterDraft.productoId}
                      options={[
                        { value: '', label: 'Todos' },
                        ...(catalogo.data?.productos ?? [])
                          .filter((producto) => !filterDraft.categoria || producto.categoria === filterDraft.categoria)
                          .map((producto) => ({
                            value: producto.codigoProducto,
                            label: producto.nombre,
                          })),
                      ]}
                      onChange={(value) => update('productoId', value)}
                    />
                  </MobileFilterAccordion>
                  <MobileFilterAccordion title="Meses a proyectar" open={section === 'sort'}>
                    <MobileFilterChoices
                      value={filterDraft.meses}
                      options={[1, 3, 6, 12].map((meses) => ({
                        value: meses,
                        label: `${meses} ${meses === 1 ? 'mes' : 'meses'}`,
                      }))}
                      onChange={(value) => update('meses', value)}
                    />
                  </MobileFilterAccordion>
                </>
              )}
            </MobileFilterSheet>
            <MobileAppliedFilterChips
              chips={[
                ...(draft.mesesHist !== 12
                  ? [{
                      id: 'analytics-history',
                      label: `Histórico: ${draft.mesesHist} meses`,
                      onRemove: () => aplicarAnalisis({ ...draft, mesesHist: 12 }),
                    }]
                  : []),
                ...(draft.categoria
                  ? [{
                      id: 'analytics-category',
                      label: `Categoría: ${draft.categoria}`,
                      onRemove: () => aplicarAnalisis({ ...draft, categoria: undefined, productoId: undefined }),
                    }]
                  : []),
                ...(draft.productoId
                  ? [{
                      id: 'analytics-product',
                      label: `Producto: ${catalogo.data?.productos.find((producto) => producto.codigoProducto === draft.productoId)?.nombre ?? draft.productoId}`,
                      onRemove: () => aplicarAnalisis({ ...draft, productoId: undefined }),
                    }]
                  : []),
                ...(draft.meses !== 3
                  ? [{
                      id: 'analytics-forecast',
                      label: `Proyección: ${draft.meses} meses`,
                      onRemove: () => aplicarAnalisis({ ...draft, meses: 3 }),
                    }]
                  : []),
              ]}
            />
          </div>
        </header>

        {!enviados && <div className="analista-state" role="status">Selecciona los filtros y presiona «Analizar» para generar la predicción.</div>}
        {analisis.isFetching && <div className="analista-state" role="status" aria-live="polite"><span className="analista-spinner" /> Analizando las ventas…</div>}
        {analisis.isError && <div className="analista-state analista-state--error" role="alert">{mensajeErrorAnalisis(analisis.error)}</div>}
        {analisis.isSuccess && !tieneVentas && (
          <div className="analista-state" role="status">
            No hay ventas completadas para los filtros seleccionados.
            <MobileFilterEmptyState
              active={draft.mesesHist !== 12 || Boolean(draft.categoria) || Boolean(draft.productoId) || draft.meses !== 3}
              onClear={() => aplicarAnalisis({ mesesHist: 12, meses: 3 })}
            />
          </div>
        )}
        {resultado && tieneVentas && (
          <>
            <AnalistaKpiCards prediccion={resultado.prediccion} resumen={resultado.resumen} />
            <div className="analista-main-row">
              <Suspense fallback={<div className="min-h-48" aria-busy="true" />}>
                <AnalistaMainChart resultado={resultado} />
                <AnalistaTopProductsCard prediccion={resultado.prediccion} />
              </Suspense>
            </div>
            <div className="analista-lower-row">
              <AnalistaForecastTable prediccion={resultado.prediccion} />
              <AnalistaSummaryCard resultado={resultado} />
            </div>
          </>
        )}
      </section>
    </main>
    </>
  );
}
