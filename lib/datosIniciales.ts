import { hoyISO, uid } from './formato.ts';
import { FORMULA_EXCEL, INSUMOS_EXCEL } from './insumosExcel.ts';
import type { Ajustes, Calculo, Datos, Documento, Insumo, ItemCatalogo, ModoCalculo } from './tipos.ts';

export const FORMULA_INICIAL = FORMULA_EXCEL;

export const insumosIniciales = (): Insumo[] =>
  INSUMOS_EXCEL.map((x) => ({ id: uid(), categoria: x.c, nombre: x.n, precio: x.p || 0, unidad: x.u ?? '', porPaquete: x.k ?? 1, revisar: !!x.r }));

export const catalogoInicial = (): ItemCatalogo[] =>
  ([
    ['Arreglos para decorar columnas de entrada, en variedad de flores y follajes', 650000, 'Entrada'],
    ['Arreglo alargado para mesa de entrada elaborado en flores surtidas', 160000, 'Entrada'],
    ['Peceras con bouquet tallos al agua en flores surtidas', 50000, 'Mesas'],
    ['Arreglos para centros de mesa redonda en flores y tonos surtidos', 330000, 'Mesas'],
    ['Arreglos florales para mesa rectangular en variedad de flores alegres y coloridas', 380000, 'Mesas'],
    ['Arreglo floral para mesa rectangular compuesto por 20 botellitas de cristal cortado finamente decorados con tallos de flores en tonos de acuerdo a la paleta de colores', 550000, 'Mesas'],
    ['Candelabros dorados con velas led para ambientar espacio de las botellas', 5000, 'Ambientación'],
    ['Balcón decorado en variedad de flores y follajes de acuerdo a los tonos elegidos', 950000, 'Espacios'],
    ['Arreglo de 2 metros para la escalera elaborado en flores diversas y follaje complementario', 1550000, 'Espacios'],
    ['Arreglos para buffet en bases metálicas altas cubiertas de flores y follajes variados', 650000, 'Buffet'],
    ['Transporte, logística, montaje y desmontaje', 1800000, 'Logística'],
  ] as const).map(([descripcion, precio, categoria]) => ({ id: uid(), descripcion, precio, categoria }));

// Datos de ejemplo (ficticios). El negocio los reemplaza en Ajustes.
export const AJUSTES_INICIALES: Ajustes = {
  negocio: { nombre: 'Florary Flowers & Events', nit: '000.000.000-0', ciudad: 'Cartagena de Indias', correo: 'inflorary@gmail.com', telefono: '+57 310 510 0928' },
  pago: { banco: 'Bancolombia', tipoCuenta: 'cuenta de ahorros', numero: '000-000000-00', titular: 'Nombre del titular', documento: 'C.C 0.000.000.000' },
  firmante: { nombre: 'Nombre de quien firma', cel: '300 000 0000', cc: '00.000.000' },
  firma: '',
  politicas: [
    'La reserva se confirma únicamente con el pago del 50 % del valor total.',
    'El saldo correspondiente al 50 % deberá cancelarse una semana antes del evento.',
    'En caso de cancelación del servicio, se acordará el porcentaje de devolución del anticipo de acuerdo con los costos y gestiones realizados hasta la fecha.',
    'El servicio corresponde a un (1) día de evento.',
    'Cotización válida por 3 meses a partir de su emisión.',
  ].join('\n'),
  siguienteNumero: 12,
  siguienteCobro: 1,
  anticipoPct: 50,
  formula: FORMULA_INICIAL,
};

export const calcVacio = (modo: ModoCalculo = 'arreglo'): Calculo => ({ modo, nombre: '', descripcion: '', cantidad: '1', componentes: [], catalogoId: null, docId: null });

function documentoEjemplo(catalogo: ItemCatalogo[]): Documento {
  const tomar = (i: number, cantidad: number) => ({ id: uid(), descripcion: catalogo[i].descripcion, cantidad, dias: 1, unitario: catalogo[i].precio });
  return {
    id: uid(), tipo: 'cotizacion', numero: 11, estado: 'enviada',
    fechaDoc: hoyISO(), cliente: 'Cliente de ejemplo', fechaSolicitud: hoyISO(), evento: 'Cumpleaños',
    fechaEvento: '', lugar: 'Salón de eventos de ejemplo', cobro: 'total', origenNumero: null,
    items: [tomar(0, 2), tomar(3, 3), tomar(4, 6), tomar(10, 1)],
    creado: Date.now(), actualizado: Date.now(),
  };
}

export function datosNuevos(): Datos {
  const catalogo = catalogoInicial();
  return {
    ajustes: structuredClone(AJUSTES_INICIALES),
    catalogo,
    documentos: [documentoEjemplo(catalogo)],
    insumos: insumosIniciales(),
    calc: calcVacio(),
  };
}

/** Completa datos guardados por versiones anteriores (o un respaldo) con los campos que falten. */
export function normalizar(entrada: unknown): Datos | null {
  if (!entrada || typeof entrada !== 'object') return null;
  const d = entrada as Partial<Datos>;
  if (!Array.isArray(d.documentos) || !Array.isArray(d.catalogo)) return null;
  const base = structuredClone(AJUSTES_INICIALES);
  const aj = (d.ajustes ?? {}) as Partial<Ajustes>;
  const ajustes: Ajustes = {
    ...base,
    ...aj,
    negocio: { ...base.negocio, ...aj.negocio },
    pago: { ...base.pago, ...aj.pago },
    firmante: { ...base.firmante, ...aj.firmante },
    formula: { ...base.formula, ...aj.formula },
  };
  if (ajustes.firma && !/^data:image\/(png|jpeg|webp);base64,/.test(ajustes.firma)) ajustes.firma = '';
  return {
    ajustes,
    catalogo: d.catalogo,
    documentos: d.documentos,
    insumos: Array.isArray(d.insumos) ? d.insumos : insumosIniciales(),
    calc: d.calc && Array.isArray(d.calc.componentes) ? d.calc : calcVacio(),
  };
}
