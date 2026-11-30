'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { mutar, useDatos } from '@/lib/almacen.ts';
import { fechaCorta, fechaDiaMes, pesos, sinTildes } from '@/lib/formato.ts';
import { codigoDoc, codigoOrigen, montos, nuevoDocumento } from '@/lib/negocio.ts';
import type { Documento, EstadoDoc } from '@/lib/tipos.ts';
import { Cargando, Icono, SelectorEstado } from './ui.tsx';

const FILTROS: { clave: EstadoDoc | 'todos'; texto: string }[] = [
  { clave: 'todos', texto: 'Todos' }, { clave: 'borrador', texto: 'Borrador' }, { clave: 'enviada', texto: 'Enviada' },
  { clave: 'aprobada', texto: 'Aprobada' }, { clave: 'pagada', texto: 'Pagada' },
];

const TEXTOS = {
  cotizacion: {
    eyebrow: 'Cotizaciones', titulo: 'Todas tus cotizaciones', nuevo: 'Nueva cotización', singular: 'cotización', plural: 'cotizaciones',
    sub: 'Cada cotización guarda su consecutivo, su cliente y sus ítems.',
    buscar: 'Buscar por número (FFE-2026-0012), cliente, boda o lugar',
  },
  cobro: {
    eyebrow: 'Cuentas de cobro', titulo: 'Tus cuentas de cobro', nuevo: 'Nueva cuenta de cobro', singular: 'cuenta de cobro', plural: 'cuentas de cobro',
    sub: 'Los cobros de anticipo, saldo o valor total, con su cotización de referencia.',
    buscar: 'Buscar por número (FFC-2026-0003), cotización, cliente o boda',
  },
} as const;

/** Lista de cotizaciones o de cuentas de cobro, con buscador y filtro por estado. */
export function ListaDocumentos({ tipo }: { tipo: Documento['tipo'] }) {
  const datos = useDatos();
  const router = useRouter();
  const [texto, setTexto] = useState('');
  const [estado, setEstado] = useState<EstadoDoc | 'todos'>('todos');
  useEffect(() => {
    const e = new URLSearchParams(window.location.search).get('estado');
    if (e && FILTROS.some((f) => f.clave === e)) setEstado(e as EstadoDoc);
  }, []);
  if (!datos) return <Cargando />;

  const t = TEXTOS[tipo];
  const a = datos.ajustes;
  const delTipo = datos.documentos.filter((d) => d.tipo === tipo);
  const q = sinTildes(texto).trim();
  const textoBusqueda = (d: Documento) => sinTildes([codigoDoc(d, a), d.numero, codigoOrigen(d, a) ?? '', d.cliente, d.evento, d.lugar].join(' '));
  const visibles = delTipo
    .filter((d) => (estado === 'todos' || d.estado === estado) && (!q || q.split(/\s+/).every((p) => textoBusqueda(d).includes(p))))
    .sort((x, y) => y.numero - x.numero);

  const abrir = (id: string) => router.push(`/panel/doc?id=${encodeURIComponent(id)}`);
  const crear = () => {
    let id = '';
    mutar((dt) => { id = nuevoDocumento(dt, tipo).id; }, true);
    abrir(id);
  };

  return (
    <div>
      <div className="cabecera">
        <div>
          <p className="eyebrow">{t.eyebrow}</p>
          <h1 className="titulo">{t.titulo}</h1>
          <p className="subtitulo">{t.sub}</p>
        </div>
        <button className="btn primario" type="button" onClick={crear}><Icono.mas /> {t.nuevo}</button>
      </div>

      <div className="lista-filtros">
        <label className="buscador">
          <Icono.buscar />
          <input type="search" placeholder={t.buscar} aria-label="Buscar" value={texto} onChange={(e) => setTexto(e.target.value)} />
        </label>
        <div className="chips" role="group" aria-label="Filtrar por estado">
          {FILTROS.map((f) => (
            <button key={f.clave} type="button" className={'chip' + (estado === f.clave ? ' activo' : '')} aria-pressed={estado === f.clave} onClick={() => setEstado(f.clave)}>
              {f.texto}
            </button>
          ))}
        </div>
      </div>

      <div className="tabla-docs">
        <div className="tabla-cuenta">{visibles.length} {visibles.length === 1 ? t.singular : t.plural}</div>
        {visibles.length === 0 ? (
          <div className="vacio sin-borde">
            <p>{delTipo.length ? 'No hay documentos con ese filtro.' : tipo === 'cobro' ? 'Aún no tienes cuentas de cobro. Créalas desde una cotización (Más… → Crear cuenta de cobro) o aquí.' : 'Aún no tienes cotizaciones. Crea la primera.'}</p>
          </div>
        ) : (
          <table>
            <thead>
              <tr><th>Número</th><th>Cliente</th><th>Fecha</th><th className="num">Total</th><th>Estado</th><th aria-label="Abrir" /></tr>
            </thead>
            <tbody>
              {visibles.map((d) => {
                const origen = codigoOrigen(d, a);
                return (
                  <tr key={d.id} onClick={() => abrir(d.id)}>
                    <td className="t-num"><code>{codigoDoc(d, a)}</code>{origen && <small>Ref. {origen}</small>}</td>
                    <td className="t-cliente">
                      <strong>{d.cliente || 'Sin cliente'}</strong>
                      <small>{[d.evento, fechaDiaMes(d.fechaEvento), d.lugar].filter(Boolean).join(' · ')}</small>
                    </td>
                    <td className="t-fecha">{fechaCorta(d.fechaDoc)}</td>
                    <td className="num t-total">{pesos(montos(d, a.anticipoPct).aPagar)}</td>
                    <td className="t-estado" onClick={(e) => e.stopPropagation()}><SelectorEstado doc={d} /></td>
                    <td className="t-abrir">
                      <button type="button" className="btn icono" aria-label={`Abrir ${codigoDoc(d, a)}`} onClick={(e) => { e.stopPropagation(); abrir(d.id); }}><Icono.flecha /></button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
