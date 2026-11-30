import { NEGOCIO, enlaceWhatsApp } from '@/lib/config.ts';
import { FormularioCotizacion } from './FormularioCotizacion.tsx';
import { IconoWhatsApp, Ilus, SpriteBotanico, type NombreIlustracion } from './Ilustraciones.tsx';
import { Interacciones } from './Interacciones.tsx';
import { Carrusel } from './Carrusel.tsx';
import { BotonVideo, VideoFondo } from './Video.tsx';
import { videoInicio } from '@/lib/servidor/cloudinary.ts';
import { fotosPublicas } from '@/lib/servidor/fotosRepo.ts';
import { claveMaps } from '@/lib/servidor/mapas.ts';
import { ajustesNegocio } from '@/lib/servidor/deps.ts';

const SALUDO = enlaceWhatsApp('Hola Florary 🌿, quiero cotizar un evento.');
const INSTAGRAM = `https://www.instagram.com/${NEGOCIO.instagram.toLowerCase()}/`;

const SERVICIOS: { titulo: string; texto: string; ilus: NombreIlustracion; tono: number }[] = [
  { titulo: 'Bodas y ceremonias', texto: 'Arcos, hupa, altar, camino de novia y mesa de ceremonia, coordinados con tu estilo.', ilus: 'anillo', tono: 1 },
  { titulo: 'Centros de mesa', texto: 'Redondos, alargados, bajos y tupidos o altos, con peceras, botellitas de cristal y velas.', ilus: 'hortensia', tono: 2 },
  { titulo: 'Ramos y bouquets', texto: 'Ramos de novia, mini bouquets y topiarios para damas, pensados para las fotos.', ilus: 'rosa', tono: 3 },
  { titulo: 'Ambientación de espacios', texto: 'Columnas de entrada, balcones, escaleras y fachadas cubiertas de flores y follajes.', ilus: 'rama', tono: 4 },
  { titulo: 'Mesas de postres y buffet', texto: 'Bases metálicas altas, candelabros y arreglos que enmarcan la comida y la torta.', ilus: 'eucalipto', tono: 2 },
  { titulo: 'Eventos corporativos', texto: 'Centros de mesa corporativos, recepciones, lanzamientos y cenas de empresa.', ilus: 'copa', tono: 1 },
];
const PASOS = [
  ['Cuéntanos tu evento', 'Fecha, lugar, número de invitados y la paleta de colores que sueñas.'],
  ['Recibe tu cotización', 'Una propuesta detallada ítem por ítem, en PDF, con los valores claros.'],
  ['Reserva la fecha', 'Con el 50 % confirmas tu reserva. El saldo, una semana antes del evento.'],
  ['Nosotros montamos', 'Llegamos con todo: transporte, montaje y desmontaje incluidos.'],
];
const TIPOS = ['Bodas', 'Eventos', 'Corporativos', 'Bodas', 'Eventos', 'Corporativos'];

