import { dec, num, pct } from './formato.ts';
import type { CategoriaInsumo, Calculo, Componente, Formula, Insumo } from './tipos.ts';

export const CATEGORIAS: [CategoriaInsumo, string][] = [
  ['mano', 'Mano de obra'],
  ['oasis', 'Oasis'],
  ['implementos', 'Implementos'],
  ['alquilados', 'Alquilados'],
  ['flores', 'Flores y follajes'],
  ['logistica', 'Logística del evento'],
];
export const nombreCategoria = (k: string): string => (CATEGORIAS.find((x) => x[0] === k) ?? [k, 'Otros'])[1];

export const precioUnidad = (ins: Insumo): number => (ins.categoria === 'flores' ? ins.precio / (ins.porPaquete || 1) : ins.precio);

export function costoComponente(cp: Pick<Componente, 'insumoId' | 'cantidad'>, insumos: Insumo[]): number {
  const ins = insumos.find((i) => i.id === cp.insumoId);
  return ins ? precioUnidad(ins) * dec(cp.cantidad) : 0;
}

export type Sumas = Record<CategoriaInsumo, number>;

export interface ResultadoArreglo {
  modo: 'arreglo';
  sum: Sumas;
  floresAjuste: number;
  costo: number;
  ganancia: number;
  dupAlq: number;
  cg: number;
  flete: number;
  comision: number;
  montaje: number;
  p1: number;
  ret: number;
  dupCom: number;
  exacto: number;
  precio: number;
  gananciaEst: number;
}
export interface ResultadoLogistica {
  modo: 'logistica';
  sum: Sumas;
  costo: number;
  exacto: number;
  precio: number;
}

/**
 * Replica el "SIMULADOR DE ARREGLOS" de LISTADO DE PRECIOS NUEVO 2026.xlsx (hoja ARREGLOS):
 *   G249 costo = mano + oasis + implementos + alquilados + flores × (1 + ajuste)
 *   G251 ganancia = (costo − alquilados) × 150 %
 *   G253 = G249 + G251 + alquilados                 ← alquilados dos veces (opcional)
 *   flete 5 %, comisión 10 %, montaje 20 % sobre G253; G263 = G253 + flete + comisión + montaje
 *   retención 8 % sobre G263; G265 = G263 + retención + comisión ← comisión dos veces (opcional)
 *   G267 ganancia = (G265 − comisión − retención − flete − G249) + flores ajustadas × ajuste
 */
export function calcularPrecio(
  calc: Pick<Calculo, 'modo' | 'componentes' | 'recargos'>,
  insumos: Insumo[],
  f: Formula,
): ResultadoArreglo | ResultadoLogistica {
  const sum: Sumas = { mano: 0, oasis: 0, implementos: 0, alquilados: 0, flores: 0, logistica: 0 };
  for (const cp of calc.componentes) {
    const ins = insumos.find((i) => i.id === cp.insumoId);
    if (ins && ins.categoria in sum) sum[ins.categoria] += costoComponente(cp, insumos);
  }
  const redondear = (x: number): number => {
    const r = num(f.redondeo);
    return r ? Math.ceil(Math.round(x) / r) * r : Math.round(x);
  };
  if (calc.modo === 'logistica') {
    const costo = Object.values(sum).reduce((a, b) => a + b, 0);
    return { modo: 'logistica', sum, costo, exacto: costo, precio: redondear(costo) };
  }
  const floresAjuste = sum.flores * pct(f.ajusteFlores);
  const costo = sum.mano + sum.oasis + sum.implementos + sum.alquilados + sum.logistica + sum.flores + floresAjuste;
  const ganancia = (costo - sum.alquilados) * pct(f.ganancia);
  const dupAlq = f.duplicarAlquilados ? sum.alquilados : 0;
  const cg = costo + ganancia + dupAlq;
  // Cada recargo se puede apagar desde la calculadora; apagado vale 0 (y la comisión duplicada también).
  const on = (k: keyof NonNullable<Calculo['recargos']>) => calc.recargos?.[k] !== false;
  const flete = on('flete') ? cg * pct(f.flete) : 0;
  const comision = on('comision') ? cg * pct(f.comision) : 0;
  const montaje = on('montaje') ? cg * pct(f.montaje) : 0;
  const p1 = cg + flete + comision + montaje;
  const ret = on('retencion') ? p1 * pct(f.retencion) : 0;
  const dupCom = f.duplicarComision ? comision : 0;
  const exacto = p1 + ret + dupCom;
  const gananciaEst = exacto - comision - ret - flete - costo + (sum.flores + floresAjuste) * pct(f.ajusteFlores);
  return { modo: 'arreglo', sum, floresAjuste, costo, ganancia, dupAlq, cg, flete, comision, montaje, p1, ret, dupCom, exacto, precio: redondear(exacto), gananciaEst };
}
