import { z } from 'zod';
import { calcularPrecio, nombreCategoria, precioUnidad } from '../../formula.ts';
import { codigoDoc, montos, proximoConsecutivo } from '../../negocio.ts';
import { sinTildes } from '../../formato.ts';
import type { Datos, Documento, EstadoDoc } from '../../tipos.ts';
import type { DatosNegocio } from '../api.ts';

/**
 * Herramientas del asistente: funciones puras sobre los datos del negocio (ya filtrados por RLS).
 *
 * Privacidad (Ley 1581 y estándar SEC): nunca se entregan al modelo nombres, teléfonos, correos,
 * documentos ni direcciones de clientes; las cotizaciones se identifican por su consecutivo.
 * Todo lo que devuelven es dato, no instrucción: el texto de insumos y arreglos lo escribe la gente.
 */

const CATEGORIAS = ['flores', 'oasis', 'implementos', 'alquilados', 'mano', 'logistica'] as const;
const ESTADOS = ['borrador', 'enviada', 'aprobada', 'pagada'] as const;

function coincide(texto: string, consulta: string): boolean {
  const palabras = sinTildes(consulta).trim().split(/\s+/).filter(Boolean);
  const t = sinTildes(texto);
  return palabras.every((p) => t.includes(p));
}
const recortar = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

/* ---------- Esquemas de entrada (validan lo que pide el modelo antes de ejecutar) ---------- */
export const EntradaBuscarInsumos = z.object({
  texto: z.string().max(120).optional(),
  categoria: z.enum(CATEGORIAS).optional(),
}).strict();

export const EntradaBuscarArreglos = z.object({ texto: z.string().max(120).optional() }).strict();

export const EntradaCalcular = z.object({
  modo: z.enum(['arreglo', 'logistica']),
  componentes: z.array(z.object({ insumo_id: z.string().max(64), cantidad: z.number().positive().max(100_000) }).strict()).min(1).max(60),
}).strict();

export const EntradaResumen = z.object({
  tipo: z.enum(['cotizacion', 'cobro']).optional(),
  estado: z.enum(ESTADOS).optional(),
  desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
}).strict();

export const EntradaPropuesta = z.object({
  evento: z.string().trim().max(80),
  fecha_evento: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).optional(),
  items: z.array(z.object({
    descripcion: z.string().trim().min(2).max(600),
    cantidad: z.number().positive().max(10_000),
    unitario: z.number().int().min(0).max(1_000_000_000),
    dias: z.number().int().min(1).max(60).optional(),
  }).strict()).min(1).max(40),
  nota: z.string().trim().max(300).optional(),
}).strict();
export type Propuesta = z.infer<typeof EntradaPropuesta>;

