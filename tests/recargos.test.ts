import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularPrecio, type ResultadoArreglo } from '../lib/formula.ts';
import { AJUSTES_INICIALES } from '../lib/datosIniciales.ts';
import { RecetaSchema } from '../lib/esquemas.ts';
import type { Insumo, Recargos } from '../lib/tipos.ts';

const insumos: Insumo[] = [{ id: 'oasis', categoria: 'oasis', nombre: 'Oasis', precio: 100_000, unidad: 'UND', porPaquete: 1, revisar: false }];
const f = { ...AJUSTES_INICIALES.formula, redondeo: 0 };
const calcular = (recargos?: Recargos) =>
  calcularPrecio({ modo: 'arreglo', componentes: [{ id: '1', insumoId: 'oasis', nombre: '', cantidad: '1' }], recargos }, insumos, f) as ResultadoArreglo;

test('recargos: sin interruptores se calcula igual que antes (todos encendidos)', () => {
  const base = calcular();
  const todos = calcular({ flete: true, comision: true, montaje: true, retencion: true });
  assert.deepEqual(todos, base);
  assert.ok(base.flete > 0 && base.comision > 0 && base.montaje > 0 && base.ret > 0);
});

test('recargos: cada interruptor apagado quita su valor del precio', () => {
  const base = calcular();
  const sinFlete = calcular({ flete: false, comision: true, montaje: true, retencion: true });
  assert.equal(sinFlete.flete, 0);
  assert.ok(sinFlete.exacto < base.exacto);

  const sinComision = calcular({ flete: true, comision: false, montaje: true, retencion: true });
  assert.equal(sinComision.comision, 0);
  assert.equal(sinComision.dupCom, 0); // la comisión duplicada del Excel también se va

  const ninguno = calcular({ flete: false, comision: false, montaje: false, retencion: false });
  assert.equal(ninguno.exacto, ninguno.cg); // solo costo + ganancia
});

test('recargos: se guardan con la receta y se validan', () => {
  const receta = { modo: 'arreglo', nombre: 'x', descripcion: '', cantidad: '1', componentes: [] };
  assert.ok(RecetaSchema.safeParse(receta).success);
  assert.ok(RecetaSchema.safeParse({ ...receta, recargos: { flete: false, comision: true, montaje: true, retencion: true } }).success);
  assert.equal(RecetaSchema.safeParse({ ...receta, recargos: { flete: 'no' } }).success, false);
});
