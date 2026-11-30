import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Suspense } from 'react';
import { Login, SinAcceso, SinConfiguracion } from '@/components/panel/Acceso.tsx';
import { Shell } from '@/components/panel/Shell.tsx';
import { auth } from '@/lib/servidor/auth.ts';
import { buscarMiembro } from '@/lib/servidor/db.ts';
import { claveAsistente } from '@/lib/servidor/asistente/claude.ts';
import { clasesFuentes } from '../fuentes.ts';
import './panel.css';

export const metadata: Metadata = {
  title: 'Florary · Panel',
  robots: { index: false, follow: false },
  icons: { icon: '/app-icons/icono-192.png', apple: '/app-icons/apple-touch-icon.png' },
  manifest: '/panel.webmanifest',
  appleWebApp: { capable: true, title: 'Florary', statusBarStyle: 'default' },
};
export const viewport: Viewport = { themeColor: '#5B6B44', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

const configurado = () =>
  Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET && process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

/** Todo el panel exige sesión de Google y que el correo esté en la lista de miembros. */
export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  const h = await headers(); // render dinámico (nonce de la CSP) + cookies de sesión
  let contenido: React.ReactNode;
  if (!configurado()) {
    contenido = <SinConfiguracion />;
  } else {
    const sesion = await auth().api.getSession({ headers: h }).catch(() => null);
    if (!sesion) contenido = <Suspense><Login /></Suspense>;
    else if (!(await buscarMiembro(sesion.user.email).catch(() => null))) contenido = <SinAcceso email={sesion.user.email} />;
    else contenido = <Shell usuario={sesion.user.name || sesion.user.email} correo={sesion.user.email} asistenteActivo={claveAsistente()}>{children}</Shell>;
  }
  return (
    <html lang="es" className={clasesFuentes}>
      <body>{contenido}</body>
    </html>
  );
}
