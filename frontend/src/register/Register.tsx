import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { register } from "../services/auth.service";
import axios from "axios";
import type { Usuario } from "../services/auth.service";
import AuthShell from "../components/brand/AuthShell";
import { mensajeErrorApi } from "../utils/mensajeErrorApi";

export default function Register({ tema, onToggleTema, onAuthenticated }: { tema: "dark" | "light"; onToggleTema: () => void; onAuthenticated: (usuario: Usuario) => void }) {
    const [nombre, setNombre] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmarPassword, setConfirmarPassword] = useState("");
    const [error, setError] = useState("");
    const [errorField, setErrorField] = useState<"nombre" | "email" | "password" | "confirmarPassword" | null>(null);
    const [mostrarPassword, setMostrarPassword] = useState(false);
    const [mostrarConfirmarPassword, setMostrarConfirmarPassword] = useState(false);
    const [cargando, setCargando] = useState(false);
    const navigate = useNavigate();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!nombre || !email || !password || !confirmarPassword) {
            setError("Completa todos los campos");
            setErrorField(!nombre ? "nombre" : !email ? "email" : !password ? "password" : "confirmarPassword");
            return;
        }

        if (password !== confirmarPassword) {
            setError("Las contraseñas no coinciden");
            setErrorField("confirmarPassword");
            return;
        }

        if (password.length < 6) {
            setError("La contraseña debe tener al menos 6 caracteres");
            setErrorField("password");
            return;
        }

        try {
            setError("");
            setErrorField(null);
            setCargando(true);
            const usuario = await register(nombre, email, password);
            onAuthenticated(usuario);
            navigate("/");
        } catch (err: unknown) {
            if (axios.isAxiosError(err) && err.response?.status === 409) {
                setError("Ese correo ya está registrado");
                setErrorField("email");
            } else {
                setError(mensajeErrorApi(err, "No se pudo completar el registro"));
                setErrorField("confirmarPassword");
            }
        } finally {
            setCargando(false);
        }
    };

    return (
        <AuthShell title="Crear cuenta" tema={tema} onToggleTema={onToggleTema} onSubmit={handleSubmit}>
            <label className="vcm-auth-field" htmlFor="register-name">
                Nombre completo
                <input id="register-name" className="vcm-input" type="text" autoComplete="name" aria-invalid={errorField === "nombre"} aria-describedby={errorField === "nombre" ? "register-name-error" : undefined} placeholder="Nombre completo" value={nombre} onChange={(e) => setNombre(e.target.value)} />
                {errorField === "nombre" && <span id="register-name-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>

            <label className="vcm-auth-field" htmlFor="register-email">
                Correo electrónico
                <input id="register-email" className="vcm-input" type="email" autoComplete="email" inputMode="email" aria-invalid={errorField === "email"} aria-describedby={errorField === "email" ? "register-email-error" : undefined} placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} />
                {errorField === "email" && <span id="register-email-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>

            <label className="vcm-auth-field" htmlFor="register-password">
                Contraseña
                <span className="vcm-password-field">
                    <input id="register-password" className="vcm-input" type={mostrarPassword ? "text" : "password"} autoComplete="new-password" aria-invalid={errorField === "password"} aria-describedby={errorField === "password" ? "register-password-error" : undefined} placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} />
                    <button className="vcm-password-toggle" type="button" aria-label={mostrarPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setMostrarPassword((mostrar) => !mostrar)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                    </button>
                </span>
                {errorField === "password" && <span id="register-password-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>

            <label className="vcm-auth-field" htmlFor="register-confirm-password">
                Confirmar contraseña
                <span className="vcm-password-field">
                    <input id="register-confirm-password" className="vcm-input" type={mostrarConfirmarPassword ? "text" : "password"} autoComplete="new-password" aria-invalid={errorField === "confirmarPassword"} aria-describedby={errorField === "confirmarPassword" ? "register-confirm-password-error" : undefined} placeholder="Confirmar contraseña" value={confirmarPassword} onChange={(e) => setConfirmarPassword(e.target.value)} />
                    <button className="vcm-password-toggle" type="button" aria-label={mostrarConfirmarPassword ? "Ocultar contraseña" : "Mostrar contraseña"} onClick={() => setMostrarConfirmarPassword((mostrar) => !mostrar)}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" /><circle cx="12" cy="12" r="2.5" /></svg>
                    </button>
                </span>
                {errorField === "confirmarPassword" && <span id="register-confirm-password-error" className="vcm-field-error" role="alert">{error}</span>}
            </label>

            <button className="vcm-btn vcm-btn--primary w-full" type="submit" disabled={cargando} aria-busy={cargando}>
                {cargando && <span className="vcm-button-spinner" aria-hidden="true" />}
                Registrarme
            </button>

            <p className="text-center text-sm text-[var(--text-soft)]">
                ¿Ya tienes cuenta?{" "}
                <Link to="/login" className="font-bold text-[var(--primary)] underline-offset-2 hover:underline">
                    Inicia sesión
                </Link>
            </p>
        </AuthShell>
    );
}
