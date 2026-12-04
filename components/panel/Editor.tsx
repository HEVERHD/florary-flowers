'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { avisar, imprimir, mutar, useDatos } from '@/lib/almacen.ts';
import { fechaDiaMes, num, pesos, uid } from '@/lib/formato.ts';
import { buscarEnCatalogo, interpretarLista } from '@/lib/lista.ts';
import { codigoDoc, crearCobro, duplicar, montos, nombreTipo, subtotalItem } from '@/lib/negocio.ts';
import { numeroALetras } from '@/lib/numeroALetras.ts';
import type { ConceptoCobro, Documento, Item } from '@/lib/tipos.ts';
import { CampoLugar } from './CampoLugar.tsx';
import { Campo, Cargando, Icono, InputDinero, SelectorEstado } from './ui.tsx';
import { VistaPrevia } from './VistaPrevia.tsx';
import { confirmar } from './Confirmar.tsx';

const EVENTOS = ['Cumpleaños', 'Boda', 'Quince años', 'Bautizo', 'Primera comunión', 'Grado', 'Aniversario', 'Evento corporativo', 'Baby shower', 'Cena privada'];

export function Editor() {
  const datos = useDatos();
  const params = useSearchParams();
  const router = useRouter();
  const [vista, setVista] = useState<'form' | 'pdf'>('form');
  const [busqueda, setBusqueda] = useState('');
  const [pegarAbierto, setPegarAbierto] = useState(false);
  const [pegado, setPegado] = useState('');
  const listaRef = useRef<HTMLDivElement>(null);

  if (!datos) return <Cargando />;
  const d = datos.documentos.find((x) => x.id === params.get('id'));
  if (!d) {
    return (
      <div className="vacio">
        <p>Este documento ya no existe.</p>
        <Link className="btn" href="/panel">Volver</Link>
      </div>
    );
  }

  const cambiar = (fn: (doc: Documento) => void) => mutar(() => { fn(d); d.actualizado = Date.now(); });
  const cambiarItem = (it: Item, fn: (i: Item) => void) => cambiar(() => fn(it));
  const enfocarUltimo = (selector: string) => requestAnimationFrame(() => {
    const els = listaRef.current?.querySelectorAll<HTMLElement>(selector);
    const el = els?.[els.length - 1];
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus(); }
  });

  const agregarDesdeCatalogo = (valor = busqueda) => {
    const t = valor.trim();
    const encontrado = datos.catalogo.find((c) => c.descripcion === t) ?? (t ? buscarEnCatalogo(t, datos.catalogo) : null);
    cambiar((doc) => {
      doc.items.push(encontrado
        ? { id: uid(), descripcion: encontrado.descripcion, cantidad: 1, dias: 1, unitario: encontrado.precio }
        : { id: uid(), descripcion: t, cantidad: 1, dias: 1, unitario: 0 });
    });
    setBusqueda('');
    enfocarUltimo('.item-nums input');
  };

  const convertirPegado = () => {
    const nuevos = interpretarLista(pegado, datos.catalogo);
    if (!nuevos.length) { avisar('No encontré ítems en el texto.'); return; }
    cambiar((doc) => { doc.items.push(...nuevos); });
    setPegado(''); setPegarAbierto(false);
    avisar(`${nuevos.length} ítem${nuevos.length > 1 ? 's' : ''} agregado${nuevos.length > 1 ? 's' : ''}. Revisa precios.`);
  };

  const mover = (i: number, delta: number) => cambiar((doc) => {
    const j = i + delta;
    if (j < 0 || j >= doc.items.length) return;
    [doc.items[i], doc.items[j]] = [doc.items[j], doc.items[i]];
  });

  const m = montos(d, datos.ajustes.anticipoPct);
  const codigo = codigoDoc(d, datos.ajustes);

  // Guardar un arreglo cotizado en el catálogo para reutilizarlo (mismo texto = mismo ítem).
  const clave = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
  const enCatalogo = (it: Item) => datos.catalogo.find((c) => clave(c.descripcion) === clave(it.descripcion));
  const guardarEnCatalogo = async (it: Item) => {
    const existente = enCatalogo(it);
    if (existente && existente.precio === it.unitario) { avisar('Ese arreglo ya está en el catálogo.'); return; }
    if (existente && !(await confirmar({ titulo: '¿Actualizar el precio en el catálogo?', mensaje: `Este arreglo está en el catálogo a ${pesos(existente.precio)}. Quedará en ${pesos(it.unitario)}.`, aceptar: 'Sí, actualizar' }))) return;
    mutar((dt) => {
      const c = dt.catalogo.find((x) => clave(x.descripcion) === clave(it.descripcion));
      if (c) c.precio = it.unitario;
      else dt.catalogo.unshift({ id: uid(), descripcion: it.descripcion.trim(), precio: it.unitario, categoria: 'Arreglos guardados' });
    });
    avisar(existente ? 'Precio actualizado en el catálogo.' : 'Arreglo guardado en el catálogo.');
  };

  async function mensajeWhatsApp() {
    const texto = `Hola${d!.cliente ? ' ' + d!.cliente : ''}, te compartimos la ${nombreTipo(d!).toLowerCase()} ${codigo}` +
      (d!.evento ? ` para ${d!.evento.toLowerCase()}` : '') + (d!.fechaEvento ? ` del ${fechaDiaMes(d!.fechaEvento)}` : '') +
      `.\n\n${d!.tipo === 'cobro' && d!.cobro !== 'total' ? 'Valor a pagar' : 'Total'}: ${pesos(m.aPagar)}` +
      `\n\nTe adjuntamos el PDF. Quedamos atentos. 🌿\n${datos!.ajustes.negocio.nombre}`;
    if (navigator.share) {
      try { await navigator.share({ text: texto }); return; } catch (e) { if ((e as Error).name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(texto); avisar('Mensaje copiado. Pégalo en WhatsApp junto al PDF.'); }
    catch { window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener'); }
  }

  async function masAcciones(v: string) {
    if (v === 'cobro') {
      let id = ''; mutar((dt) => { id = crearCobro(dt, d!).id; }, true);
      router.push(`/panel/doc?id=${id}`); avisar('Cuenta de cobro creada.');
    } else if (v === 'duplicar') {
      let id = ''; mutar((dt) => { id = duplicar(dt, d!).id; }, true);
      router.push(`/panel/doc?id=${id}`); avisar('Documento duplicado.');
    } else if (v === 'borrar' && await confirmar({ titulo: `¿Eliminar ${nombreTipo(d!).toLowerCase()} ${codigo}?`, mensaje: d!.cliente ? `De ${d!.cliente}. Esta acción no se puede deshacer.` : 'Esta acción no se puede deshacer.', aceptar: 'Sí, eliminar', peligro: true })) {
      mutar((dt) => { dt.documentos = dt.documentos.filter((x) => x.id !== d!.id); }, true);
      router.push('/panel'); avisar('Documento eliminado.');
    }
  }

  const clienteVinculado = d.clienteId ? datos.clientes.find((c) => c.id === d.clienteId) : undefined;
  function cambiarCliente(texto: string) {
    const c = datos!.clientes.find((x) => x.nombre.trim().toLowerCase() === texto.trim().toLowerCase());
    cambiar((doc) => {
      doc.cliente = texto;
      if (c) doc.clienteId = c.id;
      else if (doc.clienteId && clienteVinculado && clienteVinculado.nombre !== texto) doc.clienteId = null;
    });
  }
  function guardarComoCliente() {
    const id = uid();
    mutar((dt) => {
      dt.clientes.unshift({ id, nombre: d!.cliente.trim(), tipoDoc: '', documento: '', telefono: '', correo: '', ciudad: 'Cartagena', notas: '' });
      const doc = dt.documentos.find((x) => x.id === d!.id);
      if (doc) doc.clienteId = id;
    }, true);
    avisar('Cliente guardado. Completa su documento y teléfono en Clientes.');
  }

  const txt = (clave: 'cliente' | 'evento' | 'lugar', props: Record<string, string> = {}) => (id: string) => (
    <input id={id} type="text" value={d[clave]} {...props} onChange={(e) => cambiar((doc) => { doc[clave] = e.target.value; })} />
  );
  const fch = (clave: 'fechaEvento' | 'fechaSolicitud' | 'fechaDoc') => (id: string) => (
    <input id={id} type="date" value={d[clave]} onChange={(e) => cambiar((doc) => { doc[clave] = e.target.value; })} />
  );

  return (
    <div>
      <div className="editor-barra">
        <Link className="btn icono" href={d.tipo === 'cobro' ? '/panel/cobros' : '/panel/cotizaciones'} aria-label="Volver" title="Volver">←</Link>
        <h1 className="titulo">{nombreTipo(d)} <span className="codigo">{codigo}</span></h1>
        <SelectorEstado doc={d} />
        <div className="acciones">
          <button className="btn" type="button" onClick={mensajeWhatsApp}>Mensaje WhatsApp</button>
          <select className="btn" aria-label="Más acciones" value="" onChange={(e) => masAcciones(e.target.value)}>
            <option value="">Más…</option>
            {d.tipo === 'cotizacion' && <option value="cobro">Crear cuenta de cobro</option>}
            <option value="duplicar">Duplicar</option>
            <option value="borrar">Eliminar</option>
          </select>
          <button className="btn primario" type="button" onClick={() => imprimir(d)}>Descargar PDF</button>
        </div>
      </div>

      <div className="tabs-movil" role="tablist">
        {([['form', 'Editar'], ['pdf', 'Vista previa']] as const).map(([v, t]) => (
          <button key={v} type="button" role="tab" aria-selected={vista === v} className={vista === v ? 'activo' : ''} onClick={() => setVista(v)}>{t}</button>
        ))}
      </div>

      <div className="editor" data-vista={vista}>
        <div className="form-col">
          <section className="card">
            <h2 className="seccion">Datos del evento</h2>
            <div className="grid dos">
              <Campo etiqueta="Cliente / solicitud" completo render={(id) => (
                <>
                  <input id={id} type="text" list="lista-clientes" autoComplete="off" placeholder="Escribe o elige un cliente guardado" value={d.cliente} onChange={(e) => cambiarCliente(e.target.value)} />
                  <datalist id="lista-clientes">{datos.clientes.map((c) => <option key={c.id} value={c.nombre}>{[c.documento, c.telefono].filter(Boolean).join(' · ')}</option>)}</datalist>
                  {clienteVinculado
                    ? <p className="ayuda cliente-vinculo">✓ Cliente guardado{clienteVinculado.documento ? ` · ${clienteVinculado.tipoDoc || 'Doc.'} ${clienteVinculado.documento}` : ''}{clienteVinculado.telefono ? ` · ${clienteVinculado.telefono}` : ''} · <Link href="/panel/clientes">ver clientes</Link></p>
                    : d.cliente.trim().length > 1 && <button type="button" className="enlace-cliente" onClick={guardarComoCliente}>+ Guardar “{d.cliente.trim()}” como cliente</button>}
                </>
              )} />
              <Campo etiqueta="Tipo de evento" render={txt('evento', { list: 'lista-eventos', placeholder: 'Cumpleaños, boda…' })} />
              <Campo etiqueta="Fecha del evento" render={fch('fechaEvento')} />
              <Campo etiqueta="Lugar" completo render={(id) => (
                <CampoLugar id={id} valor={d.lugar} distancia placeholder="Escribe el hotel, salón o dirección…"
                  onCambio={(t) => cambiar((doc) => { doc.lugar = t; })} />
              )} />
              <Campo etiqueta="Fecha de solicitud" render={fch('fechaSolicitud')} />
              <Campo etiqueta="Fecha del documento" render={fch('fechaDoc')} />
              <Campo etiqueta={`Consecutivo (${codigo})`} render={(id) => (
                <input id={id} type="text" inputMode="numeric" value={String(d.numero)} onChange={(e) => cambiar((doc) => { doc.numero = num(e.target.value) || doc.numero; })} />
              )} />
            </div>
            <datalist id="lista-eventos">{EVENTOS.map((e) => <option key={e} value={e} />)}</datalist>
          </section>

          {d.tipo === 'cobro' && (
            <section className="card">
              <h2 className="seccion">¿Qué se cobra?</h2>
              <Campo etiqueta="Concepto del cobro" render={(id) => (
                <select id={id} value={d.cobro || 'anticipo'} onChange={(e) => cambiar((doc) => { doc.cobro = e.target.value as ConceptoCobro; })}>
                  <option value="anticipo">Anticipo ({datos.ajustes.anticipoPct} %)</option>
                  <option value="saldo">Saldo (descontando anticipo)</option>
                  <option value="total">Valor total</option>
                </select>
              )} />
              <p className="ayuda">El porcentaje del anticipo se cambia en Ajustes.</p>
              <Campo etiqueta="Detalle del servicio (escribe cada parte en una línea)" render={(id) => (
                <textarea id={id} rows={5} maxLength={3000} value={d.detalle ?? ''}
                  placeholder={'Ej.\nDecoración floral de la ceremonia\nCentros de mesa para 15 mesas\nMontaje y desmontaje el día del evento'}
                  onChange={(e) => cambiar((doc) => { doc.detalle = e.target.value; })} />
              )} />
              <div className="acciones">
                {d.items.length > 0 && (
                  <button className="btn chico" type="button" onClick={() => cambiar((doc) => {
                    doc.detalle = doc.items.map((it) => (it.cantidad !== 1 ? `${it.cantidad} × ` : '') + it.descripcion.replace(/\s+/g, ' ').trim()).join('\n');
                  })}>Llenar con los ítems</button>
                )}
                {(d.detalle ?? '').trim() && <button className="btn chico" type="button" onClick={() => cambiar((doc) => { doc.detalle = ''; })}>Volver al automático</button>}
              </div>
              <p className="ayuda">Si lo dejas vacío, el detalle se arma solo con el evento, la fecha, el lugar y los ítems.</p>
            </section>
          )}

          <section className="card">
            <h2 className="seccion">Ítems</h2>
            <div className="items" ref={listaRef}>
              {d.items.length === 0 && <p className="ayuda">Busca en el catálogo o pega la lista que te mandaron.</p>}
              {d.items.map((it, i) => (
                <div className="item" key={it.id}>
                  <div className="item-cab">
                    <span className="n">ÍTEM {i + 1}</span>
                    <div className="acciones">
                      <button className="btn icono" type="button" title="Subir" aria-label="Subir" disabled={i === 0} onClick={() => mover(i, -1)}><Icono.arriba /></button>
                      <button className="btn icono" type="button" title="Bajar" aria-label="Bajar" disabled={i === d.items.length - 1} onClick={() => mover(i, 1)}><Icono.abajo /></button>
                      {(() => {
                        const enCat = enCatalogo(it);
                        const igual = enCat && enCat.precio === it.unitario;
                        return (
                          <button className={'btn icono guardar-item' + (igual ? ' guardado' : '')} type="button" disabled={!it.descripcion.trim()}
                            title={igual ? 'Ya está guardado en el catálogo' : enCat ? 'Actualizar el precio en el catálogo' : 'Guardar este arreglo en el catálogo'}
                            aria-label={igual ? 'Guardado en el catálogo' : 'Guardar en el catálogo'} onClick={() => guardarEnCatalogo(it)}>
                            <Icono.guardar />
                          </button>
                        );
                      })()}
                      <button className="btn icono" type="button" title="Quitar" aria-label="Quitar" onClick={() => cambiar((doc) => { doc.items.splice(i, 1); })}><Icono.borrar /></button>
                    </div>
                  </div>
                  <textarea rows={2} value={it.descripcion} placeholder="Descripción del ítem" aria-label="Descripción" onChange={(e) => cambiarItem(it, (x) => { x.descripcion = e.target.value; })} />
                  {it.nota === undefined ? (
                    <button type="button" className="enlace-nota" onClick={() => cambiarItem(it, (x) => { x.nota = ''; })}>+ Concepto u observación</button>
                  ) : (
                    <div className="item-nota-campo">
                      <div className="item-nota-cab">
                        <span className="etiqueta">Concepto u observación (sale debajo de este ítem)</span>
                        <button type="button" className="enlace-nota quitar" onClick={() => cambiarItem(it, (x) => { delete x.nota; })}>Quitar</button>
                      </div>
                      <textarea rows={2} maxLength={600} value={it.nota} aria-label={`Concepto u observación del ítem ${i + 1}`}
                        placeholder="Ej. Concepto: servicio de decoración floral para evento corporativo, orden de compra 1234."
                        onChange={(e) => cambiarItem(it, (x) => { x.nota = e.target.value; })} />
                    </div>
                  )}
                  <div className="item-nums">
                    <div className="campo"><span className="etiqueta">Cant.</span>
                      <input type="text" inputMode="numeric" aria-label="Cantidad" value={String(it.cantidad ?? 1)} onChange={(e) => cambiarItem(it, (x) => { x.cantidad = num(e.target.value); })} /></div>
                    <div className="campo"><span className="etiqueta">Días</span>
                      <input type="text" inputMode="numeric" aria-label="Días" value={String(it.dias ?? 1)} onChange={(e) => cambiarItem(it, (x) => { x.dias = num(e.target.value) || 1; })} /></div>
                    <div className="campo"><span className="etiqueta">Valor unitario</span>
                      <InputDinero aria-label="Valor unitario" valor={it.unitario} onCambio={(v) => cambiarItem(it, (x) => { x.unitario = v; })} /></div>
                    <div className="item-total">{pesos(subtotalItem(it))}</div>
                  </div>
                </div>
              ))}
            </div>

            <div className="agregar">
              <input type="search" list="lista-catalogo" placeholder="Buscar en el catálogo…" aria-label="Buscar en el catálogo" value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  if (datos.catalogo.some((c) => c.descripcion === e.target.value)) agregarDesdeCatalogo(e.target.value);
                }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarDesdeCatalogo(); } }} />
              <button className="btn suave" type="button" onClick={() => agregarDesdeCatalogo()}>Agregar</button>
            </div>
            <datalist id="lista-catalogo">{datos.catalogo.map((c) => <option key={c.id} value={c.descripcion} label={pesos(c.precio)} />)}</datalist>

            <div className="acciones mt-10">
              <button className="btn chico" type="button" onClick={() => { cambiar((doc) => { doc.items.push({ id: uid(), descripcion: '', cantidad: 1, dias: 1, unitario: 0 }); }); enfocarUltimo('textarea'); }}>+ Ítem en blanco</button>
              <button className="btn chico" type="button" onClick={() => setPegarAbierto((x) => !x)}>Pegar lista de WhatsApp</button>
              <button className="btn chico suave" type="button" onClick={() => { mutar((dt) => { dt.calc.docId = d.id; }, true); router.push('/panel/calcular'); }}>Calcular arreglo con insumos</button>
            </div>
            {pegarAbierto && (
              <div className="pegar">
                <p className="etiqueta m-0-6">Pega la lista (un ítem por línea: cantidad, descripción y precio). Si no trae precio, lo busco en el catálogo.</p>
                <textarea autoFocus aria-label="Lista pegada" value={pegado} onChange={(e) => setPegado(e.target.value)}
                  placeholder={'2 arreglos columnas entrada 650.000\n3 centros de mesa redonda\n5 peceras 50 mil\nTransporte y montaje 1.800.000'} />
                <div className="acciones mt-8">
                  <button className="btn primario chico" type="button" onClick={convertirPegado}>Convertir en ítems</button>
                  <button className="btn chico" type="button" onClick={() => setPegarAbierto(false)}>Cancelar</button>
                </div>
              </div>
            )}
          </section>

          <section className="card">
            <h2 className="seccion">Total</h2>
            <div className="totales">
              {m.filas.map((f) => (
                <div key={f.etiqueta} className={'fila' + (f.fuerte ? ' grande' : '')}><span>{f.etiqueta}</span><span>{(f.valor < 0 ? '-' : '') + pesos(Math.abs(f.valor))}</span></div>
              ))}
              <div className="letras">{numeroALetras(m.aPagar)}</div>
            </div>
          </section>

          <section className="card">
            <h2 className="seccion">Notas para el cliente</h2>
            <Campo etiqueta={`Opcional: salen en el PDF de la ${d.tipo === 'cobro' ? 'cuenta de cobro' : 'cotización'}`} render={(id) => (
              <textarea id={id} rows={3} maxLength={1000} value={d.notas ?? ''}
                placeholder={d.tipo === 'cobro' ? 'Ej. Pago máximo a 30 días.' : 'Ej. Las flores pueden variar según la temporada, conservando colores y estilo. El precio no incluye el transporte fuera de Cartagena.'}
                onChange={(e) => cambiar((doc) => { doc.notas = e.target.value; })} />
            )} />
          </section>
        </div>

        <div className="preview-col">
          <VistaPrevia doc={d} ajustes={datos.ajustes} cliente={clienteVinculado} visible={vista === 'pdf'} />
        </div>
      </div>
    </div>
  );
}
