'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { enlaceWhatsApp } from '@/lib/config.ts';
import { fechaConAnio } from '@/lib/formato.ts';
import { ESTILOS_LUGAR, INVITADOS, PREFIJOS_PAIS, PRESUPUESTOS, SERVICIOS } from '@/lib/opcionesSolicitud.ts';
import { IconoWhatsApp } from './Ilustraciones.tsx';

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const limpiar = (s: FormDataEntryValue | null, max: number): string =>
  String(s ?? '').replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

type Errores = Partial<Record<string, string>>;

/**
 * Formulario de solicitud: se guarda en el panel de Florary (con autorización de datos) y
 * deja listo el mensaje para seguir por WhatsApp.
 */
export function FormularioCotizacion() {
  const [errores, setErrores] = useState<Errores>({});
  const [enviando, setEnviando] = useState(false);
  const [listo, setListo] = useState<{ whatsapp: string; nombre: string; guardado: boolean } | null>(null);
  const anioActual = new Date().getFullYear();

  async function enviar(ev: FormEvent<HTMLFormElement>) {
    ev.preventDefault();
    const form = ev.currentTarget;
    const d = new FormData(form);
    const dia = limpiar(d.get('dia'), 2), mes = limpiar(d.get('mes'), 2), anio = limpiar(d.get('anio'), 4);
    const fechaEvento = dia && mes && anio ? `${anio}-${mes.padStart(2, '0')}-${dia.padStart(2, '0')}` : '';
    const datos = {
      nombre: limpiar(d.get('nombre'), 120),
      correo: limpiar(d.get('correo'), 200),
      prefijo: limpiar(d.get('prefijo'), 5) || '+57',
      telefono: limpiar(d.get('telefono'), 20),
      servicio: limpiar(d.get('servicio'), 80),
      fechaEvento,
      estiloLugar: limpiar(d.get('estiloLugar'), 80),
      lugar: limpiar(d.get('lugar'), 200),
      invitados: limpiar(d.get('invitados'), 80),
      presupuesto: limpiar(d.get('presupuesto'), 80),
      mensaje: limpiar(d.get('mensaje'), 1500),
      autorizaDatos: d.get('autorizaDatos') === 'si',
      sitioWeb: limpiar(d.get('sitioWeb'), 200),
    };

    const e: Errores = {};
    if (datos.nombre.length < 2) e.nombre = 'Escribe tu nombre completo.';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(datos.correo)) e.correo = 'Escribe un correo válido.';
    if (!/^[0-9 ()-]{6,20}$/.test(datos.telefono)) e.telefono = 'Escribe tu número de teléfono.';
    if (!datos.servicio) e.servicio = 'Elige una opción.';
    if ((dia || mes || anio) && !fechaEvento) e.fecha = 'Completa día, mes y año, o déjalo vacío.';
    if (!datos.estiloLugar) e.estiloLugar = 'Elige una opción.';
    if (!datos.invitados) e.invitados = 'Elige una opción.';
    if (!datos.presupuesto) e.presupuesto = 'Elige una opción.';
    if (!datos.autorizaDatos) e.autorizaDatos = 'Necesitamos tu autorización para responderte.';
    setErrores(e);
    if (Object.keys(e).length) {
      (form.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus();
      requestAnimationFrame(() => (form.querySelector('[aria-invalid="true"]') as HTMLElement | null)?.focus());
      return;
    }

    const detalles = [
      `• Servicio: ${datos.servicio}`,
      datos.fechaEvento && `• Fecha: ${fechaConAnio(datos.fechaEvento)}`,
      `• Lugar: ${datos.estiloLugar}${datos.lugar ? ' · ' + datos.lugar : ''}`,
      `• Invitados: ${datos.invitados}`,
      `• Presupuesto: ${datos.presupuesto}`,
      datos.mensaje && `• Idea: ${datos.mensaje}`,
    ].filter(Boolean);
    const whatsapp = enlaceWhatsApp([`Hola Florary 🌿, soy ${datos.nombre} y acabo de enviar una solicitud desde la página.`, '', ...detalles].join('\n'));

    setEnviando(true);
    let guardado = false;
    try {
      const r = await fetch('/api/solicitudes', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) });
      guardado = r.ok;
    } catch { /* sin conexión: igual dejamos el WhatsApp listo */ }
    setEnviando(false);
    setListo({ whatsapp, nombre: datos.nombre.split(' ')[0], guardado });
  }

  if (listo) {
    return (
      <div className="formulario-listo" role="status">
        <div className="formulario-listo-icono" aria-hidden="true">✿</div>
        <h3>{listo.guardado ? <>¡Gracias, {listo.nombre}! <em>Recibimos tu solicitud</em></> : <>Casi listo, {listo.nombre}</>}</h3>
        <p>{listo.guardado
          ? 'Te escribiremos muy pronto. Si quieres adelantar la conversación, continúa por WhatsApp con tu mensaje ya escrito.'
          : 'No pudimos registrar tu solicitud en este momento. Envíanosla por WhatsApp y te respondemos de inmediato.'}</p>
        <a className="boton boton-whatsapp boton-ancho" href={listo.whatsapp} target="_blank" rel="noopener noreferrer"><IconoWhatsApp />Continuar por WhatsApp</a>
        <button type="button" className="enlace-sutil" onClick={() => setListo(null)}>Enviar otra solicitud</button>
      </div>
    );
  }

  const err = (k: string) => errores[k] ? { 'aria-invalid': true as const, 'aria-describedby': `e-${k}` } : {};
  const msg = (k: string) => errores[k] ? <p className="campo-error" id={`e-${k}`}><span aria-hidden="true">!</span>{errores[k]}</p> : null;

  return (
    <form className="formulario" onSubmit={enviar} noValidate>
      <div className="campo">
        <label htmlFor="f-nombre">Nombre completo *</label>
        <input id="f-nombre" name="nombre" type="text" autoComplete="name" maxLength={120} {...err('nombre')} />
        {msg('nombre')}
      </div>
      <div className="campo">
        <label htmlFor="f-correo">Correo electrónico *</label>
        <input id="f-correo" name="correo" type="email" autoComplete="email" maxLength={200} {...err('correo')} />
        {msg('correo')}
      </div>
      <div className="campo">
        <label htmlFor="f-telefono">Teléfono / WhatsApp *</label>
        <div className="telefono">
          <select name="prefijo" aria-label="Código de país" defaultValue="+57">
            {PREFIJOS_PAIS.map((p) => <option key={p.codigo} value={p.codigo}>{p.bandera} {p.codigo}</option>)}
          </select>
          <input id="f-telefono" name="telefono" type="tel" autoComplete="tel-national" inputMode="tel" maxLength={20} placeholder="300 000 0000" {...err('telefono')} />
        </div>
        {msg('telefono')}
      </div>
      <div className="campo">
        <label htmlFor="f-servicio">¿Qué servicio o evento necesitas? *</label>
        <select id="f-servicio" name="servicio" defaultValue="" {...err('servicio')}>
          <option value="" disabled>Elige una opción</option>
          {SERVICIOS.map((s) => <option key={s}>{s}</option>)}
        </select>
        {msg('servicio')}
      </div>
      <fieldset className="campo fecha">
        <legend>Fecha del evento</legend>
        <div className="fecha-partes">
          <label><span>Día</span><input name="dia" type="number" inputMode="numeric" min={1} max={31} placeholder="DD" {...err('fecha')} /></label>
          <label><span>Mes</span>
            <select name="mes" defaultValue="" {...err('fecha')}>
              <option value="">Mes</option>
              {MESES.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}
            </select>
          </label>
          <label><span>Año</span><input name="anio" type="number" inputMode="numeric" min={anioActual} max={anioActual + 5} placeholder={String(anioActual)} {...err('fecha')} /></label>
        </div>
        {msg('fecha')}
      </fieldset>
      <div className="campo">
        <label htmlFor="f-estilo">¿Qué tipo de lugar tienes en mente? *</label>
        <select id="f-estilo" name="estiloLugar" defaultValue="" {...err('estiloLugar')}>
          <option value="" disabled>Elige una opción</option>
          {ESTILOS_LUGAR.map((s) => <option key={s}>{s}</option>)}
        </select>
        {msg('estiloLugar')}
      </div>
      <div className="campo">
        <label htmlFor="f-lugar">Si ya tienes la ciudad y el lugar, cuéntanos cuál</label>
        <input id="f-lugar" name="lugar" type="text" maxLength={200} placeholder="Ej. Hotel en el Centro Histórico, Cartagena" />
      </div>
      <div className="fila">
        <div className="campo">
          <label htmlFor="f-invitados">Número estimado de invitados *</label>
          <select id="f-invitados" name="invitados" defaultValue="" {...err('invitados')}>
            <option value="" disabled>Elige una opción</option>
            {INVITADOS.map((s) => <option key={s}>{s}</option>)}
          </select>
          {msg('invitados')}
        </div>
        <div className="campo">
          <label htmlFor="f-presupuesto">Presupuesto estimado del evento *</label>
          <select id="f-presupuesto" name="presupuesto" defaultValue="" {...err('presupuesto')}>
            <option value="" disabled>Elige una opción</option>
            {PRESUPUESTOS.map((s) => <option key={s}>{s}</option>)}
          </select>
          {msg('presupuesto')}
        </div>
      </div>
      <div className="campo">
        <label htmlFor="f-mensaje">¿Qué te imaginas?</label>
        <textarea id="f-mensaje" name="mensaje" rows={4} maxLength={1500} placeholder="Colores, estilo, referencias o lo que consideres importante…" />
        <p className="campo-ayuda">Puedes contarnos el estilo que te gusta, tus referencias o cualquier detalle importante.</p>
      </div>

      {/* Trampa para bots: oculta para personas y lectores de pantalla */}
      <div className="trampa" aria-hidden="true">
        <label>No llenar este campo<input name="sitioWeb" type="text" tabIndex={-1} autoComplete="off" /></label>
      </div>

      <label className={'autorizacion' + (errores.autorizaDatos ? ' con-error' : '')}>
        <input type="checkbox" name="autorizaDatos" value="si" {...err('autorizaDatos')} />
        <span>Autorizo a Florary a usar mis datos para responder esta solicitud, según la <Link href="/privacidad" target="_blank">política de tratamiento de datos</Link>. *</span>
      </label>
      {msg('autorizaDatos')}

      <button className="boton boton-oscuro boton-ancho" type="submit" disabled={enviando}>
        {enviando ? 'Enviando…' : 'Enviar solicitud'}
      </button>
    </form>
  );
}
