import { uid } from './formato.ts';
import type { Ajustes, Calculo, Datos, Formula, ItemCatalogo, ModoCalculo } from './tipos.ts';

// ⚠ Este archivo llega al navegador: NO importar aquí los precios de compra (lib/insumosExcel.ts).

/** Porcentajes del "SIMULADOR DE ARREGLOS" del Excel. */
export const FORMULA_INICIAL: Formula = {
  ajusteFlores: 50, ganancia: 150, flete: 5, comision: 10, montaje: 20, retencion: 8,
  duplicarAlquilados: true, duplicarComision: true, redondeo: 1000,
};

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

// Datos de pago y firmante: de ejemplo. El negocio los reemplaza en Ajustes.
export const AJUSTES_INICIALES: Ajustes = {
  negocio: { nombre: 'Florary Flowers & Events', nit: '000.000.000-0', ciudad: 'Cartagena de Indias', correo: 'inflorary@gmail.com', telefono: '+57 310 510 0928', direccionTaller: '', mostrarTallerEnMapa: false },
  pago: { banco: 'Bancolombia', tipoCuenta: 'cuenta de ahorros', numero: '000-000000-00', llave: '', titular: 'Nombre del titular', documento: 'C.C 0.000.000.000', otras: [] },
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
  prefijoCotizacion: 'FFE',
  prefijoCobro: 'FFC',
  anticipoPct: 50,
  formula: FORMULA_INICIAL,
};

export const calcVacio = (modo: ModoCalculo = 'arreglo'): Calculo => ({ modo, nombre: '', descripcion: '', cantidad: '1', componentes: [], catalogoId: null, docId: null });

/** Completa datos (de la API o de un respaldo JSON) con los campos que falten. */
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
    pago: { ...base.pago, ...aj.pago, otras: Array.isArray(aj.pago?.otras) ? aj.pago.otras.slice(0, 3) : [] },
    firmante: { ...base.firmante, ...aj.firmante },
    formula: { ...base.formula, ...aj.formula },
  };
  if (ajustes.firma && !/^data:image\/(png|jpeg|webp);base64,/.test(ajustes.firma)) ajustes.firma = '';
  return {
    ajustes,
    catalogo: d.catalogo,
    documentos: d.documentos,
    insumos: Array.isArray(d.insumos) ? d.insumos : [],
    clientes: Array.isArray(d.clientes) ? d.clientes : [],
    calc: d.calc && Array.isArray(d.calc.componentes) ? d.calc : calcVacio(),
  };
}
