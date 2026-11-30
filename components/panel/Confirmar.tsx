'use client';

import { useEffect, useRef, useSyncExternalStore } from 'react';

/**
 * Diálogo de confirmación propio (reemplaza confirm() del navegador).
 * Uso: `if (!(await confirmar({ titulo: '¿Eliminar…?', mensaje: '…', aceptar: 'Sí, eliminar', peligro: true }))) return;`
 */
export interface OpcionesConfirmar {
  titulo: string;
  mensaje?: string;
  aceptar?: string;
  cancelar?: string;
  /** Acción destructiva: botón rojo e ícono de papelera. */
  peligro?: boolean;
  /** Miniatura opcional (por ejemplo, la foto que se va a borrar). */
  imagen?: string;
}

type Pendiente = OpcionesConfirmar & { responder: (si: boolean) => void };
let actual: Pendiente | null = null;
const oyentes = new Set<() => void>();
const emitir = () => oyentes.forEach((l) => l());

export function confirmar(opciones: OpcionesConfirmar): Promise<boolean> {
  actual?.responder(false); // si había otro abierto, se cancela
  return new Promise((resolve) => {
    actual = {
      ...opciones,
      responder: (si) => { actual = null; emitir(); resolve(si); },
    };
    emitir();
  });
}

const useConfirmacion = () =>
  useSyncExternalStore((l) => { oyentes.add(l); return () => oyentes.delete(l); }, () => actual, () => null);

/** Se monta una vez (en el Shell del panel). */
export function DialogoConfirmacion() {
  const p = useConfirmacion();
  const ref = useRef<HTMLDialogElement>(null);
  const botonCancelar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (p && !d.open) {
      d.showModal();
      // En acciones peligrosas el foco queda en "Cancelar" para que Enter no borre por accidente.
      requestAnimationFrame(() => (p.peligro ? botonCancelar.current : d.querySelector<HTMLButtonElement>('.confirmar-si'))?.focus());
    }
    if (!p && d.open) d.close();
  }, [p]);

  return (
    <dialog
      ref={ref}
      className={'confirmar' + (p?.peligro ? ' peligro' : '')}
      aria-labelledby="confirmar-titulo"
      aria-describedby={p?.mensaje ? 'confirmar-mensaje' : undefined}
      onCancel={(e) => { e.preventDefault(); p?.responder(false); }}
      onClick={(e) => { if (e.target === e.currentTarget) p?.responder(false); }}
    >
      {p && (
        <div className="confirmar-caja">
          {p.imagen
            ? <img className="confirmar-imagen" src={p.imagen} alt="" />
            : <span className="confirmar-icono" aria-hidden="true">{p.peligro ? <Papelera /> : <Pregunta />}</span>}
          <h2 id="confirmar-titulo">{p.titulo}</h2>
          {p.mensaje && <p id="confirmar-mensaje">{p.mensaje}</p>}
          <div className="confirmar-botones">
            <button ref={botonCancelar} type="button" className="btn" onClick={() => p.responder(false)}>{p.cancelar ?? 'Cancelar'}</button>
            <button type="button" className={'btn confirmar-si ' + (p.peligro ? 'borrar' : 'primario')} onClick={() => p.responder(true)}>{p.aceptar ?? 'Aceptar'}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
const Papelera = () => <svg viewBox="0 0 24 24" width="26" height="26" {...trazo}><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>;
const Pregunta = () => <svg viewBox="0 0 24 24" width="26" height="26" {...trazo}><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.6v.3M12 17h.01" /></svg>;
