import { useState, type FormEvent } from 'react';
import ReservaModal from '../reservas/ReservaModal';
import { precargarUsuario, type ResultadoPrecarga } from '../services/admin.service';
import { mensajeErrorApi } from '../utils/mensajeErrorApi';

export default function PrecargarUsuarioModal({ onCerrar, onGuardar }: {
    onCerrar: () => void;
    onGuardar: (resultado: ResultadoPrecarga) => void;
}) {
    const [email, setEmail] = useState('');
    const [esAdmin, setEsAdmin] = useState(false);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState('');
    const [resultado, setResultado] = useState<ResultadoPrecarga | null>(null);

    const guardar = async (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        if (guardando) return;
        setGuardando(true);
        setError('');
        try {
            const datos = await precargarUsuario(email.trim(), esAdmin);
            setResultado(datos);
            onGuardar(datos);
        } catch (err) {
            setError(mensajeErrorApi(err, 'No se pudo guardar el rol.'));
        } finally {
            setGuardando(false);
        }
    };

    return (
        <ReservaModal abierto tituloId="precargar-usuario-titulo" clase="max-w-md" onCerrar={() => { if (!guardando) onCerrar(); }}>
            <h2 id="precargar-usuario-titulo" className="text-xl font-extrabold">Precargar usuario</h2>
            {resultado ? (
                <div className="mt-4 space-y-4">
                    <p role="status">
                        {resultado.estado === 'actualizado' ? 'Rol actualizado' : 'Rol guardado para el primer ingreso'} para <strong>{resultado.email}</strong>.
                    </p>
                    {resultado.estado === 'pendiente' && esAdmin && (
                        <p className="text-sm text-[var(--text-soft)]">
                            El rol de administrador solo se activa al iniciar sesión con Google usando este correo verificado y configurado en ADMIN_EMAILS.
                        </p>
                    )}
                    <div className="flex justify-end">
                        <button className="vcm-btn vcm-btn--primary" type="button" onClick={onCerrar}>Listo</button>
                    </div>
                </div>
            ) : (
                <form className="mt-4 space-y-4" onSubmit={(event) => void guardar(event)}>
                    <p className="text-sm text-[var(--text-soft)]">Si el correo ya tiene cuenta, se actualiza su rol. Si aún no tiene cuenta, el rol queda pendiente hasta su primer ingreso.</p>
                    <label className="block text-sm font-bold">
                        Correo electrónico
                        <input data-modal-initial-focus className="vcm-input mt-1" type="email" required maxLength={100} value={email} onChange={(event) => setEmail(event.target.value)} disabled={guardando} />
                    </label>
                    <label className="block text-sm font-bold">
                        Rol
                        <select className="vcm-input mt-1" value={esAdmin ? 'admin' : 'usuario'} onChange={(event) => setEsAdmin(event.target.value === 'admin')} disabled={guardando}>
                            <option value="usuario">Usuario</option>
                            <option value="admin">Administrador</option>
                        </select>
                    </label>
                    {error && <p role="alert" className="vcm-alert">{error}</p>}
                    <div className="flex flex-wrap justify-end gap-2">
                        <button className="vcm-btn vcm-btn--surface" type="button" onClick={onCerrar} disabled={guardando}>Cancelar</button>
                        <button className="vcm-btn vcm-btn--primary" type="submit" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar rol'}</button>
                    </div>
                </form>
            )}
        </ReservaModal>
    );
}
