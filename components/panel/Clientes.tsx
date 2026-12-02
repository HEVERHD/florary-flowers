'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { avisar, mutar, useDatos } from '@/lib/almacen.ts';
import { fechaConAnio, sinTildes, uid } from '@/lib/formato.ts';
import { nuevoDocumento } from '@/lib/negocio.ts';
import type { Cliente, Datos, EstadoSolicitud, Solicitud } from '@/lib/tipos.ts';
import { Cargando, Icono } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';

const TIPOS_DOC: [Cliente['tipoDoc'], string][] = [['', 'Doc.'], ['CC', 'C.C.'], ['NIT', 'NIT'], ['CE', 'C.E.'], ['PAS', 'Pasaporte']];
const ESTADOS: { clave: EstadoSolicitud | 'todas'; texto: string }[] = [
  { clave: 'nueva', texto: 'Nuevas' }, { clave: 'contactada', texto: 'Contactadas' },
  { clave: 'convertida', texto: 'Convertidas' }, { clave: 'descartada', texto: 'Descartadas' }, { clave: 'todas', texto: 'Todas' },
];

/** Del servicio pedido en la página al "tipo de evento" de la cotización. */
function eventoDesde(servicio: string): string {
  if (/boda|novia/i.test(servicio)) return 'Boda';
  if (/corporativo/i.test(servicio)) return 'Evento corporativo';
  if (/social/i.test(servicio)) return 'Evento social';
  return servicio;
}

const soloDigitos = (s: string) => s.replace(/[^\d]/g, '');
const haceCuanto = (iso: string) => {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 60) return `hace ${Math.max(1, min)} min`;
  if (min < 1440) return `hace ${Math.round(min / 60)} h`;
  const dias = Math.round(min / 1440);
  return dias === 1 ? 'ayer' : `hace ${dias} días`;
};

