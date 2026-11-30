import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { comprarProductos, listarProductos } from '../services/productos.service';
import { imagenProducto } from '../utils/imagenProducto';
import PageMetadata from '../components/PageMetadata';
import type { Producto } from './Productos';
import type { Usuario } from '../services/auth.service';
import { useCarrito } from '../hooks/useCarrito';
import BackToStore from '../components/BackToStore';
import UserAvatarMenu from '../components/UserAvatarMenu';
import Carrito from '../carrito/Carrito';
import ReservaForm from '../reservas/ReservaForm';
import { crearReserva, type DatosCrearReserva } from '../services/reservas.service';
import type { Reserva } from '../services/reservas.service';
import ReservaConfirmacionModal from '../reservas/ReservaConfirmacionModal';
import { mensajeErrorApi } from '../utils/mensajeErrorApi';

interface DetalleProductoProps {
  usuario: Usuario | null;
  tema: 'dark' | 'light';
  onToggleTema: () => void;
  onPerfil: () => void;
  onLogin: () => void;
  onLogout: () => void;
  onAdmin: () => void;
}

const categoriasConTalla = new Set(['polerones', 'poleras', 'pantalones']);
const ordenTallas = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const normalizarTalla = (talla: string) => talla.trim().toUpperCase();

function ordenarTallas(tallas: string[]): string[] {
  return tallas.sort((a, b) => {
    const indiceA = ordenTallas.indexOf(normalizarTalla(a));
    const indiceB = ordenTallas.indexOf(normalizarTalla(b));
    if (indiceA === -1 && indiceB === -1) return a.localeCompare(b);
    if (indiceA === -1) return 1;
    if (indiceB === -1) return -1;
    return indiceA - indiceB;
  });
}

function categoriaVisual(categoria: string): string {
  const normalizada = categoria.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (normalizada.includes('papeleria')) return 'papeleria';
  if (normalizada.includes('accesorio')) return 'accesorios';
  if (normalizada.includes('polera') || normalizada.includes('poleron') || normalizada.includes('vestuario')) return 'vestuario';
  return 'default';
}

function estiloColorProducto(color: string) {
  const nombre = color.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const paleta: [string[], string, string][] = [
    [['blanco', 'white', 'marfil', 'crema'], '#F1F5F9', '#1F2937'],
    [['negro', 'black'], '#1F2937', '#FFFFFF'],
    [['gris', 'gray', 'grey', 'plata'], '#9CA3AF', '#1F2937'],
    [['rosa', 'rosado', 'pink', 'fucsia'], '#F9A8D4', '#831843'],
    [['rojo', 'red', 'burdeo', 'granate', 'vino'], '#DC2626', '#FFFFFF'],
    [['naranjo', 'naranja', 'orange', 'coral'], '#FB923C', '#431407'],
    [['amarillo', 'yellow', 'dorado', 'oro'], '#FDE047', '#422006'],
    [['verde', 'green', 'oliva', 'menta'], '#4ADE80', '#14532D'],
    [['celeste', 'turquesa', 'cyan', 'agua'], '#67E8F9', '#164E63'],
    [['azul', 'blue', 'navy', 'marino'], '#3B82F6', '#FFFFFF'],
    [['morado', 'purpura', 'violeta', 'purple', 'lila'], '#A855F7', '#FFFFFF'],
    [['cafe', 'marron', 'brown', 'beige', 'camel'], '#A16207', '#FFFFFF'],
  ];
  const coincidencia = paleta.find(([nombres]) => nombres.some((nombreColor) => nombre.includes(nombreColor)));
  const [fondo, texto] = coincidencia ? [coincidencia[1], coincidencia[2]] : ['#E2E8F0', '#1F2937'];
  return { backgroundColor: fondo, color: texto, borderColor: fondo };
}

