'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { mutar, useDatos } from '@/lib/almacen.ts';
import { fecha, fechaDiaMes, pesos, sinTildes } from '@/lib/formato.ts';
import { montos, nuevoDocumento } from '@/lib/negocio.ts';
import type { Documento } from '@/lib/tipos.ts';
import { Cargando, SelectorEstado } from './ui.tsx';

export function Inicio() {
  const datos = useDatos();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [tipo, setTipo] = useState<'todos' | Documento['tipo']>('todos');
  if (!datos) return <Cargando />;

  const docs = datos.documentos;
  const pctAnt = datos.ajustes.anticipoPct;
  const ahora = new Date();
  const cotMes = docs.filter((d) => {
    const f = fecha(d.fechaDoc);
    return d.tipo === 'cotizacion' && f && f.getMonth() === ahora.getMonth() && f.getFullYear() === ahora.getFullYear();
  }).length;
  const aprobadas = docs.filter((d) => d.tipo === 'cotizacion' && (d.estado === 'aprobada' || d.estado === 'pagada')).length;
  const porCobrar = docs.filter((d) => d.tipo === 'cobro' && d.estado !== 'pagada').reduce((s, d) => s + montos(d, pctAnt).aPagar, 0);

  const q = sinTildes(texto);
  const visibles = docs.filter((d) => (tipo === 'todos' || d.tipo === tipo) && (!q || sinTildes(`${d.numero} ${d.cliente} ${d.evento} ${d.lugar}`).includes(q)));
  const abrir = (id: string) => router.push(`/panel/doc?id=${encodeURIComponent(id)}`);
  const crear = () => {
    let id = '';
    mutar((dt) => { id = nuevoDocumento(dt).id; }, true);
    abrir(id);
  };

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">Panel</p>
          <h1 className="titulo">Hola, {datos.ajustes.negocio.nombre || 'Florary'}</h1>
          <p className="subtitulo">Cotiza, ajusta precios y descarga el PDF listo para enviar a tu cliente.</p>
        </div>
        <button className="btn primario" onClick={crear}>+ Nueva cotización</button>
      </div>

      <div className="stats">
        <div className="stat"><div className="v">{cotMes}</div><div className="k">Cotizaciones este mes</div></div>
        <div className="stat"><div className="v">{aprobadas}</div><div className="k">Aprobadas</div></div>
        <div className="stat"><div className="v">{pesos(porCobrar)}</div><div className="k">Por cobrar</div></div>
      </div>

      <div className="filtros">
        <input type="search" placeholder="Buscar por cliente, evento, lugar o número…" aria-label="Buscar" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <select aria-label="Tipo" value={tipo} onChange={(e) => setTipo(e.target.value as typeof tipo)}>
          <option value="todos">Todos</option>
          <option value="cotizacion">Cotizaciones</option>
          <option value="cobro">Cuentas de cobro</option>
        </select>
      </div>

      <div className="lista">
        {visibles.length === 0 ? (
          <div className="vacio">
            <img src="/assets/logo-verde.png" alt="" />
            <p>{docs.length ? 'No hay documentos con ese filtro.' : 'Aún no tienes cotizaciones. Crea la primera.'}</p>
          </div>
        ) : visibles.map((d) => (
          <div key={d.id} className="doc-item" role="link" tabIndex={0} onClick={() => abrir(d.id)} onKeyDown={(e) => { if (e.key === 'Enter') abrir(d.id); }}>
            <div className="doc-num">{d.numero}</div>
            <div className="doc-info">
              <div className="cliente"><span className={'badge ' + d.tipo}>{d.tipo === 'cobro' ? 'Cobro' : 'Cotización'}</span>{d.cliente || 'Sin cliente'}</div>
              <div className="meta">{[d.evento, fechaDiaMes(d.fechaEvento), d.lugar].filter(Boolean).join(' · ') || 'Sin datos del evento'}</div>
            </div>
            <div className="doc-total">{pesos(montos(d, pctAnt).aPagar)}</div>
            <div className="estado-wrap"><SelectorEstado doc={d} /></div>
          </div>
        ))}
      </div>
    </div>
  );
}
