import type { Metadata } from 'next';
import Link from 'next/link';
import { NEGOCIO } from '@/lib/config.ts';

export const metadata: Metadata = {
  title: 'Política de tratamiento de datos · Florary',
  description: 'Cómo Florary Flowers & Events trata los datos personales que recibe desde su página.',
};

/**
 * Política de tratamiento de datos personales (Ley 1581 de 2012 y Decreto 1377 de 2013, Colombia).
 * Texto base: conviene que el negocio lo revise con un abogado antes de publicarlo en producción.
 */
export default function Privacidad() {
  return (
    <main className="legal" id="contenido">
      <Link href="/" className="legal-volver">← Volver al inicio</Link>
      <p className="sobretitulo oscuro">Habeas data</p>
      <h1>Política de tratamiento de <em>datos personales</em></h1>
      <p className="legal-fecha">Vigente desde el 30 de noviembre de 2026</p>

      <h2>1. Responsable</h2>
      <p>{NEGOCIO.nombre} (Florary | Flores &amp; Eventos), {NEGOCIO.ciudad}. Contacto: <a href={`mailto:${NEGOCIO.correo}`}>{NEGOCIO.correo}</a> · WhatsApp {NEGOCIO.whatsappVisible}.</p>

      <h2>2. Qué datos recogemos</h2>
      <p>Cuando nos escribes desde el formulario: nombre, correo electrónico, teléfono y los datos de tu evento que decidas compartir (servicio, fecha, lugar, número de invitados, presupuesto estimado y tu mensaje). No pedimos datos sensibles.</p>

      <h2>3. Para qué los usamos</h2>
      <p>Solo para responder tu solicitud, preparar y enviarte cotizaciones, coordinar el servicio contratado y emitir las cuentas de cobro correspondientes. No los vendemos ni los usamos para publicidad de terceros.</p>

      <h2>4. Con quién los compartimos</h2>
      <p>Con nadie para fines comerciales. Se almacenan en proveedores tecnológicos que nos prestan servicios de alojamiento y base de datos, con medidas de seguridad y acceso restringido al equipo de Florary.</p>

      <h2>5. Cuánto tiempo los conservamos</h2>
      <p>Mientras sea necesario para atender tu solicitud o el servicio contratado y cumplir obligaciones legales. Las solicitudes que no se convierten en un servicio se eliminan a más tardar a los 12 meses.</p>

      <h2>6. Tus derechos</h2>
      <p>Como titular puedes conocer, actualizar, rectificar y pedir la supresión de tus datos, solicitar prueba de la autorización, revocarla y presentar quejas ante la Superintendencia de Industria y Comercio. Para ejercerlos escríbenos a <a href={`mailto:${NEGOCIO.correo}`}>{NEGOCIO.correo}</a>; respondemos consultas en un máximo de 10 días hábiles y reclamos en 15 días hábiles.</p>

      <h2>7. Autorización</h2>
      <p>Al marcar la casilla del formulario autorizas el tratamiento de tus datos para las finalidades descritas. Puedes revocar esta autorización en cualquier momento por los canales indicados.</p>
    </main>
  );
}
