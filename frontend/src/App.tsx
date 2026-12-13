import { lazy, Suspense, useEffect, useState } from 'react';
import { matchPath, Navigate, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import { logout, obtenerPerfil } from './services/auth.service';
import type { Usuario } from './services/auth.service';
import { claveAvisoTurnosVendedor } from './services/horarios-venta.service';
import TurnoVendedorAviso from './components/TurnoVendedorAviso';
import PageMetadata from './components/PageMetadata';

const paginasPrivadas: Readonly<Partial<Record<string, { titulo: string; descripcion: string }>>> = {
    '/admin': { titulo: 'Panel de administración', descripcion: 'Gestiona el catálogo, el inventario y las reservas de Tienda UCN.' },
    '/login': { titulo: 'Iniciar sesión', descripcion: 'Accede a tu cuenta de Tienda UCN para comprar o consultar tus reservas.' },
    '/perfil': { titulo: 'Mi perfil', descripcion: 'Consulta y actualiza los datos de tu cuenta en Tienda UCN.' },
    '/register': { titulo: 'Crear cuenta', descripcion: 'Regístrate en Tienda UCN para comprar o reservar productos oficiales.' },
    '/reservas': { titulo: 'Mis reservas', descripcion: 'Consulta el estado y las condiciones de retiro de tus reservas en Tienda UCN.' },
};

const Login = lazy(() => import('./login/Login'));
const Register = lazy(() => import('./register/Register'));
const Tienda = lazy(() => import('./tienda/Tienda'));
const Perfil = lazy(() => import('./perfil/Perfil'));
const DetalleProducto = lazy(() => import('./productos/DetalleProducto'));
const AdminPanel = lazy(() => import('./admin/AdminPanel'));
const MisReservas = lazy(() => import('./reservas/MisReservas'));
const MisHorarios = lazy(() => import('./reservas/MisHorarios'));
const ReservasVendedor = lazy(() => import('./reservas/ReservasVendedor'));
const MisVentas = lazy(() => import('./ventas/MisVentas'));

type Theme = 'dark' | 'light';

function cargarTema(): Theme {
    const guardado = localStorage.getItem('tema');
    return guardado === 'dark' || guardado === 'light' ? guardado : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
}

export default function App() {
    const [usuario, setUsuario] = useState<Usuario | null | undefined>(undefined);
    const [tema, setTema] = useState<Theme>(cargarTema);
    const location = useLocation();
    const navigate = useNavigate();
    const ruta = location.pathname.replace(/\/+$/, '').toLowerCase() || '/';
    const esProducto = Boolean(matchPath('/producto/:id', ruta));
    const paginaPrivada = paginasPrivadas[ruta];

    useEffect(() => {
        obtenerPerfil().then(setUsuario);
    }, []);

    useEffect(() => {
        localStorage.setItem('tema', tema);
        document.documentElement.dataset.theme = tema;
    }, [tema]);

    const handleLogout = async () => {
        if (usuario) sessionStorage.removeItem(claveAvisoTurnosVendedor(usuario.uid));
        try {
            await logout();
            window.location.replace(import.meta.env.BASE_URL);
        } catch {
            setUsuario(null);
            navigate('/', { replace: true });
        }
    };

    return (
        <div className="app-shell min-h-screen">
            {ruta === '/' && <PageMetadata rutaCanonica="" />}
            {esProducto && usuario === undefined && <PageMetadata titulo="Producto" />}
            {ruta !== '/' && !esProducto && <PageMetadata titulo={paginaPrivada?.titulo ?? 'Página no encontrada'} descripcion={paginaPrivada?.descripcion} noIndex />}
            {location.pathname !== '/' &&
                location.pathname !== '/mis-horarios' &&
                !location.pathname.startsWith('/vendedor/') &&
                !location.pathname.startsWith('/producto/') && (
                <button
                    type="button"
                    className="vcm-iconbtn global-theme-toggle fixed right-[76px] top-[18px] z-[100] text-lg shadow-lg max-[720px]:right-[68px] max-[720px]:top-3"
                    onClick={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                    aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                    title={tema === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                >
                    {tema === 'dark' ? '☀' : '☾'}
                </button>
            )}

            {usuario && <TurnoVendedorAviso usuario={usuario} />}

            {usuario === undefined ? (
                <div className="vcm-auth">
                    <span className="vcm-spinner">Cargando...</span>
                </div>
            ) : (
                <Suspense fallback={<div className="vcm-auth"><span className="vcm-spinner">Cargando sección...</span></div>}>
                <Routes>
                    <Route
                        path="/"
                        element={
                            <Tienda
                                usuario={usuario}
                                tema={tema}
                                onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                                onPerfil={() => navigate('/perfil')}
                                onLogin={() => navigate('/login')}
                                onLogout={handleLogout}
                                onAdmin={() => navigate('/admin')}
                            />
                        }
                    />
                    <Route
                        path="/producto/:id"
                        element={
                            <DetalleProducto
                                usuario={usuario}
                                tema={tema}
                                onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                                onPerfil={() => navigate('/perfil')}
                                onLogin={() => navigate('/login')}
                                onLogout={handleLogout}
                                onAdmin={() => navigate('/admin')}
                            />
                        }
                    />
                    <Route
                        path="/perfil"
                        element={usuario ? <Perfil tema={tema} onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))} usuario={usuario} onLogout={handleLogout} onUpdated={setUsuario} /> : <Navigate to="/login" replace />}
                    />
                    <Route
                        path="/reservas"
                        element={usuario ? <MisReservas
                            usuario={usuario}
                            tema={tema}
                            onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                            onLogout={handleLogout}
                            onAdmin={() => navigate('/admin')}
                        /> : <Navigate to="/login" replace />}
                    />
                    <Route
                        path="/mis-horarios"
                        element={
                            usuario?.esVendedor && !usuario.esAdmin ? (
                                <MisHorarios
                                    usuario={usuario}
                                    tema={tema}
                                    onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                                    onPerfil={() => navigate('/perfil')}
                                    onLogin={() => navigate('/login')}
                                    onLogout={handleLogout}
                                    onAdmin={() => navigate('/admin')}
                                />
                            ) : (
                                <Navigate to="/" replace />
                            )
                        }
                    />
                    <Route
                        path="/vendedor/reservas"
                        element={
                            usuario?.esVendedor && !usuario.esAdmin ? (
                                <ReservasVendedor
                                    usuario={usuario}
                                    tema={tema}
                                    onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                                    onLogout={handleLogout}
                                />
                            ) : (
                                <Navigate to="/" replace />
                            )
                        }
                    />
                    <Route
                        path="/vendedor/ventas"
                        element={
                            usuario?.esVendedor && !usuario.esAdmin ? (
                                <MisVentas
                                    usuario={usuario}
                                    tema={tema}
                                    onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                                    onLogout={handleLogout}
                                />
                            ) : (
                                <Navigate to="/" replace />
                            )
                        }
                    />
                    <Route
                        path="/admin"
                        element={!usuario ? <Navigate to="/login" replace /> : usuario.esAdmin ? <AdminPanel tema={tema} onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))} usuario={usuario} onLogout={handleLogout} /> : <Navigate to="/" replace />}
                    />
                    <Route path="/login" element={<Login tema={tema} onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))} onAuthenticated={setUsuario} />} />
                    <Route path="/register" element={<Register tema={tema} onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))} onAuthenticated={setUsuario} />} />
                </Routes>
                </Suspense>
            )}
        </div>
    );
}
