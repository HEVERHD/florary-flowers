'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mutar, useDatos } from '@/lib/almacen.ts';
import { num, pesos, sinTildes, uid } from '@/lib/formato.ts';
import { CATEGORIAS } from '@/lib/formula.ts';
import type { CategoriaInsumo, Insumo } from '@/lib/tipos.ts';
import { Cargando, Icono, InputDinero } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';
import { BuscadorLista, coincide } from './BuscadorLista.tsx';

const UNIDADES = ['PQ', 'DOC', 'UND', 'TALLO', 'ROLLO', 'COPA'];

/** Tipos de insumo para filtrar: "Material logístico" agrupa oasis, implementos y alquilados. */
type Grupo = 'todos' | 'flores' | 'material' | 'mano' | 'logistica';
const GRUPOS: { clave: Grupo; texto: string; incluye: (c: CategoriaInsumo) => boolean }[] = [
  { clave: 'todos', texto: 'Todos', incluye: () => true },
  { clave: 'flores', texto: 'Flores y follajes', incluye: (c) => c === 'flores' },
  { clave: 'material', texto: 'Material logístico', incluye: (c) => c === 'oasis' || c === 'implementos' || c === 'alquilados' },
  { clave: 'mano', texto: 'Mano de obra', incluye: (c) => c === 'mano' },
  { clave: 'logistica', texto: 'Transporte y personal', incluye: (c) => c === 'logistica' },
];
type Orden = 'az' | 'za' | 'precio-menor' | 'precio-mayor';
const ORDENES: [Orden, string][] = [['az', 'A–Z'], ['za', 'Z–A'], ['precio-menor', 'Precio: menor a mayor'], ['precio-mayor', 'Precio: mayor a menor']];

