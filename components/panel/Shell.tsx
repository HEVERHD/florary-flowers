'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { imprimir, useDatos, useEstadoSync, useImpresion, type EstadoSync } from '@/lib/almacen.ts';
import { authCliente } from '@/lib/authCliente.ts';
import { nombreArchivo } from '@/lib/negocio.ts';
import { DocumentoA4 } from './DocumentoA4.tsx';
import { Icono, Toast } from './ui.tsx';
import { DialogoConfirmacion } from './Confirmar.tsx';
import { Asistente } from './Asistente.tsx';
import { Instalar } from './Instalar.tsx';

/** Nombre de quien inició sesión (para el saludo del inicio). */
const UsuarioContexto = createContext('');
export const useNombreUsuario = () => useContext(UsuarioContexto);

type Enlace = { href: string; clave: string; texto: string; icono: () => React.JSX.Element; movil?: string };
const ENLACES: Enlace[] = [
  { href: '/panel', clave: 'inicio', texto: 'Panel', icono: Icono.panel, movil: 'Panel' },
  { href: '/panel/cotizaciones', clave: 'cotizaciones', texto: 'Cotizaciones', icono: Icono.documento, movil: 'Cotizar' },
  { href: '/panel/calcular', clave: 'calcular', texto: 'Calcular', icono: Icono.calcular, movil: 'Calcular' },
  { href: '/panel/cobros', clave: 'cobros', texto: 'Cuentas de cobro', icono: Icono.cobro, movil: 'Cobros' },
  { href: '/panel/clientes', clave: 'clientes', texto: 'Clientes', icono: Icono.clientes, movil: 'Clientes' },
  { href: '/panel/catalogo', clave: 'catalogo', texto: 'Catálogo e insumos', icono: Icono.insumos },
  { href: '/panel/fotos', clave: 'fotos', texto: 'Fotos', icono: Icono.fotos },
  { href: '/panel/ajustes', clave: 'ajustes', texto: 'Ajustes', icono: Icono.ajustes },
];

const TEXTO_SYNC: Record<EstadoSync, string> = {
  cargando: 'Cargando…', guardado: 'Guardado', pendiente: 'Cambios sin guardar', guardando: 'Guardando…', error: 'Sin conexión · reintentando',
};

function EstadoGuardado() {
  const e = useEstadoSync();
  return <span className={'sync sync-' + e} role="status">{TEXTO_SYNC[e]}</span>;
}

/** Cuántas solicitudes nuevas hay (se revisa al cambiar de página y cada 2 minutos). */
function useSolicitudesNuevas(ruta: string): number {
  const [n, setN] = useState(0);
  useEffect(() => {
    let vivo = true;
    const revisar = async () => {
      try {
        const r = await fetch('/api/solicitudes', { cache: 'no-store' });
        if (r.ok && vivo) setN(((await r.json()).solicitudes as { estado: string }[]).filter((s) => s.estado === 'nueva').length);
      } catch { /* sin conexión: se reintenta luego */ }
    };
    void revisar();
    const t = setInterval(revisar, 120_000);
    return () => { vivo = false; clearInterval(t); };
  }, [ruta]);
  return n;
}

/** En el editor (/panel/doc?id=…) se marca Cotizaciones o Cuentas de cobro según el documento abierto. */
function useSeccionActiva(ruta: string): string {
  const datos = useDatos();
  const [idDoc, setIdDoc] = useState<string | null>(null);
  useEffect(() => { setIdDoc(ruta.startsWith('/panel/doc') ? new URLSearchParams(window.location.search).get('id') : null); }, [ruta]);
  if (ruta.startsWith('/panel/doc')) return datos?.documentos.find((d) => d.id === idDoc)?.tipo === 'cobro' ? 'cobros' : 'cotizaciones';
  if (ruta === '/panel') return 'inicio';
  return ENLACES.find((e) => e.href !== '/panel' && ruta.startsWith(e.href))?.clave ?? '';
}