export function Clientes() {
  const datos = useDatos();
  const router = useRouter();
  const [pestana, setPestana] = useState<'solicitudes' | 'clientes'>('clientes');
  const [solicitudes, setSolicitudes] = useState<Solicitud[] | null>(null);
  const [estado, setEstado] = useState<EstadoSolicitud | 'todas'>('nueva');
  const [buscar, setBuscar] = useState('');

  const cargar = useCallback(async () => {
    const r = await fetch('/api/solicitudes', { cache: 'no-store' });
    if (r.status === 401) { window.location.reload(); return; }
    if (r.ok) setSolicitudes((await r.json()).solicitudes);
    else setSolicitudes([]);
  }, []);
  useEffect(() => { void cargar(); }, [cargar]);

  if (!datos) return <Cargando />;

  async function cambiarSolicitud(s: Solicitud, cambios: Partial<Pick<Solicitud, 'estado' | 'clienteId'>>) {
    setSolicitudes((x) => x?.map((y) => (y.id === s.id ? { ...y, ...cambios } : y)) ?? null);
    const r = await fetch(`/api/solicitudes/${encodeURIComponent(s.id)}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambios) });
    if (!r.ok) { avisar('No se pudo actualizar la solicitud.'); void cargar(); }
  }

  /** Crea (o reutiliza por correo/teléfono) el cliente de una solicitud. */
  function clienteDeSolicitud(dt: Datos, s: Solicitud): Cliente {
    const existente = dt.clientes.find((c) => (s.correo && c.correo.toLowerCase() === s.correo.toLowerCase()) || (soloDigitos(s.telefono) && soloDigitos(c.telefono) === soloDigitos(s.telefono)));
    if (existente) return existente;
    const c: Cliente = {
      id: uid(), nombre: s.nombre, tipoDoc: '', documento: '', telefono: s.telefono, correo: s.correo, ciudad: '',
      notas: [s.servicio, s.estiloLugar, s.invitados, s.presupuesto, s.mensaje].filter(Boolean).join(' · ').slice(0, 2000),
    };
    dt.clientes.unshift(c);
    return c;
  }

  function guardarCliente(s: Solicitud) {
    let id = '';
    mutar((dt) => { id = clienteDeSolicitud(dt, s).id; }, true);
    void cambiarSolicitud(s, { estado: 'convertida', clienteId: id });
    avisar('Cliente guardado.');
  }

  function cotizar(s: Solicitud) {
    let docId = '', clienteId = '';
    mutar((dt) => {
      const c = clienteDeSolicitud(dt, s);
      clienteId = c.id;
      const d = nuevoDocumento(dt);
      Object.assign(d, { cliente: c.nombre, clienteId: c.id, evento: eventoDesde(s.servicio), fechaEvento: s.fechaEvento, lugar: s.lugar || s.estiloLugar });
      docId = d.id;
    }, true);
    void cambiarSolicitud(s, { estado: 'convertida', clienteId });
    router.push(`/panel/doc?id=${docId}`);
  }

  function cotizarCliente(c: Cliente) {
    let docId = '';
    mutar((dt) => { const d = nuevoDocumento(dt); d.cliente = c.nombre; d.clienteId = c.id; docId = d.id; }, true);
    router.push(`/panel/doc?id=${docId}`);
  }

  async function borrarSolicitud(s: Solicitud) {
    if (!(await confirmar({ titulo: `¿Eliminar la solicitud de ${s.nombre}?`, mensaje: 'Se borrarán sus datos y no se puede deshacer.', aceptar: 'Sí, eliminar', peligro: true }))) return;
    const r = await fetch(`/api/solicitudes/${encodeURIComponent(s.id)}`, { method: 'DELETE' });
    if (r.ok) { setSolicitudes((x) => x?.filter((y) => y.id !== s.id) ?? null); avisar('Solicitud eliminada.'); }
    else avisar('No se pudo eliminar.');
  }

  const nuevas = solicitudes?.filter((s) => s.estado === 'nueva').length ?? 0;
  const pestanas = (
    <div className="segmento" role="tablist">
      <button type="button" role="tab" aria-selected={pestana === 'clientes'} className={pestana === 'clientes' ? 'activo' : ''} onClick={() => setPestana('clientes')}>
        Clientes <span className="insignia suave">{datos.clientes.length}</span>
      </button>
      <button type="button" role="tab" aria-selected={pestana === 'solicitudes'} className={pestana === 'solicitudes' ? 'activo' : ''} onClick={() => setPestana('solicitudes')}>
        Solicitudes de la página {nuevas > 0 && <span className="insignia">{nuevas}</span>}
      </button>
    </div>
  );

  /* ---------- Solicitudes ---------- */
  if (pestana === 'solicitudes') {
    const lista = (solicitudes ?? []).filter((s) => estado === 'todas' || s.estado === estado);
    return (
      <div>
        <div className="cabecera"><div>
          <p className="eyebrow">Clientes</p>
          <h1 className="titulo">Solicitudes de la página</h1>
          <p className="subtitulo">Lo que envían desde el formulario de la página pública. Conviértelas en cliente o en cotización con un clic.</p>
        </div></div>
        {pestanas}
        <div className="chips">
          {ESTADOS.map((e) => {
            const n = e.clave === 'todas' ? solicitudes?.length ?? 0 : solicitudes?.filter((s) => s.estado === e.clave).length ?? 0;
            return <button key={e.clave} type="button" className={'chip' + (estado === e.clave ? ' activo' : '')} aria-pressed={estado === e.clave} onClick={() => setEstado(e.clave)}>{e.texto} <span>{n}</span></button>;
          })}
        </div>
        {!solicitudes && <p className="ayuda">Cargando…</p>}
        {solicitudes && lista.length === 0 && <div className="vacio"><p>{estado === 'nueva' ? 'No hay solicitudes nuevas. Cuando alguien llene el formulario de la página, aparecerá aquí.' : 'No hay solicitudes en este estado.'}</p></div>}
        <div className="solicitudes">
          {lista.map((s) => (
            <article key={s.id} className={'solicitud estado-' + s.estado}>
              <header>
                <div>
                  <h3>{s.nombre}</h3>
                  <p className="solicitud-meta">{s.servicio} · <span title={new Date(s.creado).toLocaleString('es-CO')}>{haceCuanto(s.creado)}</span></p>
                </div>
                <span className={'estado-pill ' + s.estado}>{ESTADOS.find((e) => e.clave === s.estado)?.texto.replace(/s$/, '')}</span>
              </header>
              <dl>
                {s.fechaEvento && <><dt>Fecha</dt><dd>{fechaConAnio(s.fechaEvento)}</dd></>}
                <dt>Lugar</dt><dd>{s.estiloLugar}{s.lugar ? ` · ${s.lugar}` : ''}</dd>
                <dt>Invitados</dt><dd>{s.invitados}</dd>
                <dt>Presupuesto</dt><dd>{s.presupuesto}</dd>
              </dl>
              {s.mensaje && <p className="solicitud-mensaje">“{s.mensaje}”</p>}
              <div className="solicitud-contacto">
                <a className="btn chico" href={`https://wa.me/${soloDigitos(s.telefono)}`} target="_blank" rel="noopener noreferrer">WhatsApp {s.telefono}</a>
                <a className="btn chico" href={`mailto:${s.correo}`}>{s.correo}</a>
              </div>
              <div className="acciones">
                <button className="btn primario chico" type="button" onClick={() => cotizar(s)}>Crear cotización</button>
                {!s.clienteId && <button className="btn chico" type="button" onClick={() => guardarCliente(s)}>Guardar como cliente</button>}
                {s.estado === 'nueva' && <button className="btn chico" type="button" onClick={() => void cambiarSolicitud(s, { estado: 'contactada' })}>Marcar contactada</button>}
                {s.estado !== 'descartada' && s.estado !== 'convertida' && <button className="btn chico" type="button" onClick={() => void cambiarSolicitud(s, { estado: 'descartada' })}>Descartar</button>}
                <button className="btn icono peligro" type="button" title="Eliminar" aria-label="Eliminar solicitud" onClick={() => void borrarSolicitud(s)}><Icono.borrar /></button>
              </div>
            </article>
          ))}
        </div>
      </div>
    );
  }

  /* ---------- Clientes guardados ---------- */
  const q = sinTildes(buscar).trim();
  const clientes = datos.clientes
    .filter((c) => !q || sinTildes(`${c.nombre} ${c.documento} ${c.telefono} ${c.correo} ${c.ciudad}`).includes(q))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  const cotizacionesDe = (c: Cliente) => datos.documentos.filter((d) => d.clienteId === c.id).length;

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Clientes</p>
          <h1 className="titulo">A quién le cotizas</h1>
          <p className="subtitulo">Guarda los datos una vez y llénalos con un clic en cotizaciones y cuentas de cobro.</p>
        </div>
        <button className="btn primario" type="button" onClick={() => {
          mutar((dt) => { dt.clientes.unshift({ id: uid(), nombre: 'Nuevo cliente', tipoDoc: '', documento: '', telefono: '', correo: '', ciudad: 'Cartagena', notas: '' }); });
          setBuscar('');
          requestAnimationFrame(() => (document.querySelector('.cliente-card input') as HTMLInputElement | null)?.select());
        }}>+ Nuevo cliente</button>
      </div>
      {pestanas}
      <div className="filtros"><input type="search" placeholder="Buscar por nombre, documento, teléfono, correo o ciudad…" aria-label="Buscar cliente" value={buscar} onChange={(e) => setBuscar(e.target.value)} /></div>
      {clientes.length === 0 && <div className="vacio"><p>{datos.clientes.length ? 'Ningún cliente coincide con la búsqueda.' : 'Aún no hay clientes. Créalos aquí o desde una solicitud de la página.'}</p></div>}
      <div className="clientes-grid">
        {clientes.map((c) => {
          const set = (k: keyof Cliente) => (e: { target: { value: string } }) => mutar(() => { (c as unknown as Record<string, string>)[k] = e.target.value; });
          return (
            <article key={c.id} className="cliente-card card">
              <input className="cliente-nombre" type="text" aria-label="Nombre o razón social" value={c.nombre} onChange={set('nombre')} />
              <div className="cliente-doc">
                <select aria-label="Tipo de documento" value={c.tipoDoc} onChange={set('tipoDoc')}>{TIPOS_DOC.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
                <input type="text" aria-label="Número de documento" placeholder="Número" value={c.documento} onChange={set('documento')} />
              </div>
              <input type="tel" aria-label="Teléfono" placeholder="Teléfono / WhatsApp" value={c.telefono} onChange={set('telefono')} />
              <input type="email" aria-label="Correo" placeholder="Correo" value={c.correo} onChange={set('correo')} />
              <input type="text" aria-label="Ciudad" placeholder="Ciudad" value={c.ciudad} onChange={set('ciudad')} />
              <textarea aria-label="Notas" placeholder="Notas (gustos, colores, fechas…)" rows={2} value={c.notas} onChange={set('notas')} />
              <div className="cliente-pie">
                <span className="ayuda">{cotizacionesDe(c)} {cotizacionesDe(c) === 1 ? 'documento' : 'documentos'}</span>
                <div className="acciones">
                  <button className="btn primario chico" type="button" onClick={() => cotizarCliente(c)}>Cotizar</button>
                  <button className="btn icono peligro" type="button" title="Eliminar" aria-label="Eliminar cliente" onClick={async () => {
                    if (await confirmar({ titulo: `¿Eliminar a ${c.nombre}?`, mensaje: 'Sus cotizaciones y cuentas de cobro se conservan.', aceptar: 'Sí, eliminar', peligro: true })) mutar((dt) => { dt.clientes = dt.clientes.filter((x) => x.id !== c.id); });
                  }}><Icono.borrar /></button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
