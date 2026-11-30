/** Opciones del formulario de la página pública (compartidas con la validación del servidor y el panel). */
export const SERVICIOS = [
  'Decoración floral de boda',
  'Ramos y flores para novia',
  'Evento social (cumpleaños, quince, aniversario)',
  'Evento corporativo',
  'Otro',
] as const;

export const ESTILOS_LUGAR = [
  'Playa',
  'Terraza u hotel',
  'Casa colonial / Centro Histórico',
  'Hacienda o finca',
  'Salón de eventos',
  'Aún no lo sé',
] as const;

export const INVITADOS = [
  'Íntima (hasta 50 invitados)',
  'Mediana (50 a 100 invitados)',
  'Grande (100 a 200 invitados)',
  'Más de 200 invitados',
] as const;

export const PRESUPUESTOS = [
  'Menos de $10 millones COP',
  '$10 a $20 millones COP',
  '$20 a $30 millones COP',
  '$30 a $40 millones COP',
  '$40 a $50 millones COP',
  '$50 millones COP o más',
  'Aún no lo sé',
] as const;

export const PREFIJOS_PAIS = [
  { codigo: '+57', pais: 'Colombia', bandera: '🇨🇴' },
  { codigo: '+1', pais: 'Estados Unidos / Canadá', bandera: '🇺🇸' },
  { codigo: '+34', pais: 'España', bandera: '🇪🇸' },
  { codigo: '+52', pais: 'México', bandera: '🇲🇽' },
  { codigo: '+507', pais: 'Panamá', bandera: '🇵🇦' },
  { codigo: '+58', pais: 'Venezuela', bandera: '🇻🇪' },
  { codigo: '+593', pais: 'Ecuador', bandera: '🇪🇨' },
  { codigo: '+51', pais: 'Perú', bandera: '🇵🇪' },
  { codigo: '+56', pais: 'Chile', bandera: '🇨🇱' },
  { codigo: '+54', pais: 'Argentina', bandera: '🇦🇷' },
  { codigo: '+44', pais: 'Reino Unido', bandera: '🇬🇧' },
  { codigo: '+49', pais: 'Alemania', bandera: '🇩🇪' },
  { codigo: '+33', pais: 'Francia', bandera: '🇫🇷' },
  { codigo: '+39', pais: 'Italia', bandera: '🇮🇹' },
] as const;
