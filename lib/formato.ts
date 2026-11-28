export const uid = (): string =>
  (globalThis.crypto?.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/-/g, '').slice(0, 14);

/** Solo dígitos: "650.000" → 650000. */
export const num = (v: unknown): number => {
  const n = Number(String(v ?? '').replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
};

/** Cantidades con decimales: "12", "1,5", "0.5" y "1.200". */
export function dec(v: unknown): number {
  let s = String(v ?? '').trim().replace(/\s/g, '');
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export const pct = (v: unknown): number => {
  const n = parseFloat(String(v));
  return Number.isFinite(n) ? n / 100 : 0;
};

export const dinero = (n: number): string => Math.round(n || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 });
export const pesos = (n: number): string => '$' + dinero(n);

export const cap = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '');
export const sinTildes = (s: unknown): string =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function fecha(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export const fechaLarga = (iso: string): string => {
  const f = fecha(iso);
  return f ? `${cap(DIAS[f.getDay()])} ${f.getDate()} de ${MESES[f.getMonth()]}, ${f.getFullYear()}` : '';
};
export const fechaDiaMes = (iso: string): string => {
  const f = fecha(iso);
  return f ? `${f.getDate()} de ${MESES[f.getMonth()]}` : '';
};
export const fechaCorta = (iso: string): string => {
  const f = fecha(iso);
  return f ? `${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')}/${f.getFullYear()}` : '';
};
export const fechaConAnio = (iso: string): string => {
  const f = fecha(iso);
  return f ? `${f.getDate()} de ${MESES[f.getMonth()]} de ${f.getFullYear()}` : '';
};
