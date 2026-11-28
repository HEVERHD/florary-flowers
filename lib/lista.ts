import { cap, num, sinTildes, uid } from './formato.ts';
import type { Item, ItemCatalogo } from './tipos.ts';

const PALABRAS_VACIAS = new Set(['para', 'con', 'los', 'las', 'del', 'por', 'una', 'uno', 'unos', 'unas', 'flores', 'flor', 'arreglo', 'arreglos', 'en', 'de', 'la', 'el', 'y']);
const raiz = (w: string): string => w.replace(/(es|s)$/, '');
const fichas = (s: string): string[] =>
  sinTildes(s).split(/[^a-zñ0-9]+/).filter((w) => w.length > 2 && !PALABRAS_VACIAS.has(w)).map(raiz);

export function buscarEnCatalogo(texto: string, catalogo: ItemCatalogo[]): ItemCatalogo | null {
  const t = fichas(texto);
  if (!t.length) return null;
  let mejor: ItemCatalogo | null = null;
  let puntajeMejor = 0;
  for (const c of catalogo) {
    const cf = new Set(fichas(c.descripcion));
    const puntaje = t.filter((w) => cf.has(w)).length / t.length;
    if (puntaje > puntajeMejor) { mejor = c; puntajeMejor = puntaje; }
  }
  return puntajeMejor >= 0.5 ? mejor : null;
}

/** "2 arreglos columnas 650.000", "3x centros de mesa", "transporte - 1.800.000", "5 peceras 50 mil" */
export function interpretarLista(texto: string, catalogo: ItemCatalogo[]): Item[] {
  const res: Item[] = [];
  for (let linea of String(texto).split(/\r?\n/)) {
    linea = linea.replace(/^[\s\-*•·]+/, '').trim();
    if (!linea) continue;
    let cantidad = 1;
    let resto = linea;
    let unitario = 0;
    const mc = resto.match(/^(\d{1,4})\s*(?:x|×|und\.?|unds\.?|uds\.?|unidades|-|\.|\))?\s+(.+)$/i);
    if (mc) { cantidad = Number(mc[1]); resto = mc[2]; }
    const mm = resto.match(/(?:\$\s*)?(\d+(?:[.,]\d+)?)\s*(mil|k)\s*$/i);
    const mp = resto.match(/(?:\$\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(?:pesos|cop)?\s*$/i);
    if (mm && mm.index !== undefined) { unitario = Math.round(parseFloat(mm[1].replace(',', '.')) * 1000); resto = resto.slice(0, mm.index); }
    else if (mp && mp.index !== undefined) { unitario = num(mp[1]); resto = resto.slice(0, mp.index); }
    resto = resto.replace(/[\s\-:=,$]+$/, '').replace(/\s+(a|en|por|de|x)$/i, '').trim();
    let descripcion = resto;
    const cand = buscarEnCatalogo(resto, catalogo);
    if (cand) {
      if (!unitario) unitario = cand.precio;
      if (resto.split(/\s+/).length <= 5) descripcion = cand.descripcion;
    }
    res.push({ id: uid(), descripcion: cap(descripcion), cantidad, dias: 1, unitario });
  }
  return res;
}
