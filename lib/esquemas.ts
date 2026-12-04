import { z } from 'zod';
import { ESTILOS_LUGAR, INVITADOS, PREFIJOS_PAIS, PRESUPUESTOS, SERVICIOS } from './opcionesSolicitud.ts';

/** Esquemas de validación para todo lo que entra por la API (SEC: validación con esquema). */
const texto = (max: number) => z.string().max(max);
const id = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/);
const dinero = z.number().int().min(-1_000_000_000).max(1_000_000_000);
const fechaISO = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]);

export const ItemSchema = z.object({
  id,
  descripcion: texto(2000),
  cantidad: z.number().int().min(0).max(100_000),
  dias: z.number().int().min(0).max(365),
  unitario: dinero,
  nota: texto(600).optional(),
});

export const DocumentoSchema = z.object({
  id,
  tipo: z.enum(['cotizacion', 'cobro']),
  numero: z.number().int().min(0).max(10_000_000),
  estado: z.enum(['borrador', 'enviada', 'aprobada', 'pagada']),
  fechaDoc: fechaISO,
  cliente: texto(200),
  fechaSolicitud: fechaISO,
  evento: texto(200),
  fechaEvento: fechaISO,
  lugar: texto(300),
  cobro: z.enum(['total', 'anticipo', 'saldo']),
  origenNumero: z.number().int().nullable(),
  clienteId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).nullable().optional(),
  items: z.array(ItemSchema).max(500),
  notas: texto(1000).optional(),
  detalle: texto(3000).optional(),
  creado: z.number(),
  actualizado: z.number(),
});

const ComponenteSchema = z.object({ insumoId: id, nombre: texto(300), cantidad: texto(20) });
export const RecetaSchema = z.object({
  modo: z.enum(['arreglo', 'logistica']),
  nombre: texto(300),
  descripcion: texto(2000),
  cantidad: texto(20),
  componentes: z.array(ComponenteSchema).max(300),
  recargos: z.object({ flete: z.boolean(), comision: z.boolean(), montaje: z.boolean(), retencion: z.boolean() }).optional(),
});

export const CatalogoSchema = z.object({
  id,
  descripcion: texto(2000),
  precio: dinero,
  categoria: texto(100),
  receta: RecetaSchema.optional(),
});

export const InsumoSchema = z.object({
  id,
  categoria: z.enum(['mano', 'oasis', 'implementos', 'alquilados', 'flores', 'logistica']),
  nombre: texto(300),
  precio: dinero,
  unidad: texto(20),
  porPaquete: z.number().int().min(1).max(10_000),
  revisar: z.boolean(),
});

export const FormulaSchema = z.object({
  ajusteFlores: z.number().min(0).max(1000),
  ganancia: z.number().min(0).max(10_000),
  flete: z.number().min(0).max(1000),
  comision: z.number().min(0).max(1000),
  montaje: z.number().min(0).max(1000),
  retencion: z.number().min(0).max(1000),
  duplicarAlquilados: z.boolean(),
  duplicarComision: z.boolean(),
  redondeo: z.number().int().min(0).max(1_000_000),
});

export const AjustesSchema = z.object({
  negocio: z.object({
    nombre: texto(200), nit: texto(50), ciudad: texto(100), correo: texto(200), telefono: texto(50),
    direccionTaller: texto(300).default(''), mostrarTallerEnMapa: z.boolean().default(false),
  }),
  pago: z.object({
    banco: texto(100), tipoCuenta: texto(100), numero: texto(60), llave: texto(80).default(''), titular: texto(200), documento: texto(60),
    otras: z.array(z.object({ id, entidad: texto(60), tipo: texto(40), numero: texto(60), titular: texto(200).default('') })).max(3).default([]),
  }),
  firmante: z.object({ nombre: texto(200), cel: texto(50), cc: texto(50) }),
  // Firma como imagen embebida (máx. ~600 KB en base64).
  firma: z.union([z.literal(''), z.string().max(850_000).regex(/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/)]),
  politicas: texto(5000),
  notaLegalCobro: texto(1500).default(''),
  siguienteNumero: z.number().int().min(1).max(10_000_000),
  siguienteCobro: z.number().int().min(1).max(10_000_000),
  prefijoCotizacion: z.string().regex(/^[A-Z0-9]{1,6}$/).default('FFE'),
  prefijoCobro: z.string().regex(/^[A-Z0-9]{1,6}$/).default('FFC'),
  anticipoPct: z.number().min(1).max(100),
  formula: FormulaSchema,
});

