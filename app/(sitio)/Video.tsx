'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Video de fondo del inicio: sin sonido, en bucle. Versión más liviana en celular.
 * No se reproduce si el usuario pidió "reducir movimiento" o "ahorro de datos": queda la portada.
 */
export function VideoFondo({ bucle, bucleMovil, portada }: { bucle: string; bucleMovil: string; portada: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ahorro = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    if (quieto || ahorro) return; // solo la portada
    setSrc(window.matchMedia('(max-width: 700px)').matches ? bucleMovil : bucle);
  }, [bucle, bucleMovil]);

  useEffect(() => {
    const v = ref.current;
    if (!v || !src) return;
    v.play().catch(() => { /* el navegador bloqueó el autoplay: queda la portada */ });
    // Pausa cuando el inicio no se ve (ahorra batería y datos)
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => undefined); else v.pause(); }, { threshold: 0.05 });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);

  return (
    <div className="hero-video" aria-hidden="true">
      <video ref={ref} src={src ?? undefined} poster={portada} muted loop playsInline preload="metadata" disablePictureInPicture />
    </div>
  );
}

/** Botón que abre el video completo, con sonido y controles, en una ventana. */
export function BotonVideo({ completo, portada, texto = 'Ver cómo trabajamos' }: { completo: string; portada: string; texto?: string }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);

  const abrir = () => {
    dialogo.current?.showModal();
    video.current?.play().catch(() => undefined);
  };
  const cerrar = () => {
    video.current?.pause();
    dialogo.current?.close();
  };

  return (
    <>
      <button type="button" className="boton-video" onClick={abrir}>
        <span className="boton-video-play" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
        </span>
        <span>{texto} <small>· 45 s</small></span>
      </button>
      <dialog
        ref={dialogo}
        className="video-modal"
        aria-label="Video: así trabajamos"
        onClick={(e) => { if (e.target === dialogo.current) cerrar(); }}
        onClose={() => video.current?.pause()}
      >
        <div className="video-modal-caja">
          <button type="button" className="video-modal-cerrar" onClick={cerrar} aria-label="Cerrar video">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
          <video ref={video} src={completo} poster={portada} controls playsInline preload="none" />
        </div>
      </dialog>
    </>
  );
}
