'use client';

import { useEffect, useState } from 'react';
import { avisar } from '@/lib/almacen.ts';
import { confirmar } from './Confirmar.tsx';

/** Evento que Chrome y Edge disparan cuando el panel se puede instalar como app. */
interface EventoInstalar extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const yaInstalada = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
const esSafari = () => /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);
const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent);

/**
 * Botón "Instalar en el escritorio" (app instalable / PWA).
 * Chrome y Edge muestran su propio diálogo; en Safari se explican los pasos.
 */
export function Instalar() {
  const [evento, setEvento] = useState<EventoInstalar | null>(null);
  const [modo, setModo] = useState<'oculto' | 'chrome' | 'safari'>('oculto');

  useEffect(() => {
    if (yaInstalada()) return;
    // Service worker mínimo (sin caché): requisito de algunos navegadores para instalar.
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/panel-sw.js', { scope: '/panel' }).catch(() => {});
    if (esSafari()) setModo('safari');
    const alPoder = (e: Event) => { e.preventDefault(); setEvento(e as EventoInstalar); setModo('chrome'); };
    const alInstalar = () => { setModo('oculto'); setEvento(null); avisar('¡Listo! Florary quedó instalado en tu equipo.'); };
    window.addEventListener('beforeinstallprompt', alPoder);
    window.addEventListener('appinstalled', alInstalar);
    return () => { window.removeEventListener('beforeinstallprompt', alPoder); window.removeEventListener('appinstalled', alInstalar); };
  }, []);

  if (modo === 'oculto') return null;

  async function instalar() {
    if (modo === 'chrome' && evento) {
      await evento.prompt();
      const { outcome } = await evento.userChoice;
      if (outcome === 'accepted') setModo('oculto');
      setEvento(null);
      return;
    }
    await confirmar({
      titulo: esIOS() ? 'Instálalo en tu iPhone o iPad' : 'Instálalo en tu Mac',
      mensaje: esIOS()
        ? 'Toca el botón Compartir (el cuadrado con la flecha) y elige «Agregar a inicio». Florary quedará como una app más.'
        : 'En Safari abre el menú Archivo y elige «Agregar al Dock». Florary quedará como una app más.',
      aceptar: 'Entendido',
      cancelar: 'Cerrar',
    });
  }

  return (
    <button type="button" className="instalar" onClick={() => void instalar()}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4M12 7v6M9.5 10.5 12 13l2.5-2.5" />
      </svg>
      <span>Instalar en el escritorio<small>Ábrelo como una app, sin el navegador</small></span>
    </button>
  );
}
