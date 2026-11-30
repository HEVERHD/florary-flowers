'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { JSX } from 'react';
import { mutar, useDatos } from '@/lib/almacen.ts';
import { fechaCorta, pesos } from '@/lib/formato.ts';
import { codigoDoc, montos, nuevoDocumento, proximoConsecutivo } from '@/lib/negocio.ts';
import type { Documento } from '@/lib/tipos.ts';
import { useNombreUsuario } from './Shell.tsx';
import { Cargando, Icono } from './ui.tsx';

const TEXTO_ESTADO: Record<Documento['estado'], string> = { borrador: 'Borrador', enviada: 'Enviada', aprobada: 'Aprobada', pagada: 'Pagada' };

type Acceso = { titulo: string; detalle: string; icono: () => JSX.Element; tono?: 'oscuro' | 'terracota'; href?: string; accion?: () => void };

export function Inicio() {
  const datos = useDatos();
  const router = useRouter();
  const usuario = useNombreUsuario();
  if (!datos) return <Cargando />;

  // Primer nombre de quien inició sesión (si Google no da nombre, la parte del correo antes de @).
  const nombre = (usuario.includes('@') ? usuario.split('@')[0] : usuario.trim().split(/\s+/)[0]) || 'Florary';
  const a = datos.ajustes;
  const docs = datos.documentos;
  const cotizaciones = docs.filter((d) => d.tipo === 'cotizacion');
  const porAprobar = cotizaciones.filter((d) => d.estado === 'enviada');
  const aprobadas = cotizaciones.filter((d) => d.estado === 'aprobada' || d.estado === 'pagada');
  const insumosConCosto = datos.insumos.filter((i) => i.precio > 0).length;
  const valorAprobado = aprobadas.reduce((s, d) => s + montos(d, a.anticipoPct).total, 0);
  const porCobrar = docs.filter((d) => d.tipo === 'cobro' && d.estado !== 'pagada').reduce((s, d) => s + montos(d, a.anticipoPct).aPagar, 0);
  const proximo = codigoDoc({ tipo: 'cotizacion', numero: proximoConsecutivo(datos, 'cotizacion') }, a);
  const recientes = [...docs].sort((x, y) => (y.actualizado ?? y.creado ?? 0) - (x.actualizado ?? x.creado ?? 0)).slice(0, 5);

  const abrir = (id: string) => router.push(`/panel/doc?id=${encodeURIComponent(id)}`);
  const crear = (tipo: Documento['tipo']) => {
    let id = '';
    mutar((dt) => { id = nuevoDocumento(dt, tipo).id; }, true);
    abrir(id);
  };
  const modoArreglo = () => mutar((dt) => { dt.calc.modo = 'arreglo'; });

  const accesos: Acceso[] = [
    { titulo: 'Nueva cotización', detalle: 'Crea y descarga el PDF', icono: Icono.mas, tono: 'oscuro', accion: () => crear('cotizacion') },
    { titulo: 'Cotizar arreglos', detalle: 'Calcula precios con tu fórmula', icono: Icono.calcular, tono: 'terracota', href: '/panel/calcular', accion: modoArreglo },
    { titulo: 'Nueva cuenta de cobro', detalle: 'Cobra un servicio', icono: Icono.cobro, accion: () => crear('cobro') },
    { titulo: 'Cotizaciones', detalle: 'Lista y estados', icono: Icono.documento, href: '/panel/cotizaciones' },
    { titulo: 'Cuentas de cobro', detalle: 'Historial de cobros', icono: Icono.cobro, href: '/panel/cobros' },
    { titulo: 'Clientes', detalle: 'Datos y solicitudes', icono: Icono.clientes, href: '/panel/clientes' },
    { titulo: 'Catálogo e insumos', detalle: 'Arreglos, flores y costos', icono: Icono.insumos, href: '/panel/catalogo' },
    { titulo: 'Fotos', detalle: 'Galería de la página', icono: Icono.fotos, href: '/panel/fotos' },
    { titulo: 'Ajustes', detalle: 'Logo, firma y datos', icono: Icono.ajustes, href: '/panel/ajustes' },
  ];

  const stats = [
    { k: 'Cotizaciones', v: cotizaciones.length, d: 'En total', i: Icono.documento, href: '/panel/cotizaciones' },
    { k: 'Por aprobar', v: porAprobar.length, d: 'Enviadas al cliente', i: Icono.reloj, href: '/panel/cotizaciones?estado=enviada' },
    { k: 'Aprobadas', v: aprobadas.length, d: 'Listas para montar', i: Icono.check, href: '/panel/cotizaciones?estado=aprobada' },
    { k: 'Insumos', v: insumosConCosto, d: 'Con costo registrado', i: Icono.insumos, href: '/panel/catalogo' },
  ];

  return (
    <div className="tablero">
      <div className="cabecera">
        <div>
          <p className="eyebrow">Panel</p>
          <h1 className="titulo">Hola, {nombre}, <span className="titulo-suave">bienvenido a tu espacio</span></h1>
          <p className="subtitulo">Cotiza, ajusta precios y descarga el PDF listo para enviar a tu cliente.</p>
        </div>
        <div className="acciones">
          <Link className="btn verde" href="/panel/calcular" onClick={modoArreglo}><Icono.calcular /> Cotizar arreglos</Link>
          <button className="btn primario" type="button" onClick={() => crear('cotizacion')}><Icono.mas /> Nueva cotización</button>
        </div>
      </div>

      <div className="resumen">
        {stats.map(({ k, v, d, i: I, href }) => (
          <Link key={k} href={href} className="resumen-tarjeta">
            <span className="resumen-k">{k}<I /></span>
            <span className="resumen-v">{v}</span>
            <span className="resumen-d">{d}</span>
          </Link>
        ))}
      </div>

      <section className="bloque">
        <p className="eyebrow">Accesos directos</p>
        <h2 className="bloque-titulo">Sigue avanzando</h2>
        <div className="accesos">
          {accesos.map(({ titulo, detalle, icono: I, tono, href, accion }) => {
            const cuerpo = <>
              <span className={'atajo-icono' + (tono ? ' ' + tono : '')}><I /></span>
              <span className="atajo-texto"><strong>{titulo}</strong><small>{detalle}</small></span>
              <span className="atajo-flecha"><Icono.flecha /></span>
            </>;
            return href
              ? <Link key={titulo} href={href} className="atajo" onClick={accion}>{cuerpo}</Link>
              : <button key={titulo} type="button" className="atajo" onClick={accion}>{cuerpo}</button>;
          })}
        </div>
      </section>

      <div className="tablero-pie">
        <section className="bloque">
          <div className="bloque-cab">
            <h2 className="bloque-titulo">Documentos recientes</h2>
            <Link href="/panel/cotizaciones" className="enlace-ver">Ver todas</Link>
          </div>
          {recientes.length === 0 ? (
            <div className="vacio"><img src="/assets/logo-verde.png" alt="" /><p>Aún no tienes cotizaciones. Crea la primera.</p></div>
          ) : (
            <ul className="recientes">
              {recientes.map((d) => (
                <li key={d.id}>
                  <button type="button" onClick={() => abrir(d.id)}>
                    <span className="reciente-icono">{d.tipo === 'cobro' ? <Icono.cobro /> : <Icono.documento />}</span>
                    <span className="reciente-info">
                      <strong>{d.cliente || 'Sin cliente'}</strong>
                      <small><code>{codigoDoc(d, a)}</code> · {fechaCorta(d.fechaDoc)}</small>
                    </span>
                    <span className="reciente-valor">
                      <strong>{pesos(montos(d, a.anticipoPct).aPagar)}</strong>
                      <span className={'pill ' + d.estado}>{TEXTO_ESTADO[d.estado]}</span>
                    </span>
                    <span className="atajo-flecha"><Icono.flecha /></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="tablero-lado">
          <div className="bloque punteado">
            <p className="eyebrow">Próximo consecutivo</p>
            <p className="consecutivo">{proximo}</p>
            <p className="ayuda">Se asigna solo al crear una cotización.</p>
          </div>
          <div className="bloque">
            <p className="eyebrow">Valor aprobado</p>
            <p className="cifra">{pesos(valorAprobado)}</p>
            <p className="ayuda">Suma de las cotizaciones aprobadas.</p>
          </div>
          <div className="bloque">
            <p className="eyebrow">Por cobrar</p>
            <p className="cifra">{pesos(porCobrar)}</p>
            <p className="ayuda">Cuentas de cobro sin marcar como pagadas.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