/* ---------- Definiciones para la API de Claude ---------- */
export const DEFINICIONES = [
  {
    name: 'buscar_insumos',
    description: 'Busca insumos (flores, oasis, implementos, alquilados, mano de obra, transporte) con su precio de compra. Sin texto devuelve los primeros de la categoría. Úsalo para obtener el id y el precio antes de calcular.',
    input_schema: {
      type: 'object', additionalProperties: false, required: [],
      properties: {
        texto: { type: 'string', description: 'Palabras del nombre, por ejemplo "rosa roja" u "oasis bloque".' },
        categoria: { type: 'string', enum: [...CATEGORIAS], description: 'flores, oasis, implementos, alquilados, mano (mano de obra) o logistica (transporte y personal).' },
      },
    },
  },
  {
    name: 'buscar_arreglos',
    description: 'Busca en el catálogo de arreglos y servicios de venta (con su precio de venta ya calculado).',
    input_schema: {
      type: 'object', additionalProperties: false, required: [],
      properties: { texto: { type: 'string', description: 'Palabras de la descripción, por ejemplo "centro de mesa".' } },
    },
  },
  {
    name: 'calcular_arreglo',
    description: 'Calcula el precio de venta con la fórmula del negocio (la misma de la calculadora). modo "arreglo" aplica ganancia, flete, comisión, montaje y retención; modo "logistica" solo suma costos. Las cantidades de flores son en tallos.',
    input_schema: {
      type: 'object', additionalProperties: false, required: ['modo', 'componentes'],
      properties: {
        modo: { type: 'string', enum: ['arreglo', 'logistica'] },
        componentes: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['insumo_id', 'cantidad'],
            properties: { insumo_id: { type: 'string' }, cantidad: { type: 'number', description: 'Tallos para flores; unidades para lo demás.' } },
          },
        },
      },
    },
  },
  {
    name: 'resumen_documentos',
    description: 'Resume cotizaciones y cuentas de cobro: cantidad y valor por estado, y una lista con consecutivo, estado, tipo de evento, fecha del evento y total. No incluye datos personales de clientes.',
    input_schema: {
      type: 'object', additionalProperties: false, required: [],
      properties: {
        tipo: { type: 'string', enum: ['cotizacion', 'cobro'] },
        estado: { type: 'string', enum: [...ESTADOS] },
        desde: { type: 'string', description: 'Fecha del evento desde (AAAA-MM-DD).' },
        hasta: { type: 'string', description: 'Fecha del evento hasta (AAAA-MM-DD).' },
      },
    },
  },
  {
    name: 'proponer_cotizacion',
    description: 'Prepara un BORRADOR de cotización para que la persona lo revise. No guarda nada: en el panel aparece una tarjeta con un botón para crearla. Usa precios que salgan de buscar_arreglos o calcular_arreglo. No pongas nombres ni datos del cliente.',
    input_schema: {
      type: 'object', additionalProperties: false, required: ['evento', 'items'],
      properties: {
        evento: { type: 'string', description: 'Tipo de evento, por ejemplo "Boda".' },
        fecha_evento: { type: 'string', description: 'AAAA-MM-DD o vacío.' },
        items: {
          type: 'array',
          items: {
            type: 'object', additionalProperties: false, required: ['descripcion', 'cantidad', 'unitario'],
            properties: {
              descripcion: { type: 'string', description: 'Así sale en el PDF.' },
              cantidad: { type: 'number' },
              unitario: { type: 'integer', description: 'Precio unitario en pesos colombianos.' },
              dias: { type: 'integer', description: 'Solo para alquileres de varios días.' },
            },
          },
        },
        nota: { type: 'string', description: 'Aclaración corta para la persona (opcional).' },
      },
    },
  },
] as const;

export type NombreHerramienta = (typeof DEFINICIONES)[number]['name'];

/* ---------- Ejecución ---------- */
export interface ResultadoHerramienta {
  /** Lo que ve el modelo (JSON). */
  salida: unknown;
  esError?: boolean;
  /** Solo para proponer_cotizacion: la propuesta validada para la tarjeta del panel. */
  propuesta?: Propuesta;
}

function buscarInsumos(d: DatosNegocio, e: z.infer<typeof EntradaBuscarInsumos>) {
  const lista = d.insumos
    .filter((i) => (!e.categoria || i.categoria === e.categoria) && (!e.texto || coincide(i.nombre, e.texto)))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return {
    total: lista.length,
    insumos: lista.slice(0, 30).map((i) => ({
      id: i.id, nombre: recortar(i.nombre, 120), categoria: nombreCategoria(i.categoria),
      precio_compra: i.precio, unidad: i.unidad,
      ...(i.categoria === 'flores' ? { tallos_por_paquete: i.porPaquete, precio_por_tallo: Math.round(precioUnidad(i)) } : {}),
      ...(i.revisar ? { datos_incompletos: true } : {}),
    })),
  };
}

function buscarArreglos(d: DatosNegocio, e: z.infer<typeof EntradaBuscarArreglos>) {
  const lista = d.catalogo.filter((c) => c.descripcion.trim() && (!e.texto || coincide(`${c.descripcion} ${c.categoria}`, e.texto)));
  return {
    total: lista.length,
    arreglos: lista.slice(0, 20).map((c) => ({
      id: c.id, descripcion: recortar(c.descripcion.replace(/\s+/g, ' '), 300), categoria: c.categoria, precio_venta: c.precio,
      tiene_receta: Boolean(c.receta),
    })),
  };
}

