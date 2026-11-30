'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import { imprimir, useDatos, useEstadoSync, useImpresion, type EstadoSync } from '@/lib/almacen.ts';
import { authCliente } from '@/lib/authCliente.ts';
import { nombreArchivo } from '@/lib/negocio.ts';
import { DocumentoA4 } from './DocumentoA4.tsx';
import { Icono, Toast } from './ui.tsx';

const ENLACES = [
  { href: '/panel', clave: 'inicio', texto: 'Documentos', icono: Icono.inicio },
  { href: '/panel/calcular', clave: 'calcular', texto: 'Calcular', icono: Icono.calcular },
  { href: '/panel/catalogo', clave: 'catalogo', texto: 'Catálogo', icono: Icono.catalogo },
  { href: '/panel/fotos', clave: 'fotos', texto: 'Fotos', icono: Icono.fotos },
  { href: '/panel/ajustes', clave: 'ajustes', texto: 'Ajustes', icono: Icono.ajustes },
] as const;

const TEXTO_SYNC: Record<EstadoSync, string> = {
  cargando: 'Cargando…', guardado: 'Guardado', pendiente: 'Cambios sin guardar', guardando: 'Guardando…', error: 'Sin conexión · reintentando',
};

function EstadoGuardado() {
  const e = useEstadoSync();
  return <span className={'sync sync-' + e} role="status">{TEXTO_SYNC[e]}</span>;
}

export function Shell({ children, usuario }: { children: ReactNode; usuario: string }) {
  const ruta = usePathname();
  const activo = (href: string) => (href === '/panel' ? ruta === '/panel' || ruta.startsWith('/panel/doc') : ruta.startsWith(href));
  return (
    <>
      <div className="app">
        <header className="topbar">
          <Link href="/panel" className="brand" aria-label="Inicio"><img src="/assets/logo-crema.png" alt="Florary" /></Link>
          <nav className="nav">
            {ENLACES.map(({ href, clave, texto, icono: I }) => (
              <Link key={clave} href={href} className={activo(href) ? 'activo' : ''}><I /><span>{texto}</span></Link>
            ))}
          </nav>
          <div className="usuario">
            <EstadoGuardado />
            <button className="btn chico" type="button" title={usuario} onClick={async () => { await authCliente.signOut(); window.location.href = '/panel'; }}>Salir</button>
          </div>
        </header>
        <main className="main">{children}</main>
      </div>
      <ZonaImpresion />
      <Toast />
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
  return <div id="print-root"><DocumentoA4 doc={doc} ajustes={datos.ajustes} /></div>;
}
