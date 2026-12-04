export type EstadoDoc = 'borrador' | 'enviada' | 'aprobada' | 'pagada';
export type TipoDoc = 'cotizacion' | 'cobro';
export type ConceptoCobro = 'total' | 'anticipo' | 'saldo';

export interface Item {
  id: string;
  descripcion: string;
  cantidad: number;
  dias: number;
  unitario: number;
  /** Concepto u observación del ítem (por ejemplo, lo que exige la empresa). Sale debajo del ítem en el PDF. */
  nota?: string;
}

export interface Documento {
  id: string;
  tipo: TipoDoc;
  numero: number;
  estado: EstadoDoc;
  fechaDoc: string;
  cliente: string;
  fechaSolicitud: string;
  evento: string;
  fechaEvento: string;
  lugar: string;
  cobro: ConceptoCobro;
  origenNumero: number | null;
  /** Cliente guardado al que pertenece (opcional; el nombre se guarda igual en "cliente"). */
  clienteId?: string | null;
  items: Item[];
  /** Notas para el cliente (salen en la cuenta de cobro). */
  notas?: string;
  /** Cuenta de cobro: detalle del servicio escrito a mano, una parte por línea (vacío = automático). */
  detalle?: string;
  creado: number;
  actualizado: number;
}

export type CategoriaInsumo = 'mano' | 'oasis' | 'implementos' | 'alquilados' | 'flores' | 'logistica';

export interface Insumo {
  id: string;
  categoria: CategoriaInsumo;
  nombre: string;
  /** Precio de compra. En flores: por paquete (o docena). */
  precio: number;
  unidad: string;
  porPaquete: number;
  revisar: boolean;
}

export type ModoCalculo = 'arreglo' | 'logistica';

export interface Componente {
  id: string;
  insumoId: string;
  nombre: string;
  /** Texto tal cual lo escribe el usuario ("12", "1,5"). */
  cantidad: string;
}

/** Recargos que se pueden apagar en un cálculo (por defecto todos encendidos). */
export interface Recargos { flete: boolean; comision: boolean; montaje: boolean; retencion: boolean }

export interface Receta {
  modo: ModoCalculo;
  recargos?: Recargos;
  nombre: string;
  descripcion: string;
  cantidad: string;
  componentes: Omit<Componente, 'id'>[];
}

export interface ItemCatalogo {
  id: string;
  descripcion: string;
  precio: number;
  categoria: string;
  receta?: Receta;
}

export interface Formula {
  ajusteFlores: number;
  ganancia: number;
  flete: number;
  comision: number;
  montaje: number;
  retencion: number;
  duplicarAlquilados: boolean;
  duplicarComision: boolean;
  redondeo: number;
}

export interface Cliente {
  id: string;
  nombre: string;
  tipoDoc: '' | 'CC' | 'NIT' | 'CE' | 'PAS';
  documento: string;
  telefono: string;
  correo: string;
  ciudad: string;
  notas: string;
}

export type EstadoSolicitud = 'nueva' | 'contactada' | 'convertida' | 'descartada';

export interface Solicitud {
  id: string;
  nombre: string;
  correo: string;
  telefono: string;
  servicio: string;
  fechaEvento: string;
  estiloLugar: string;
  lugar: string;
  invitados: string;
  presupuesto: string;
  mensaje: string;
  estado: EstadoSolicitud;
  clienteId: string | null;
  creado: string;
}

/** Foto de evento tal como la ve el panel (URLs de Cloudinary ya armadas por el servidor). */
export interface FotoVista {
  id: string;
  titulo: string;
  categoria: string;
  orden: number;
  publicada: boolean;
  ancho: number;
  alto: number;
  miniatura: string;
  imagen: string;
}

export interface Ajustes {
  /** direccionTaller: origen para calcular distancias (no sale en el PDF). */
  negocio: { nombre: string; nit: string; ciudad: string; correo: string; telefono: string; direccionTaller: string; mostrarTallerEnMapa: boolean };
  /** llave: Llave Bre-B (pagos inmediatos), opcional. */
  /** otras: cuentas adicionales opcionales (Nequi, Daviplata u otro banco), máximo 3. */
  pago: { banco: string; tipoCuenta: string; numero: string; llave: string; titular: string; documento: string; otras: CuentaExtra[] };
  firmante: { nombre: string; cel: string; cc: string };
  firma: string;
  politicas: string;
  /** Nota legal o tributaria al pie de las cuentas de cobro (opcional). */
  notaLegalCobro?: string;
  siguienteNumero: number;
  siguienteCobro: number;
  /** Prefijos del consecutivo: FFE-2026-0012 / FFC-2026-0001. */
  prefijoCotizacion: string;
  prefijoCobro: string;
  anticipoPct: number;
  formula: Formula;
}

export interface Calculo {
  modo: ModoCalculo;
  /** Lugar del evento (logística: para ver la distancia desde el taller). */
  lugar?: string;
  nombre: string;
  descripcion: string;
  cantidad: string;
  componentes: Componente[];
  /** Interruptores de flete, comisión, montaje y retención (sin valor = encendidos). */
  recargos?: Recargos;
  catalogoId: string | null;
  docId: string | null;
}

export interface Datos {
  ajustes: Ajustes;
  catalogo: ItemCatalogo[];
  documentos: Documento[];
  insumos: Insumo[];
  clientes: Cliente[];
  calc: Calculo;
}

/** Cuenta de pago adicional (opcional) que se muestra en el PDF debajo de la principal. */
export interface CuentaExtra { id: string; entidad: string; tipo: string; numero: string; titular: string }
