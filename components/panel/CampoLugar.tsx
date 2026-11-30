'use client';

import { useEffect, useId, useRef, useState } from 'react';

interface Sugerencia { placeId: string; principal: string; secundario: string; texto: string }

const nuevaSesion = () => (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36));
let mapsNoDisponible = false; // si el servidor no tiene la key, no se vuelve a intentar en esta sesión

/**
 * Campo de lugar con sugerencias de Google Maps (consultadas por nuestro servidor; la key no llega aquí)
 * y, opcionalmente, la distancia desde el taller. Si Maps no está configurado, funciona como un campo normal.
 */
export function CampoLugar({ id, valor, onCambio, placeholder, distancia = false }: {
  id?: string;
  valor: string;
  onCambio: (texto: string) => void;
  placeholder?: string;
  distancia?: boolean;
}) {
  const idLista = useId();
  const [sugerencias, setSugerencias] = useState<Sugerencia[]>([]);
  const [abierto, setAbierto] = useState(false);
  const [activo, setActivo] = useState(-1);
  const [info, setInfo] = useState<{ texto: string; suave?: boolean } | null>(null);
  const sesion = useRef(nuevaSesion());
  const escribiendo = useRef(false);
  const contenedor = useRef<HTMLDivElement>(null);

  // Sugerencias (con pausa al escribir para no gastar consultas)
  useEffect(() => {
    if (!escribiendo.current || mapsNoDisponible || valor.trim().length < 3) { setSugerencias([]); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/lugares?q=${encodeURIComponent(valor.trim())}&sesion=${sesion.current}`, { signal: ctrl.signal });
        if (r.status === 503) { mapsNoDisponible = true; return; }
        if (!r.ok) return;
        const j = await r.json();
        setSugerencias(j.sugerencias ?? []); setAbierto(true); setActivo(-1);
      } catch { /* cancelada o sin red */ }
    }, 320);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [valor]);

  // Distancia desde el taller
  useEffect(() => {
    if (!distancia || mapsNoDisponible || valor.trim().length < 4) { setInfo(null); return; }
    const ctrl = new AbortController();
    const t = setTimeout(async () => {
      try {
        const destino = /cartagena/i.test(valor) ? valor : `${valor}, Cartagena de Indias`;
        const r = await fetch(`/api/lugares/distancia?destino=${encodeURIComponent(destino)}`, { signal: ctrl.signal });
        if (r.status === 409) { setInfo({ texto: 'Agrega la dirección del taller en Ajustes para ver la distancia.', suave: true }); return; }
        if (r.status === 503) { mapsNoDisponible = true; setInfo(null); return; }
        if (!r.ok) { setInfo(null); return; }
        const d: { metros: number; segundos: number } = await r.json();
        const km = (d.metros / 1000).toLocaleString('es-CO', { maximumFractionDigits: 1 });
        setInfo({ texto: `≈ ${km} km · ${Math.max(1, Math.round(d.segundos / 60))} min en carro desde el taller` });
      } catch { /* cancelada */ }
    }, 900);
    return () => { clearTimeout(t); ctrl.abort(); };
  }, [valor, distancia]);

  // Cerrar al hacer clic afuera
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (!contenedor.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);

  const elegir = (s: Sugerencia) => {
    escribiendo.current = false;
    onCambio(s.texto);
    setAbierto(false); setSugerencias([]);
    sesion.current = nuevaSesion(); // una sesión por búsqueda completa (así factura Google)
  };

  const mostrarLista = abierto && sugerencias.length > 0;

  return (
    <div className="lugar" ref={contenedor}>
      <input
        id={id}
        type="text"
        value={valor}
        placeholder={placeholder}
        autoComplete="off"
        role="combobox"
        aria-expanded={mostrarLista}
        aria-controls={idLista}
        aria-autocomplete="list"
        aria-activedescendant={activo >= 0 ? `${idLista}-${activo}` : undefined}
        onChange={(e) => { escribiendo.current = true; onCambio(e.target.value); }}
        onFocus={() => { if (sugerencias.length) setAbierto(true); }}
        onKeyDown={(e) => {
          if (!mostrarLista) return;
          if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((a) => Math.min(a + 1, sugerencias.length - 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((a) => Math.max(a - 1, 0)); }
          else if (e.key === 'Enter' && activo >= 0) { e.preventDefault(); elegir(sugerencias[activo]); }
          else if (e.key === 'Escape') setAbierto(false);
        }}
      />
      {mostrarLista && (
        <ul className="lugar-lista" id={idLista} role="listbox">
          {sugerencias.map((s, i) => (
            <li key={s.placeId} id={`${idLista}-${i}`} role="option" aria-selected={i === activo}
              onMouseDown={(e) => { e.preventDefault(); elegir(s); }}>
              <b>{s.principal}</b>{s.secundario && <span>{s.secundario}</span>}
            </li>
          ))}
          <li className="google" aria-hidden="true">Sugerencias de Google Maps</li>
        </ul>
      )}
      {info && <div className={'distancia' + (info.suave ? ' suave' : '')}>{info.texto}</div>}
    </div>
  );
}
