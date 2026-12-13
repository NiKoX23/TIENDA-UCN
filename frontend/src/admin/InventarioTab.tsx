import { useEffect, useState, Fragment, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import axios from 'axios';
import { formatearCLP } from '../utils/precio';
import { imagenProducto } from '../utils/imagenProducto';
import {
    ajustarStock,
    actualizarVariante,
    agregarVariante,
    type ActualizarVariantePayload,
    actualizarProducto,
    crearProducto,
    crearCategoria,
    listarCategorias,
    listarInventarioPagina,
    type ActualizarProductoPayload,
    type CategoriaOpcion,
    type EstadoInventario,
    type ItemInventario,
    type NuevoProductoPayload,
    type VariantePayload,
} from '../services/inventario.service';
import PaginationControls from '../components/PaginationControls';
import InputCLP from '../components/InputCLP';
import type { PaginatedResponse } from '../services/pagination';
import { exportarInventario } from '../services/export.service';
import AdminSectionHeader from '../components/AdminSectionHeader';
import MobileFilterSheet, {
    MobileAppliedFilterChips,
    MobileFilterAccordion,
    MobileFilterChoices,
    MobileFilterEmptyState,
} from '../components/MobileFilterSheet';

const inputCls =
    'admin-form-field w-full rounded-xl px-3 py-2 text-sm outline-none focus:border-violet-400/60';
const labelCls = 'mb-1 block text-xs font-bold uppercase tracking-wider text-slate-400';
const botonSecundarioCls =
    'admin-secondary-button rounded-xl px-3 py-2 text-xs font-bold transition hover:border-violet-400/50';
const botonPrimarioCls =
    'rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2 text-xs font-bold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50';

function estadoDe(stock: number): EstadoInventario {
    if (stock <= 5) return 'CRITICO';
    if (stock <= 20) return 'BAJO';
    if (stock <= 50) return 'NORMAL';
    return 'ALTO';
}

function mensajeError(e: unknown): string {
    if (axios.isAxiosError(e)) {
        const msg = (e.response?.data as { message?: string | string[] })?.message;
        if (Array.isArray(msg)) return msg.join(', ');
        if (msg) {
            if (msg.toLowerCase() === 'file too large') {
                return 'El archivo supera el tamaño máximo permitido.';
            }
            return msg;
        }
    }
    return 'Ocurrió un error inesperado.';
}

function esNumeroValido(s: string): boolean {
    return s !== '' && Number.isFinite(Number(s)) && Number(s) >= 0;
}

function categoriaUsaTallas(categoria: string | undefined): boolean {
    const normalizada = (categoria ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return ['poleron', 'polera', 'pantalon', 'vestuario', 'ropa'].some((nombre) => normalizada.includes(nombre));
}

type EstadoVisual = 'AGOTADO' | 'CRITICO' | 'BAJO' | 'NORMAL' | 'ALTO';

function estadoVisualVariante(item: ItemInventario): EstadoVisual {
    if (item.stock === 0) return 'AGOTADO';
    return item.estado;
}

function porcentajeBarraStock(stock: number, stockMinimo: number): number {
    const escala = Math.max(stockMinimo, 50);
    return Math.min((stock / escala) * 100, 100);
}

function nivelEstado(variantes: ItemInventario[]): EstadoVisual {
    if (variantes.every((item) => item.stock === 0)) return 'AGOTADO';
    if (variantes.some((item) => item.stock > 0 && item.estado === 'CRITICO')) return 'CRITICO';
    if (variantes.some((item) => item.estado === 'BAJO')) return 'BAJO';
    if (variantes.every((item) => item.estado === 'ALTO')) return 'ALTO';
    return 'NORMAL';
}

function hasMultipleVariants(variantes: ItemInventario[]): boolean {
    return variantes.length > 1;
}

function IconChevronDown({ className = 'h-4 w-4' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m6 9 6 6 6-6" />
        </svg>
    );
}

function IconArrowUpDown({ className = 'h-4 w-4' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="m21 16-4 4-4-4" />
            <path d="M17 20V4" />
            <path d="m3 8 4-4 4 4" />
            <path d="M7 4v16" />
        </svg>
    );
}

function IconPencil({ className = 'h-4 w-4' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z" />
            <path d="m15 5 4 4" />
        </svg>
    );
}

function IconPlus({ className = 'h-4 w-4' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14" />
            <path d="M12 5v14" />
        </svg>
    );
}

function badgeEstado(estado: EstadoVisual) {
    const estilos = {
        AGOTADO: 'admin-inventory-status--empty',
        CRITICO: 'admin-inventory-status--critical',
        BAJO: 'admin-inventory-status--low',
        NORMAL: 'admin-inventory-status--normal',
        ALTO: 'admin-inventory-status--high',
    };
    const etiqueta = estado === 'AGOTADO' ? 'Agotado' : estado === 'CRITICO' ? 'Crítico' : estado === 'BAJO' ? 'Bajo' : estado === 'ALTO' ? 'Alto' : 'Normal';
    return (
        <span className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-semibold ${estilos[estado]}`}>
            <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-current" />
            {etiqueta}
        </span>
    );
}

function numero(valor: number) {
    return <span className={valor === 0 ? 'text-slate-400/70 tabular-nums' : 'tabular-nums'}>{valor.toLocaleString('es-CL')}</span>;
}

function nombreVisibleVariante(item: ItemInventario): string {
    const color = item.color?.trim().toLocaleLowerCase('es-CL');
    const talla = item.talla && item.talla.toLocaleLowerCase('es-CL') !== 'unica'
        ? `Talla ${item.talla}`
        : '';
    return [item.nombre, color, talla].filter(Boolean).join(' · ');
}



interface ModalProps {
    titulo: string;
    onCerrar: () => void;
    children: ReactNode;
    amplio?: boolean;
    ancho?: 'max-w-md' | 'max-w-2xl';
}

function Modal({ titulo, onCerrar, children, amplio = false, ancho = 'max-w-md' }: ModalProps) {
    return createPortal(
        <div
            className="fixed inset-0 z-[150] grid place-items-center overflow-y-auto bg-slate-950/65 p-4 backdrop-blur-md"
            onClick={onCerrar}
        >
            <div
                role="dialog"
                aria-modal="true"
                aria-label={titulo}
                className={`admin-product-modal theme-dark-surface my-auto flex max-h-[calc(100dvh-2rem)] w-full flex-col overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl ${amplio ? 'max-w-3xl' : ancho}`}
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4 sm:px-7">
                    <span className="admin-modal-accent" aria-hidden="true" />
                    <h2 className="flex-1 text-lg font-extrabold tracking-tight text-[var(--text)]">{titulo}</h2>
                    <button type="button" className={botonSecundarioCls} onClick={onCerrar} aria-label="Cerrar formulario">Cerrar</button>
                </div>
                {amplio ? children : <div className="min-h-0 overflow-y-auto px-5 pb-5 sm:px-7 sm:pb-7">{children}</div>}
            </div>
        </div>,
        document.body,
    );
}

interface ModalAjustarStockProps {
    item: ItemInventario;
    onCerrar: () => void;
    onGuardar: (sku: string, stock: number) => void;
}

function ModalAjustarStock({ item, onCerrar, onGuardar }: ModalAjustarStockProps) {
    const [valor, setValor] = useState(String(item.stock));
    const stock = Number(valor);
    const invalido = !esNumeroValido(valor);

    return (
        <Modal titulo={`Ajustar stock · ${item.sku}`} onCerrar={onCerrar}>
            <p className="mt-2 text-sm text-slate-400">
                Registra el stock físico actual{categoriaUsaTallas(item.categoria) ? ` de la talla ${item.talla || 'única'}` : ''}
                {item.color ? ` (${item.color})` : ''}{item.stockMinimo > 0 && <>. Stock mínimo declarado: <span className="font-semibold text-slate-200">{item.stockMinimo}</span></>}.
            </p>
            <div className="mt-4">
                <label htmlFor="stock" className={labelCls}>
                    Nuevo stock
                </label>
                <input
                    id="stock"
                    type="number"
                    min={0}
                    className={inputCls}
                    value={valor}
                    onChange={(e) => setValor(e.target.value)}
                />
            </div>
            <div className="mt-5 flex justify-end gap-2">
                <button type="button" className={botonSecundarioCls} onClick={onCerrar}>
                    Cancelar
                </button>
                <button type="button" className={botonPrimarioCls} disabled={invalido} onClick={() => onGuardar(item.sku, stock)}>
                    Guardar stock
                </button>
            </div>
        </Modal>
    );
}

interface ModalProductoProps {
    categorias: CategoriaOpcion[];
    item: ItemInventario | null;
    onCerrar: () => void;
    onCrear: (payload: NuevoProductoPayload, imagen?: File) => Promise<void>;
    onEditar: (codigoProducto: string, payload: ActualizarProductoPayload) => Promise<void>;
    onCategoriaCreada: (categoria: CategoriaOpcion) => void;
}

function ModalProducto({ categorias, item, onCerrar, onCrear, onEditar, onCategoriaCreada }: ModalProductoProps) {
    const esNuevo = !item;
    const [guardando, setGuardando] = useState(false);

    const [nombre, setNombre] = useState(item?.nombre ?? '');
    const [idCategoria, setIdCategoria] = useState(() => {
        const coincidencia = categorias.find((c) => c.nombre === item?.categoria);
        return String(coincidencia?.idCategoria ?? categorias[0]?.idCategoria ?? '');
    });
    const usaTallas = categoriaUsaTallas(categorias.find((categoria) => String(categoria.idCategoria) === idCategoria)?.nombre);
    const [marca, setMarca] = useState(item?.marca ?? '');
    const [descripcion, setDescripcion] = useState(item?.descripcion ?? '');
    const [imagenUrl, setImagenUrl] = useState(item?.imagenUrlProducto ?? '');
    const [imagen, setImagen] = useState<File>();
    const [preview, setPreview] = useState('');
    const [errorImagen, setErrorImagen] = useState('');
    const [errorGuardar, setErrorGuardar] = useState('');
    const [arrastrando, setArrastrando] = useState(false);
    const [nuevaCategoria, setNuevaCategoria] = useState(false);
    const [nombreCategoria, setNombreCategoria] = useState('');
    const [creandoCategoria, setCreandoCategoria] = useState(false);
    const [errorCategoria, setErrorCategoria] = useState('');

    const guardarCategoria = async () => {
        if (!nombreCategoria.trim() || creandoCategoria) return;
        setCreandoCategoria(true);
        setErrorCategoria('');
        try {
            const categoria = await crearCategoria(nombreCategoria.trim());
            onCategoriaCreada(categoria);
            setIdCategoria(String(categoria.idCategoria));
            setNombreCategoria('');
            setNuevaCategoria(false);
        } catch (error) {
            setErrorCategoria(mensajeError(error));
        } finally {
            setCreandoCategoria(false);
        }
    };

    useEffect(() => {
        if (!imagen) return;
        const url = URL.createObjectURL(imagen);
        setPreview(url);
        return () => URL.revokeObjectURL(url);
    }, [imagen]);

    const seleccionarImagen = (archivo?: File) => {
        if (!archivo || guardando) return;
        setImagen(undefined);
        setPreview('');
        if (!/\.(jpe?g|png|webp)$/i.test(archivo.name) || !archivo.size || archivo.size > 5 * 1024 * 1024) {
            setErrorImagen('Elige una imagen JPG, PNG o WebP de hasta 5 MB.');
            return;
        }
        setErrorImagen('');
        setImagen(archivo);
    };
    const [activo, setActivo] = useState(item?.activo ?? true);

    const [codigoProducto, setCodigoProducto] = useState('');
    const [talla, setTalla] = useState('');
    const [color, setColor] = useState('');
    const [sku, setSku] = useState('');
    const [stock, setStock] = useState('0');
    const [stockMinimo, setStockMinimo] = useState('0');

    const [costoAdquisicion, setCostoAdquisicion] = useState(String(item?.costoAdquisicion ?? ''));
    const [precioVenta, setPrecioVenta] = useState(String(item?.precioVenta ?? ''));
    const [precioTac, setPrecioTac] = useState(item?.precioTac ? String(item.precioTac) : '');

    const invalido =
        nombre.trim() === '' ||
        idCategoria === '' ||
        !esNumeroValido(costoAdquisicion) ||
        !esNumeroValido(precioVenta) ||
        (precioTac.trim() !== '' && !esNumeroValido(precioTac)) ||
        (esNuevo &&
            (codigoProducto.trim() === '' ||
                (usaTallas && talla.trim() === '') ||
                sku.trim() === '' ||
                !esNumeroValido(stock) ||
                !esNumeroValido(stockMinimo)));

    const guardar = async () => {
        if (invalido || guardando || errorImagen || nuevaCategoria) return;
        setErrorGuardar('');
        setGuardando(true);
        try {
            if (esNuevo) {
                await onCrear({
                    codigoProducto: codigoProducto.trim(),
                    idCategoria: Number(idCategoria),
                    nombre: nombre.trim(),
                    descripcion: descripcion.trim() || undefined,
                    marca: marca.trim() || undefined,
                    costoAdquisicion: Number(costoAdquisicion),
                    precioVenta: Number(precioVenta),
                    precioTac: precioTac.trim() === '' ? undefined : Number(precioTac),
                    activo: true,
                    variante: {
                        talla: usaTallas ? talla.trim() : 'unica',
                        color: color.trim() || undefined,
                        sku: sku.trim(),
                        stock: Number(stock),
                        stockMinimo: Number(stockMinimo),
                    },
                }, imagen);
            } else {
                await onEditar(item.codigoProducto, {
                    idCategoria: Number(idCategoria),
                    nombre: nombre.trim(),
                    descripcion: descripcion.trim(),
                    marca: marca.trim(),
                    costoAdquisicion: Number(costoAdquisicion),
                    precioVenta: Number(precioVenta),
                    precioTac: precioTac.trim() === '' ? undefined : Number(precioTac),
                    imagenUrl: imagenUrl.trim(),
                    activo,
                });
            }
        } catch (error) {
            setErrorGuardar(mensajeError(error));
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal amplio titulo={esNuevo ? 'Nuevo producto' : `Editar ${item.codigoProducto}`} onCerrar={() => { if (!guardando && !creandoCategoria) onCerrar(); }}>
            <form
                className="flex min-h-0 flex-col"
                onSubmit={(e) => {
                    e.preventDefault();
                    void guardar();
                }}
            >
                <div className="min-h-0 space-y-5 overflow-y-auto overscroll-contain px-5 py-5 sm:px-7">
                    <div className="grid items-start gap-4 sm:grid-cols-2">
                        {esNuevo && (
                        <div>
                            <label htmlFor="codigoProducto" className={labelCls}>
                                Código *
                            </label>
                            <input id="codigoProducto" className={inputCls} value={codigoProducto} placeholder="EJ: TSH001" onChange={(e) => setCodigoProducto(e.target.value)} />
                        </div>
                        )}
                        <div>
                            <label htmlFor="categoria" className={labelCls}>
                                Categoría *
                            </label>
                            <div className="flex items-center gap-2">
                            <select id="categoria" className={`${inputCls} min-w-0`} value={idCategoria} onChange={(e) => setIdCategoria(e.target.value)}>
                                <option value="" disabled>
                                    Selecciona una categoría
                                </option>
                                {categorias.map((c) => (
                                    <option key={c.idCategoria} value={c.idCategoria}>
                                        {c.nombre}
                                    </option>
                                ))}
                            </select>
                            <button type="button" className={`${botonSecundarioCls} shrink-0`} aria-expanded={nuevaCategoria} disabled={guardando || creandoCategoria} onClick={() => { setNuevaCategoria(!nuevaCategoria); setErrorCategoria(''); }}>Nueva categoría</button>
                            </div>
                        </div>
                    </div>
                {nuevaCategoria && (
                    <div className="rounded-xl border border-[var(--border)] p-3">
                        <label className={labelCls} htmlFor="nueva-categoria-producto">Nombre de la categoría</label>
                        <div className="flex gap-2">
                            <input id="nueva-categoria-producto" className={inputCls} maxLength={50} value={nombreCategoria} disabled={creandoCategoria}
                                onChange={(e) => setNombreCategoria(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void guardarCategoria(); } }} />
                            <button type="button" className={botonSecundarioCls} disabled={creandoCategoria || !nombreCategoria.trim()} onClick={() => void guardarCategoria()}>{creandoCategoria ? 'Creando…' : 'Crear'}</button>
                        </div>
                        {errorCategoria && <p role="alert" className="vcm-alert mt-2">{errorCategoria}</p>}
                    </div>
                )}

                <div>
                    <label htmlFor="nombre" className={labelCls}>
                        Nombre *
                    </label>
                    <input id="nombre" className={inputCls} value={nombre} onChange={(e) => setNombre(e.target.value)} />
                </div>

                <div className="grid grid-cols-2 items-end gap-4 sm:grid-cols-3">
                    <div>
                        <label htmlFor="costoAdquisicion" className={labelCls}>
                            Costo adquisición *
                        </label>
                        <InputCLP id="costoAdquisicion" className={inputCls} value={costoAdquisicion} onValueChange={setCostoAdquisicion} required />
                    </div>
                    <div>
                        <label htmlFor="precioVenta" className={labelCls}>
                            Precio venta *
                        </label>
                        <InputCLP id="precioVenta" className={inputCls} value={precioVenta} onValueChange={setPrecioVenta} required />
                    </div>
                    <div>
                        <label htmlFor="precioTac" className={labelCls}>
                            Precio TAC
                        </label>
                        <InputCLP id="precioTac" className={inputCls} value={precioTac} onValueChange={setPrecioTac} />
                    </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="marca" className={labelCls}>
                            Marca
                        </label>
                        <input id="marca" className={inputCls} value={marca} onChange={(e) => setMarca(e.target.value)} />
                    </div>
                    {esNuevo ? (
                        <div className="sm:col-span-2">
                            <p className={labelCls}>Imagen del producto</p>
                            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[var(--border)] p-3">
                            <label
                                className={`order-first min-w-[12rem] flex-1 cursor-pointer rounded-lg border border-dashed p-3 text-sm focus-within:ring-2 focus-within:ring-[var(--primary)] ${arrastrando ? 'border-[var(--primary)] bg-[var(--primary-soft)]' : 'border-[var(--border)]'}`}
                                onDragOver={(event) => { event.preventDefault(); setArrastrando(true); }}
                                onDragLeave={() => setArrastrando(false)}
                                onDrop={(event) => {
                                    event.preventDefault();
                                    setArrastrando(false);
                                    if (event.dataTransfer.files.length === 1) seleccionarImagen(event.dataTransfer.files[0]);
                                    else if (event.dataTransfer.files.length > 1) setErrorImagen('Selecciona una sola imagen.');
                                }}
                            >
                                <span className="block font-semibold">Elige o arrastra una imagen</span>
                                <span className="block text-xs text-[var(--text-soft)]">JPG, PNG o WebP · hasta 5 MB</span>
                                <input
                                    className="sr-only"
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    disabled={guardando}
                                    onChange={(event) => {
                                        seleccionarImagen(event.target.files?.[0]);
                                        event.target.value = '';
                                    }}
                                />
                            </label>
                            {imagen && preview && <img src={preview} alt="Vista previa del producto" className="size-16 rounded-lg border border-[var(--border)] object-contain sm:size-20" />}
                            {(imagen || errorImagen) && (
                                <button type="button" className={botonSecundarioCls} disabled={guardando} onClick={() => {
                                    setImagen(undefined);
                                    setPreview('');
                                    setErrorImagen('');
                                }}>Quitar imagen</button>
                            )}
                            </div>
                            {errorImagen && <p role="alert" className="vcm-alert mt-2">{errorImagen}</p>}
                        </div>
                    ) : (
                        <div>
                            <label htmlFor="imagenUrl" className={labelCls}>URL imagen</label>
                            <input id="imagenUrl" className={inputCls} value={imagenUrl} onChange={(e) => setImagenUrl(e.target.value)} />
                        </div>
                    )}
                </div>

                <div>
                    <label htmlFor="descripcion" className={labelCls}>
                        Descripción
                    </label>
                    <textarea id="descripcion" rows={2} className={inputCls} value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
                </div>

                {esNuevo && (
                    <div className="admin-variant-section rounded-2xl p-4">
                        <p className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">Variante inicial</p>
                        <div className="grid gap-4 sm:grid-cols-2">
                            {usaTallas && <div>
                                <label htmlFor="talla" className={labelCls}>
                                    Talla *
                                </label>
                                <input id="talla" className={inputCls} value={talla} placeholder="EJ: M o unica" onChange={(e) => setTalla(e.target.value)} />
                            </div>}
                            <div>
                                <label htmlFor="color" className={labelCls}>
                                    Color
                                </label>
                                <input id="color" className={inputCls} value={color} onChange={(e) => setColor(e.target.value)} />
                            </div>
                            <div>
                                <label htmlFor="sku" className={labelCls}>
                                    SKU *
                                </label>
                                <input id="sku" className={inputCls} value={sku} placeholder="EJ: TSH001-M" onChange={(e) => setSku(e.target.value)} />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label htmlFor="stock" className={labelCls}>
                                        Stock *
                                    </label>
                                    <input id="stock" type="number" min={0} className={inputCls} value={stock} onChange={(e) => setStock(e.target.value)} />
                                </div>
                                <div>
                                    <label htmlFor="stockMinimo" className={labelCls}>
                                        Stock mín.
                                    </label>
                                    <input id="stockMinimo" type="number" min={0} className={inputCls} value={stockMinimo} onChange={(e) => setStockMinimo(e.target.value)} />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {!esNuevo && (
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                        <input type="checkbox" className="h-4 w-4 accent-violet-600" checked={activo} onChange={(e) => setActivo(e.target.checked)} />
                        Producto activo (visible en la tienda)
                    </label>
                )}

                {errorGuardar && <p role="alert" className="vcm-alert">{errorGuardar}</p>}
                </div>

                <div className="flex shrink-0 justify-end gap-2 border-t border-[var(--border)] px-5 py-3 sm:px-7">
                    <button type="button" className={botonSecundarioCls} onClick={onCerrar} disabled={guardando || creandoCategoria}>
                        Cancelar
                    </button>
                    <button type="submit" className={botonPrimarioCls} disabled={invalido || guardando || nuevaCategoria || Boolean(errorImagen)}>
                        {guardando ? 'Guardando...' : esNuevo ? 'Crear producto' : 'Guardar cambios'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

interface ModalVarianteProps {
    item: ItemInventario;
    onCerrar: () => void;
    onGuardar: (codigoProducto: string, payload: VariantePayload) => Promise<void>;
}

function ModalVariante({ item, onCerrar, onGuardar }: ModalVarianteProps) {
    const [guardando, setGuardando] = useState(false);
    const [talla, setTalla] = useState('');
    const [color, setColor] = useState('');
    const [sku, setSku] = useState('');
    const [stock, setStock] = useState('0');
    const [stockMinimo, setStockMinimo] = useState('0');
    const usaTallas = categoriaUsaTallas(item.categoria);

    const invalido = (usaTallas && talla.trim() === '') || sku.trim() === '' || !esNumeroValido(stock) || !esNumeroValido(stockMinimo);

    const guardar = async () => {
        setGuardando(true);
        try {
            await onGuardar(item.codigoProducto, {
                talla: usaTallas ? talla.trim() : 'unica',
                color: color.trim() || undefined,
                sku: sku.trim(),
                stock: Number(stock),
                stockMinimo: Number(stockMinimo),
            });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal titulo={`Agregar variante · ${item.nombre}`} onCerrar={onCerrar}>
            <form
                className="mt-4 space-y-4"
                onSubmit={(e) => {
                    e.preventDefault();
                    void guardar();
                }}
            >
                <div className="grid gap-4 sm:grid-cols-2">
                    {usaTallas && <div>
                        <label htmlFor="talla" className={labelCls}>
                            Talla *
                        </label>
                        <input id="talla" className={inputCls} value={talla} placeholder="EJ: M o unica" onChange={(e) => setTalla(e.target.value)} />
                    </div>}
                    <div>
                        <label htmlFor="color" className={labelCls}>
                            Color
                        </label>
                        <input id="color" className={inputCls} value={color} onChange={(e) => setColor(e.target.value)} />
                    </div>
                    <div>
                        <label htmlFor="sku" className={labelCls}>
                            SKU *
                        </label>
                        <input id="sku" className={inputCls} value={sku} onChange={(e) => setSku(e.target.value)} />
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label htmlFor="stock" className={labelCls}>
                                Stock *
                            </label>
                            <input id="stock" type="number" min={0} className={inputCls} value={stock} onChange={(e) => setStock(e.target.value)} />
                        </div>
                        <div>
                            <label htmlFor="stockMinimo" className={labelCls}>
                                Stock mín.
                            </label>
                            <input id="stockMinimo" type="number" min={0} className={inputCls} value={stockMinimo} onChange={(e) => setStockMinimo(e.target.value)} />
                        </div>
                    </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" className={botonSecundarioCls} onClick={onCerrar}>
                        Cancelar
                    </button>
                    <button type="submit" className={botonPrimarioCls} disabled={invalido || guardando}>
                        {guardando ? 'Guardando...' : 'Agregar variante'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}

interface ModalEditarVarianteProps {
    item: ItemInventario;
    onCerrar: () => void;
    onGuardar: (sku: string, payload: ActualizarVariantePayload) => Promise<void>;
}

function ModalEditarVariante({ item, onCerrar, onGuardar }: ModalEditarVarianteProps) {
    const [guardando, setGuardando] = useState(false);
    const [talla, setTalla] = useState(item.talla);
    const [color, setColor] = useState(item.color ?? '');
    const [imagenUrl, setImagenUrl] = useState(item.imagenVarianteUrl ?? '');
    const [stock, setStock] = useState(String(item.stock));
    const invalido = talla.trim() === '' || !esNumeroValido(stock) || !Number.isInteger(Number(stock));

    const guardar = async () => {
        setGuardando(true);
        try {
            await onGuardar(item.sku, {
                talla: talla.trim(),
                color: color.trim(),
                imagenUrl: imagenUrl.trim(),
                stock: Number(stock),
            });
        } finally {
            setGuardando(false);
        }
    };

    return (
        <Modal titulo={`Editar variante · ${item.nombre}`} onCerrar={onCerrar}>
            <form className="mt-4 space-y-4" onSubmit={(event) => { event.preventDefault(); void guardar(); }}>
                <p className="text-sm text-[var(--text-soft)]">SKU: <strong>{item.sku}</strong> · Stock actual: <strong>{item.stock}</strong></p>
                <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor="editar-talla" className={labelCls}>Talla / variante *</label>
                        <input id="editar-talla" className={inputCls} maxLength={10} value={talla} onChange={(event) => setTalla(event.target.value)} />
                    </div>
                    <div>
                        <label htmlFor="editar-color" className={labelCls}>Color</label>
                        <input id="editar-color" className={inputCls} maxLength={30} value={color} onChange={(event) => setColor(event.target.value)} />
                    </div>
                    <div className="sm:col-span-2">
                        <label htmlFor="editar-imagen-variante" className={labelCls}>URL de imagen de variante</label>
                        <input id="editar-imagen-variante" className={inputCls} maxLength={200} value={imagenUrl} onChange={(event) => setImagenUrl(event.target.value)} placeholder="Vacío: usar imagen del producto" />
                        {imagenUrl && <img src={imagenProducto(imagenUrl)} alt={`Vista previa de ${item.nombre}`} className="mt-2 h-24 w-full rounded-lg border border-slate-400/20 bg-white object-contain p-2" />}
                    </div>
                    <div>
                        <label htmlFor="editar-stock-actual" className={labelCls}>Stock actual</label>
                        <input id="editar-stock-actual" type="number" min={0} step={1} className={inputCls} value={stock} onChange={(event) => setStock(event.target.value)} />
                    </div>
                </div>
                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" className={botonSecundarioCls} onClick={onCerrar}>Cancelar</button>
                    <button type="submit" className={botonPrimarioCls} disabled={invalido || guardando}>{guardando ? 'Guardando...' : 'Guardar variante'}</button>
                </div>
            </form>
        </Modal>
    );
}

export default function InventarioTab() {
    const [items, setItems] = useState<ItemInventario[]>([]);
    const [paginaInventario, setPaginaInventario] = useState<PaginatedResponse<ItemInventario>>({ items: [], page: 1, limit: 10, total: 0, totalPages: 1 });
    const [pagina, setPagina] = useState(1);
    const [limite, setLimite] = useState(10);
    const [categorias, setCategorias] = useState<CategoriaOpcion[]>([]);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState('');
    const [exito, setExito] = useState('');
    const [exportando, setExportando] = useState(false);
    const [modal, setModal] = useState<'stock' | 'producto' | 'variante' | 'editar-variante' | null>(null);
    const [seleccion, setSeleccion] = useState<ItemInventario | null>(null);
    const [busqueda, setBusqueda] = useState('');
    const [categoriaFiltro, setCategoriaFiltro] = useState('');
    const [estadoFiltro, setEstadoFiltro] = useState('');
    const [expandidos, setExpandidos] = useState<Set<string>>(() => new Set());
    const [detalle, setDetalle] = useState<ItemInventario[] | null>(null);
    const [detalleSkuSeleccionado, setDetalleSkuSeleccionado] = useState('');
    const [selectorVariantesAbierto, setSelectorVariantesAbierto] = useState(false);

    const manejarExportar = async () => {
        try {
            setError('');
            setExito('');
            setExportando(true);
            await exportarInventario();
            anunciarExito('Inventario exportado correctamente.');
        } catch (e: unknown) {
            setError(mensajeError(e));
        } finally {
            setExportando(false);
        }
    };

    const anunciarExito = (mensaje: string) => {
        setExito(mensaje);
        window.setTimeout(() => setExito(''), 4000);
    };

    useEffect(() => {
        let activo = true;
        listarInventarioPagina(pagina, limite, { search: busqueda, categoria: categoriaFiltro, estado: estadoFiltro })
            .then((inventario) => {
                if (!activo) return;
                setPaginaInventario(inventario);
                setItems(inventario.items);
            })
            .catch(() => {
                if (activo) setError('No se pudo cargar el inventario. Revisa tu conexión.');
            })
            .finally(() => {
                if (activo) setCargando(false);
            });
        return () => {
            activo = false;
        };
    }, [pagina, limite, busqueda, categoriaFiltro, estadoFiltro]);

    useEffect(() => {
        listarCategorias().then(setCategorias).catch(() => setError('No se pudieron cargar las categorías.'));
    }, []);

    const recargar = async () => {
        setError('');
        try {
            const inventario = await listarInventarioPagina(pagina, limite, { search: busqueda, categoria: categoriaFiltro, estado: estadoFiltro });
            setPaginaInventario(inventario);
            setItems(inventario.items);
            setDetalle((actualDetalle) => actualDetalle?.length
                ? inventario.items.filter((item) => item.codigoProducto === actualDetalle[0].codigoProducto)
                : null);
        } catch {
            setError('No se pudo refrescar el inventario.');
        }
    };

    const cambiarFiltro = (setter: (value: string) => void, value: string) => {
        setter(value);
        setPagina(1);
    };

    const abrirModal = (tipo: 'stock' | 'producto' | 'variante', item?: ItemInventario) => {
        setError('');
        setSeleccion(item ?? null);
        setModal(tipo);
    };

    const abrirDetalle = (variantes: ItemInventario[]) => {
        setDetalle(variantes);
        setDetalleSkuSeleccionado(variantes[0]?.sku ?? '');
        setSelectorVariantesAbierto(false);
    };

    const guardarStock = async (sku: string, stock: number) => {
        setError('');
        try {
            await ajustarStock(sku, stock);
            setItems((actuales) =>
                actuales.map((i) =>
                    i.sku === sku ? { ...i, stock, estado: estadoDe(stock), inicial: stock + i.vendidas } : i,
                ),
            );
            setDetalle((actuales) => actuales?.map((i) =>
                i.sku === sku ? { ...i, stock, estado: estadoDe(stock), inicial: stock + i.vendidas } : i,
            ) ?? null);
            setModal(null);
            anunciarExito(`Stock de ${sku} actualizado a ${stock}.`);
        } catch (e) {
            setError(mensajeError(e));
        }
    };

    const guardarProductoNuevo = async (payload: NuevoProductoPayload, imagen?: File) => {
        setError('');
        await crearProducto(payload, imagen);
        setModal(null);
        await recargar();
        anunciarExito(`Producto ${payload.codigoProducto} creado.`);
    };

    const guardarProductoEditado = async (codigoProducto: string, payload: ActualizarProductoPayload) => {
        setError('');
        try {
            await actualizarProducto(codigoProducto, payload);
            setModal(null);
            await recargar();
            anunciarExito(`Producto ${codigoProducto} actualizado.`);
        } catch (e) {
            setError(mensajeError(e));
        }
    };

    const guardarVariante = async (codigoProducto: string, payload: VariantePayload) => {
        setError('');
        try {
            await agregarVariante(codigoProducto, payload);
            setModal(null);
            await recargar();
            anunciarExito(`Variante ${payload.sku} agregada a ${codigoProducto}.`);
        } catch (e) {
            setError(mensajeError(e));
        }
    };

    const guardarVarianteEditada = async (sku: string, payload: ActualizarVariantePayload) => {
        setError('');
        try {
            await actualizarVariante(sku, payload);
            setModal(null);
            await recargar();
            anunciarExito(`Variante ${sku} actualizada.`);
        } catch (e) {
            setError(mensajeError(e));
        }
    };

    const grupos = Array.from(items.reduce((mapa, item) => {
        const variantes = mapa.get(item.codigoProducto) ?? [];
        variantes.push(item);
        mapa.set(item.codigoProducto, variantes);
        return mapa;
    }, new Map<string, ItemInventario[]>()).entries()).map(([codigo, variantes]) => ({
        codigo,
        variantes,
        producto: variantes[0],
        stock: variantes.reduce((total, item) => total + item.stock, 0),
        stockMinimo: variantes.reduce((total, item) => total + item.stockMinimo, 0),
        estado: nivelEstado(variantes),
    }));
    const gruposFiltrados = grupos.filter(({ producto, variantes, estado }) => {
        const termino = busqueda.trim().toLocaleLowerCase('es-CL');
        return (!termino || producto.nombre.toLocaleLowerCase('es-CL').includes(termino) || variantes.some((item) => item.sku.toLocaleLowerCase('es-CL').includes(termino)))
            && (!categoriaFiltro || producto.categoria === categoriaFiltro)
            && (!estadoFiltro || estado === estadoFiltro);
    });
    const variantesCriticas = paginaInventario.summary?.variantesCriticas ?? items.filter((item) => item.stock > 0 && item.estado === 'CRITICO').length;
    const varianteDetalle = detalle?.find((item) => item.sku === detalleSkuSeleccionado) ?? detalle?.[0] ?? null;
    const stockDetalle = varianteDetalle?.stock ?? 0;
    const inicialDetalle = varianteDetalle?.inicial ?? 0;
    const vendidasDetalle = varianteDetalle?.vendidas ?? 0;
    const minimoDetalle = varianteDetalle?.stockMinimo ?? 0;
    const ingresosVentaDetalle = varianteDetalle?.ingresoVenta ?? 0;
    const ingresosTacDetalle = varianteDetalle?.ingresoTac ?? 0;
    const porcentajeStockDetalle = inicialDetalle > 0 ? Math.min(stockDetalle / inicialDetalle * 100, 100) : 0;
    const stockTotal = paginaInventario.summary?.stockTotal ?? items.reduce((total, item) => total + item.stock, 0);
    const valorInventario = paginaInventario.summary?.valorInventario ?? items.reduce((total, item) => total + item.costoAdquisicion * item.stock, 0);
    const alternarExpandido = (codigo: string) => setExpandidos((actuales) => {
        const siguientes = new Set(actuales);
        if (siguientes.has(codigo)) siguientes.delete(codigo);
        else siguientes.add(codigo);
        return siguientes;
    });

    const editarDetalle = () => {
        if (!varianteDetalle) return;
        setDetalle(null);
        abrirModal('producto', varianteDetalle);
    };

    const editarVarianteDetalle = () => {
        if (!varianteDetalle || !detalle || detalle.length < 2) return;
        setError('');
        setSeleccion(varianteDetalle);
        setModal('editar-variante');
    };

    const ajustarDetalle = () => {
        if (!varianteDetalle) return;
        setDetalle(null);
        abrirModal('stock', varianteDetalle);
    };

    const renderAccionesProducto = (producto: ItemInventario, variantes: ItemInventario[], compactas = false) => {
        const tieneMultiples = hasMultipleVariants(variantes);
        const abierto = expandidos.has(producto.codigoProducto);

        return (
            <div className={`flex items-center justify-center gap-1.5 ${compactas ? 'mt-3 justify-end' : ''}`}>
                {tieneMultiples ? (
                    <button
                        type="button"
                        className="admin-action-btn"
                        title={abierto ? 'Ocultar variantes' : 'Ver variantes'}
                        aria-label={abierto ? `Ocultar variantes de ${producto.nombre}` : `Ver variantes de ${producto.nombre}`}
                        aria-expanded={abierto}
                        onClick={() => alternarExpandido(producto.codigoProducto)}
                    >
                        <span className={`inline-flex items-center justify-center transition-transform duration-200 ${abierto ? 'rotate-180' : ''}`}>
                            <IconChevronDown className="h-4 w-4" />
                        </span>
                    </button>
                ) : (
                    <button
                        type="button"
                        className="admin-action-btn"
                        title="Ajustar stock"
                        aria-label={`Ajustar stock de ${variantes[0]?.sku ?? producto.codigoProducto}`}
                        onClick={() => abrirModal('stock', variantes[0] ?? producto)}
                    >
                        <IconArrowUpDown className="h-4 w-4" />
                    </button>
                )}
                <button
                    type="button"
                    className="admin-action-btn"
                    title="Editar producto"
                    aria-label={`Editar ${producto.nombre}`}
                    onClick={() => abrirModal('producto', producto)}
                >
                    <IconPencil className="h-4 w-4" />
                </button>
                <button
                    type="button"
                    className="admin-action-btn"
                    title="Agregar variante"
                    aria-label={`Agregar variante a ${producto.nombre}`}
                    onClick={() => abrirModal('variante', producto)}
                >
                    <IconPlus className="h-4 w-4" />
                </button>
            </div>
        );
    };

    const renderAccionesVariante = (item: ItemInventario) => (
        <div className="flex items-center justify-center gap-1.5">
            <button
                type="button"
                className="admin-action-btn"
                title="Ajustar stock"
                aria-label={`Ajustar stock de ${item.sku}`}
                onClick={() => abrirModal('stock', item)}
            >
                <IconArrowUpDown className="h-4 w-4" />
            </button>
            <button
                type="button"
                className="admin-action-btn"
                title="Editar variante"
                aria-label={`Editar variante ${item.sku}`}
                onClick={() => {
                    setError('');
                    setSeleccion(item);
                    setModal('editar-variante');
                }}
            >
                <IconPencil className="h-4 w-4" />
            </button>
        </div>
    );

    const subtablaVariantes = (variantes: ItemInventario[]) => {
        const tieneTalla = variantes.some(
            (v) => v.talla && v.talla.trim().toLowerCase() !== 'unica' && v.talla.trim() !== ''
        );
        const tieneColor = variantes.some((v) => v.color && v.color.trim() !== '');

        return (
            <div className="overflow-x-auto border-t border-slate-400/10 bg-slate-500/[0.035] px-4 py-3">
                <table className="vcm-admin-table vcm-admin-table--variants w-full min-w-[560px] text-center text-xs">
                    <thead className="text-center text-[11px] uppercase tracking-wider text-[var(--text-soft)]">
                        <tr>
                            {tieneTalla && <th className="px-3 py-2 font-medium">Talla</th>}
                            {tieneColor && <th className="px-3 py-2 font-medium">Color</th>}
                            <th className="px-3 py-2 font-medium">SKU</th>
                            <th className="px-3 py-2 font-medium">Stock y nivel</th>
                            <th className="px-3 py-2 font-medium text-center">Acciones</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-400/10">
                        {variantes.map((item) => (
                            <tr key={item.sku} className="transition-colors hover:bg-slate-500/[0.04]">
                                {tieneTalla && (
                                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                                        {item.talla && item.talla.toLowerCase() !== 'unica' ? item.talla : 'Única'}
                                    </td>
                                )}
                                {tieneColor && (
                                    <td className="whitespace-nowrap px-3 py-2.5 text-center">
                                        {item.color || <span className="text-slate-400/60">—</span>}
                                    </td>
                                )}
                                <td className="whitespace-nowrap px-3 py-2.5 text-center font-mono text-xs">{item.sku}</td>
                                <td className="px-3 py-2.5">
                                    <div className="admin-variant-stock-cell">
                                        <div className="admin-variant-stock-value">
                                            {numero(item.stock)} unidades {badgeEstado(estadoVisualVariante(item))}
                                        </div>
                                        <div
                                            className="admin-variant-stock-track"
                                            role="progressbar"
                                            aria-label={`Stock de ${item.sku}`}
                                            aria-valuenow={item.stock}
                                            aria-valuemin={0}
                                            aria-valuemax={Math.max(item.stockMinimo, 50)}
                                        >
                                            <span
                                                className={`admin-stock-bar--${estadoVisualVariante(item).toLowerCase()}`}
                                                style={{ width: `${porcentajeBarraStock(item.stock, item.stockMinimo)}%` }}
                                            />
                                        </div>
                                    </div>
                                </td>
                                <td className="px-3 py-2.5 text-center">
                                    {renderAccionesVariante(item)}
                                </td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        );
    };

    return (
        <div className="mt-6 space-y-5">
            <section aria-label="Resumen del inventario" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                    { etiqueta: 'Productos', valor: paginaInventario.total.toLocaleString('es-CL') },
                    { etiqueta: 'Variantes críticas', valor: variantesCriticas.toLocaleString('es-CL') },
                    { etiqueta: 'Stock total', valor: stockTotal.toLocaleString('es-CL') },
                    { etiqueta: 'Valor del inventario', valor: formatearCLP(valorInventario) },
                ].map(({ etiqueta, valor }) => <div key={etiqueta} className="rounded-lg border border-slate-400/15 bg-slate-500/[0.035] px-4 py-3">
                    <p className="text-xs text-slate-400">{etiqueta}</p><p className="mt-1 text-lg font-semibold tabular-nums text-[var(--text)]">{valor}</p>
                </div>)}
            </section>

            <section aria-label="Herramientas de inventario" className="mt-2">
            <AdminSectionHeader titulo="Inventario" className="admin-inventory-section-header">
                <div className="admin-inventory-actions">
                <button type="button" className={`${botonSecundarioCls} rounded-md`} onClick={() => void manejarExportar()} disabled={exportando}>
                    {exportando ? 'Exportando...' : 'Exportar Excel'}
                </button>
                <button type="button" className={`${botonPrimarioCls} rounded-md`} onClick={() => abrirModal('producto')}>Nuevo producto</button>
                <button type="button" className={`${botonSecundarioCls} rounded-md`} onClick={() => void recargar()}>Refrescar</button>
                </div>
            </AdminSectionHeader>
            <div className="admin-inventory-filterbar admin-filter-desktop">
                <input aria-label="Buscar por nombre o SKU" value={busqueda} onChange={(e) => cambiarFiltro(setBusqueda, e.target.value)} placeholder="Buscar producto o SKU" className={`${inputCls} admin-inventory-filterbar__search rounded-md`} />
                <select aria-label="Filtrar por categoría" value={categoriaFiltro} onChange={(e) => cambiarFiltro(setCategoriaFiltro, e.target.value)} className={`${inputCls} rounded-md`}>
                    <option value="">Todas las categorías</option>{categorias.map((categoria) => <option key={categoria.idCategoria} value={categoria.nombre}>{categoria.nombre}</option>)}
                </select>
                <select aria-label="Filtrar por estado de stock" value={estadoFiltro} onChange={(e) => cambiarFiltro(setEstadoFiltro, e.target.value)} className={`${inputCls} rounded-md`}>
                    <option value="">Todos los estados</option><option value="AGOTADO">Agotado</option><option value="CRITICO">Crítico</option><option value="BAJO">Bajo</option><option value="NORMAL">Normal</option>
                </select>
                <p aria-live="polite" className="admin-inventory-filterbar__count">{paginaInventario.total} {paginaInventario.total === 1 ? 'producto' : 'productos'}</p>
            </div>
            <div className="admin-mobile-filters">
                <input
                    aria-label="Buscar por nombre o SKU"
                    value={busqueda}
                    onChange={(event) => cambiarFiltro(setBusqueda, event.target.value)}
                    placeholder="Buscar producto o SKU"
                    className="vcm-input admin-mobile-filter-search"
                    type="search"
                />
                <MobileFilterSheet
                    title="Filtros de inventario"
                    values={{ categoria: categoriaFiltro, estado: estadoFiltro }}
                    emptyValue={{ categoria: '', estado: '' }}
                    activeCount={Number(Boolean(busqueda.trim())) + Number(Boolean(categoriaFiltro)) + Number(Boolean(estadoFiltro))}
                    onApply={(filters) => {
                        cambiarFiltro(setCategoriaFiltro, filters.categoria);
                        cambiarFiltro(setEstadoFiltro, filters.estado);
                    }}
                >
                    {(draft, update) => (
                        <>
                            <MobileFilterAccordion title="Categoría" open>
                                <MobileFilterChoices
                                    value={draft.categoria}
                                    options={[
                                        { value: '', label: 'Todas las categorías' },
                                        ...categorias.map((categoria) => ({ value: categoria.nombre, label: categoria.nombre })),
                                    ]}
                                    onChange={(value) => update('categoria', value)}
                                />
                            </MobileFilterAccordion>
                            <MobileFilterAccordion title="Estado del stock">
                                <MobileFilterChoices
                                    value={draft.estado}
                                    options={[
                                        { value: '', label: 'Todos los estados' },
                                        { value: 'AGOTADO', label: 'Agotado' },
                                        { value: 'CRITICO', label: 'Crítico' },
                                        { value: 'BAJO', label: 'Bajo' },
                                        { value: 'NORMAL', label: 'Normal' },
                                    ]}
                                    onChange={(value) => update('estado', value)}
                                />
                            </MobileFilterAccordion>
                        </>
                    )}
                </MobileFilterSheet>
                <MobileAppliedFilterChips
                    chips={[
                        ...(busqueda.trim()
                            ? [{ id: 'inventory-search', label: `Búsqueda: ${busqueda.trim()}`, onRemove: () => cambiarFiltro(setBusqueda, '') }]
                            : []),
                        ...(categoriaFiltro
                            ? [{ id: 'inventory-category', label: `Categoría: ${categoriaFiltro}`, onRemove: () => cambiarFiltro(setCategoriaFiltro, '') }]
                            : []),
                        ...(estadoFiltro
                            ? [{ id: 'inventory-stock', label: `Stock: ${estadoFiltro}`, onRemove: () => cambiarFiltro(setEstadoFiltro, '') }]
                            : []),
                    ]}
                />
            </div>
            </section>

            {error && (
                <p className="mt-4 rounded-full border border-red-400/20 bg-red-950/30 px-4 py-3 text-center text-sm text-red-200">{error}</p>
            )}
            {exito && (
                <p className="mt-4 rounded-full border border-emerald-400/20 bg-emerald-950/30 px-4 py-3 text-center text-sm text-emerald-200">{exito}</p>
            )}

            {cargando ? (
                <div role="status" aria-label="Cargando inventario" className="space-y-2 rounded-lg border border-slate-400/15 p-4">
                    {[0, 1, 2, 3].map((fila) => <div key={fila} className="ucn-skeleton h-12 w-full" />)}
                </div>
            ) : (
                <>
                <div className="vcm-admin-table-shell overflow-x-auto rounded-lg border border-slate-400/15 bg-slate-950/10">
                    <table className="vcm-admin-table vcm-admin-table--inventory hidden w-full min-w-[760px] table-fixed text-left text-sm md:table">
                        <colgroup>
                            <col className="w-[26%] min-w-[190px]" />
                            <col className="w-[10%] min-w-[90px]" />
                            <col className="w-[18%] min-w-[130px]" />
                            <col className="w-[18%] min-w-[130px]" />
                            <col className="w-[12%] min-w-[100px]" />
                            <col className="w-[16%] min-w-[130px]" />
                        </colgroup>
                        <thead className="border-b border-slate-400/15 text-sm text-[var(--text-soft)]">
                            <tr>
                                <th className="px-3 py-3 text-left font-medium">Producto</th>
                                <th className="px-3 py-3 text-center text-sm font-medium">Variantes</th>
                                <th className="px-3 py-3 text-left font-medium">Stock</th>
                                <th className="px-3 py-3 text-right font-medium">Precio de venta</th>
                                <th className="px-3 py-3 text-center font-medium">Estado</th>
                                <th className="px-3 py-3 text-center font-medium">Acciones</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-400/10">
                            {gruposFiltrados.map(({ codigo, variantes, producto, stock, stockMinimo, estado }) => {
                                const tieneMultiples = hasMultipleVariants(variantes);
                                return (
                                    <Fragment key={codigo}>
                                        <tr className="h-14 transition-colors hover:bg-slate-500/[0.04]">
                                            <td className="px-3 py-2">
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <button
                                                        type="button"
                                                        className="min-w-0 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--primary)]"
                                                        onClick={() => abrirDetalle(variantes)}
                                                        aria-expanded={tieneMultiples ? expandidos.has(codigo) : undefined}
                                                    >
                                                        <span className="block truncate font-medium text-[var(--text)]">{producto.nombre}</span>
                                                        <span className="block truncate text-xs text-slate-400">
                                                            {codigo}{!producto.activo && ' · Inactivo'}
                                                        </span>
                                                    </button>
                                                </div>
                                            </td>
                                            <td className="px-3 py-2 text-center text-sm text-slate-400">
                                                {numero(variantes.length)}
                                            </td>
                                            <td className="px-3 py-2">
                                                {tieneMultiples ? (
                                                    <div className="admin-product-stock-summary">
                                                        <span className="font-medium tabular-nums">{numero(stock)}</span>
                                                        <span
                                                            className="admin-product-stock-track"
                                                            role="progressbar"
                                                            aria-label={`Stock ${stock} del producto`}
                                                            aria-valuenow={stock}
                                                            aria-valuemin={0}
                                                            aria-valuemax={Math.max(stockMinimo, 50)}
                                                        >
                                                            <span
                                                                className={`admin-stock-bar--${estado.toLowerCase()}`}
                                                                style={{ width: `${porcentajeBarraStock(stock, stockMinimo)}%` }}
                                                            />
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <div className="flex items-center gap-2">
                                                        <span className="w-8 text-right font-medium tabular-nums">{numero(stock)}</span>
                                                        {stockMinimo > 0 && (
                                                            <span
                                                                className="h-1.5 min-w-8 flex-1 overflow-hidden rounded-full bg-slate-400/15"
                                                                aria-label={`Stock ${stock} respecto al mínimo ${stockMinimo}`}
                                                            >
                                                                <span
                                                                    className={`block h-full rounded-full ${
                                                                        estado === 'AGOTADO' || estado === 'CRITICO'
                                                                            ? 'bg-red-400'
                                                                            : estado === 'BAJO'
                                                                            ? 'bg-amber-400'
                                                                            : 'bg-emerald-400'
                                                                    }`}
                                                                    style={{ width: `${Math.min((stock / stockMinimo) * 100, 100)}%` }}
                                                                />
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <span className="block whitespace-nowrap tabular-nums">{formatearCLP(producto.precioVenta)}</span>
                                                <span className="block whitespace-nowrap text-xs text-slate-400">
                                                    TAC {formatearCLP(producto.precioTac)}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                {badgeEstado(estado)}
                                            </td>
                                            <td className="px-3 py-2 text-center">
                                                {renderAccionesProducto(producto, variantes)}
                                            </td>
                                        </tr>
                                        {tieneMultiples && expandidos.has(codigo) && (
                                            <tr key={`${codigo}-variants`}>
                                                <td colSpan={6} className="p-0">
                                                    {subtablaVariantes(variantes)}
                                                </td>
                                            </tr>
                                        )}
                                    </Fragment>
                                );
                            })}
                        </tbody>
                    </table>
                    <div className="space-y-3 p-3 md:hidden">
                        {gruposFiltrados.map(({ codigo, variantes, producto, stock, stockMinimo, estado }) => {
                            const tieneMultiples = hasMultipleVariants(variantes);
                            return (
                                <article key={codigo} className="rounded-md border border-slate-400/15 p-3">
                                    <div className="flex items-start justify-between gap-2">
                                        <button
                                            type="button"
                                            className="min-w-0 flex-1 text-left"
                                            onClick={() => abrirDetalle(variantes)}
                                        >
                                            <span className="block truncate font-medium">{producto.nombre}</span>
                                            <span className="block text-xs text-slate-400">
                                                {codigo} · {variantes.length} {variantes.length === 1 ? 'variante' : 'variantes'}
                                            </span>
                                        </button>
                                        {badgeEstado(estado)}
                                    </div>
                                    <div className="mt-3 flex items-center justify-between gap-3 text-sm">
                                        <span className="text-slate-400">Stock</span>
                                        <span className="tabular-nums">{numero(stock)}</span>
                                    </div>
                                    {tieneMultiples ? (
                                        <div
                                            className="admin-product-stock-track"
                                            role="progressbar"
                                            aria-label={`Stock ${stock} del producto`}
                                            aria-valuenow={stock}
                                            aria-valuemin={0}
                                            aria-valuemax={Math.max(stockMinimo, 50)}
                                        >
                                            <span
                                                className={`admin-stock-bar--${estado.toLowerCase()}`}
                                                style={{ width: `${porcentajeBarraStock(stock, stockMinimo)}%` }}
                                            />
                                        </div>
                                    ) : (
                                        stockMinimo > 0 && (
                                            <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-400/15">
                                                <span
                                                    className={`block h-full ${
                                                        estado === 'AGOTADO' || estado === 'CRITICO'
                                                            ? 'bg-red-400'
                                                            : estado === 'BAJO'
                                                            ? 'bg-amber-400'
                                                            : 'bg-emerald-400'
                                                    }`}
                                                    style={{ width: `${Math.min((stock / stockMinimo) * 100, 100)}%` }}
                                                />
                                            </div>
                                        )
                                    )}
                                    <div className="mt-3 flex justify-end gap-3 text-sm">
                                        <span className="text-right tabular-nums">
                                            {formatearCLP(producto.precioVenta)}
                                            <span className="block text-xs text-slate-400">TAC {formatearCLP(producto.precioTac)}</span>
                                        </span>
                                    </div>
                                    {renderAccionesProducto(producto, variantes, true)}
                                    {tieneMultiples && expandidos.has(codigo) && subtablaVariantes(variantes)}
                                </article>
                            );
                        })}
                    </div>
                    {gruposFiltrados.length === 0 && (
                        <>
                            <p className="admin-desktop-empty px-4 py-10 text-center text-sm text-slate-400">{paginaInventario.total === 0 && !busqueda && !categoriaFiltro && !estadoFiltro ? 'Aún no hay productos en el inventario.' : 'No hay productos que coincidan con estos filtros.'}</p>
                            <MobileFilterEmptyState
                                active={Boolean(busqueda.trim()) || Boolean(categoriaFiltro) || Boolean(estadoFiltro)}
                                onClear={() => {
                                    cambiarFiltro(setBusqueda, '');
                                    cambiarFiltro(setCategoriaFiltro, '');
                                    cambiarFiltro(setEstadoFiltro, '');
                                }}
                            />
                        </>
                    )}
                </div>
                </>
            )}
            {!cargando && <div className="overflow-hidden rounded-lg border border-slate-400/15 bg-slate-950/10"><PaginationControls page={paginaInventario.page} limit={paginaInventario.limit} total={paginaInventario.total} totalPages={paginaInventario.totalPages} onPageChange={setPagina} onLimitChange={(nuevoLimite) => { setPagina(1); setLimite(nuevoLimite); }} /></div>}

            {detalle && detalle.length > 0 && varianteDetalle && createPortal(<div className="admin-product-detail-overlay fixed inset-0 z-[140] flex justify-end" onClick={() => setDetalle(null)}>
                <aside role="dialog" aria-modal="true" aria-label={`Detalle de ${detalle[0].nombre}`} className="admin-product-detail-panel" onClick={(e) => e.stopPropagation()}>
                    <header className="admin-product-detail-header">
                        <div>
                            <p className="admin-product-eyebrow">Inventario / {varianteDetalle.categoria}</p>
                            <h2>{varianteDetalle.nombre}</h2>
                            <div className="admin-product-heading-meta"><span>{varianteDetalle.codigoProducto}</span>{badgeEstado(estadoVisualVariante(varianteDetalle))}</div>
                        </div>
                        <button type="button" aria-label="Cerrar detalle" className="admin-product-close" onClick={() => setDetalle(null)}>×</button>
                    </header>

                    <div className="admin-product-detail-scroll">
                        <div className="admin-product-photo-grid">
                            <div className="admin-product-photo-main">
                                {varianteDetalle.imagenUrl ? <img src={imagenProducto(varianteDetalle.imagenUrl)} alt={varianteDetalle.nombre} /> : <div className="admin-product-photo-placeholder"><span aria-hidden="true">▧</span><span>Sin foto principal</span></div>}
                            </div>
                        </div>

                        {detalle.length > 1 && <section className="admin-product-variant-picker">
                            <div className="admin-product-variant-picker-actions">
                                <button
                                    type="button"
                                    className="admin-product-variant-picker-toggle"
                                    aria-expanded={selectorVariantesAbierto}
                                    aria-controls="admin-product-variant-options"
                                    onClick={() => setSelectorVariantesAbierto((abierto) => !abierto)}
                                >
                                    <span>Seleccionar variante</span>
                                    <strong>{nombreVisibleVariante(varianteDetalle)}</strong>
                                    <span aria-hidden="true">{selectorVariantesAbierto ? '⌃' : '⌄'}</span>
                                </button>
                                <button type="button" className="admin-product-variant-edit-button" onClick={editarVarianteDetalle}>
                                    Editar variante
                                </button>
                            </div>
                            {selectorVariantesAbierto && <div id="admin-product-variant-options" className="admin-product-variant-options">
                                {detalle.map((item) => <button
                                    type="button"
                                    key={item.sku}
                                    aria-pressed={item.sku === varianteDetalle.sku}
                                    onClick={() => {
                                        setDetalleSkuSeleccionado(item.sku);
                                        setSelectorVariantesAbierto(false);
                                    }}
                                >
                                    <span>{nombreVisibleVariante(item)}</span>
                                    <strong>{item.stock} en stock</strong>
                                </button>)}
                            </div>}
                        </section>}

                        <section className="admin-product-description">
                            <h3>Descripción</h3>
                            <p>{varianteDetalle.descripcion || 'Sin descripción para este producto.'}</p>
                        </section>

                        <section className="admin-product-price">
                            <div className="admin-product-price-heading"><div><span>Precio de venta</span><strong>{formatearCLP(varianteDetalle.precioVenta)}</strong></div></div>
                            <div className="admin-product-costs"><div><span>Precio TAC</span><strong>{formatearCLP(varianteDetalle.precioTac)}</strong></div><div><span>Costo</span><strong>{formatearCLP(varianteDetalle.costoAdquisicion)}</strong></div></div>
                        </section>

                        <section className="admin-product-stock">
                            <div className="admin-product-stock-heading"><span>Stock disponible · {badgeEstado(estadoVisualVariante(varianteDetalle))}</span><span>Inicial {inicialDetalle.toLocaleString('es-CL')} · Vendidas {vendidasDetalle.toLocaleString('es-CL')}</span></div>
                            <p><strong>{stockDetalle.toLocaleString('es-CL')}</strong> unidades</p>
                            <div className="admin-product-stock-track" role="progressbar" aria-label="Stock disponible respecto al inicial" aria-valuenow={stockDetalle} aria-valuemin={0} aria-valuemax={Math.max(inicialDetalle, stockDetalle)}><span style={{ width: `${porcentajeStockDetalle}%` }} /></div>
                            {minimoDetalle > 0 && <span className="admin-product-min-stock">Stock mínimo {minimoDetalle.toLocaleString('es-CL')}</span>}
                        </section>

                        <dl className="admin-product-revenue">
                            <div><dt>Ingresos por venta</dt><dd>{formatearCLP(ingresosVentaDetalle)}</dd></div>
                            <div><dt>Ingresos por TAC</dt><dd>{formatearCLP(ingresosTacDetalle)}</dd></div>
                        </dl>
                    </div>

                    <footer className="admin-product-detail-actions">
                        <button type="button" className="admin-product-edit-action" onClick={editarDetalle}>Editar producto</button>
                        <button type="button" className="admin-product-stock-action" onClick={ajustarDetalle}>+ Ajustar stock</button>
                    </footer>
                </aside>
            </div>, document.body)}

            {modal === 'stock' && seleccion && (
                <ModalAjustarStock item={seleccion} onCerrar={() => setModal(null)} onGuardar={(sku, stock) => void guardarStock(sku, stock)} />
            )}
            {modal === 'producto' && (
                <ModalProducto
                    categorias={categorias}
                    onCategoriaCreada={(categoria) => setCategorias((actuales) => [...actuales.filter((actual) => actual.idCategoria !== categoria.idCategoria), categoria].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es-CL')))}
                    item={seleccion}
                    onCerrar={() => setModal(null)}
                    onCrear={guardarProductoNuevo}
                    onEditar={guardarProductoEditado}
                />
            )}
            {modal === 'variante' && seleccion && (
                <ModalVariante item={seleccion} onCerrar={() => setModal(null)} onGuardar={guardarVariante} />
            )}
            {modal === 'editar-variante' && seleccion && (
                <ModalEditarVariante item={seleccion} onCerrar={() => setModal(null)} onGuardar={guardarVarianteEditada} />
            )}
        </div>
    );
}
