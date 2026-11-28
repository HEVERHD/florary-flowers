import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { Shell } from '@/components/panel/Shell.tsx';
import { clasesFuentes } from '../fuentes.ts';
import './panel.css';

export const metadata: Metadata = {
  title: 'Florary · Panel',
  robots: { index: false, follow: false },
  icons: { icon: '/assets/logo-verde.png' },
};
export const viewport: Viewport = { themeColor: '#445035', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function LayoutPanel({ children }: { children: React.ReactNode }) {
  await headers(); // render dinámico: necesario para que Next aplique el nonce de la CSP
  return (
    <html lang="es" className={clasesFuentes}>
      <body><Shell>{children}</Shell></body>
    </html>
  );
}
