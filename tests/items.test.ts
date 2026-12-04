import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DocumentoSchema } from '../lib/esquemas.ts';

const doc = {
  id: 'd1', tipo: 'cotizacion', numero: 1, estado: 'borrador', fechaDoc: '2026-12-04', cliente: '', fechaSolicitud: '',
  evento: '', fechaEvento: '', lugar: '', cobro: 'total', origenNumero: null, creado: 1, actualizado: 1,
};

test('ítems: el concepto u observación se guarda y es opcional', () => {
  const conNota = DocumentoSchema.parse({ ...doc, items: [{ id: 'i1', descripcion: 'Arco', cantidad: 1, dias: 1, unitario: 100, nota: 'Orden de compra 1234' }] });
  assert.equal(conNota.items[0].nota, 'Orden de compra 1234');
  const sinNota = DocumentoSchema.parse({ ...doc, items: [{ id: 'i1', descripcion: 'Arco', cantidad: 1, dias: 1, unitario: 100 }] });
  assert.equal(sinNota.items[0].nota, undefined);
  assert.equal(DocumentoSchema.safeParse({ ...doc, items: [{ id: 'i1', descripcion: 'Arco', cantidad: 1, dias: 1, unitario: 100, nota: 'x'.repeat(601) }] }).success, false);
});

test('documento: notas y detalle del servicio se guardan', () => {
  const d = DocumentoSchema.parse({ ...doc, items: [], notas: 'Pago a 30 días', detalle: 'Parte 1\nParte 2' });
  assert.equal(d.notas, 'Pago a 30 días');
  assert.equal(d.detalle, 'Parte 1\nParte 2');
});
