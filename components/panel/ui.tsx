'use client';

import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { mutar, reintentarCarga, useAviso, useErrorCarga } from '@/lib/almacen.ts';
import { dinero, num } from '@/lib/formato.ts';
import type { Documento, EstadoDoc } from '@/lib/tipos.ts';

export function Campo({ etiqueta, children, completo, render }: {
  etiqueta: string;
  children?: ReactNode;
  completo?: boolean;
  /** Recibe el id para enlazar la etiqueta con el control. */
  render?: (id: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className={'campo' + (completo ? ' completo' : '')}>
      <label htmlFor={id}>{etiqueta}</label>
      {render ? render(id) : children}
    </div>
  );
}

type PropsDinero = Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'> & { valor: number; onCambio: (v: number) => void };
/** Campo de dinero: muestra "650.000" y guarda 650000. */
export function InputDinero({ valor, onCambio, ...resto }: PropsDinero) {
  const [foco, setFoco] = useState(false);
  const [texto, setTexto] = useState('');
  return (
    <input
      type="text"
      inputMode="numeric"
      placeholder="0"
      {...resto}
      value={foco ? texto : valor ? dinero(valor) : ''}
      onFocus={(e) => { setFoco(true); setTexto(valor ? dinero(valor) : ''); e.currentTarget.select(); }}
      onChange={(e) => { setTexto(e.target.value); onCambio(num(e.target.value)); }}
      onBlur={() => setFoco(false)}
    />
  );
}

const ESTADOS: [EstadoDoc, string][] = [['borrador', 'Borrador'], ['enviada', 'Enviada'], ['aprobada', 'Aprobada'], ['pagada', 'Pagada']];
export function SelectorEstado({ doc }: { doc: Documento }) {
  return (
    <select
      className={'estado ' + doc.estado}
      aria-label="Estado"
      value={doc.estado}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onChange={(e) => mutar(() => { doc.estado = e.target.value as EstadoDoc; doc.actualizado = Date.now(); })}
    >
      {ESTADOS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
    </select>
  );
}

export function Toast() {
  const { texto, n } = useAviso();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    if (!n) return;
    setVisible(true);
    const t = setTimeout(() => setVisible(false), 2600);
    return () => clearTimeout(t);
  }, [n]);
  return <div className={'toast' + (visible ? ' visible' : '')} role="status" aria-live="polite">{texto}</div>;
}

export function Cargando() {
  const error = useErrorCarga();
  if (error) {
    return (
      <div className="vacio">
        <p>{error}</p>
        <button className="btn" type="button" onClick={reintentarCarga}>Reintentar</button>
      </div>
    );
  }
  return <p className="ayuda">Cargando…</p>;
}

/* ---------- íconos ---------- */
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
export const Icono = {
  inicio: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M14 3v5h5" /><path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z" /><path d="M9 13h6M9 17h4" /></svg>,
  calcular: () => <svg viewBox="0 0 24 24" {...trazo}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h.01M12 11h.01M16 11h.01M8 15h.01M12 15h.01M16 15v3M8 18h.01M12 18h.01" /></svg>,
  catalogo: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z" /><path d="M12 7v8M9 11h6" /></svg>,
  ajustes: () => <svg viewBox="0 0 24 24" {...trazo}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>,
  clientes: () => <svg viewBox="0 0 24 24" {...trazo}><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5a6.5 6.5 0 0 1 3.5 5.5" /></svg>,
  fotos: () => <svg viewBox="0 0 24 24" {...trazo}><rect x="3" y="6" width="18" height="14" rx="2" /><path d="M8 6l1.5-2h5L16 6" /><circle cx="12" cy="13" r="3.5" /></svg>,
  panel: () => <svg viewBox="0 0 24 24" {...trazo}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="3.5" width="7" height="7" rx="1.5" /><rect x="3.5" y="13.5" width="7" height="7" rx="1.5" /><rect x="13.5" y="13.5" width="7" height="7" rx="1.5" /></svg>,
  documento: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5M9 13h6M9 17h4" /></svg>,
  cobro: () => <svg viewBox="0 0 24 24" {...trazo}><rect x="4" y="3" width="16" height="18" rx="2" /><path d="M14.5 8.5c-.5-.9-1.5-1.3-2.5-1.3-1.4 0-2.5.8-2.5 1.9 0 2.6 5 1.4 5 4 0 1.1-1.1 1.9-2.5 1.9-1 0-2-.4-2.5-1.3M12 6v1.2M12 15v1.5" /></svg>,
  insumos: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>,
  reloj: () => <svg viewBox="0 0 24 24" {...trazo}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>,
  check: () => <svg viewBox="0 0 24 24" {...trazo}><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12.2l2.4 2.3 4.6-4.8" /></svg>,
  mas: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M12 5v14M5 12h14" /></svg>,
  flecha: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo}><path d="M8 16L16 8M9 8h7v7" /></svg>,
  salir: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo}><path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4M10 16l-4-4 4-4M6 12h10" /></svg>,
  menu: () => <svg viewBox="0 0 24 24" {...trazo}><path d="M4 7h16M4 12h16M4 17h16" /></svg>,
  buscar: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>,
  guardar: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo}><path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" /></svg>,
  izquierda: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo} strokeWidth={2}><path d="M15 6l-6 6 6 6" /></svg>,
  derecha: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo} strokeWidth={2}><path d="M9 6l6 6-6 6" /></svg>,
  arriba: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo} strokeWidth={2}><path d="M6 15l6-6 6 6" /></svg>,
  abajo: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo} strokeWidth={2}><path d="M6 9l6 6 6-6" /></svg>,
  borrar: () => <svg viewBox="0 0 24 24" width="16" height="16" {...trazo}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" /></svg>,
};
