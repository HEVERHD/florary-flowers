import { test } from 'node:test';
import assert from 'node:assert/strict';
import { numeroALetras } from '../lib/numeroALetras.ts';
import { calcularPrecio } from '../lib/formula.ts';
import { interpretarLista } from '../lib/lista.ts';
import { montos } from '../lib/negocio.ts';
import { catalogoInicial, FORMULA_INICIAL } from '../lib/datosIniciales.ts';
import { insumosIniciales } from '../lib/insumosExcel.ts';
import { dec } from '../lib/formato.ts';
import type { Documento } from '../lib/tipos.ts';

test('valor en letras', () => {
  assert.equal(numeroALetras(11180000), 'Once millones ciento ochenta mil pesos.');
  assert.equal(numeroALetras(1000000), 'Un millón de pesos.');
  assert.equal(numeroALetras(21000), 'Veintiún mil pesos.');
  assert.equal(numeroALetras(101000), 'Ciento un mil pesos.');
  assert.equal(numeroALetras(31000000), 'Treinta y un millones de pesos.');
  assert.equal(numeroALetras(1), 'Un peso.');
  assert.equal(numeroALetras(21), 'Veintiún pesos.');
});

test('cantidades con coma y punto', () => {
  assert.deepEqual(['12', '1,5', '0.5', '1.200', ''].map(dec), [12, 1.5, 0.5, 1200, 0]);
});

test('fórmula del simulador = Excel', () => {
  const ins = insumosIniciales();
  const id = (n: string) => { const i = ins.find((x) => x.nombre === n); assert.ok(i, 'falta ' + n); return i.id; };
  const comps = [['Rosa roja', '96'], ['Mano de obra: bouquet', '1'], ['Doble', '1'], ['Bases metálicas', '1']]
    .map(([n, c], k) => ({ id: String(k), insumoId: id(n), nombre: n, cantidad: c }));
  const r = calcularPrecio({ modo: 'arreglo', componentes: comps }, ins, FORMULA_INICIAL);
  assert.equal(r.modo, 'arreglo');
  if (r.modo !== 'arreglo') return;
  assert.equal(Math.round(r.costo), 200000);
  assert.equal(Math.round(r.cg), 485000);
  assert.equal(Math.round(r.exacto), 755630);
  assert.equal(r.precio, 756000);
  const sinDup = calcularPrecio({ modo: 'arreglo', componentes: comps }, ins, { ...FORMULA_INICIAL, duplicarAlquilados: false, duplicarComision: false });
  assert.equal(Math.round(sinDup.exacto), 663390);
  const log = calcularPrecio({ modo: 'logistica', componentes: [['Staff (por persona)', '6'], ['Camión centro', '2'], ['Almuerzo (por persona)', '6']].map(([n, c], k) => ({ id: String(k), insumoId: id(n), nombre: n, cantidad: c })) }, ins, FORMULA_INICIAL);
  assert.equal(log.precio, 776000);
});

test('lista pegada de WhatsApp', () => {
  const cat = catalogoInicial();
  const r = interpretarLista('2 arreglos columnas entrada 650.000\n3 centros de mesa redonda\n5 peceras 50 mil\n- Transporte y montaje: 1.800.000\nramo de novia', cat);
  assert.deepEqual(r.map((i) => [i.cantidad, i.unitario]), [[2, 650000], [3, 330000], [5, 50000], [1, 1800000], [1, 0]]);
  assert.equal(r[3].descripcion, 'Transporte, logística, montaje y desmontaje');
});

test('anticipo y saldo', () => {
  const d = { tipo: 'cobro', cobro: 'anticipo', items: [{ id: 'a', descripcion: 'x', cantidad: 1, dias: 1, unitario: 6370000 }] } as unknown as Documento;
  assert.equal(montos(d, 50).aPagar, 3185000);
  assert.equal(montos({ ...d, cobro: 'saldo' }, 50).aPagar, 3185000);
  assert.equal(montos({ ...d, tipo: 'cotizacion' }, 50).aPagar, 6370000);
});
