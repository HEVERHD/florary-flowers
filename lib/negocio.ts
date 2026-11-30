import { hoyISO, num, uid } from './formato.ts';
import type { Ajustes, Datos, Documento, Item } from './tipos.ts';

export const subtotalItem = (it: Item): number => num(it.cantidad) * Math.max(1, num(it.dias) || 1) * num(it.unitario);
export const totalDoc = (d: Documento): number => d.items.reduce((s, it) => s + subtotalItem(it), 0);

export interface Montos {
  total: number;
  pct: number;
  aPagar: number;
  filas: { etiqueta: string; valor: number; fuerte?: boolean }[];
}

export function montos(d: Documento, anticipoPct: number): Montos {
  const total = totalDoc(d);
  const pct = num(anticipoPct) || 50;
  const anticipo = Math.round((total * pct) / 100);
  if (d.tipo === 'cobro' && d.cobro === 'anticipo') {
    return { total, pct, aPagar: anticipo, filas: [{ etiqueta: 'Valor total del servicio', valor: total }, { etiqueta: `Anticipo (${pct} %) a pagar`, valor: anticipo, fuerte: true }] };
  }
  if (d.tipo === 'cobro' && d.cobro === 'saldo') {
    return {
      total, pct, aPagar: total - anticipo,
      filas: [{ etiqueta: 'Valor total del servicio', valor: total }, { etiqueta: `Anticipo recibido (${pct} %)`, valor: -anticipo }, { etiqueta: 'Saldo a pagar', valor: total - anticipo, fuerte: true }],
    };
  }
  return { total, pct, aPagar: total, filas: [{ etiqueta: 'Total a pagar', valor: total, fuerte: true }] };
}

export const nombreTipo = (d: Pick<Documento, 'tipo'>): string => (d.tipo === 'cobro' ? 'Cuenta de cobro' : 'Cotización');

type Prefijos = Partial<Pick<Ajustes, 'prefijoCotizacion' | 'prefijoCobro'>>;

/** Consecutivo visible: FFE-2026-0012 (cotización) o FFC-2026-0001 (cuenta de cobro). Prefijos editables en Ajustes. */
export function codigoDoc(d: Pick<Documento, 'tipo' | 'numero'> & Partial<Pick<Documento, 'fechaDoc' | 'creado'>>, a?: Prefijos): string {
  const prefijo = (d.tipo === 'cobro' ? a?.prefijoCobro || 'FFC' : a?.prefijoCotizacion || 'FFE').toUpperCase();
  const anio = /^\d{4}/.test(d.fechaDoc ?? '') ? (d.fechaDoc as string).slice(0, 4) : String(new Date(d.creado || Date.now()).getFullYear());
  return `${prefijo}-${anio}-${String(num(d.numero)).padStart(4, '0')}`;
}

/** Consecutivo de la cotización de origen de una cuenta de cobro. */
export const codigoOrigen = (d: Documento, a?: Prefijos): string | null =>
  d.origenNumero ? codigoDoc({ tipo: 'cotizacion', numero: d.origenNumero, fechaDoc: d.fechaDoc, creado: d.creado }, a) : null;

export const nombreArchivo = (d: Documento, a?: Prefijos): string =>
  `${codigoDoc(d, a)} ${nombreTipo(d)} ${d.cliente || ''} - Florary`.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();

export function nuevoDocumento(datos: Datos): Documento {
  const a = datos.ajustes;
  const d: Documento = {
    id: uid(), tipo: 'cotizacion', numero: a.siguienteNumero, estado: 'borrador',
    fechaDoc: hoyISO(), cliente: '', fechaSolicitud: hoyISO(), evento: '', fechaEvento: '', lugar: '',
    cobro: 'total', origenNumero: null, items: [], creado: Date.now(), actualizado: Date.now(),
  };
  a.siguienteNumero = num(a.siguienteNumero) + 1;
  datos.documentos.unshift(d);
  return d;
}

export function duplicar(datos: Datos, d: Documento): Documento {
  const a = datos.ajustes;
  const copia: Documento = structuredClone(d);
  copia.id = uid();
  copia.estado = 'borrador';
  copia.fechaDoc = hoyISO();
  copia.creado = copia.actualizado = Date.now();
  copia.items.forEach((it) => { it.id = uid(); });
  if (copia.tipo === 'cobro') { copia.numero = a.siguienteCobro; a.siguienteCobro = num(a.siguienteCobro) + 1; }
  else { copia.numero = a.siguienteNumero; a.siguienteNumero = num(a.siguienteNumero) + 1; }
  datos.documentos.unshift(copia);
  return copia;
}

export function crearCobro(datos: Datos, d: Documento): Documento {
  const a = datos.ajustes;
  const c: Documento = {
    ...structuredClone(d),
    id: uid(), tipo: 'cobro', numero: a.siguienteCobro, estado: 'borrador', fechaDoc: hoyISO(),
    cobro: 'anticipo', origenNumero: d.numero, creado: Date.now(), actualizado: Date.now(),
  };
  c.items.forEach((it) => { it.id = uid(); });
  a.siguienteCobro = num(a.siguienteCobro) + 1;
  datos.documentos.unshift(c);
  return c;
}