/** Mapa de la página: el taller (si el negocio lo permite en Ajustes) o Cartagena en general. */
async function datosMapa() {
  if (!claveMaps()) return null;
  const negocioId = (process.env.FLORARY_NEGOCIO_ID ?? '').replace(/^"|"$/g, '').trim();
  const n = negocioId && process.env.DATABASE_URL ? (await ajustesNegocio(negocioId).catch(() => null))?.negocio : null;
  const taller = n?.mostrarTallerEnMapa && n.direccionTaller?.trim() ? n.direccionTaller.trim() : '';
  const consulta = taller || 'Cartagena de Indias, Bolívar, Colombia';
  return {
    enlace: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`,
    alt: taller ? `Mapa con la ubicación del taller de Florary: ${taller}` : 'Mapa de Cartagena de Indias, donde trabajamos',
    leyenda: taller ? `Nuestro taller: ${taller}` : 'Llevamos tus flores a cualquier lugar de Cartagena y alrededores.',
  };
}

export default async function Inicio() {
  const [fotos, mapa] = await Promise.all([fotosPublicas(), datosMapa()]);
  const video = videoInicio();
  return (
    <>
      <SpriteBotanico />
      <a className="saltar" href="#contenido">Saltar al contenido</a>

      <header className="barra" id="barra">
        <a href="#inicio" className="barra-logo" aria-label="Florary, inicio"><img src="/assets/logo-crema.png" alt="Florary Flowers & Events" /></a>
        <nav className="barra-nav" aria-label="Principal">
          <a href="#servicios">Servicios</a>
          <a href="#proceso">Cómo trabajamos</a>
          <a href="#eventos">Eventos</a>
          <a href="#cotizar">Contacto</a>
        </nav>
        <a className="boton boton-claro barra-cta" href={SALUDO} target="_blank" rel="noopener noreferrer">Cotiza por WhatsApp</a>
      </header>

      <main id="contenido">
        <section className={'hero' + (video ? ' con-video' : '')} id="inicio">
          {video && <VideoFondo bucle={video.bucle} bucleMovil={video.bucleMovil} portada={video.portada} />}
          <div className="hero-fondo" aria-hidden="true">
            <Ilus nombre="rama" className="hero-rama r1" />
            <Ilus nombre="eucalipto" className="hero-rama r2" />
            <span className="punto p1" /><span className="punto p2" /><span className="punto p3" />
          </div>
          <div className="hero-texto revelar">
            <p className="sobretitulo">Florary | Flores &amp; Eventos · Cartagena</p>
            <h1>Diseños y experiencias florales para momentos <em>inolvidables</em></h1>
            <p className="hero-sub">Bodas · Eventos · Corporativos. Diseñamos, montamos y desmontamos: tú solo disfrutas.</p>
            <div className="hero-acciones">
              {/* Un solo llamado principal: baja a Contacto, donde están todas las opciones. */}
              <a className="boton boton-crema cta-evento" href="#cotizar">Cotizar mi evento</a>
              <a className="boton boton-linea solo-escritorio" href="#servicios">Ver servicios</a>
            </div>
            <ul className="hero-datos">
              <li><strong>A tu medida</strong><span>Cada propuesta se diseña desde cero</span></li>
              <li><strong>Todo incluido</strong><span>Transporte, montaje y desmontaje</span></li>
              <li><strong>Cotización clara</strong><span>Detallada ítem por ítem, en PDF</span></li>
            </ul>
          </div>
          {!video && <div className="hero-arco revelar" aria-hidden="true">
            <div className="arco">
              <div className="arco-mancha m1" />
              <div className="arco-mancha m2" />
              <Ilus nombre="rosa" className="arco-flor f-rosa" />
              <Ilus nombre="hortensia" className="arco-flor f-hortensia" />
              <Ilus nombre="rama" className="arco-flor f-rama" />
              <Ilus nombre="eucalipto" className="arco-flor f-euca" />
              <img className="arco-logo" src="/assets/logo-crema.png" alt="" />
            </div>
            <div className="sello"><span>Flowers</span><span>&amp;</span><span>Events</span></div>
          </div>}
        </section>

        <div className="cinta" aria-hidden="true">
          <div className="cinta-pista">
            {[...TIPOS, ...TIPOS].map((t, i) => <span key={i}>{t}<i> ✿</i></span>)}
          </div>
        </div>

        <section className="seccion" id="servicios">
          <div className="seccion-cab revelar">
            <p className="sobretitulo oscuro">Lo que hacemos</p>
            <h2>Cada espacio, <em>en flor</em></h2>
            <p>Desde un ramo hasta la ambientación completa del lugar. Trabajamos con flores frescas, follajes y la paleta de colores de tu evento.</p>
          </div>
          <div className="servicios">
            {SERVICIOS.map((s) => (
              <article className="servicio revelar" key={s.titulo}>
                <div className={`servicio-ilus tono-${s.tono}`}><Ilus nombre={s.ilus} /></div>
                <h3>{s.titulo}</h3>
                <p>{s.texto}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="frase revelar">
          <Ilus nombre="rama" className="frase-rama" />
          <blockquote>“Cuidamos cada detalle, desde la primera flor hasta el último <em>desmontaje</em>.”</blockquote>
          <p>— Florary | Flores &amp; Eventos</p>
        </section>

        <section className="seccion" id="proceso">
          <div className="seccion-cab revelar">
            <p className="sobretitulo oscuro">Cómo trabajamos</p>
            <h2>De la idea al <em>montaje</em>, en cuatro pasos</h2>
            {video && <BotonVideo completo={video.completo} portada={video.portada} />}
          </div>
          <ol className="pasos">
            {PASOS.map(([t, p], i) => (
              <li className="paso revelar" key={t}><span className="paso-num">{String(i + 1).padStart(2, '0')}</span><h3>{t}</h3><p>{p}</p></li>
            ))}
          </ol>
        </section>

        <section className="eventos" id="eventos">
          <div className="eventos-texto revelar">
            <p className="sobretitulo">Inspiración</p>
            <h2>Mira nuestros montajes <em>reales</em></h2>
            <p>Publicamos cada evento en Instagram: arcos, centros de mesa, balcones y escaleras floridas en Cartagena.</p>
            <a className="boton boton-crema" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">Ver @{NEGOCIO.instagram}</a>
          </div>
          {fotos.length > 0 ? (
            <div className="revelar"><Carrusel fotos={fotos} /></div>
          ) : (
            <div className="mosaico revelar" aria-hidden="true">
              <div className="tesela t1"><Ilus nombre="rosa" /><span>Bodas</span></div>
              <div className="tesela t2"><Ilus nombre="hortensia" /><span>Centros de mesa</span></div>
              <div className="tesela t3"><Ilus nombre="rama" /><span>Espacios</span></div>
            </div>
          )}
        </section>

        <section className="seccion cotizar" id="cotizar">
          <div className="cotizar-caja revelar">
            <div className="cotizar-info">
              <p className="sobretitulo oscuro">Cotiza sin compromiso</p>
              <h2>Hablemos de tu <em>evento</em></h2>
              <p>Escríbenos directo o cuéntanos de tu evento en el formulario: lo recibimos de inmediato y te dejamos el mensaje listo para seguir por WhatsApp.</p>
              <div className="contacto-acciones">
                <a className="boton boton-whatsapp" href={SALUDO} target="_blank" rel="noopener noreferrer"><IconoWhatsApp />Escríbenos por WhatsApp</a>
                <a className="boton boton-borde" href={INSTAGRAM} target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
                  Ver Instagram
                </a>
              </div>
              <ul className="contacto">
                <li>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                  {NEGOCIO.ciudad}
                </li>
                <li>
                  <IconoWhatsApp />
                  <a href={SALUDO} target="_blank" rel="noopener noreferrer">{NEGOCIO.whatsappVisible}</a>
                </li>
                <li>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.6" /><circle cx="17.5" cy="6.5" r="1" fill="currentColor" /></svg>
                  <a href={INSTAGRAM} target="_blank" rel="noopener noreferrer">@{NEGOCIO.instagram}</a>
                </li>
                <li>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
                  {NEGOCIO.correo}
                </li>
              </ul>
              {mapa && (
                <figure className="mapa">
                  <a className="mapa-marco" href={mapa.enlace} target="_blank" rel="noopener noreferrer" aria-label="Abrir la ubicación en Google Maps">
                    <img src="/api/mapa" alt={mapa.alt} loading="lazy" width={640} height={380} />
                    <span className="mapa-boton">
                      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="1.8" /><circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" /></svg>
                      Abrir en Google Maps
                    </span>
                  </a>
                  <figcaption>{mapa.leyenda}</figcaption>
                </figure>
              )}
              <p className="contacto-o"><span>o déjanos los datos de tu evento</span></p>
            </div>
            <FormularioCotizacion />
          </div>
        </section>
      </main>

      <footer className="pie">
        <img src="/assets/logo-crema.png" alt="Florary Flowers & Events" className="pie-logo" />
        <p>Diseños y experiencias florales para momentos inolvidables · Cartagena | Col</p>
        <p className="pie-legal">© {new Date().getFullYear()} Florary Flowers &amp; Events. Esta página no usa cookies. Los datos del formulario se usan solo para responder tu solicitud · <a href="/privacidad">Política de datos</a></p>
        {/* Panel en otro layout raíz: <a> normal (carga completa), no <Link>. El panel exige Google + lista de miembros. */}
        <a className="pie-acceso" href="/panel" rel="nofollow">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="1.6" /></svg>
          Acceso equipo
        </a>
      </footer>

      <a className="flotante solo-escritorio" href={SALUDO} target="_blank" rel="noopener noreferrer" aria-label="Escríbenos por WhatsApp"><IconoWhatsApp /></a>

      {/* Barra inferior solo en celular: lo más relevante a un toque. */}
      <nav className="barra-movil solo-movil" aria-label="Accesos rápidos">
        <a href="#servicios">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21c-4-3-7-6-7-10a7 7 0 0 1 14 0c0 4-3 7-7 10z" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M12 7v8M9 11h6" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          Servicios
        </a>
        <a href="#cotizar">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" strokeWidth="1.7" /><path d="M3 7l9 6 9-6" fill="none" stroke="currentColor" strokeWidth="1.7" /></svg>
          Contacto
        </a>
        <a className="barra-movil-wa" href={SALUDO} target="_blank" rel="noopener noreferrer">
          <IconoWhatsApp />
          WhatsApp
        </a>
      </nav>
      <Interacciones />
    </>
  );
}
