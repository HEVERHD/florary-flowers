'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import type { Ajustes, Cliente, Documento } from '@/lib/tipos.ts';
import { DocumentoA4 } from './DocumentoA4.tsx';

/** Muestra el A4 escalado al ancho disponible (la escala se aplica por CSSOM, compatible con la CSP). */
export function VistaPrevia({ doc, ajustes, cliente, visible }: { doc: Documento; ajustes: Ajustes; cliente?: Cliente; visible: boolean }) {
  const marco = useRef<HTMLDivElement>(null);
  const escala = useRef<HTMLDivElement>(null);

  const ajustar = useCallback(() => {
    const m = marco.current;
    const e = escala.current;
    const hoja = e?.firstElementChild as HTMLElement | null;
    if (!m || !e || !hoja) return;
    const cs = getComputedStyle(m);
    const ancho = m.clientWidth - parseFloat(cs.paddingLeft) * 2;
    if (ancho <= 0) return;
    const s = Math.min(1.2, ancho / hoja.offsetWidth);
    e.style.transform = `scale(${s})`;
    e.style.width = hoja.offsetWidth + 'px';
    m.style.height = hoja.offsetHeight * s + parseFloat(cs.paddingTop) * 2 + 'px';
  }, []);

  useLayoutEffect(() => { ajustar(); });
  useEffect(() => {
    if (!marco.current) return;
    const ro = new ResizeObserver(ajustar);
    ro.observe(marco.current);
    return () => ro.disconnect();
  }, [ajustar]);
  useEffect(() => { if (visible) requestAnimationFrame(ajustar); }, [visible, ajustar]);

  return (
    <div className="preview-marco" ref={marco}>
      <div className="preview-escala" ref={escala}><DocumentoA4 doc={doc} ajustes={ajustes} cliente={cliente} /></div>
    </div>
  );
}
