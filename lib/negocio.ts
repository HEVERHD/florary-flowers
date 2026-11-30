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

/** Nombre sugerido al guardar el PDF: "Cuenta de cobro FFC-2026-0003 - Camila y Juan". */
export const nombreArchivo = (d: Documento, a?: Prefijos): string =>
  `${nombreTipo(d)} ${codigoDoc(d, a)}${d.cliente?.trim() ? ` - ${d.cliente.trim()}` : ''}`
    .replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();

/**
 * Toma el siguiente consecutivo de un tipo. Nunca repite uno existente: usa el mayor entre el
 * contador de Ajustes y (último número usado + 1), por si el contador quedó atrás.
 */
export function proximoConsecutivo(datos: Datos, tipo: Documento['tipo']): number {
  const a = datos.ajustes;
  const maximo = datos.documentos.filter((x) => x.tipo === tipo).reduce((m, x) => Math.max(m, num(x.numero)), 0);
  const contador = num(tipo === 'cobro' ? a.siguienteCobro : a.siguienteNumero) || 1;
  return Math.max(contador, maximo + 1);
}

export function tomarConsecutivo(datos: Datos, tipo: Documento['tipo']): number {
  const a = datos.ajustes;
  const n = proximoConsecutivo(datos, tipo);
  if (tipo === 'cobro') a.siguienteCobro = n + 1;
  else a.siguienteNumero = n + 1;
  return n;
}

export function nuevoDocumento(datos: Datos, tipo: Documento['tipo'] = 'cotizacion'): Documento {
  const d: Documento = {
    id: uid(), tipo, numero: tomarConsecutivo(datos, tipo), estado: 'borrador',
    fechaDoc: hoyISO(), cliente: '', fechaSolicitud: hoyISO(), evento: '', fechaEvento: '', lugar: '',
    cobro: tipo === 'cobro' ? 'anticipo' : 'total', origenNumero: null, items: [], creado: Date.now(), actualizado: Date.now(),
  };
  datos.documentos.unshift(d);
  return d;
}

export function duplicar(datos: Datos, d: Documento): Documento {
  const copia: Documento = structuredClone(d);
  copia.id = uid();
  copia.estado = 'borrador';
  copia.fechaDoc = hoyISO();
  copia.creado = copia.actualizado = Date.now();
  copia.items.forEach((it) => { it.id = uid(); });
  copia.numero = tomarConsecutivo(datos, copia.tipo);
  datos.documentos.unshift(copia);
  return copia;
}

export function crearCobro(datos: Datos, d: Documento): Documento {
  const c: Documento = {
    ...structuredClone(d),
    id: uid(), tipo: 'cobro', numero: tomarConsecutivo(datos, 'cobro'), estado: 'borrador', fechaDoc: hoyISO(),
    cobro: 'anticipo', origenNumero: d.numero, creado: Date.now(), actualizado: Date.now(),
  };
  c.items.forEach((it) => { it.id = uid(); });
  datos.documentos.unshift(c);
  return c;
}
