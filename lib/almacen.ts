'use client';

import { useSyncExternalStore } from 'react';
import { calcVacio, normalizar } from './datosIniciales.ts';
import type { Ajustes, Calculo, Cliente, Datos, Documento, Insumo, ItemCatalogo } from './tipos.ts';

/**
 * Almacén del panel.
 * - Los datos del negocio viven en la base de datos (API /api/datos y /api/sync).
 * - Cada cambio se aplica al instante en pantalla y se sincroniza en segundo plano,
 *   enviando solo lo que cambió (diferencias contra la última versión guardada).
 * - El borrador de la calculadora es por dispositivo (localStorage).
 */
const CLAVE_CALC = 'florary.calc.v1';

export type EstadoSync = 'cargando' | 'guardado' | 'pendiente' | 'guardando' | 'error';

let datos: Datos | null = null;
let errorCarga: string | null = null;
let version = 0;
const oyentes = new Set<() => void>();
let temporizador: ReturnType<typeof setTimeout> | undefined;
let enCurso = false;
let otraVez = false;
let estadoSync: EstadoSync = 'cargando';
const oyentesSync = new Set<() => void>();

// Última versión confirmada por el servidor (id → JSON) para calcular diferencias.
let base = { documentos: new Map<string, string>(), catalogo: new Map<string, string>(), insumos: new Map<string, string>(), clientes: new Map<string, string>(), ajustes: '' };

function fijarBase(d: Datos) {
  base = {
    documentos: new Map(d.documentos.map((x) => [x.id, JSON.stringify(x)])),
    catalogo: new Map(d.catalogo.map((x) => [x.id, JSON.stringify(x)])),
    insumos: new Map(d.insumos.map((x) => [x.id, JSON.stringify(x)])),
    clientes: new Map(d.clientes.map((x) => [x.id, JSON.stringify(x)])),
    ajustes: JSON.stringify(d.ajustes),
  };
}

function notificar(): void {
  version++;
  oyentes.forEach((l) => l());
}
function ponerSync(e: EstadoSync) {
  estadoSync = e;
  oyentesSync.forEach((l) => l());
}

function leerCalc(): Calculo {
  try {
    const c = JSON.parse(localStorage.getItem(CLAVE_CALC) ?? 'null');
    if (c && Array.isArray(c.componentes)) return c;
  } catch { /* sin borrador */ }
  return calcVacio();
}

let cargaIniciada = false;
async function cargar(): Promise<void> {
  if (cargaIniciada) return;
  cargaIniciada = true;
  try {
    const r = await fetch('/api/datos', { cache: 'no-store', credentials: 'same-origin' });
    if (r.status === 401) { window.location.reload(); return; }
    if (!r.ok) throw new Error(String(r.status));
    const d = normalizar({ ...(await r.json()), calc: leerCalc() });
    if (!d) throw new Error('formato');
    datos = d;
    fijarBase(d);
    ponerSync('guardado');
  } catch {
    errorCarga = 'No se pudieron cargar los datos. Revisa tu conexión e intenta de nuevo.';
    cargaIniciada = false;
    ponerSync('error');
  }
  notificar();
}

function diferencias(d: Datos) {
  const cambio = <T extends { id: string }>(lista: T[], previo: Map<string, string>) => {
    const ids = new Set(lista.map((x) => x.id));
    return {
      guardar: lista.filter((x) => previo.get(x.id) !== JSON.stringify(x)),
      borrar: [...previo.keys()].filter((id) => !ids.has(id)),
    };
  };
  const cuerpo = {
    documentos: cambio<Documento>(d.documentos, base.documentos),
    catalogo: cambio<ItemCatalogo>(d.catalogo, base.catalogo),
    insumos: cambio<Insumo>(d.insumos, base.insumos),
    clientes: cambio<Cliente>(d.clientes, base.clientes),
    ...(JSON.stringify(d.ajustes) !== base.ajustes ? { ajustes: d.ajustes as Ajustes } : {}),
  };
  const vacio = !cuerpo.ajustes && (['documentos', 'catalogo', 'insumos', 'clientes'] as const).every((k) => !cuerpo[k].guardar.length && !cuerpo[k].borrar.length);
  return vacio ? null : cuerpo;
}