export function Shell({ children, usuario, correo, asistenteActivo }: { children: ReactNode; usuario: string; correo: string; asistenteActivo: boolean }) {
  const ruta = usePathname();
  const nuevas = useSolicitudesNuevas(ruta);
  const activa = useSeccionActiva(ruta);
  const [menuAbierto, setMenuAbierto] = useState(false);
  useEffect(() => { setMenuAbierto(false); }, [ruta]);
  useEffect(() => {
    if (!menuAbierto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAbierto(false); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [menuAbierto]);

  const salir = async () => { await authCliente.signOut(); window.location.href = '/panel'; };
  const insignia = (clave: string) => clave === 'clientes' && nuevas > 0
    ? <span className="insignia" aria-label={`${nuevas} solicitudes nuevas`}>{nuevas}</span> : null;

  return (
    <>
      <div className="app">
        <aside className={'lateral' + (menuAbierto ? ' abierto' : '')} id="menu-panel" aria-label="Menú del panel">
          <Link href="/panel" className="perfil" aria-label="Ir al inicio del panel">
            <span className="perfil-logo"><img src="/assets/logo-crema.png" alt="" /></span>
            <span className="perfil-nombre">{usuario}<small>Florary · Panel</small></span>
          </Link>
          <nav className="menu">
            {ENLACES.map(({ href, clave, texto, icono: I }) => (
              <Link key={clave} href={href} className={activa === clave ? 'activo' : ''} aria-current={activa === clave ? 'page' : undefined}>
                <I /><span>{texto}</span>{insignia(clave)}
              </Link>
            ))}
          </nav>
          <div className="lateral-pie">
            <Instalar />
            <EstadoGuardado />
            <span className="lateral-correo" title={correo}>{correo}</span>
            <button className="enlace-salir" type="button" onClick={salir}><Icono.salir /> Cerrar sesión</button>
          </div>
        </aside>
        {menuAbierto && <button type="button" className="velo" aria-label="Cerrar menú" onClick={() => setMenuAbierto(false)} />}

        <header className="barra-movil">
          <button type="button" className="btn icono" aria-label="Abrir menú" aria-expanded={menuAbierto} aria-controls="menu-panel" onClick={() => setMenuAbierto(true)}><Icono.menu /></button>
          <Link href="/panel" className="barra-movil-logo" aria-label="Inicio"><img src="/assets/logo-verde.png" alt="Florary" /></Link>
          <EstadoGuardado />
        </header>

        <main className="main"><UsuarioContexto.Provider value={usuario}>{children}</UsuarioContexto.Provider></main>

        <nav className="nav-movil" aria-label="Accesos rápidos">
          {ENLACES.filter((e) => e.movil).map(({ href, clave, movil, icono: I }) => (
            <Link key={clave} href={href} className={activa === clave ? 'activo' : ''}><I /><span>{movil}</span>{insignia(clave)}</Link>
          ))}
        </nav>
      </div>
      <ZonaImpresion />
      <Toast />
      <DialogoConfirmacion />
      <Asistente activo={asistenteActivo} />
    </>
  );
}

/** Renderiza el documento a imprimir fuera de la app y abre el diálogo "Guardar como PDF". */
function ZonaImpresion() {
  const doc = useImpresion();
  const datos = useDatos();
  useEffect(() => {
    if (!doc) return;
    const titulo = document.title;
    document.title = nombreArchivo(doc, datos?.ajustes);
    const fin = () => { document.title = titulo; imprimir(null); };
    window.addEventListener('afterprint', fin, { once: true });
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('#print-root img'));
    let cancelado = false;
    Promise.all(imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))))
      .then(() => setTimeout(() => { if (!cancelado) window.print(); }, 50));
    return () => { cancelado = true; window.removeEventListener('afterprint', fin); };
  }, [doc]); // eslint-disable-line react-hooks/exhaustive-deps -- solo al pedir una impresión
  if (!doc || !datos) return null;
  return <div id="print-root"><DocumentoA4 doc={doc} ajustes={datos.ajustes} cliente={datos.clientes.find((c) => c.id === doc.clienteId)} /></div>;
}
