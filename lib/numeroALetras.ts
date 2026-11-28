import { cap } from './formato.ts';

const UNI = ['', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const DEC = ['', '', '', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CEN = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos', 'setecientos', 'ochocientos', 'novecientos'];

function menorMil(n: number): string {
  if (n === 0) return '';
  if (n === 100) return 'cien';
  const c = Math.floor(n / 100);
  const r = n % 100;
  let t = '';
  if (r) t = r < 30 ? UNI[r] : DEC[Math.floor(r / 10)] + (r % 10 ? ' y ' + UNI[r % 10] : '');
  return [CEN[c], t].filter(Boolean).join(' ');
}
const apocope = (s: string): string => s.replace(/veintiuno$/, 'veintiún').replace(/uno$/, 'un');
function menorMillon(n: number): string {
  const miles = Math.floor(n / 1000);
  const u = n % 1000;
  const p: string[] = [];
  if (miles === 1) p.push('mil');
  else if (miles > 1) p.push(apocope(menorMil(miles)) + ' mil');
  if (u) p.push(menorMil(u));
  return p.join(' ');
}

/** 11180000 → "Once millones ciento ochenta mil pesos." */
export function numeroALetras(valor: number): string {
  const n = Math.round(Math.abs(valor || 0));
  if (n === 0) return 'Cero pesos.';
  if (n === 1) return 'Un peso.';
  const millones = Math.floor(n / 1e6);
  const resto = n % 1e6;
  const p: string[] = [];
  if (millones === 1) p.push('un millón');
  else if (millones > 1) p.push(apocope(menorMillon(millones)) + ' millones');
  if (resto) p.push(menorMillon(resto));
  return cap(apocope(p.join(' ')) + (millones && !resto ? ' de pesos' : ' pesos')) + '.';
}
