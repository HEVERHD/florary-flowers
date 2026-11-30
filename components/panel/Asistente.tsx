'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { mutar } from '@/lib/almacen.ts';
import { pesos, uid } from '@/lib/formato.ts';
import { nuevoDocumento } from '@/lib/negocio.ts';

interface Propuesta {
  evento: string;
  fecha_evento?: string;
  items: { descripcion: string; cantidad: number; unitario: number; dias?: number }[];
  nota?: string;
}
interface Mensaje { rol: 'usuario' | 'asistente'; texto: string; propuesta?: Propuesta; error?: boolean }

const SUGERENCIAS = [
  '¿Cuánto cuesta un centro de mesa con 12 rosas rojas y un oasis?',
  '¿Qué cotizaciones están por aprobar?',
  'Arma un borrador para una boda con 15 centros de mesa del catálogo',
];

/** La mascota: un capullo de rosa con hojas (diseño propio de Florary). */
export function MascotaFlori({ tamano = 40 }: { tamano?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={tamano} height={tamano} aria-hidden="true">
      <path d="M32 58c-1-8 0-14 0-20" stroke="#5B6B44" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M31 50c-9 1-15-4-16-11 8-1 14 3 16 11z" fill="#788F62" />
      <path d="M33 47c8 0 13-5 14-11-7 0-12 4-14 11z" fill="#5B6B44" />
      <path d="M18 24c0-11 6-18 14-18s14 7 14 18c0 9-6 15-14 15s-14-6-14-15z" fill="#E9A9A0" />
      <path d="M22 18c3-6 7-9 10-9s7 3 10 9c-4-2-7-2-10 1-3-3-6-3-10-1z" fill="#D98A80" />
      <circle cx="26.5" cy="26" r="2.2" fill="#2E3822" />
      <circle cx="37.5" cy="26" r="2.2" fill="#2E3822" />
      <circle cx="27.3" cy="25.2" r=".7" fill="#fff" />
      <circle cx="38.3" cy="25.2" r=".7" fill="#fff" />
      <path d="M28.5 31c2 2 5 2 7 0" stroke="#2E3822" strokeWidth="1.8" strokeLinecap="round" fill="none" />
      <ellipse cx="22.5" cy="30" rx="2.4" ry="1.4" fill="#F4C4BC" />
      <ellipse cx="41.5" cy="30" rx="2.4" ry="1.4" fill="#F4C4BC" />
    </svg>
  );
}

