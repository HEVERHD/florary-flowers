'use client';

import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { authCliente } from '@/lib/authCliente.ts';

function Marco({ children }: { children: React.ReactNode }) {
  return (
    <div className="acceso">
      <div className="acceso-caja">
        <img src="/assets/logo-verde.png" alt="Florary" className="acceso-logo" />
        {children}
      </div>
    </div>
  );
}

export function Login() {
  const params = useSearchParams();
  const error = params.get('acceso') === 'denegado' || params.get('error')
    ? 'Esa cuenta no tiene acceso al panel. Entra con un correo autorizado.'
    : undefined;
  const [cargando, setCargando] = useState(false);
  const entrar = async () => {
    setCargando(true);
    await authCliente.signIn.social({ provider: 'google', callbackURL: '/panel', errorCallbackURL: '/panel?acceso=denegado' });
    setCargando(false);
  };
  return (
    <Marco>
      <p className="eyebrow">Panel</p>
      <h1 className="titulo">Bienvenida a Florary</h1>
      <p className="subtitulo">Entra con la cuenta de Google autorizada para el negocio.</p>
      {error && <p className="aviso mt-14">{error}</p>}
      <button className="btn primario acceso-btn" type="button" onClick={entrar} disabled={cargando}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path fill="currentColor" d="M21.6 12.2c0-.7-.1-1.4-.2-2H12v3.8h5.4a4.6 4.6 0 0 1-2 3v2.5h3.2c1.9-1.7 3-4.3 3-7.3zM12 22c2.7 0 5-.9 6.6-2.4l-3.2-2.5c-.9.6-2 1-3.4 1-2.6 0-4.8-1.8-5.6-4.1H3.1v2.6A10 10 0 0 0 12 22zm-5.6-8a6 6 0 0 1 0-3.9V7.5H3.1a10 10 0 0 0 0 9zM12 5.9c1.5 0 2.8.5 3.8 1.5l2.9-2.9A10 10 0 0 0 3.1 7.5l3.3 2.6C7.2 7.7 9.4 5.9 12 5.9z" /></svg>
        {cargando ? 'Abriendo Google…' : 'Entrar con Google'}
      </button>
    </Marco>
  );
}

export function SinAcceso({ email }: { email: string }) {
  return (
    <Marco>
      <h1 className="titulo">Sin acceso</h1>
      <p className="subtitulo">El correo <b>{email}</b> no está autorizado para el panel. Pide que lo agreguen a la lista de miembros.</p>
      <button className="btn acceso-btn" type="button" onClick={async () => { await authCliente.signOut(); window.location.reload(); }}>Usar otra cuenta</button>
    </Marco>
  );
}

export function SinConfiguracion() {
  return (
    <Marco>
      <h1 className="titulo">Falta configurar</h1>
      <p className="subtitulo">El panel necesita la base de datos y el inicio de sesión con Google. Revisa las variables del README (DATABASE_URL, BETTER_AUTH_*, GOOGLE_*).</p>
    </Marco>
  );
}
