interface MobileBottomNavProps {
  active?: 'inicio' | 'categorias' | 'favoritos' | 'carrito';
  favoritos?: number;
  carritoCantidad?: number;
  onInicio: () => void;
  onCategorias: () => void;
  onFavoritos: () => void;
  onCarrito: () => void;
  onCuenta: () => void;
  cuentaAbierta?: boolean;
}

const acciones = [
  {
    id: 'inicio',
    etiqueta: 'Inicio',
    icono: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1V10Z" />,
  },
  {
    id: 'categorias',
    etiqueta: 'Categorías',
    icono: <><path d="M4 5h6v6H4zM14 5h6v6h-6zM4 15h6v6H4zM14 15h6v6h-6z" /></>,
  },
  {
    id: 'favoritos',
    etiqueta: 'Favoritos',
    icono: <path d="M12 21s-7-4.35-9.5-8.5C.5 8.5 3 5 6.5 5c2 0 3.5 1.5 5.5 3.5C14 6.5 15.5 5 17.5 5 21 5 23.5 8.5 21.5 12.5 19 16.65 12 21 12 21Z" />,
  },
  {
    id: 'carrito',
    etiqueta: 'Carrito',
    icono: <><path d="M6 8h12l-1 12H7L6 8Z" /><path d="M9 8V6a3 3 0 0 1 6 0v2" /></>,
  },
] as const;

export default function MobileBottomNav({
  active,
  favoritos = 0,
  carritoCantidad = 0,
  onInicio,
  onCategorias,
  onFavoritos,
  onCarrito,
  onCuenta,
  cuentaAbierta = false,
}: MobileBottomNavProps) {
  const callbacks = {
    inicio: onInicio,
    categorias: onCategorias,
    favoritos: onFavoritos,
    carrito: onCarrito,
  };

  return (
    <nav className="mobile-bottom-nav" aria-label="Navegación principal">
      {acciones.map((accion) => {
        const cantidad = accion.id === 'favoritos' ? favoritos : accion.id === 'carrito' ? carritoCantidad : 0;
        return (
          <button
            key={accion.id}
            type="button"
            className="mobile-bottom-nav__item"
            aria-current={active === accion.id ? 'page' : undefined}
            aria-label={cantidad > 0 ? `${accion.etiqueta}, ${cantidad}` : accion.etiqueta}
            onClick={callbacks[accion.id]}
          >
            <span className="mobile-bottom-nav__icon">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                {accion.icono}
              </svg>
              {cantidad > 0 && <span className="mobile-bottom-nav__badge" aria-hidden="true">{cantidad}</span>}
            </span>
            <span>{accion.etiqueta}</span>
          </button>
        );
      })}
      <button
        type="button"
        className="mobile-bottom-nav__item"
        aria-haspopup="dialog"
        aria-expanded={cuentaAbierta}
        onClick={onCuenta}
      >
        <span className="mobile-bottom-nav__icon">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21a8 8 0 0 1 16 0" />
          </svg>
        </span>
        <span>Cuenta</span>
      </button>
    </nav>
  );
}
