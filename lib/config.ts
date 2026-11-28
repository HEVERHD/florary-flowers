/** Datos públicos del negocio que usa la página para clientes. */
export const NEGOCIO = {
  nombre: 'Florary Flowers & Events',
  ciudad: 'Cartagena de Indias, Colombia',
  /** WhatsApp en formato internacional, solo dígitos (+57 310 510 0928). */
  whatsapp: '573105100928',
  whatsappVisible: '+57 310 510 0928',
  instagram: 'Florary_events',
  correo: 'inflorary@gmail.com',
};

export const enlaceWhatsApp = (texto: string): string =>
  `https://wa.me/${NEGOCIO.whatsapp}?text=${encodeURIComponent(texto)}`;
