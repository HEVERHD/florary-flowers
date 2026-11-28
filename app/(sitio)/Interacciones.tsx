'use client';

import { useEffect } from 'react';

/** Barra sólida al bajar + aparición suave de secciones que aún no están en pantalla. */
export function Interacciones() {
  useEffect(() => {
    const barra = document.getElementById('barra');
    const alScroll = () => barra?.classList.toggle('solida', window.scrollY > 40);
    alScroll();
    window.addEventListener('scroll', alScroll, { passive: true });

    const elementos = Array.from(document.querySelectorAll<HTMLElement>('.revelar'));
    let io: IntersectionObserver | undefined;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entradas) => {
        for (const e of entradas) {
          if (e.isIntersecting) { e.target.classList.remove('oculto'); io?.unobserve(e.target); }
        }
      }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
      for (const el of elementos) {
        // Solo se ocultan los que están fuera de la pantalla: sin parpadeo al cargar.
        if (el.getBoundingClientRect().top > window.innerHeight) { el.classList.add('oculto'); io.observe(el); }
      }
    }
    return () => { window.removeEventListener('scroll', alScroll); io?.disconnect(); };
  }, []);
  return null;
}
