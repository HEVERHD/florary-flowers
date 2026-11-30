'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

export interface FotoCarrusel { id: string; titulo: string; categoria: string; ancho: number; alto: number; src: string; srcSet: string; miniatura: string }

const INTERVALO = 5500;

/**
 * Carrusel de fotos de eventos: transición suave con leve acercamiento, flechas, miniaturas,
 * deslizar con el dedo, teclado, pausa al pasar el mouse o enfocar, y sin autoplay si el usuario
 * pide "reducir movimiento".
 */
export function Carrusel({ fotos }: { fotos: FotoCarrusel[] }) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const inicioToque = useRef<number | null>(null);
  const miniaturas = useRef<HTMLDivElement>(null);
  const n = fotos.length;
  const ir = useCallback((k: number) => setI(((k % n) + n) % n), [n]);

  useEffect(() => {
    const m = window.matchMedia('(prefers-reduced-motion: reduce)');
    const f = () => setQuieto(m.matches);
    f(); m.addEventListener('change', f);
    return () => m.removeEventListener('change', f);
  }, []);

  useEffect(() => {
    if (pausa || quieto || n < 2) return;
    const t = setTimeout(() => { if (!document.hidden) ir(i + 1); }, INTERVALO);
    return () => clearTimeout(t);
  }, [i, pausa, quieto, n, ir]);

  useEffect(() => {
    const el = miniaturas.current?.children[i] as HTMLElement | undefined;
    el?.scrollIntoView({ behavior: quieto ? 'auto' : 'smooth', block: 'nearest', inline: 'center' });
  }, [i, quieto]);

  if (!n) return null;
  const actual = fotos[i];

  return (
    <div
      className="carrusel"
      role="region"
      aria-roledescription="carrusel"
      aria-label="Fotos de nuestros eventos"
      onMouseEnter={() => setPausa(true)}
      onMouseLeave={() => setPausa(false)}
      onFocus={() => setPausa(true)}
      onBlur={() => setPausa(false)}
      onKeyDown={(e) => { if (e.key === 'ArrowRight') ir(i + 1); if (e.key === 'ArrowLeft') ir(i - 1); }}
    >
      <div
        className="carrusel-escena"
        onPointerDown={(e) => { inicioToque.current = e.clientX; }}
        onPointerUp={(e) => {
          if (inicioToque.current === null) return;
          const dx = e.clientX - inicioToque.current;
          inicioToque.current = null;
          if (Math.abs(dx) > 45) ir(dx < 0 ? i + 1 : i - 1);
        }}
        aria-live={pausa || quieto ? 'polite' : 'off'}
      >
        {fotos.map((f, k) => (
          <figure
            key={f.id}
            className={'carrusel-diapo' + (k === i ? ' activa' : '')}
            role="group"
            aria-roledescription="diapositiva"
            aria-label={`${k + 1} de ${n}${f.titulo ? ': ' + f.titulo : ''}`}
            aria-hidden={k !== i}
          >
            <img
              src={f.src}
              srcSet={f.srcSet}
              sizes="(max-width: 980px) 100vw, 58vw"
              width={f.ancho}
              height={f.alto}
              alt={f.titulo || `Montaje floral de Florary${f.categoria ? ' · ' + f.categoria : ''}`}
              loading={k === 0 ? 'eager' : 'lazy'}
              decoding="async"
              draggable={false}
            />
          </figure>
        ))}
        <div className="carrusel-velo" aria-hidden="true" />
        {(actual.titulo || actual.categoria) && (
          <div className="carrusel-pie">
            {actual.categoria && <span className="carrusel-cat">{actual.categoria}</span>}
            {actual.titulo && <span className="carrusel-titulo">{actual.titulo}</span>}
          </div>
        )}
        {n > 1 && (
          <>
            <button type="button" className="carrusel-flecha izq" aria-label="Foto anterior" onClick={() => ir(i - 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <button type="button" className="carrusel-flecha der" aria-label="Foto siguiente" onClick={() => ir(i + 1)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            <div className="carrusel-contador" aria-hidden="true">{String(i + 1).padStart(2, '0')} <i>/</i> {String(n).padStart(2, '0')}</div>
            {!quieto && <div className="carrusel-progreso" aria-hidden="true"><span key={`${i}-${pausa}`} className={pausa ? 'detenido' : ''} /></div>}
          </>
        )}
      </div>

      {n > 1 && (
        <div className="carrusel-minis" ref={miniaturas}>
          {fotos.map((f, k) => (
            <button key={f.id} type="button" className={'carrusel-mini' + (k === i ? ' activa' : '')} aria-label={`Ver foto ${k + 1}`} aria-current={k === i} onClick={() => ir(k)}>
              <img src={f.miniatura} alt="" loading="lazy" draggable={false} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