async function sincronizar(): Promise<void> {
  if (!datos) return;
  if (enCurso) { otraVez = true; return; }
  const cuerpo = diferencias(datos);
  if (!cuerpo) { ponerSync('guardado'); return; }
  const enviado = JSON.stringify(cuerpo);
  // Lo que se envía queda como nueva base solo si el servidor lo confirma.
  const instantanea = structuredClone({ documentos: datos.documentos, catalogo: datos.catalogo, insumos: datos.insumos, clientes: datos.clientes, ajustes: datos.ajustes });
  enCurso = true;
  ponerSync('guardando');
  try {
    const r = await fetch('/api/sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: enviado, credentials: 'same-origin' });
    if (r.status === 401) { window.location.reload(); return; }
    if (!r.ok) throw new Error(String(r.status));
    fijarBase({ ...instantanea, calc: datos.calc });
    ponerSync(diferencias(datos) ? 'pendiente' : 'guardado');
  } catch {
    ponerSync('error');
    clearTimeout(temporizador);
    temporizador = setTimeout(sincronizar, 5000); // reintento
  } finally {
    enCurso = false;
    if (otraVez) { otraVez = false; void sincronizar(); }
  }
}

/** Devuelve los datos cargados (lanza si aún no hay). */
export function obtener(): Datos {
  if (!datos) throw new Error('Datos no cargados');
  return datos;
}

/** Aplica un cambio en pantalla y programa la sincronización. */
export function mutar(cambio: (d: Datos) => void, inmediato = false): void {
  if (!datos) return;
  cambio(datos);
  notificar();
  try { localStorage.setItem(CLAVE_CALC, JSON.stringify(datos.calc)); } catch { /* sin almacenamiento local */ }
  ponerSync('pendiente');
  clearTimeout(temporizador);
  if (inmediato) void sincronizar();
  else temporizador = setTimeout(sincronizar, 800);
}

/** Reemplaza todo (restaurar respaldo): lo que no esté en el respaldo se borra en el servidor. */
export function reemplazar(nuevos: Datos): void {
  datos = nuevos;
  notificar();
  void sincronizar();
}

const suscribir = (l: () => void) => { oyentes.add(l); return () => oyentes.delete(l); };

/** Datos del negocio en el cliente; null mientras cargan (o en el render del servidor). */
export function useDatos(): Datos | null {
  const v = useSyncExternalStore(suscribir, () => version, () => -1);
  if (v === -1) return null;
  if (!datos && !errorCarga) void cargar();
  return datos;
}
export function useErrorCarga(): string | null {
  useSyncExternalStore(suscribir, () => version, () => -1);
  return errorCarga;
}
export function reintentarCarga(): void {
  errorCarga = null;
  notificar();
  void cargar();
}
export function useEstadoSync(): EstadoSync {
  return useSyncExternalStore((l) => { oyentesSync.add(l); return () => oyentesSync.delete(l); }, () => estadoSync, () => 'cargando');
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', (e) => {
    if (datos && diferencias(datos)) {
      void sincronizar();
      e.preventDefault(); // avisa que hay cambios sin guardar
    }
  });
}

/* ---------- avisos (toast) ---------- */
let aviso = { texto: '', n: 0 };
const oyentesAviso = new Set<() => void>();
export function avisar(texto: string): void {
  aviso = { texto, n: aviso.n + 1 };
  oyentesAviso.forEach((l) => l());
}
export function useAviso() {
  return useSyncExternalStore((l) => { oyentesAviso.add(l); return () => oyentesAviso.delete(l); }, () => aviso, () => aviso);
}

/* ---------- impresión ---------- */
let aImprimir: Documento | null = null;
const oyentesImp = new Set<() => void>();
export function imprimir(d: Documento | null): void {
  aImprimir = d;
  oyentesImp.forEach((l) => l());
}
export function useImpresion() {
  return useSyncExternalStore((l) => { oyentesImp.add(l); return () => oyentesImp.delete(l); }, () => aImprimir, () => null);
}
