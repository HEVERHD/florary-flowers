import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AjustesSchema } from '../lib/esquemas.ts';
import { AJUSTES_INICIALES, normalizar } from '../lib/datosIniciales.ts';

// Datos ficticios.
const cuenta = (n: number) => ({ id: `c${n}`, entidad: 'Nequi', tipo: 'Billetera digital', numero: '3000000000', titular: '' });

test('otras cuentas de pago: opcionales, se validan y máximo 3', () => {
  const base = structuredClone(AJUSTES_INICIALES);
  const sinOtras = { ...base, pago: { ...base.pago } } as Record<string, unknown> & { pago: Record<string, unknown> };
  delete sinOtras.pago.otras;
  const r = AjustesSchema.safeParse(sinOtras);
  assert.ok(r.success, JSON.stringify(r.error?.issues));
  assert.deepEqual(r.data?.pago.otras, []);

  assert.ok(AjustesSchema.safeParse({ ...base, pago: { ...base.pago, otras: [cuenta(1), cuenta(2), cuenta(3)] } }).success);
  assert.equal(AjustesSchema.safeParse({ ...base, pago: { ...base.pago, otras: [cuenta(1), cuenta(2), cuenta(3), cuenta(4)] } }).success, false);
  assert.equal(AjustesSchema.safeParse({ ...base, pago: { ...base.pago, otras: [{ ...cuenta(1), id: '../x' }] } }).success, false);
});

test('datos guardados antes de esta opción quedan con la lista vacía', () => {
  const viejo = structuredClone(AJUSTES_INICIALES) as unknown as { pago: Record<string, unknown> };
  delete viejo.pago.otras;
  const n = normalizar({ documentos: [], catalogo: [], insumos: [], ajustes: viejo });
  assert.deepEqual(n?.ajustes.pago.otras, []);
});
