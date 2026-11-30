'use client';

import { useId, useMemo, useRef, useState } from 'react';
import { sinTildes } from '@/lib/formato.ts';

export interface OpcionLista { id: string; texto: string; detalle?: string }

/** Coincide si cada palabra escrita aparece (sin importar tildes, mayúsculas ni el orden). */
export function coincide(texto: string, consulta: string): boolean {
  const palabras = sinTildes(consulta).trim().split(/\s+/).filter(Boolean);
  if (!palabras.length) return true;
  const t = sinTildes(texto);
  return palabras.every((p) => t.includes(p));
}

/**
 * Buscador con lista desplegable propia: al enfocarlo muestra todas las opciones y al escribir
 * filtra por palabras. Se navega con flechas, Enter elige y Escape cierra.
 */
export function BuscadorLista({ valor, onCambio, opciones, placeholder, etiqueta }: {
  valor: string;
  onCambio: (texto: string) => void;
  opciones: OpcionLista[];
  placeholder: string;
  etiqueta: string;
}) {
  const idLista = useId();
  const [abierta, setAbierta] = useState(false);
  const [activo, setActivo] = useState(-1);
  const cerrarTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const visibles = useMemo(() => opciones.filter((o) => coincide(`${o.texto} ${o.detalle ?? ''}`, valor)), [opciones, valor]);
  // Si el texto ya es exactamente una opción, igual se muestra toda la lista al volver a abrir.
  const exacta = visibles.length === 1 && sinTildes(visibles[0].texto) === sinTildes(valor.trim());
  const lista = exacta ? opciones : visibles;

  const elegir = (o: OpcionLista) => { onCambio(o.texto); setAbierta(false); setActivo(-1); };

  return (
    <div className="buscador-lista">
      <input
        type="search" role="combobox" aria-label={etiqueta} aria-expanded={abierta} aria-controls={idLista} aria-autocomplete="list"
        aria-activedescendant={abierta && activo >= 0 ? `${idLista}-${activo}` : undefined}
        placeholder={placeholder} value={valor} autoComplete="off"
        onChange={(e) => { onCambio(e.target.value); setAbierta(true); setActivo(-1); }}
        onFocus={() => setAbierta(true)}
        onClick={() => setAbierta(true)}
        onBlur={() => { cerrarTimer.current = setTimeout(() => setAbierta(false), 120); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAbierta(true); setActivo((i) => Math.min(lista.length - 1, i + 1)); }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((i) => Math.max(0, i - 1)); }
          else if (e.key === 'Enter' && abierta && activo >= 0 && lista[activo]) { e.preventDefault(); elegir(lista[activo]); }
          else if (e.key === 'Escape') { setAbierta(false); }
        }}
      />
      {abierta && (
        <ul className="lugar-lista buscador-opciones" id={idLista} role="listbox" aria-label={etiqueta}
          onMouseDown={() => { if (cerrarTimer.current) clearTimeout(cerrarTimer.current); }}>
          <li className="buscador-cuenta" role="presentation">
            {lista.length ? `${lista.length} ${lista.length === 1 ? 'opción' : 'opciones'}` : 'Nada coincide con lo que escribiste'}
          </li>
          {lista.map((o, i) => (
            <li key={o.id} id={`${idLista}-${i}`} role="option" aria-selected={i === activo}
              onMouseDown={(e) => { e.preventDefault(); elegir(o); }} onMouseEnter={() => setActivo(i)}>
              <b>{o.texto}</b>{o.detalle && <span>{o.detalle}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
