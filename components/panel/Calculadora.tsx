'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { calcVacio } from '@/lib/datosIniciales.ts';
import { avisar, mutar, useDatos } from '@/lib/almacen.ts';
import { dec, pesos, sinTildes, uid } from '@/lib/formato.ts';
import { CATEGORIAS, calcularPrecio, costoComponente, nombreCategoria, precioUnidad } from '@/lib/formula.ts';
import { codigoDoc, nuevoDocumento } from '@/lib/negocio.ts';
import type { Componente, Datos, ModoCalculo, Recargos } from '@/lib/tipos.ts';

const RECARGOS_ON: Recargos = { flete: true, comision: true, montaje: true, retencion: true };
import { CampoLugar } from './CampoLugar.tsx';
import { Campo, Cargando, Icono } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';

const fmtDec = (n: number) => n.toLocaleString('es-CO', { maximumFractionDigits: 1 });

export function Calculadora() {
  const datos = useDatos();
  const params = useSearchParams();
  const router = useRouter();
  const [busqueda, setBusqueda] = useState('');
  const [destino, setDestino] = useState<string | null>(null);
  const compsRef = useRef<HTMLDivElement>(null);

  // /panel/calcular?receta=<id>: carga la receta guardada de un ítem del catálogo
  const recetaId = params.get('receta');
  useEffect(() => {
    if (!datos || !recetaId) return;
    const it = datos.catalogo.find((x) => x.id === recetaId);
    if (it?.receta) {
      const rc = structuredClone(it.receta);
      mutar((dt) => {
        dt.calc = { ...calcVacio(rc.modo), ...rc, catalogoId: it.id, docId: null, componentes: rc.componentes.map((x) => ({ id: uid(), ...x })) };
      }, true);
    }
    router.replace('/panel/calcular');
  }, [datos, recetaId, router]);

  if (!datos) return <Cargando />;
  const c = datos.calc;
  const f = datos.ajustes.formula;
  const esLog = c.modo === 'logistica';
  const r = calcularPrecio(c, datos.insumos, f);
  const insumo = (cp: Componente) => datos.insumos.find((i) => i.id === cp.insumoId) ?? null;
  const docDestino = c.docId ? datos.documentos.find((x) => x.id === c.docId) : undefined;
  const enCatalogo = datos.catalogo.find((x) => x.id === c.catalogoId);
  const cotizaciones = datos.documentos.filter((x) => x.tipo === 'cotizacion');
  const destinoActual = destino ?? docDestino?.id ?? cotizaciones[0]?.id ?? '';
  const cantidad = Math.max(1, Math.round(dec(c.cantidad)) || 1);
  const disponibles = datos.insumos.filter((i) => (esLog ? i.categoria === 'logistica' : i.categoria !== 'logistica'));
  const descCot = () => c.descripcion.trim() || c.nombre.trim() || (esLog ? 'Transporte, logística, montaje y desmontaje' : 'Arreglo floral');
  const cambiarCalc = (fn: (dt: Datos) => void) => mutar(fn);

  const agregar = (valor = busqueda) => {
    const t = valor.trim();
    if (!t) return;
    const ins = disponibles.find((i) => i.nombre === t) ?? disponibles.find((i) => sinTildes(i.nombre).includes(sinTildes(t)));
    if (!ins) { avisar('No encontré ese insumo. Créalo en Catálogo → Insumos.'); return; }
    let id = c.componentes.find((x) => x.insumoId === ins.id)?.id;
    if (id) avisar('Ya estaba en la lista: ajusta la cantidad.');
    else { id = uid(); const nuevo = { id, insumoId: ins.id, nombre: ins.nombre, cantidad: '1' }; mutar((dt) => { dt.calc.componentes.push(nuevo); }); }
    setBusqueda('');
    requestAnimationFrame(() => {
      const inp = compsRef.current?.querySelector<HTMLInputElement>(`[data-id="${id}"] input`);
      if (inp) { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); inp.focus(); inp.select(); }
    });
  };

  const agregarACotizacion = () => {
    if (!c.componentes.length) { avisar('Agrega insumos primero.'); return; }
    let docId = '';
    let codigo = '';
    mutar((dt) => {
      const doc = dt.documentos.find((x) => x.id === destinoActual) ?? nuevoDocumento(dt);
      doc.items.push({ id: uid(), descripcion: descCot(), cantidad, dias: 1, unitario: r.precio });
      doc.actualizado = Date.now();
      dt.calc.docId = null;
      docId = doc.id; codigo = codigoDoc(doc, dt.ajustes);
    }, true);
    router.push(`/panel/doc?id=${docId}`);
    avisar(`Agregado a la cotización ${codigo}.`);
  };

  const guardarEnCatalogo = () => {
    if (!c.componentes.length) { avisar('Agrega insumos primero.'); return; }
    const receta = { modo: c.modo, nombre: c.nombre, descripcion: c.descripcion, cantidad: c.cantidad,
      ...(c.recargos ? { recargos: { ...c.recargos } } : {}),
      componentes: c.componentes.map(({ insumoId, nombre, cantidad: cant }) => ({ insumoId, nombre, cantidad: cant })) };
    mutar((dt) => {
      const existente = dt.catalogo.find((x) => x.id === dt.calc.catalogoId);
      if (existente) Object.assign(existente, { descripcion: descCot(), precio: r.precio, receta });
      else {
        const it = { id: uid(), descripcion: descCot(), precio: r.precio, categoria: esLog ? 'Logística' : 'Arreglos calculados', receta };
        dt.catalogo.unshift(it); dt.calc.catalogoId = it.id;
      }
    }, true);
    avisar(enCatalogo ? 'Precio actualizado en el catálogo.' : 'Guardado en el catálogo con su receta.');
  };

  const nuevoCalculo = async () => {
    if (c.componentes.length && !(await confirmar({ titulo: '¿Empezar un cálculo nuevo?', mensaje: 'Se borrará el cálculo que tienes en pantalla.', aceptar: 'Sí, empezar' }))) return;
    mutar((dt) => { dt.calc = calcVacio(c.modo); }, true);
  };

  // Interruptores de recargos: sin valor guardado, todos encendidos.
  const recargoOn = (k: keyof Recargos) => c.recargos?.[k] !== false;
  const alternarRecargo = (k: keyof Recargos) => mutar((dt) => {
    dt.calc.recargos = { ...RECARGOS_ON, ...dt.calc.recargos, [k]: !(dt.calc.recargos?.[k] !== false) };
  });

  const filas: [string, number, string?, (keyof Recargos)?][] = [];
  if (r.modo === 'logistica') filas.push(['Total logística (sin recargos)', r.costo, 'r-sub']);
  else {
    for (const [k, t] of CATEGORIAS) if (r.sum[k]) filas.push([t, r.sum[k]]);
    if (r.floresAjuste) filas.push([`Ajuste flores (${f.ajusteFlores} %)`, r.floresAjuste]);
    filas.push(['Costo de realización', r.costo, 'r-sub'], [`Ganancia (${f.ganancia} %, sin alquilados)`, r.ganancia]);
    if (r.dupAlq) filas.push(['Alquilados otra vez (igual que el Excel)', r.dupAlq, 'r-dup']);
    filas.push(['Costo + ganancia', r.cg, 'r-sub'], [`Flete (${f.flete} %)`, r.flete, undefined, 'flete'], [`Comisión (${f.comision} %)`, r.comision, undefined, 'comision'], [`Montaje (${f.montaje} %)`, r.montaje, undefined, 'montaje'], [`Retención / ICA (${f.retencion} %)`, r.ret, undefined, 'retencion']);
    if (r.dupCom) filas.push(['Comisión otra vez (igual que el Excel)', r.dupCom, 'r-dup']);
    filas.push(['Precio exacto', r.exacto, 'r-sub']);
  }

  const grupos = CATEGORIAS
    .map(([k, t]) => [t, c.componentes.filter((cp) => insumo(cp)?.categoria === k)] as const)
    .filter(([, l]) => l.length);
  const huerfanos = c.componentes.filter((cp) => !insumo(cp));

  // Función (no componente): así React no vuelve a montar la fila en cada tecla y el input conserva el foco.
  const filaComp = (cp: Componente) => {
    const ins = insumo(cp);
    const esFlor = ins?.categoria === 'flores';
    const paquete = ins?.unidad === 'DOC' ? 'docena' : 'paquete';
    const info = !ins ? 'Ya no está en la lista de insumos (cuenta como $0)'
      : esFlor && ins.porPaquete > 1 ? `${pesos(ins.precio)} el ${paquete} de ${ins.porPaquete} · ${pesos(precioUnidad(ins))} c/u`
      : `${pesos(ins.precio)} c/u`;
    return (
      <div className="comp" data-id={cp.id} key={cp.id}>
        <div className="comp-info">
          <div className="comp-nombre">
            {ins?.revisar && <span className="revisar" title="Dato incompleto en el Excel: revisa precio o tallos por paquete">⚠ </span>}
            {ins?.nombre ?? cp.nombre}
          </div>
          <div className="comp-precio">{info}</div>
        </div>
        <div className="comp-cant">
          <input type="text" inputMode="decimal" aria-label={`Cantidad de ${cp.nombre}`} value={cp.cantidad}
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => cambiarCalc(() => { cp.cantidad = e.target.value; })} />
          <span className="comp-unidad">{esFlor ? 'tallos' : 'und.'}</span>
          <span className="comp-eq">{esFlor && ins && ins.porPaquete > 1 ? `≈ ${fmtDec(dec(cp.cantidad) / ins.porPaquete)} ${paquete === 'docena' ? 'doc.' : 'pq.'}` : ''}</span>
        </div>
        <div className="comp-sub">{pesos(costoComponente(cp, datos.insumos))}</div>
        <button className="btn icono" type="button" title="Quitar" aria-label="Quitar" onClick={() => cambiarCalc((dt) => { dt.calc.componentes = dt.calc.componentes.filter((x) => x.id !== cp.id); })}><Icono.borrar /></button>
      </div>
    );
  };

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Calculadora</p>
          <h1 className="titulo">{esLog ? 'Logística del evento' : 'Calcular arreglo'}</h1>
          <p className="subtitulo">{esLog ? 'Suma staff, transporte y comidas para la línea de logística de la cotización.' : 'Elige los insumos y la app aplica la fórmula del Excel hasta el precio de venta.'}</p>
        </div>
        <div className="acciones"><button className="btn" type="button" onClick={nuevoCalculo}>Nuevo cálculo</button></div>
      </div>

      <div className="segmento" role="tablist">
        {([['arreglo', 'Arreglo'], ['logistica', 'Logística del evento']] as [ModoCalculo, string][]).map(([v, t]) => (
          <button key={v} type="button" role="tab" aria-selected={c.modo === v} className={c.modo === v ? 'activo' : ''}
            onClick={() => mutar((dt) => { dt.calc.modo = v; }, true)}>{t}</button>
        ))}
      </div>

      {docDestino && (
        <p className="aviso mb-16">Calculando para la cotización {codigoDoc(docDestino, datos.ajustes)}{docDestino.cliente ? ' · ' + docDestino.cliente : ''}.{' '}
          <Link href={`/panel/doc?id=${docDestino.id}`}>Volver a la cotización</Link></p>
      )}
      {enCatalogo && <p className="aviso mb-16">Editando la receta de “{enCatalogo.descripcion.slice(0, 60)}”. “Actualizar en catálogo” cambia su precio.</p>}

      <div className="calc">
        <div className="calc-form">
          <section className="card">
            <h2 className="seccion">{esLog ? 'Concepto' : 'El arreglo'}</h2>
            <div className="grid dos">
              <Campo etiqueta={esLog ? 'Nombre interno' : 'Nombre del arreglo'} render={(id) => (
                <input id={id} type="text" value={c.nombre} placeholder={esLog ? 'Logística boda 120 personas' : 'Centro de mesa redondo'} onChange={(e) => cambiarCalc((dt) => { dt.calc.nombre = e.target.value; })} />
              )} />
              <Campo etiqueta={esLog ? 'Cantidad' : 'Cantidad de arreglos'} render={(id) => (
                <input id={id} type="text" inputMode="numeric" value={c.cantidad} onChange={(e) => cambiarCalc((dt) => { dt.calc.cantidad = e.target.value; })} />
              )} />
              {esLog && (
                <Campo etiqueta="Lugar del evento (para ver la distancia y elegir el camión)" completo render={(id) => (
                  <CampoLugar id={id} distancia valor={c.lugar ?? docDestino?.lugar ?? ''} placeholder="Hotel, salón o dirección del evento"
                    onCambio={(t) => cambiarCalc((dt) => { dt.calc.lugar = t; })} />
                )} />
              )}
              <Campo etiqueta="Texto para la cotización (opcional)" completo render={(id) => (
                <textarea id={id} rows={2} value={c.descripcion} onChange={(e) => cambiarCalc((dt) => { dt.calc.descripcion = e.target.value; })}
                  placeholder={esLog ? 'Transporte, logística, montaje y desmontaje' : 'Arreglos para centros de mesa redonda en flores y tonos surtidos'} />
              )} />
            </div>
          </section>

          <section className="card">
            <h2 className="seccion">{esLog ? 'Gastos' : 'Insumos por arreglo'}</h2>
            <div className="agregar m-0-14">
              <input type="search" list="lista-insumos" aria-label="Buscar insumo" value={busqueda}
                placeholder={esLog ? 'Staff, camión, almuerzos…' : 'Rosa roja, oasis bloque, velas…'}
                onChange={(e) => { setBusqueda(e.target.value); if (disponibles.some((i) => i.nombre === e.target.value)) agregar(e.target.value); }}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregar(); } }} />
              <button className="btn suave" type="button" onClick={() => agregar()}>Agregar</button>
            </div>
            <datalist id="lista-insumos">
              {disponibles.map((i) => <option key={i.id} value={i.nombre} label={`${nombreCategoria(i.categoria)} · ${pesos(i.precio)}`} />)}
            </datalist>
            <div className="comps" ref={compsRef}>
              {c.componentes.length === 0 && <p className="ayuda">{esLog ? 'Agrega staff, camión, comidas, ARL…' : 'Busca flores, oasis, implementos y la mano de obra del arreglo.'}</p>}
              {grupos.map(([t, lista]) => (
                <div className="comp-grupo" key={t}>
                  <div className="comp-titulo">{t}</div>
                  {lista.map(filaComp)}
                </div>
              ))}
              {huerfanos.length > 0 && (
                <div className="comp-grupo"><div className="comp-titulo">Insumos eliminados</div>{huerfanos.map(filaComp)}</div>
              )}
            </div>
          </section>
        </div>

        <div className="calc-resumen">
          <section className="card">
            <h2 className="seccion">Precio</h2>
            <div className="resumen">
              {filas.map(([t, v, cls, rec]) => rec ? (
                <div key={t} className={'r-fila r-recargo' + (recargoOn(rec) ? '' : ' apagado')}>
                  <label>
                    <button type="button" role="switch" aria-checked={recargoOn(rec)} className="interruptor" onClick={() => alternarRecargo(rec)}
                      aria-label={`${recargoOn(rec) ? 'Quitar' : 'Incluir'} ${t.replace(/ \(.*$/, '').toLowerCase()}`}><span /></button>
                    <span>{t}</span>
                  </label>
                  <span>{recargoOn(rec) ? pesos(v) : 'No aplica'}</span>
                </div>
              ) : <div key={t} className={'r-fila ' + (cls ?? '')}><span>{t}</span><span>{pesos(v)}</span></div>)}
              <div className="r-precio">
                <div className="r-etq">{esLog ? 'Valor para la cotización' : 'Precio de venta por arreglo'}</div>
                <div className="r-valor">{pesos(r.precio)}</div>
                {cantidad > 1 && <div className="r-etq">× {cantidad} arreglos = {pesos(r.precio * cantidad)}</div>}
              </div>
              {r.modo === 'arreglo' && c.componentes.length > 0 && <p className="ayuda">Ganancia estimada por arreglo: {pesos(r.gananciaEst)} (misma fórmula del Excel).</p>}
              {r.modo === 'arreglo' && (r.dupAlq > 0 || r.dupCom > 0) && <p className="ayuda">Las líneas marcadas “otra vez” replican el Excel. Se pueden quitar en Ajustes → Fórmula.</p>}
            </div>
            <div className="calc-acciones">
              <label className="etiqueta" htmlFor="destino">Agregar a</label>
              <select id="destino" value={destinoActual} onChange={(e) => setDestino(e.target.value)}>
                <option value="">+ Nueva cotización</option>
                {cotizaciones.map((x) => <option key={x.id} value={x.id}>{codigoDoc(x, datos.ajustes)} · {x.cliente || 'sin cliente'}</option>)}
              </select>
              <button className="btn primario" type="button" onClick={agregarACotizacion}>Agregar a la cotización</button>
              <button className="btn" type="button" onClick={guardarEnCatalogo}>{enCatalogo ? 'Actualizar en catálogo' : 'Guardar en catálogo'}</button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
