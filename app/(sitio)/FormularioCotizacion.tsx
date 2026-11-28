'use client';

import { useState, type FormEvent } from 'react';
import { enlaceWhatsApp } from '@/lib/config.ts';
import { fechaConAnio } from '@/lib/formato.ts';
import { IconoWhatsApp } from './Ilustraciones.tsx';

const EVENTOS = ['Boda', 'Quince años', 'Cumpleaños', 'Evento corporativo', 'Bautizo o comunión', 'Cena privada', 'Otro'];
const limpiar = (s: FormDataEntryValue | null, max: number): string =>
  String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/**
 * No envía nada a ningún servidor: arma el mensaje y abre WhatsApp en el dispositivo del cliente.
 */
export function FormularioCotizacion() {
  const [error, setError] = useState('');

  function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget;
    const d = new FormData(form);
    const nombre = limpiar(d.get('nombre'), 60);
    const evento = limpiar(d.get('evento'), 40);
    if (!nombre || !evento) {
      setError('Cuéntanos tu nombre y el tipo de evento.');
      (form.elements.namedItem(nombre ? 'evento' : 'nombre') as HTMLElement | null)?.focus();
      return;
    }
    setError('');
    const fecha = fechaConAnio(limpiar(d.get('fecha'), 10));
    const lugar = limpiar(d.get('lugar'), 80);
    const invitados = limpiar(d.get('invitados'), 5).replace(/\D/g, '');
    const idea = limpiar(d.get('mensaje'), 400);
    const detalles = [
      `• Evento: ${evento}`,
      fecha && `• Fecha: ${fecha}`,
      lugar && `• Lugar: ${lugar}`,
      invitados && `• Invitados: ${invitados} aprox.`,
      idea && `• Idea: ${idea}`,
    ].filter(Boolean);
    const texto = [`Hola Florary 🌿, soy ${nombre} y quiero cotizar un evento.`, '', ...detalles].join('\n');
    window.open(enlaceWhatsApp(texto), '_blank', 'noopener');
  }

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <div className="campo">
        <label htmlFor="f-nombre">Tu nombre</label>
        <input id="f-nombre" name="nombre" type="text" autoComplete="given-name" maxLength={60} required />
      </div>
      <div className="fila">
        <div className="campo">
          <label htmlFor="f-evento">Tipo de evento</label>
          <select id="f-evento" name="evento" required defaultValue="">
            <option value="">Elige…</option>
            {EVENTOS.map((e) => <option key={e}>{e}</option>)}
          </select>
        </div>
        <div className="campo">
          <label htmlFor="f-fecha">Fecha</label>
          <input id="f-fecha" name="fecha" type="date" />
        </div>
      </div>
      <div className="fila">
        <div className="campo">
          <label htmlFor="f-lugar">Lugar</label>
          <input id="f-lugar" name="lugar" type="text" maxLength={80} placeholder="Hotel, casa, salón…" />
        </div>
        <div className="campo">
          <label htmlFor="f-invitados">Invitados</label>
          <input id="f-invitados" name="invitados" type="number" min={1} max={2000} inputMode="numeric" placeholder="Aprox." />
        </div>
      </div>
      <div className="campo">
        <label htmlFor="f-mensaje">¿Qué te imaginas?</label>
        <textarea id="f-mensaje" name="mensaje" rows={3} maxLength={400} placeholder="Colores, estilo, lo que necesitas: arco, centros de mesa, ramo…" />
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
      <button className="boton boton-oscuro boton-ancho" type="submit"><IconoWhatsApp />Enviar por WhatsApp</button>
    </form>
  );
}
