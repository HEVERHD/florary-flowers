import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { clasesFuentes } from '../fuentes.ts';
import './sitio.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITIO_URL ?? 'http://localhost:5250'),
  title: 'Florary Flowers & Events · Diseño floral en Cartagena',
  description: 'Diseño floral para bodas, quince años, cumpleaños y eventos corporativos en Cartagena de Indias. Arcos, centros de mesa, ramos y ambientación de espacios.',
  icons: { icon: '/assets/logo-verde.png' },
  openGraph: { title: 'Florary Flowers & Events', description: 'Diseño floral para eventos en Cartagena de Indias.', images: ['/assets/logo-verde.png'], locale: 'es_CO', type: 'website' },
};
export const viewport: Viewport = { themeColor: '#445035', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function LayoutSitio({ children }: { children: React.ReactNode }) {
  await headers(); // render dinámico: necesario para que Next aplique el nonce de la CSP
  return (
    <html lang="es" className={clasesFuentes}>
      <body>{children}</body>
    </html>
  );
}