const cambios = <T extends z.ZodTypeAny>(s: T) =>
  z.object({ guardar: z.array(s).max(2000).default([]), borrar: z.array(id).max(2000).default([]) }).default({ guardar: [], borrar: [] });

/** Cuerpo de POST /api/sync: solo lo que cambió desde la última sincronización. */
export const ClienteSchema = z.object({
  id,
  nombre: texto(200),
  tipoDoc: z.enum(['', 'CC', 'NIT', 'CE', 'PAS']),
  documento: texto(30),
  telefono: texto(30),
  correo: texto(200),
  ciudad: texto(100),
  notas: texto(2000),
});

export const SyncSchema = z.object({
  clientes: cambios(ClienteSchema),
  documentos: cambios(DocumentoSchema),
  catalogo: cambios(CatalogoSchema),
  insumos: cambios(InsumoSchema),
  ajustes: AjustesSchema.optional(),
}).strict();

export type SyncBody = z.infer<typeof SyncSchema>;

/* ---------- Solicitudes ---------- */
const opcion = <T extends readonly [string, ...string[]]>(lista: T) => z.enum(lista);

/** Formulario público: lo que manda un visitante. El negocio NUNCA viene del cliente. */
export const SolicitudPublicaSchema = z.object({
  nombre: z.string().trim().min(2).max(120),
  correo: z.string().trim().max(200).email(),
  prefijo: z.enum(PREFIJOS_PAIS.map((p) => p.codigo) as [string, ...string[]]),
  telefono: z.string().trim().regex(/^[0-9 ()-]{6,20}$/),
  servicio: opcion(SERVICIOS),
  fechaEvento: z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  estiloLugar: opcion(ESTILOS_LUGAR),
  lugar: z.string().trim().max(200).default(''),
  invitados: opcion(INVITADOS),
  presupuesto: opcion(PRESUPUESTOS),
  mensaje: z.string().trim().max(1500).default(''),
  autorizaDatos: z.literal(true),
  /** Trampa para bots: debe llegar vacío. */
  sitioWeb: z.string().max(200).optional(),
}).strict();
export type SolicitudPublica = z.infer<typeof SolicitudPublicaSchema>;

export const SolicitudCambioSchema = z.object({
  estado: z.enum(['nueva', 'contactada', 'convertida', 'descartada']).optional(),
  clienteId: z.union([id, z.null()]).optional(),
}).strict();
export type SolicitudCambio = z.infer<typeof SolicitudCambioSchema>;

export const CATEGORIAS_FOTO =['', 'Bodas', 'Eventos', 'Corporativos', 'Otros'] as const;

/** Cambios permitidos a una foto desde el panel. */
export const FotoCambioSchema = z.object({
  titulo: texto(120).optional(),
  categoria: z.enum(CATEGORIAS_FOTO).optional(),
  publicada: z.boolean().optional(),
  orden: z.number().int().min(-1_000_000).max(1_000_000).optional(),
}).strict();
export type FotoCambio = z.infer<typeof FotoCambioSchema>;

/** Búsqueda de lugares y distancia (Google Maps desde el servidor). */
export const BusquedaLugarSchema = z.object({
  q: z.string().trim().min(2).max(120),
  sesion: z.string().regex(/^[A-Za-z0-9-]{8,64}$/).optional(),
});
export const DistanciaSchema = z.object({
  destino: z.string().trim().min(3).max(300),
});