const sinMarcas = (t: string) => t.replace(/\*\*(.+?)\*\*/g, '$1').replace(/^#+\s*/gm, '');

export function Asistente({ activo }: { activo: boolean }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [uso, setUso] = useState<{ gastadoUsd: number; topeUsd: number } | null>(null);
  const lista = useRef<HTMLDivElement>(null);
  const entrada = useRef<HTMLTextAreaElement>(null);

  useEffect(() => { if (abierto) requestAnimationFrame(() => entrada.current?.focus()); }, [abierto]);
  useEffect(() => { lista.current?.scrollTo({ top: lista.current.scrollHeight, behavior: 'smooth' }); }, [mensajes, pensando]);
  useEffect(() => {
    if (!abierto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAbierto(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [abierto]);

  async function enviar(contenido: string) {
    const t = contenido.trim().slice(0, 2000);
    if (!t || pensando) return;
    const historial = [...mensajes.filter((m) => !m.error), { rol: 'usuario' as const, texto: t }];
    setMensajes((x) => [...x, { rol: 'usuario', texto: t }]);
    setTexto('');
    setPensando(true);
    try {
      const r = await fetch('/api/asistente', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensajes: historial.slice(-12).map(({ rol, texto: tx }) => ({ rol, texto: tx.slice(0, 2000) })) }),
      });
      const b = await r.json().catch(() => ({}));
      if (r.ok) {
        setMensajes((x) => [...x, { rol: 'asistente', texto: String(b.respuesta ?? ''), propuesta: b.propuesta }]);
        if (b.uso) setUso(b.uso);
      } else {
        const msg = r.status === 401 ? 'Tu sesión se cerró. Recarga la página para volver a entrar.'
          : r.status === 503 ? 'Todavía no me han activado: falta configurar la clave de Claude en el servidor.'
            : String(b.detail || b.title || 'No pude responder. Intenta de nuevo.');
        setMensajes((x) => [...x, { rol: 'asistente', texto: msg, error: true }]);
      }
    } catch {
      setMensajes((x) => [...x, { rol: 'asistente', texto: 'Parece que no hay conexión. Intenta de nuevo.', error: true }]);
    } finally {
      setPensando(false);
    }
  }

  function crearCotizacion(p: Propuesta) {
    let id = '';
    mutar((dt) => {
      const d = nuevoDocumento(dt);
      d.evento = p.evento;
      if (p.fecha_evento) d.fechaEvento = p.fecha_evento;
      d.items = p.items.map((it) => ({ id: uid(), descripcion: it.descripcion, cantidad: it.cantidad, dias: it.dias ?? 1, unitario: it.unitario }));
      id = d.id;
    }, true);
    setAbierto(false);
    router.push(`/panel/doc?id=${encodeURIComponent(id)}`);
  }

  const enviarForm = (e: FormEvent) => { e.preventDefault(); void enviar(texto); };

  return (
    <>
      {!abierto && (
        <button type="button" className="flori-boton" onClick={() => setAbierto(true)} aria-label="Abrir a Flori, tu asistente">
          <MascotaFlori tamano={44} />
          <span className="flori-boton-texto">{activo ? '¿Te ayudo?' : 'Muy pronto'}</span>
        </button>
      )}

      {abierto && (
        <section className="flori" role="dialog" aria-modal="false" aria-label="Flori, tu asistente">
          <header className="flori-cab">
            <MascotaFlori tamano={38} />
            <div>
              <strong>Flori</strong>
              <small>{activo ? 'Tu asistente para cotizar rápido' : 'Muy pronto en tu panel'}</small>
            </div>
            <button type="button" className="btn icono flori-cerrar" aria-label="Cerrar asistente" onClick={() => setAbierto(false)}>×</button>
          </header>

          <div className="flori-mensajes" ref={lista} aria-live="polite">
            {!activo && (
              <div className="flori-pronto">
                <div className="flori-pronto-mascota"><MascotaFlori tamano={96} /></div>
                <h3>¡Muy pronto estaré lista! 🌱</h3>
                <p>Me estoy preparando para ayudarte a cotizar más rápido: buscar precios, calcular arreglos con tu fórmula y dejarte borradores listos.</p>
                <p className="flori-pronto-sub">Mientras tanto, la calculadora y el catálogo te esperan.</p>
              </div>
            )}
            {activo && mensajes.length === 0 && (
              <div className="flori-bienvenida">
                <p>¡Hola! Soy Flori 🌸 Busco precios, calculo arreglos con tu fórmula, reviso cotizaciones y te dejo borradores listos.</p>
                <div className="flori-sugerencias">
                  {SUGERENCIAS.map((s) => <button key={s} type="button" onClick={() => void enviar(s)}>{s}</button>)}
                </div>
              </div>
            )}
            {mensajes.map((m, i) => (
              <div key={i} className={'flori-msg ' + m.rol + (m.error ? ' error' : '')}>
                <p>{sinMarcas(m.texto)}</p>
                {m.propuesta && (
                  <div className="flori-propuesta">
                    <div className="flori-propuesta-cab">
                      <strong>Borrador: {m.propuesta.evento || 'Cotización'}</strong>
                      {m.propuesta.fecha_evento && <small>{m.propuesta.fecha_evento}</small>}
                    </div>
                    <ul>
                      {m.propuesta.items.map((it, n) => (
                        <li key={n}><span>{it.cantidad} × {it.descripcion}</span><b>{pesos(it.cantidad * (it.dias ?? 1) * it.unitario)}</b></li>
                      ))}
                    </ul>
                    <div className="flori-propuesta-total">
                      <span>Total</span>
                      <b>{pesos(m.propuesta.items.reduce((s, it) => s + it.cantidad * (it.dias ?? 1) * it.unitario, 0))}</b>
                    </div>
                    {m.propuesta.nota && <small className="flori-nota">{m.propuesta.nota}</small>}
                    <button type="button" className="btn primario chico" onClick={() => crearCotizacion(m.propuesta!)}>Crear cotización</button>
                  </div>
                )}
              </div>
            ))}
            {pensando && <div className="flori-msg asistente pensando" aria-label="Flori está pensando"><span /><span /><span /></div>}
          </div>

          {activo && <form className="flori-form" onSubmit={enviarForm}>
            <textarea ref={entrada} rows={1} maxLength={2000} placeholder="Pregúntale a Flori…" aria-label="Mensaje para Flori" value={texto}
              onChange={(e) => setTexto(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void enviar(texto); } }} />
            <button type="submit" className="btn primario" disabled={pensando || !texto.trim()} aria-label="Enviar">➤</button>
          </form>}
          {activo && <p className="flori-pie">
            No escribas teléfonos ni cédulas de clientes.{uso ? ` Uso del mes: US$${uso.gastadoUsd.toLocaleString('es-CO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} de US$${uso.topeUsd}.` : ''}
          </p>}
        </section>
      )}
    </>
  );
}