export function Catalogo() {
  const datos = useDatos();
  const [pestana, setPestana] = useState<'venta' | 'insumos'>('venta');
  const [filtro, setFiltro] = useState('');
  const [filtroIns, setFiltroIns] = useState('');
  const [grupo, setGrupo] = useState<Grupo>('todos');
  const [orden, setOrden] = useState<Orden>('az');
  const [recienCreado, setRecienCreado] = useState<string | null>(null);
  if (!datos) return <Cargando />;

  const pestanas = (
    <div className="segmento" role="tablist">
      {([['venta', 'Arreglos de venta'], ['insumos', 'Insumos y costos']] as const).map(([v, t]) => (
        <button key={v} type="button" role="tab" aria-selected={pestana === v} className={pestana === v ? 'activo' : ''} onClick={() => setPestana(v)}>{t}</button>
      ))}
    </div>
  );

  if (pestana === 'insumos') {
    const q = sinTildes(filtroIns).trim();
    const enGrupo = datos.insumos.filter((i) => GRUPOS.find((g) => g.clave === grupo)!.incluye(i.categoria));
    const comparar = (a: Insumo, b: Insumo) =>
      orden === 'za' ? b.nombre.localeCompare(a.nombre, 'es')
        : orden === 'precio-menor' ? a.precio - b.precio || a.nombre.localeCompare(b.nombre, 'es')
          : orden === 'precio-mayor' ? b.precio - a.precio || a.nombre.localeCompare(b.nombre, 'es')
            : a.nombre.localeCompare(b.nombre, 'es');
    // El insumo recién creado queda arriba para poder completarlo; los demás, en el orden elegido.
    const vis = enGrupo.filter((i) => !q || coincide(i.nombre, filtroIns))
      .sort((a, b) => Number(b.id === recienCreado) - Number(a.id === recienCreado) || comparar(a, b));
    const porRevisar = datos.insumos.filter((i) => i.revisar).length;
    const catNueva: CategoriaInsumo = grupo === 'material' ? 'implementos' : grupo === 'todos' ? 'flores' : grupo;
    return (
      <div>
        <div className="cabecera"><div>
          <p className="eyebrow">Catálogo</p>
          <h1 className="titulo">Insumos y costos</h1>
          <p className="subtitulo">La lista de precios del Excel: flores, oasis, implementos, alquilados, mano de obra y logística.</p>
        </div></div>
        {pestanas}
        <section className="card">
          {/* Filtro por tipo */}
          <div className="chips" role="group" aria-label="Tipo de insumo">
            {GRUPOS.map((g) => {
              const n = datos.insumos.filter((i) => g.incluye(i.categoria)).length;
              return (
                <button key={g.clave} type="button" className={'chip' + (grupo === g.clave ? ' activo' : '')} aria-pressed={grupo === g.clave}
                  onClick={() => setGrupo(g.clave)}>
                  {g.texto} <span>{n}</span>
                </button>
              );
            })}
          </div>

          {/* Buscador con lista desplegable */}
          <div className="filtros">
            <BuscadorLista etiqueta="Buscar insumo" placeholder="Buscar insumo: escribe o elige de la lista…" valor={filtroIns} onCambio={setFiltroIns}
              opciones={[...enGrupo].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
                .map((i) => ({ id: i.id, texto: i.nombre, detalle: `${CATEGORIAS.find(([k]) => k === i.categoria)?.[1] ?? i.categoria} · ${pesos(i.precio)}` }))} />
            <select className="orden" aria-label="Ordenar insumos" value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
              {ORDENES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
            <button className="btn primario chico" type="button" onClick={() => {
              const nuevoId = uid();
              mutar((dt) => { dt.insumos.unshift({ id: nuevoId, categoria: catNueva, nombre: 'Nuevo insumo', precio: 0, unidad: catNueva === 'flores' ? 'PQ' : 'UND', porPaquete: 1, revisar: false }); });
              setRecienCreado(nuevoId); setFiltroIns('');
            }}>+ Insumo</button>
          </div>
          <p className="ayuda m-0-10">{vis.length} {vis.length === 1 ? 'insumo' : 'insumos'}{q ? ` que coinciden con “${filtroIns.trim()}”` : ''}.</p>
          <p className="ayuda m-0-10">Flores: el precio es por paquete (o docena) y la calculadora lo divide entre los tallos. Cambiar un precio aquí afecta los cálculos nuevos.</p>
          <div className="ins-lista">
            {porRevisar > 0 && <p className="aviso mb-12">{porRevisar} insumos tienen datos incompletos en el Excel (⚠). Completa el precio o los tallos por paquete.</p>}
            <div className="ins-fila ins-cab"><span>Insumo</span><span>Categoría</span><span className="precio">Precio de compra</span><span>Flores: unidad / tallos</span><span /></div>
            {vis.map((i) => (
              <div className="ins-fila" key={i.id}>
                <div className="ins-nombre">
                  {i.revisar && <span className="revisar" title="Dato incompleto en el Excel">⚠</span>}
                  <input type="text" aria-label="Nombre" value={i.nombre} onChange={(e) => mutar(() => { i.nombre = e.target.value; })} />
                </div>
                <select aria-label="Categoría" value={i.categoria} onChange={(e) => mutar(() => { i.categoria = e.target.value as CategoriaInsumo; })}>
                  {CATEGORIAS.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
                </select>
                <InputDinero className="precio" aria-label="Precio de compra" valor={i.precio} onCambio={(v) => mutar(() => { i.precio = v; i.revisar = false; })} />
                {i.categoria === 'flores' ? (
                  <div className="ins-paq">
                    <select aria-label="Unidad de compra" value={i.unidad || 'PQ'} onChange={(e) => mutar(() => { i.unidad = e.target.value; })}>
                      {UNIDADES.map((u) => <option key={u} value={u}>{u}</option>)}
                    </select>
                    <input type="text" inputMode="numeric" aria-label="Tallos por paquete" title="Tallos por paquete" value={String(i.porPaquete || 1)}
                      onChange={(e) => mutar(() => { i.porPaquete = num(e.target.value) || 1; i.revisar = false; })} />
                  </div>
                ) : <span className="ayuda">—</span>}
                <button className="btn icono peligro" type="button" title="Eliminar" aria-label="Eliminar" onClick={async () => {
                  if (await confirmar({ titulo: `¿Eliminar "${i.nombre}"?`, mensaje: 'Saldrá de tu lista de insumos. Los cálculos ya guardados no cambian.', aceptar: 'Sí, eliminar', peligro: true })) mutar((dt) => { dt.insumos = dt.insumos.filter((x) => x.id !== i.id); });
                }}><Icono.borrar /></button>
              </div>
            ))}
            {vis.length === 0 && <p className="ayuda">Sin resultados.</p>}
          </div>
        </section>
      </div>
    );
  }

  const vis = datos.catalogo.filter((c) => coincide(c.descripcion + ' ' + c.categoria, filtro));
  const categorias = [...new Set(datos.catalogo.map((c) => c.categoria).filter(Boolean))];
  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Catálogo</p>
          <h1 className="titulo">Ítems y precios</h1>
          <p className="subtitulo">Lo que guardes aquí aparece al buscar en cada cotización. Cambiar un precio no altera las cotizaciones ya hechas.</p>
        </div>
        <button className="btn primario" type="button" onClick={() => { mutar((dt) => { dt.catalogo.unshift({ id: uid(), descripcion: '', precio: 0, categoria: '' }); }); setFiltro(''); }}>+ Nuevo ítem</button>
      </div>
      {pestanas}
      <section className="card">
        <div className="filtros">
          <BuscadorLista etiqueta="Buscar ítem" placeholder="Buscar arreglo o ítem: escribe o elige de la lista…" valor={filtro} onCambio={setFiltro}
            opciones={[...datos.catalogo].filter((c) => c.descripcion.trim()).sort((a, b) => a.descripcion.localeCompare(b.descripcion, 'es'))
              .map((c) => ({ id: c.id, texto: c.descripcion.split(/\r?\n/)[0].slice(0, 140), detalle: [c.categoria, pesos(c.precio)].filter(Boolean).join(' · ') }))} />
        </div>
        <p className="ayuda arreglos-ayuda">Toca el nombre, la categoría o el precio para editarlos. El nombre es el texto que sale en el PDF.</p>
        <div className="arreglos">
        {vis.map((c) => (
          <article className="arreglo" key={c.id}>
            <span className="arreglo-icono" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="5.4" r="2.4" /><circle cx="15.6" cy="8.2" r="2.4" /><circle cx="14.3" cy="12.4" r="2.4" /><circle cx="9.7" cy="12.4" r="2.4" /><circle cx="8.4" cy="8.2" r="2.4" /><circle cx="12" cy="9.2" r="1.3" fill="currentColor" /><path d="M12 14.8V22M12 19c-1.6-.2-2.9-1-3.4-2.4M12 18c1.5-.1 2.7-.9 3.2-2.1" /></svg></span>
            <div className="arreglo-cuerpo">
              <textarea className="arreglo-nombre" rows={2} aria-label="Nombre del arreglo (así sale en el PDF)" placeholder="Nombre del arreglo…"
                value={c.descripcion} onChange={(e) => mutar(() => { c.descripcion = e.target.value; })} />
              <div className="arreglo-meta">
                <label className="arreglo-categoria">
                  <span>Categoría</span>
                  <input type="text" list="cat-categorias" placeholder="Sin categoría" value={c.categoria} onChange={(e) => mutar(() => { c.categoria = e.target.value; })} />
                </label>
                {c.receta && <Link className="arreglo-receta" href={`/panel/calcular?receta=${c.id}`}>Con receta · Recalcular →</Link>}
              </div>
            </div>
            <label className="arreglo-precio">
              <span>Precio de venta</span>
              <InputDinero className="precio" aria-label="Precio de venta" valor={c.precio} onCambio={(v) => mutar(() => { c.precio = v; })} />
            </label>
            <button className="btn icono peligro arreglo-borrar" type="button" title="Eliminar" aria-label="Eliminar" onClick={async () => {
              if (await confirmar({ titulo: '¿Eliminar este ítem del catálogo?', mensaje: c.descripcion ? `“${c.descripcion}”. Las cotizaciones ya hechas no cambian.` : 'Las cotizaciones ya hechas no cambian.', aceptar: 'Sí, eliminar', peligro: true })) mutar((dt) => { dt.catalogo = dt.catalogo.filter((x) => x.id !== c.id); });
            }}><Icono.borrar /></button>
          </article>
        ))}
        </div>
        {vis.length === 0 && <p className="ayuda">Sin resultados.</p>}
        <datalist id="cat-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      </section>
    </div>
  );
}
