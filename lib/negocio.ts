import { hoyISO, num, uid } from './formato.ts';
import type { Datos, Documento, Item } from './tipos.ts';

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

export const nombreTipo = (d: Documento): string => (d.tipo === 'cobro' ? 'Cuenta de cobro' : 'Cotización');
export const nombreArchivo = (d: Documento): string =>
  `${nombreTipo(d)} N°${d.numero} ${d.cliente || ''} - Florary`.replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, ' ').trim();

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
