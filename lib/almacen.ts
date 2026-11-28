'use client';

import { useSyncExternalStore } from 'react';
import { datosNuevos, normalizar } from './datosIniciales.ts';
import type { Datos, Documento } from './tipos.ts';

/**
 * Almacén del panel. Hoy guarda en el navegador (localStorage); para pasar a un backend
 * basta con reemplazar cargar()/escribir() por llamadas a la API, sin tocar las pantallas.
 * Misma clave y forma de datos que el prototipo, así los respaldos JSON sirven en ambos.
 */
const CLAVE = 'florary.cotizador.v1';

let datos: Datos | null = null;
let version = 0;
const oyentes = new Set<() => void>();
let temporizador: ReturnType<typeof setTimeout> | undefined;

function cargar(): Datos {
  try {
    const guardado = normalizar(JSON.parse(localStorage.getItem(CLAVE) ?? 'null'));
    if (guardado) return guardado;
  } catch { /* datos corruptos o almacenamiento bloqueado: se empieza de cero */ }
  return datosNuevos();
}

function escribir(): void {
  try {
    localStorage.setItem(CLAVE, JSON.stringify(datos));
  } catch {
    avisar('No se pudo guardar en este navegador. Descarga un respaldo en Ajustes.');
  }
}

export function obtener(): Datos {
  if (!datos) { datos = cargar(); escribir(); }
  return datos;
}

function notificar(): void {
  version++;
  oyentes.forEach((l) => l());
}

/** Aplica un cambio y guarda (con un pequeño retraso para no escribir en cada tecla). */
export function mutar(cambio: (d: Datos) => void, inmediato = false): void {
  cambio(obtener());
  notificar();
  clearTimeout(temporizador);
  if (inmediato) escribir();
  else temporizador = setTimeout(escribir, 300);
}

export function reemplazar(nuevos: Datos): void {
  datos = nuevos;
  escribir();
  notificar();
}

const suscribir = (l: () => void) => { oyentes.add(l); return () => oyentes.delete(l); };

/** Devuelve los datos en el cliente, o null durante el render del servidor. */
export function useDatos(): Datos | null {
  const v = useSyncExternalStore(suscribir, () => version, () => -1);
  return v === -1 ? null : obtener();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => { if (datos) { clearTimeout(temporizador); escribir(); } });
}

/* ---------- avisos (toast) ---------- */
let aviso = { texto: '', n: 0 };
const oyentesAviso = new Set<() => void>();
export function avisar(texto: string): void {
  aviso = { texto, n: aviso.n + 1 };
  oyentesAviso.forEach((l) => l());
}
export function useAviso() {
  return useSyncExternalStore(
    (l) => { oyentesAviso.add(l); return () => oyentesAviso.delete(l); },
    () => aviso,
    () => aviso,
  );
}

/* ---------- impresión ---------- */
let aImprimir: Documento | null = null;
const oyentesImp = new Set<() => void>();
export function imprimir(d: Documento | null): void {
  aImprimir = d;
  oyentesImp.forEach((l) => l());
}
export function useImpresion() {
  return useSyncExternalStore(
    (l) => { oyentesImp.add(l); return () => oyentesImp.delete(l); },
    () => aImprimir,
    () => null,
  );
}
