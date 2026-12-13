import { useState } from 'react';
import type { Usuario } from '../services/auth.service';
import { updateProfile } from '../services/auth.service';
import AuthShell from '../components/brand/AuthShell';

interface PerfilProps {
    tema: 'dark' | 'light';
    onToggleTema: () => void;
    usuario: Usuario;
    onLogout: () => void;
    onUpdated: (usuario: Usuario) => void;
}

export default function Perfil({ tema, onToggleTema, usuario, onLogout, onUpdated }: PerfilProps) {
    const [nombre, setNombre] = useState(usuario.nombre);
    const [email, setEmail] = useState(usuario.email);
    const [password, setPassword] = useState('');
    const [confirmarPassword, setConfirmarPassword] = useState('');
    const [error, setError] = useState('');
    const [errorField, setErrorField] = useState<'password' | 'confirmarPassword' | 'form' | null>(null);
    const [successMessage, setSuccessMessage] = useState('');
    const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        setError('');
        setErrorField(null);
        setSuccessMessage('');

        if (password && password !== confirmarPassword) {
            setError('Las contraseñas no coinciden');
            setErrorField('confirmarPassword');
            return;
        }

        try {
            const usuarioActualizado = await updateProfile(nombre, email, password || undefined);
            onUpdated(usuarioActualizado);
            setPassword('');
            setConfirmarPassword('');
            setSuccessMessage('Perfil actualizado correctamente');
        } catch {
            setError('No se pudo actualizar el perfil. Revisa tus datos.');
            setErrorField('form');
        }
    };

    return (
        <AuthShell title="Mi perfil" tema={tema} onToggleTema={onToggleTema} onSubmit={handleSubmit}>
            <label className="grid gap-2 font-semibold">
                Nombre
                <input className="vcm-input font-normal" value={nombre} onChange={(event) => setNombre(event.target.value)} required minLength={2} maxLength={50} />
            </label>
            <label className="grid gap-2 font-semibold">
                Correo electrónico
                <input className="vcm-input font-normal" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            </label>
            <label className="grid gap-2 font-semibold">
                Nueva contraseña
                <input className="vcm-input font-normal" type="password" autoComplete="new-password" aria-invalid={errorField === 'password'} aria-describedby={errorField === 'password' ? 'perfil-password-error' : undefined} value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} placeholder="Déjala vacía para conservarla" />
                {errorField === 'password' && <span id="perfil-password-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>
            <label className="grid gap-2 font-semibold">
                Confirmar contraseña
                <input className="vcm-input font-normal" type="password" autoComplete="new-password" aria-invalid={errorField === 'confirmarPassword'} aria-describedby={errorField === 'confirmarPassword' ? 'perfil-confirm-password-error' : undefined} value={confirmarPassword} onChange={(event) => setConfirmarPassword(event.target.value)} minLength={6} />
                {errorField === 'confirmarPassword' && <span id="perfil-confirm-password-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>
            {error && errorField === 'form' && <p className="vcm-alert text-center" role="alert">{error}</p>}
            {successMessage && <p className="vcm-alert vcm-alert--success text-center" role="status">{successMessage}</p>}
            <button type="submit" className="vcm-btn vcm-btn--primary mt-2 w-full">Guardar cambios</button>
            <button type="button" className="vcm-btn vcm-btn--danger w-full" onClick={onLogout}>Cerrar sesión</button>
        </AuthShell>
    );
}