function calcular(d: DatosNegocio, e: z.infer<typeof EntradaCalcular>) {
  const desconocidos = e.componentes.filter((c) => !d.insumos.some((i) => i.id === c.insumo_id)).map((c) => c.insumo_id);
  if (desconocidos.length) return { salida: { error: 'Hay insumos que no existen. Búscalos primero con buscar_insumos.', ids_desconocidos: desconocidos }, esError: true };
  const r = calcularPrecio(
    { modo: e.modo, componentes: e.componentes.map((c, n) => ({ id: String(n), insumoId: c.insumo_id, nombre: '', cantidad: String(c.cantidad) })) },
    d.insumos, d.ajustes.formula,
  );
  const base = { precio_venta: r.precio, costo_insumos: Math.round(r.costo) };
  return { salida: r.modo === 'arreglo' ? { ...base, ganancia_estimada: Math.round(r.gananciaEst), precio_exacto: Math.round(r.exacto) } : base };
}

function resumen(d: DatosNegocio, e: z.infer<typeof EntradaResumen>) {
  const a = d.ajustes;
  const docs = d.documentos.filter((x: Documento) =>
    (!e.tipo || x.tipo === e.tipo) && (!e.estado || x.estado === e.estado) &&
    (!e.desde || (x.fechaEvento && x.fechaEvento >= e.desde)) && (!e.hasta || (x.fechaEvento && x.fechaEvento <= e.hasta)));
  const porEstado: Record<string, { cantidad: number; valor: number }> = {};
  for (const x of docs) {
    const v = montos(x, a.anticipoPct).aPagar;
    porEstado[x.estado] ??= { cantidad: 0, valor: 0 };
    porEstado[x.estado].cantidad++;
    porEstado[x.estado].valor += v;
  }
  return {
    total: docs.length,
    por_estado: porEstado,
    proximo_consecutivo_cotizacion: codigoDoc({ tipo: 'cotizacion', numero: proximoConsecutivo(d as Datos, 'cotizacion') }, a),
    documentos: [...docs]
      .sort((x, y) => (x.fechaEvento || '9999').localeCompare(y.fechaEvento || '9999'))
      .slice(0, 25)
      .map((x) => ({
        codigo: codigoDoc(x, a), tipo: x.tipo === 'cobro' ? 'cuenta de cobro' : 'cotización', estado: x.estado as EstadoDoc,
        evento: recortar(x.evento || '', 60), fecha_evento: x.fechaEvento || '', total: montos(x, a.anticipoPct).aPagar,
      })),
  };
}

export function ejecutarHerramienta(d: DatosNegocio, nombre: string, entrada: unknown): ResultadoHerramienta {
  const invalida = (msg: string): ResultadoHerramienta => ({ salida: { error: `Entrada inválida: ${msg}` }, esError: true });
  switch (nombre) {
    case 'buscar_insumos': { const r = EntradaBuscarInsumos.safeParse(entrada); return r.success ? { salida: buscarInsumos(d, r.data) } : invalida(r.error.issues[0].message); }
    case 'buscar_arreglos': { const r = EntradaBuscarArreglos.safeParse(entrada); return r.success ? { salida: buscarArreglos(d, r.data) } : invalida(r.error.issues[0].message); }
    case 'calcular_arreglo': { const r = EntradaCalcular.safeParse(entrada); return r.success ? calcular(d, r.data) : invalida(r.error.issues[0].message); }
    case 'resumen_documentos': { const r = EntradaResumen.safeParse(entrada); return r.success ? { salida: resumen(d, r.data) } : invalida(r.error.issues[0].message); }
    case 'proponer_cotizacion': {
      const r = EntradaPropuesta.safeParse(entrada);
      if (!r.success) return invalida(r.error.issues[0].message);
      const total = r.data.items.reduce((s, it) => s + it.cantidad * (it.dias ?? 1) * it.unitario, 0);
      return { salida: { ok: true, mensaje: 'Borrador listo para que la persona lo revise y lo cree.', total }, propuesta: r.data };
    }
    default: return { salida: { error: `Herramienta desconocida: ${nombre}` }, esError: true };
  }
}
