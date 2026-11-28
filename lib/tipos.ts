export type EstadoDoc = 'borrador' | 'enviada' | 'aprobada' | 'pagada';
export type TipoDoc = 'cotizacion' | 'cobro';
export type ConceptoCobro = 'total' | 'anticipo' | 'saldo';

export interface Item {
  id: string;
  descripcion: string;
  cantidad: number;
  dias: number;
  unitario: number;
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
  items: Item[];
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

export interface Receta {
  modo: ModoCalculo;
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

export interface Ajustes {
  negocio: { nombre: string; nit: string; ciudad: string; correo: string; telefono: string };
  /** llave: Llave Bre-B (pagos inmediatos), opcional. */
  pago: { banco: string; tipoCuenta: string; numero: string; llave: string; titular: string; documento: string };
  firmante: { nombre: string; cel: string; cc: string };
  firma: string;
  politicas: string;
  siguienteNumero: number;
  siguienteCobro: number;
  anticipoPct: number;
  formula: Formula;
}

export interface Calculo {
  modo: ModoCalculo;
  nombre: string;
  descripcion: string;
  cantidad: string;
  componentes: Componente[];
  catalogoId: string | null;
  docId: string | null;
}

export interface Datos {
  ajustes: Ajustes;
  catalogo: ItemCatalogo[];
  documentos: Documento[];
  insumos: Insumo[];
  calc: Calculo;
}
