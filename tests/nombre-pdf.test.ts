import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nombreArchivo } from '../lib/negocio.ts';
import type { Documento } from '../lib/tipos.ts';

const base: Documento = {
  id: 'x', tipo: 'cobro', numero: 3, estado: 'enviada', fechaDoc: '2026-11-30', cliente: 'Camila y Juan', clienteId: null,
  fechaSolicitud: '', evento: '', fechaEvento: '', lugar: '', cobro: 'total', origenNumero: null, items: [], creado: 1, actualizado: 1,
};

test('nombre del PDF: tipo, consecutivo y nombre del cliente', () => {
  assert.equal(nombreArchivo(base), 'Cuenta de cobro FFC-2026-0003 - Camila y Juan');
  assert.equal(nombreArchivo({ ...base, tipo: 'cotizacion', numero: 12 }), 'Cotización FFE-2026-0012 - Camila y Juan');
  assert.equal(nombreArchivo({ ...base, cliente: '' }), 'Cuenta de cobro FFC-2026-0003');
  assert.equal(nombreArchivo({ ...base, cliente: 'Ana / Luis: "boda"' }), 'Cuenta de cobro FFC-2026-0003 - Ana Luis boda');
});
