import { useEffect, useState } from 'react';
import { matchPath, Navigate, Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Login from './login/Login';
import Register from './register/Register';
import { logout, obtenerPerfil } from './services/auth.service';
import type { Usuario } from './services/auth.service';
import Tienda from './tienda/Tienda';
import Perfil from './perfil/Perfil';
import DetalleProducto from './productos/DetalleProducto';
import AdminPanel from './admin/AdminPanel';
import MisReservas from './reservas/MisReservas';
import PageMetadata from './components/PageMetadata';

const paginasPrivadas: Readonly<Partial<Record<string, { titulo: string; descripcion: string }>>> = {
    '/admin': { titulo: 'Panel de administración', descripcion: 'Gestiona el catálogo, el inventario y las reservas de Tienda UCN.' },
    '/login': { titulo: 'Iniciar sesión', descripcion: 'Accede a tu cuenta de Tienda UCN para comprar o consultar tus reservas.' },
    '/perfil': { titulo: 'Mi perfil', descripcion: 'Consulta y actualiza los datos de tu cuenta en Tienda UCN.' },
    '/register': { titulo: 'Crear cuenta', descripcion: 'Regístrate en Tienda UCN para comprar o reservar productos oficiales.' },
    '/reservas': { titulo: 'Mis reservas', descripcion: 'Consulta el estado y las condiciones de retiro de tus reservas en Tienda UCN.' },
};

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
            {location.pathname !== '/' && !location.pathname.startsWith('/producto/') && (
                <button
                    type="button"
                    className="vcm-iconbtn fixed right-[76px] top-[18px] z-[100] text-lg shadow-lg max-[720px]:right-[68px] max-[720px]:top-3"
                    onClick={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))}
                    aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
                    title={tema === 'dark' ? 'Modo claro' : 'Modo oscuro'}
                >
                    {tema === 'dark' ? '☀' : '☾'}
                </button>
            )}

            {usuario === undefined ? (
                <div className="vcm-auth">
                    <span className="vcm-spinner">Cargando...</span>
                </div>
            ) : (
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
                        element={usuario ? <Perfil tema={tema} usuario={usuario} onLogout={handleLogout} onUpdated={setUsuario} /> : <Navigate to="/login" replace />}
                    />
                    <Route
                        path="/reservas"
                        element={usuario ? <MisReservas /> : <Navigate to="/login" replace />}
                    />
                    <Route
                        path="/admin"
                        element={!usuario ? <Navigate to="/login" replace /> : usuario.esAdmin ? <AdminPanel tema={tema} onToggleTema={() => setTema((actual) => (actual === 'dark' ? 'light' : 'dark'))} usuario={usuario} /> : <Navigate to="/" replace />}
                    />
                    <Route path="/login" element={<Login tema={tema} onAuthenticated={setUsuario} />} />
                    <Route path="/register" element={<Register tema={tema} onAuthenticated={setUsuario} />} />
                </Routes>
            )}
        </div>
    );
}
