import type { Metadata, Viewport } from 'next';
import { headers } from 'next/headers';
import { clasesFuentesSitio } from '../fuentes.ts';
import './sitio.css';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITIO_URL ?? 'http://localhost:5250'),
  title: 'Florary | Flores & Eventos · Cartagena',
  description: 'Diseños y experiencias florales para momentos inolvidables. Bodas, eventos y corporativos en Cartagena de Indias.',
  icons: { icon: '/assets/logo-verde.png' },
  openGraph: { title: 'Florary | Flores & Eventos', description: 'Diseños y experiencias florales para momentos inolvidables · Cartagena.', images: ['/assets/logo-verde.png'], locale: 'es_CO', type: 'website' },
};
export const viewport: Viewport = { themeColor: '#5B6B44', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function LayoutSitio({ children }: { children: React.ReactNode }) {
  await headers(); // render dinámico: necesario para que Next aplique el nonce de la CSP
  return (
    <html lang="es" className={clasesFuentesSitio}>
      <body>{children}</body>
    </html>
  );
}