export default function DetalleProducto({ usuario, tema, onToggleTema, onPerfil, onLogin, onLogout, onAdmin }: DetalleProductoProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const varianteSolicitada = Number(searchParams.get('variante'));
  const claveCargaProducto = `${id ?? ''}:${varianteSolicitada || ''}`;
  const [producto, setProducto] = useState<Producto | null>(null);
  const [variantes, setVariantes] = useState<Producto[]>([]);
  const [estadoCarga, setEstadoCarga] = useState({ clave: '', error: '' });
  const cargando = estadoCarga.clave !== claveCargaProducto;
  const errorCarga = estadoCarga.clave === claveCargaProducto ? estadoCarga.error : '';
  const [carritoAbierto, setCarritoAbierto] = useState(false);
  const [reservaFormAbierto, setReservaFormAbierto] = useState(false);
  const [reservando, setReservando] = useState(false);
  const [errorReserva, setErrorReserva] = useState('');
  const [comprando, setComprando] = useState(false);
  const [errorCompra, setErrorCompra] = useState('');
  const [reservaCreada, setReservaCreada] = useState<Reserva | null>(null);
  const [advertenciaStockReserva, setAdvertenciaStockReserva] = useState(false);
  const [zoomAbierto, setZoomAbierto] = useState(false);
  const [zoomActivo, setZoomActivo] = useState(false);
  const [zoomOrigen, setZoomOrigen] = useState('50% 50%');
  const imgZoomRef = useRef<HTMLImageElement | null>(null);
  const [cantidad, setCantidad] = useState(1);
  const [errorCantidad, setErrorCantidad] = useState('');
  const [agregado, setAgregado] = useState(false);
  const carrito = useCarrito(usuario?.uid);
  const sincronizarVariantesCarrito = carrito.sincronizarVariantes;

  useEffect(() => {
    let activo = true;
    listarProductos()
      .then((productos) => {
        if (!activo) return;
        if (!Array.isArray(productos)) {
          setEstadoCarga({
            clave: claveCargaProducto,
            error: 'No fue posible cargar el producto.',
          });
          return;
        }
        sincronizarVariantesCarrito(productos);
        const grupo = productos.filter((p) => p.codigoProducto === id);
        setVariantes(grupo);
        setProducto(
          grupo.find((variante) => variante.idVariante === varianteSolicitada && variante.stock > 0)
            ?? grupo.find((variante) => variante.stock > 0)
            ?? grupo.find((variante) => variante.idVariante === varianteSolicitada)
            ?? grupo[0]
            ?? null,
        );
        setEstadoCarga({ clave: claveCargaProducto, error: '' });
      })
      .catch((error: unknown) => {
        if (activo) {
          setEstadoCarga({
            clave: claveCargaProducto,
            error: mensajeErrorApi(error, 'No fue posible cargar el producto.'),
          });
        }
      });
    return () => {
      activo = false;
    };
  }, [id, varianteSolicitada, claveCargaProducto, sincronizarVariantesCarrito]);

  useEffect(() => {
    if (!zoomAbierto) return;
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setZoomActivo(false);
        setZoomAbierto(false);
      }
    };
    document.addEventListener('keydown', cerrarConEscape);
    return () => document.removeEventListener('keydown', cerrarConEscape);
  }, [zoomAbierto]);

  const esInvitado = !usuario;
  const moverZoom = (event: React.MouseEvent<HTMLDivElement>) => {
    const contenedor = event.currentTarget.getBoundingClientRect();
    const x = ((event.clientX - contenedor.left) / contenedor.width) * 100;
    const y = ((event.clientY - contenedor.top) / contenedor.height) * 100;
    setZoomOrigen(`${x}% ${y}%`);
    setZoomActivo(true);
  };

  const cerrarZoom = () => {
    setZoomActivo(false);
    setZoomAbierto(false);
  };

  const tieneTalla = categoriasConTalla.has((producto?.categoria ?? '').toLowerCase());
  const variantesDisponibles = variantes.filter((variante) => variante.stock > 0);
  const coloresDisponibles = [...new Set(variantesDisponibles.map((variante) => variante.color).filter((color): color is string => Boolean(color)))];
  const tallasDisponibles = ordenarTallas([...new Set(variantesDisponibles
    .filter((variante) => variante.color === producto?.color)
    .map((variante) => normalizarTalla(variante.talla))
    .filter((talla) => talla && !['única', 'unica', '??nica'].includes(talla.toLowerCase())))]);
  const seleccionarVariante = (variante: Producto) => {
    setProducto(variante);
    setCantidad(1);
    setErrorCantidad('');
    setAgregado(false);
    setZoomAbierto(false);
  };
  const seleccionarOpcion = (dimension: 'color' | 'talla', valor: string) => {
    if (!producto) return;
    const variantesConStock = variantes.filter((opcion) => opcion.stock > 0);
    const variante = dimension === 'color'
      ? variantesConStock.find((opcion) => opcion.color === valor && normalizarTalla(opcion.talla) === normalizarTalla(producto.talla))
        ?? variantesConStock.find((opcion) => opcion.color === valor)
      : variantesConStock.find((opcion) => opcion.color === producto.color && normalizarTalla(opcion.talla) === normalizarTalla(valor));
    if (variante) seleccionarVariante(variante);
  };
  const cantidadEnCarrito = producto
    ? carrito.items.find((item) => item.idVariante === producto.idVariante)?.cantidad ?? 0
    : 0;
  const subtotalSeleccionado = producto ? producto.precio * cantidad : 0;

  const cambiarCantidad = (nuevaCantidad: number) => {
    if (!producto) return;
    setAgregado(false);
    setErrorCantidad('');
    setCantidad(Math.max(1, Math.min(nuevaCantidad, producto.stock)));
  };

  const incrementarCantidad = () => {
    if (!producto) return;
    if (cantidad >= producto.stock) {
      setErrorCantidad(`No puedes agregar más unidades. Solo hay ${producto.stock} disponibles.`);
      return;
    }
    cambiarCantidad(cantidad + 1);
  };

  const agregarCantidad = () => {
    if (!producto) return;
    if (esInvitado) {
      onLogin();
      return;
    }
    if (cantidadEnCarrito + cantidad > producto.stock) {
      setErrorCantidad(`No puedes agregar ${cantidad} unidades. Solo quedan ${producto.stock - cantidadEnCarrito} disponibles.`);
      return;
    }
    for (let indice = 0; indice < cantidad; indice += 1) carrito.agregar(producto);
    setErrorCantidad('');
    setAgregado(true);
  };

  const handleIrAPagar = async () => {
    setErrorCompra('');
    setComprando(true);
    try {
      const lineasCompradas = carrito.items.map(({ idVariante, cantidad }) => ({
        idVariante,
        cantidad,
      }));
      const compra = await comprarProductos(
        lineasCompradas,
      );
      const cantidadesCompradas = new Map<number, number>();
      for (const item of lineasCompradas) {
        cantidadesCompradas.set(
          item.idVariante,
          (cantidadesCompradas.get(item.idVariante) ?? 0) + item.cantidad,
        );
      }
      setVariantes((actuales) =>
        actuales.map((variante) => ({
          ...variante,
          stock: Math.max(
            0,
            variante.stock - (cantidadesCompradas.get(variante.idVariante) ?? 0),
          ),
        })),
      );
      setProducto((actual) =>
        actual
          ? {
              ...actual,
              stock: Math.max(
                0,
                actual.stock - (cantidadesCompradas.get(actual.idVariante) ?? 0),
              ),
            }
          : actual,
      );
      carrito.vaciar();
      setCarritoAbierto(false);
      let stockActualizado = true;
      try {
        const datosActualizados = await listarProductos();
        const grupoActualizado = datosActualizados.filter(
          (variante) => variante.codigoProducto === id,
        );
        setVariantes(grupoActualizado);
        setProducto((actual) =>
          actual
            ? grupoActualizado.find((variante) => variante.idVariante === actual.idVariante)
              ?? grupoActualizado.find((variante) => variante.stock > 0)
              ?? grupoActualizado[0]
              ?? null
            : null,
        );
        carrito.sincronizarVariantes(datosActualizados);
      } catch {
        stockActualizado = false;
      }
      window.alert(
        stockActualizado
          ? `Compra registrada: ${compra.numeroDocumento}`
          : `Compra registrada: ${compra.numeroDocumento}. No se pudo actualizar el stock; recarga la página para ver la disponibilidad más reciente.`,
      );
    } catch (error: unknown) {
      setErrorCompra(mensajeErrorApi(error, 'No fue posible completar la compra. Revisa el stock disponible.'));
    } finally {
      setComprando(false);
    }
  };

  const confirmarReserva = async (
    datos: Omit<DatosCrearReserva, 'lineas'>,
  ) => {
    try {
      setErrorReserva('');
      setReservando(true);
      setAdvertenciaStockReserva(false);
      const reserva = await crearReserva({
        ...datos,
        lineas: carrito.items.map(({ idVariante, cantidad }) => ({
          idVariante,
          cantidad,
        })),
      });
      const cantidadesReservadas = new Map<number, number>();
      for (const item of reserva.items) {
        cantidadesReservadas.set(
          item.idVariante,
          (cantidadesReservadas.get(item.idVariante) ?? 0) + item.cantidad,
        );
      }
      setVariantes((actuales) =>
        actuales.map((variante) => ({
          ...variante,
          stock: Math.max(
            0,
            variante.stock - (cantidadesReservadas.get(variante.idVariante) ?? 0),
          ),
        })),
      );
      setProducto((actual) => actual
        ? {
            ...actual,
            stock: Math.max(
              0,
              actual.stock - (cantidadesReservadas.get(actual.idVariante) ?? 0),
            ),
          }
        : actual);
      carrito.vaciar();
      setCarritoAbierto(false);
      setReservaFormAbierto(false);
      let disponibilidadActualizada = true;
      try {
        const variantesActualizadas = await listarProductos();
        const grupoActualizado = variantesActualizadas.filter(
          (variante) => variante.codigoProducto === id,
        );
        carrito.sincronizarVariantes(variantesActualizadas);
        setVariantes(grupoActualizado);
        setProducto(
          grupoActualizado.find((variante) => variante.idVariante === producto?.idVariante) ??
            grupoActualizado.find((variante) => variante.stock > 0) ??
            grupoActualizado[0] ??
            null,
        );
      } catch {
        disponibilidadActualizada = false;
      }
      setAdvertenciaStockReserva(!disponibilidadActualizada);
      setReservaCreada(reserva);
    } catch (error: unknown) {
      setErrorReserva(
        mensajeErrorApi(
          error,
          'No fue posible crear la reserva. Revisa el stock disponible.',
        ),
      );
    } finally {
      setReservando(false);
    }
  };

  if (cargando) {
    return (
      <div className="storefront-page storefront-detail-state grid min-h-screen place-items-center text-sm font-bold uppercase tracking-[0.18em]">
        <PageMetadata titulo="Producto" />
        Cargando producto...
      </div>
    );
  }

  if (!producto) {
    return (
      <div className="storefront-page storefront-detail-state grid min-h-screen place-items-center gap-4">
        <PageMetadata titulo={errorCarga ? 'Producto' : 'Producto no encontrado'} noIndex={!errorCarga} />
        <h2 className="text-2xl font-bold">{errorCarga || 'Producto no encontrado'}</h2>
        <BackToStore />
      </div>
    );
  }

  return (
    <div className="storefront-page storefront-product-detail-page flex min-h-screen flex-col">
      <PageMetadata
        titulo={producto.nombre}
        descripcion={producto.descripcion?.trim() || `Consulta el precio, las variantes y la disponibilidad de ${producto.nombre} en Tienda UCN.`}
        rutaCanonica={`producto/${encodeURIComponent(producto.codigoProducto)}`}
      />
      <Carrito
        abierto={carritoAbierto}
        items={carrito.items}
        total={carrito.total}
        onCerrar={() => setCarritoAbierto(false)}
        onSumar={carrito.sumarUno}
        onRestar={carrito.restarUno}
        onEliminar={carrito.eliminar}
        onCantidad={carrito.actualizarCantidad}
        onIrAPagar={handleIrAPagar}
        errorCompra={errorCompra}
        procesandoCompra={comprando}
        bloqueandoAcciones={cargando || Boolean(errorCarga)}
        onReservar={() => {
          if (esInvitado) {
            onLogin();
            return;
          }
          setErrorReserva('');
          setReservaFormAbierto(true);
        }}
      />
      <ReservaForm
        abierto={reservaFormAbierto}
        procesando={reservando}
        error={errorReserva}
        onCerrar={() => setReservaFormAbierto(false)}
        onConfirmar={(datos) => void confirmarReserva(datos)}
      />
      <ReservaConfirmacionModal
        reserva={reservaCreada}
        advertenciaStock={advertenciaStockReserva}
        onVerReservas={() => {
          setReservaCreada(null);
          navigate('/reservas');
        }}
        onSeguirComprando={() => setReservaCreada(null)}
      />
      <header className="theme-dark-header storefront-detail-header sticky top-0 z-20 flex items-center justify-between gap-4 border-b px-6 py-4 max-[720px]:px-4">
        <BackToStore />

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="relative grid h-11 w-11 place-items-center rounded-xl border border-slate-400/15 bg-slate-900/70 text-[var(--tienda-text-secondary)] transition hover:-translate-y-0.5 hover:border-violet-400/40"
            aria-label={`Carrito (${carrito.cantidadTotal})`}
            data-reserva-focus-fallback
            onClick={() => esInvitado ? onLogin() : setCarritoAbierto(true)}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M6 8h12l-1 12H7L6 8Z" />
              <path d="M9 8V6a3 3 0 0 1 6 0v2" />
            </svg>
            {carrito.cantidadTotal > 0 && (
              <span className="absolute -right-1 -top-1 grid h-[18px] w-[18px] place-items-center rounded-full bg-gradient-to-br from-violet-600 to-blue-400 text-[10px] font-extrabold text-white" aria-hidden="true">
                {carrito.cantidadTotal}
              </span>
            )}
          </button>

          <button
            type="button"
            className="theme-toggle-control grid h-11 w-11 place-items-center rounded-full border border-slate-400/30 bg-slate-900 text-white shadow-lg transition hover:-translate-y-px hover:border-violet-400"
            onClick={onToggleTema}
            aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
            title={tema === 'dark' ? 'Modo claro' : 'Modo oscuro'}
          >
            {tema === 'dark' ? (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
              </svg>
            ) : (
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M20.5 15.5A8.5 8.5 0 0 1 8.5 3.5 8.5 8.5 0 1 0 20.5 15.5Z" />
              </svg>
            )}
          </button>

          <UserAvatarMenu
            usuario={usuario}
            onLogin={onLogin}
            onPerfil={onPerfil}
            onReservas={() => navigate('/reservas')}
            onAdmin={onAdmin}
            onLogout={onLogout}
          />
        </div>
      </header>

      <main className="storefront-detail-main flex flex-1 justify-center px-6 py-8 max-[900px]:py-6 max-[640px]:px-4">
        <div className="storefront-detail-card grid h-fit w-full max-w-6xl grid-cols-2 gap-12 p-8 max-[900px]:grid-cols-1 max-[900px]:gap-8 max-[640px]:p-5">
          <div
            className={`storefront-detail-media storefront-detail-media--${categoriaVisual(producto.categoria)} relative flex min-h-[480px] cursor-zoom-in items-center justify-center overflow-hidden p-10 max-[900px]:min-h-[400px] max-[640px]:min-h-[310px] max-[640px]:p-6`}
            onClick={() => setZoomAbierto(true)}
            role="button"
            tabIndex={0}
            aria-label={`Ampliar imagen de ${producto.nombre}`}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') setZoomAbierto(true);
            }}
          >
            <span className="storefront-detail-media-tag absolute left-4 top-4 rounded-full border px-3 py-1.5 text-xs font-bold">
              {producto.stock > 0 ? 'Disponible' : 'Agotado'}
            </span>
            <img src={imagenProducto(producto.imagen)} alt={producto.nombre} className="max-h-[520px] w-full max-w-[440px] object-contain drop-shadow-2xl transition duration-300 hover:scale-[1.03]" />
            <span className="storefront-detail-zoom-hint absolute bottom-3.5 right-4 rounded-full px-2.5 py-1.5 text-xs">Click para ampliar</span>
          </div>
          <div className="storefront-detail-info flex flex-col justify-center gap-5">
            <span className="storefront-detail-category w-fit rounded-full px-3 py-1.5 text-xs font-extrabold uppercase tracking-wide">{producto.categoria}</span>
            <div>
              <h1 className="text-4xl font-extrabold leading-tight max-[640px]:text-3xl">{producto.nombre}</h1>
              <p className="storefront-detail-muted mt-1 text-xs">SKU: {producto.sku}</p>
            </div>

            <div className="flex flex-wrap items-baseline gap-3">
              <span className="storefront-detail-price text-4xl font-extrabold max-[640px]:text-3xl">
                {new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(producto.precio)}
              </span>
              <span className="storefront-detail-muted text-sm">IVA incluido</span>
            </div>

            <p className="storefront-detail-secondary text-base leading-relaxed">
              {producto.descripcion || 'Sin descripción disponible para este producto.'}
            </p>

            <div className="storefront-detail-variant-area flex flex-col gap-4">
              {tieneTalla && tallasDisponibles.length > 0 && (
                <div className="flex flex-col gap-1">
                  <span className="storefront-detail-muted text-xs font-semibold uppercase">Talla:</span>
                  <div className="flex flex-wrap gap-2">
                    {tallasDisponibles.map((talla) => (
                      <button key={talla} type="button" onClick={() => seleccionarOpcion('talla', talla)} aria-pressed={normalizarTalla(producto.talla) === talla} className={`storefront-detail-option rounded-lg px-4 py-2 text-sm font-bold transition ${normalizarTalla(producto.talla) === talla ? 'storefront-detail-option--selected' : ''}`}>
                        {talla}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {coloresDisponibles.length > 1 ? (
                <div className="flex flex-col gap-1">
                  <span className="storefront-detail-muted text-xs font-semibold uppercase">Color: <span className="normal-case">{producto.color}</span></span>
                  <div className="flex flex-wrap gap-2">
                    {coloresDisponibles.map((color) => (
                      <button key={color} type="button" onClick={() => seleccionarOpcion('color', color)} aria-label={`Seleccionar color ${color}`} title={color} aria-pressed={producto.color === color} style={{ ...estiloColorProducto(color), borderColor: '#64748B' }} className={`storefront-detail-option h-9 w-9 rounded-full p-0 ${producto.color === color ? 'storefront-detail-swatch--selected' : ''}`}>
                        <span className="sr-only">{color}</span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : coloresDisponibles.length === 1 && (
                <div className="flex flex-col gap-1">
                  <span className="storefront-detail-muted text-xs font-semibold uppercase">Color:</span>
                  <span className="storefront-detail-option w-fit self-start rounded-lg px-5 py-2.5 text-xl font-bold" style={estiloColorProducto(coloresDisponibles[0])}>{coloresDisponibles[0]}</span>
                </div>
              )}
            </div>

            <div className="storefront-detail-stock rounded-xl border p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className={`inline-flex items-center gap-2 text-sm font-bold ${producto.stock > 0 ? 'storefront-detail-stock--available' : 'storefront-detail-stock--empty'}`}>
                  <span className="storefront-detail-stock-dot h-2 w-2 rounded-full" aria-hidden="true" />
                  {producto.stock > 0 ? 'En stock' : 'Agotado'}
                </span>
                <strong className="storefront-detail-stock-count text-sm">{producto.stock} {producto.stock === 1 ? 'unidad' : 'unidades'}</strong>
              </div>
              <p className="storefront-detail-muted mt-1 text-xs">Disponibilidad del producto seleccionado</p>
            </div>

            <div className="flex items-center justify-between gap-4">
              <span className="storefront-detail-muted text-xs font-bold uppercase tracking-wide">Cantidad</span>
              <div className="storefront-detail-quantity inline-flex items-center gap-1 rounded-full p-1">
                <button className="storefront-detail-quantity-button grid h-11 w-11 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={() => cambiarCantidad(cantidad - 1)} disabled={cantidad <= 1} aria-label="Disminuir cantidad">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 12h14" />
                  </svg>
                </button>
                <output className="min-w-10 text-center text-base font-extrabold tabular-nums" aria-live="polite">{cantidad}</output>
                <button className="storefront-detail-quantity-button grid h-11 w-11 place-items-center rounded-full disabled:cursor-not-allowed disabled:opacity-60" type="button" onClick={incrementarCantidad} disabled={producto.stock < 1} aria-label="Aumentar cantidad">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M5 12h14M12 5v14" />
                  </svg>
                </button>
              </div>
            </div>

            {errorCantidad && <p className="storefront-detail-message storefront-detail-message--error mb-3 rounded-lg px-3 py-2 text-sm font-semibold" role="alert">{errorCantidad}</p>}
            {agregado && <p className="storefront-detail-message storefront-detail-message--success mb-3 rounded-lg px-3 py-2 text-sm font-semibold" role="status">Producto agregado al carrito.</p>}

            <button
              type="button"
              className="storefront-detail-add storefront-add-button flex w-full items-center justify-between gap-3 rounded-xl px-5 py-4 font-bold transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              aria-label={producto.stock > 0 ? `Agregar ${cantidad} al carrito por ${new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(subtotalSeleccionado)}` : 'Producto agotado'}
              onClick={agregarCantidad}
              disabled={producto.stock < 1}
            >
              <span className="inline-flex items-center gap-3">
                {producto.stock > 0 && (
                  <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="M6 8h12l-1 12H7L6 8Z" />
                    <path d="M9 8V6a3 3 0 0 1 6 0v2" />
                  </svg>
                )}
                <span>{producto.stock > 0 ? `Agregar ${cantidad} al carrito` : 'Agotado'}</span>
              </span>
              {producto.stock > 0 && <span className="text-base font-extrabold tabular-nums">{new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(subtotalSeleccionado)}</span>}
            </button>

            <div className="storefront-detail-facts grid grid-cols-3 gap-2 max-[520px]:grid-cols-1">
              <div><strong>Precio</strong><span>IVA incluido</span></div>
              <div><strong>Stock</strong><span>Disponibilidad del producto seleccionado</span></div>
              <div><strong>Carrito</strong><span>{esInvitado ? 'Compra con tu cuenta' : 'Guardado en tu cuenta'}</span></div>
            </div>
          </div>
        </div>
      </main>

      {zoomAbierto && (
        <div className="storefront-detail-zoom-overlay fixed inset-0 z-[120] grid place-items-center p-6" role="presentation" onClick={cerrarZoom}>
          <div
            className="storefront-detail-zoom-dialog relative flex h-[min(820px,90vh)] w-[min(960px,94vw)] items-center justify-center overflow-hidden rounded-[20px] shadow-2xl"
            role="dialog"
            aria-modal="true"
            aria-label={`Imagen ampliada de ${producto.nombre}`}
            onClick={(event) => event.stopPropagation()}
          >
            {/* Botón cerrar */}
            <button
              type="button"
              className="storefront-detail-zoom-close absolute right-4 top-4 z-[140] grid h-10 w-10 cursor-pointer place-items-center rounded-full text-2xl font-bold leading-none shadow-lg transition"
              onClick={cerrarZoom}
              aria-label="Cerrar imagen ampliada"
            >
              ×
            </button>

            {/* Contenedor de zoom: overflow hidden + cursor zoom */}
            <div
              className="h-full w-full cursor-zoom-in overflow-hidden"
              onMouseMove={moverZoom}
              onMouseLeave={() => setZoomActivo(false)}
              onClick={cerrarZoom}
              role="button"
              tabIndex={0}
              aria-label="Cerrar vista ampliada"
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') cerrarZoom();
              }}
            >
              <img
                ref={imgZoomRef}
                src={imagenProducto(producto.imagen)}
                alt={producto.nombre}
                className="h-full w-full select-none object-contain transition-transform duration-100 ease-out"
                style={{
                  transform: zoomActivo ? 'scale(2.5)' : 'scale(1)',
                  transformOrigin: zoomOrigen,
                }}
                draggable={false}
              />
            </div>

            {/* Instrucción */}
            {!zoomActivo && (
              <span className="storefront-detail-zoom-hint pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs">
                Pasa el mouse sobre la imagen para hacer zoom
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
