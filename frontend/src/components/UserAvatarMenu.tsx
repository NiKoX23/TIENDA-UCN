import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { obtenerColorAvatar, obtenerIniciales, type Usuario } from '../services/auth.service';

interface UserAvatarMenuProps {
    usuario: Usuario | null;
    tema?: 'dark' | 'light';
    onToggleTema?: () => void;
    onLogin: () => void;
    onPerfil: () => void;
    onReservas: () => void;
    onMisHorarios: () => void;
    onVendedorReservas: () => void;
    onMisVentas: () => void;
    onAdmin: () => void;
    onLogout: () => void;
    open?: boolean;
    onOpenChange?: (open: boolean) => void;
    className?: string;
}

export default function UserAvatarMenu({
    usuario,
    tema,
    onToggleTema,
    onLogin,
    onPerfil,
    onReservas,
    onMisHorarios,
    onVendedorReservas,
    onMisVentas,
    onAdmin,
    onLogout,
    open: openControlado,
    onOpenChange,
    className = '',
}: UserAvatarMenuProps) {
    const [abiertoInterno, setAbiertoInterno] = useState(false);
    const abierto = openControlado ?? abiertoInterno;
    const cambiarAbierto = useCallback((valor: boolean) => {
        onOpenChange?.(valor);
        if (openControlado === undefined) setAbiertoInterno(valor);
    }, [onOpenChange, openControlado]);
    const desktopMenuRef = useRef<HTMLDivElement | null>(null);
    const mobileMenuRef = useRef<HTMLElement | null>(null);
    const menuId = useId();
    const esInvitado = !usuario;
    const rol = esInvitado
        ? 'Invitado'
        : usuario.esAdmin
            ? 'Administrador'
            : usuario.esVendedor
                ? 'Vendedor'
                : 'Usuario';
    const iniciales = esInvitado ? 'IN' : obtenerIniciales(usuario.nombre, usuario.email);

    useEffect(() => {
        if (!abierto) return;
        const mobile = window.matchMedia('(max-width: 1024px)').matches;
        const previousBodyOverflow = document.body.style.overflow;
        const previousRootOverflow = document.documentElement.style.overflow;
        if (mobile) {
            document.body.style.overflow = 'hidden';
            document.documentElement.style.overflow = 'hidden';
        }
        const menu = mobile ? mobileMenuRef.current : desktopMenuRef.current;
        const previousFocus = document.activeElement;
        menu?.querySelector<HTMLElement>('button:not([disabled])')?.focus();
        const cerrarFuera = (event: PointerEvent) => {
            if (!(event.target instanceof Node)) return;
            if (desktopMenuRef.current?.contains(event.target) || mobileMenuRef.current?.contains(event.target)) return;
            cambiarAbierto(false);
        };
        const manejarTeclado = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                cambiarAbierto(false);
                return;
            }
            if (event.key !== 'Tab' || !mobile || !mobileMenuRef.current) return;
            const botones = Array.from(mobileMenuRef.current.querySelectorAll<HTMLButtonElement>('button:not([disabled])'));
            if (botones.length === 0) return;
            const primero = botones[0];
            const ultimo = botones[botones.length - 1];
            if (event.shiftKey && document.activeElement === primero) {
                event.preventDefault();
                ultimo.focus();
            } else if (!event.shiftKey && document.activeElement === ultimo) {
                event.preventDefault();
                primero.focus();
            }
        };
        // On mobile the backdrop handles outside clicks. Closing on pointerdown
        // would remove it before the corresponding click, letting that click
        // reach the product underneath the sheet.
        if (!mobile) document.addEventListener('pointerdown', cerrarFuera);
        document.addEventListener('keydown', manejarTeclado);
        return () => {
            if (!mobile) document.removeEventListener('pointerdown', cerrarFuera);
            document.removeEventListener('keydown', manejarTeclado);
            if (mobile) {
                document.body.style.overflow = previousBodyOverflow;
                document.documentElement.style.overflow = previousRootOverflow;
            }
            if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus();
        };
    }, [abierto, cambiarAbierto]);

    const ejecutar = (accion: () => void) => {
        cambiarAbierto(false);
        accion();
    };

    const renderizarOpciones = (movil: boolean) => (
        <>
            <div className="ucn-dropdown-summary mb-1 border-b border-slate-400/15 px-3 pb-3 pt-1">
                {movil && (
                    <button
                        type="button"
                        className="mobile-account-close"
                        aria-label="Cerrar cuenta"
                        onClick={() => cambiarAbierto(false)}
                    >
                        ×
                    </button>
                )}
                <p id={movil ? `${menuId}-mobile-title` : undefined} className="truncate text-sm font-bold text-[var(--text)]">
                    {usuario?.nombre ?? 'Sesión de invitado'}
                </p>
                {usuario?.email && <p className="mt-0.5 truncate text-xs font-medium text-[var(--text-soft)]">{usuario.email}</p>}
                <span className={`mt-2 inline-flex rounded-full px-2 py-1 text-xs font-bold ${usuario?.esAdmin ? 'ucn-dropdown-role--admin' : usuario?.esVendedor ? 'ucn-dropdown-role--seller' : esInvitado ? 'ucn-dropdown-role--guest' : 'ucn-dropdown-role--user'}`}>{rol}</span>
            </div>
            {tema && onToggleTema && (
                <button
                    type="button"
                    role={movil ? undefined : 'menuitem'}
                    className="ucn-dropdown-item ucn-dropdown-theme-item"
                    onClick={() => ejecutar(onToggleTema)}
                >
                    {tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                </button>
            )}
            {esInvitado ? (
                <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item ucn-dropdown-item--guest" onClick={() => ejecutar(onLogin)}>Iniciar sesión</button>
            ) : (
                <>
                    <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item" onClick={() => ejecutar(onPerfil)}>Editar perfil</button>
                    {!usuario.esAdmin && (
                        <>
                            <button
                                type="button"
                                role={movil ? undefined : 'menuitem'}
                                className="ucn-dropdown-item"
                                onClick={() => ejecutar(usuario.esVendedor ? onMisHorarios : onReservas)}
                            >
                                {usuario.esVendedor ? 'Ver horarios' : 'Mis reservas'}
                            </button>
                            {usuario.esVendedor && (
                                <>
                                    <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item" onClick={() => ejecutar(onVendedorReservas)}>
                                        Reservas por atender
                                    </button>
                                    <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item" onClick={() => ejecutar(onMisVentas)}>
                                        Mis ventas
                                    </button>
                                </>
                            )}
                        </>
                    )}
                    {usuario.esAdmin && <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item ucn-dropdown-item--admin" onClick={() => ejecutar(onAdmin)}>Panel de administración</button>}
                    <button type="button" role={movil ? undefined : 'menuitem'} className="ucn-dropdown-item ucn-dropdown-item--danger" onClick={() => ejecutar(onLogout)}>Cerrar sesión</button>
                </>
            )}
        </>
    );

    return (
        <div className={`relative flex items-center ${className}`}>
            <button
                type="button"
                className={`ucn-avatar ${esInvitado ? 'ucn-avatar--guest' : 'ucn-avatar--account'}`}
                style={usuario ? { backgroundColor: obtenerColorAvatar(usuario.uid) } : undefined}
                onClick={() => cambiarAbierto(!abierto)}
                title={esInvitado ? 'Cuenta de invitado' : `Cuenta de ${rol.toLowerCase()}`}
                aria-label={esInvitado ? 'Cuenta de invitado' : `Cuenta de ${usuario.nombre}`}
                aria-haspopup="menu"
                aria-expanded={abierto}
            >
                {iniciales}
            </button>

            {abierto && (
                <>
                    <div
                        ref={desktopMenuRef}
                        className="ucn-dropdown ucn-dropdown--desktop absolute right-0 top-[calc(100%+10px)] z-50 w-64 max-w-[calc(100vw-1.5rem)] p-2.5"
                        role="menu"
                        aria-label={`Opciones de ${rol.toLowerCase()}`}
                    >
                        {renderizarOpciones(false)}
                    </div>
                    {createPortal(
                        <div
                            className="mobile-account-backdrop"
                            role="presentation"
                            onClick={(event) => {
                                event.stopPropagation();
                                if (event.target === event.currentTarget) cambiarAbierto(false);
                            }}
                        >
                            <section
                                ref={mobileMenuRef}
                                className="ucn-dropdown mobile-account-sheet"
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby={`${menuId}-mobile-title`}
                            >
                                {renderizarOpciones(true)}
                            </section>
                        </div>,
                        document.body,
                    )}
                </>
            )}
        </div>
    );
}
