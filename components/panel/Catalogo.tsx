'use client';

import Link from 'next/link';
import { useState } from 'react';
import { mutar, useDatos } from '@/lib/almacen.ts';
import { num, sinTildes, uid } from '@/lib/formato.ts';
import { CATEGORIAS } from '@/lib/formula.ts';
import type { CategoriaInsumo } from '@/lib/tipos.ts';
import { Cargando, Icono, InputDinero } from './ui.tsx';
import { confirmar } from './Confirmar.tsx';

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
const LETRAS = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ'.split('');

export function Catalogo() {
  const datos = useDatos();
  const [pestana, setPestana] = useState<'venta' | 'insumos'>('venta');
  const [filtro, setFiltro] = useState('');
  const [filtroIns, setFiltroIns] = useState('');
  const [grupo, setGrupo] = useState<Grupo>('todos');
  const [letra, setLetra] = useState<string | null>(null);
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
    const inicial = (s: string) => sinTildes(s.trim()).charAt(0).toUpperCase();
    const conLetra = new Set(enGrupo.map((i) => inicial(i.nombre)));
    let vis = enGrupo.filter((i) => (!letra || inicial(i.nombre) === letra) && (!q || sinTildes(i.nombre).includes(q)));
    if (letra || q) vis = [...vis].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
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
                  onClick={() => { setGrupo(g.clave); setLetra(null); }}>
                  {g.texto} <span>{n}</span>
                </button>
              );
            })}
          </div>

          {/* Filtro por letra */}
          <div className="abecedario" role="group" aria-label="Filtrar por letra">
            <button type="button" className={'letra' + (!letra ? ' activa' : '')} aria-pressed={!letra} onClick={() => setLetra(null)}>Todas</button>
            {LETRAS.map((l) => (
              <button key={l} type="button" className={'letra' + (letra === l ? ' activa' : '')} aria-pressed={letra === l}
                disabled={!conLetra.has(l)} onClick={() => setLetra(letra === l ? null : l)}>{l}</button>
            ))}
          </div>

          {/* Buscador con lista desplegable */}
          <div className="filtros">
            <input type="search" list="lista-nombres-insumos" placeholder="Buscar insumo (escribe y elige de la lista)…" aria-label="Buscar insumo"
              value={filtroIns} onChange={(e) => setFiltroIns(e.target.value)} />
            <datalist id="lista-nombres-insumos">
              {[...enGrupo].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((i) => <option key={i.id} value={i.nombre} />)}
            </datalist>
            <button className="btn primario chico" type="button" onClick={() => {
              mutar((dt) => { dt.insumos.unshift({ id: uid(), categoria: catNueva, nombre: 'Nuevo insumo', precio: 0, unidad: catNueva === 'flores' ? 'PQ' : 'UND', porPaquete: 1, revisar: false }); });
              setFiltroIns(''); setLetra(null);
            }}>+ Insumo</button>
          </div>
          <p className="ayuda m-0-10">{vis.length} {vis.length === 1 ? 'insumo' : 'insumos'}{letra ? ` con la letra ${letra}` : ''}{q ? ` que coinciden con “${filtroIns.trim()}”` : ''}.</p>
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

  const q = sinTildes(filtro);
  const vis = datos.catalogo.filter((c) => !q || sinTildes(c.descripcion + ' ' + c.categoria).includes(q));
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
        <div className="filtros"><input type="search" placeholder="Buscar ítem…" aria-label="Buscar ítem" value={filtro} onChange={(e) => setFiltro(e.target.value)} /></div>
        <div className="cat-cab"><span>Descripción (así sale en el PDF)</span><span>Categoría</span><span className="precio">Precio</span><span /></div>
        {vis.map((c) => (
          <div className="cat-item" key={c.id}>
            <div className="cat-desc">
              <textarea rows={2} aria-label="Descripción" value={c.descripcion} onChange={(e) => mutar(() => { c.descripcion = e.target.value; })} />
              {c.receta && <Link className="receta-link" href={`/panel/calcular?receta=${c.id}`}>Ver receta y recalcular →</Link>}
            </div>
            <input type="text" list="cat-categorias" placeholder="Categoría" aria-label="Categoría" value={c.categoria} onChange={(e) => mutar(() => { c.categoria = e.target.value; })} />
            <InputDinero className="precio" aria-label="Precio" valor={c.precio} onCambio={(v) => mutar(() => { c.precio = v; })} />
            <button className="btn icono peligro" type="button" title="Eliminar" aria-label="Eliminar" onClick={async () => {
              if (await confirmar({ titulo: '¿Eliminar este ítem del catálogo?', mensaje: c.descripcion ? `“${c.descripcion}”. Las cotizaciones ya hechas no cambian.` : 'Las cotizaciones ya hechas no cambian.', aceptar: 'Sí, eliminar', peligro: true })) mutar((dt) => { dt.catalogo = dt.catalogo.filter((x) => x.id !== c.id); });
            }}><Icono.borrar /></button>
          </div>
        ))}
        {vis.length === 0 && <p className="ayuda">Sin resultados.</p>}
        <datalist id="cat-categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      </section>
    </div>
  );
}
