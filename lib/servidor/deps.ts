import { crearLimitador, type Deps } from './api.ts';
import { auth } from './auth.ts';
import { buscarMiembro } from './db.ts';
import { escribirCambios, leerNegocio } from './repositorio.ts';
import type { DepsFotos } from './apiFotos.ts';
import { configCloudinary } from './cloudinary.ts';
import { actualizarFoto, borrarFoto, crearFoto, listarFotos } from './fotosRepo.ts';
import type { DepsLugares } from './apiLugares.ts';
import { buscarLugares, calcularDistancia, claveMaps } from './mapas.ts';
import { conNegocio } from './db.ts';
import type { Ajustes } from '../tipos.ts';
import type { DepsSolicitudPublica, DepsSolicitudes } from './apiSolicitudes.ts';
import { actualizarSolicitud, borrarSolicitud, guardarSolicitud, listarSolicitudes } from './solicitudesRepo.ts';
import type { DepsAsistente } from './asistente/api.ts';
import { claveAsistente, llamarClaude } from './asistente/claude.ts';

const limite = crearLimitador(120, 60_000);

/** Dependencias reales de la API (Better Auth + Prisma/Neon). */
export const depsReales: Deps = {
  sesion: async (req) => {
    const s = await auth().api.getSession({ headers: req.headers });
    return s?.user?.email ? { email: s.user.email } : null;
  },
  miembro: buscarMiembro,
  leer: leerNegocio,
  escribir: escribirCambios,
  limite,
  origenPublico: process.env.BETTER_AUTH_URL ? new URL(process.env.BETTER_AUTH_URL).origin : undefined,
};

// Subidas: límite propio, más bajo (cada una pasa por sharp y Cloudinary).
const limiteFotos = crearLimitador(40, 60_000);

export const depsFotos: DepsFotos = {
  sesion: depsReales.sesion,
  miembro: depsReales.miembro,
  limite: limiteFotos,
  origenPublico: depsReales.origenPublico,
  listar: listarFotos,
  crear: crearFoto,
  actualizar: actualizarFoto,
  borrar: borrarFoto,
  disponible: () => configCloudinary() !== null,
};

/* ---------- Solicitudes del formulario público ---------- */
const limiteSolicitudIp = crearLimitador(5, 15 * 60_000); // 5 envíos por IP cada 15 min
const limiteSolicitudDia = crearLimitador(200, 24 * 60 * 60_000); // tope global diario (anti-abuso)

export const depsSolicitudPublica: DepsSolicitudPublica = {
  negocioId: () => (process.env.FLORARY_NEGOCIO_ID ?? '').replace(/^"|"$/g, '').trim() || null,
  guardar: guardarSolicitud,
  limiteIp: limiteSolicitudIp,
  limiteDia: () => limiteSolicitudDia('global'),
  origenPublico: depsReales.origenPublico,
};

export const depsSolicitudes: DepsSolicitudes = {
  sesion: depsReales.sesion,
  miembro: depsReales.miembro,
  limite: depsReales.limite,
  origenPublico: depsReales.origenPublico,
  listar: listarSolicitudes,
  actualizar: actualizarSolicitud,
  borrar: borrarSolicitud,
};

// Autocompletar dispara una consulta por pausa al escribir: límite generoso pero acotado.
const limiteLugares = crearLimitador(90, 60_000);

/** Ajustes del negocio (para la dirección del taller y el mapa público). */
export async function ajustesNegocio(negocioId: string): Promise<Ajustes | null> {
  const n = await conNegocio(negocioId, (tx) => tx.negocio.findUnique({ where: { id: negocioId }, select: { ajustes: true } }));
  return (n?.ajustes as unknown as Ajustes) ?? null;
}

export const depsLugares: DepsLugares = {
  sesion: depsReales.sesion,
  miembro: depsReales.miembro,
  limite: limiteLugares,
  origenPublico: depsReales.origenPublico,
  clave: claveMaps,
  buscar: buscarLugares,
  origen: async (negocioId) => (await ajustesNegocio(negocioId))?.negocio?.direccionTaller ?? '',
  distancia: calcularDistancia,
};

/* ---------- Asistente (Flori) ---------- */
const limiteAsistente = crearLimitador(15, 60_000); // por persona: 15 consultas por minuto

/** Tope mensual en US$ (ASISTENTE_TOPE_USD). Demo: 5 por defecto. */
const topeAsistente = () => {
  const v = Number(process.env.ASISTENTE_TOPE_USD);
  return Number.isFinite(v) && v > 0 ? v : 5;
};

export const depsAsistente: DepsAsistente = {
  sesion: depsReales.sesion,
  miembro: depsReales.miembro,
  limite: limiteAsistente,
  origenPublico: depsReales.origenPublico,
  leer: leerNegocio,
  disponible: claveAsistente,
  llamar: llamarClaude,
  topeUsd: topeAsistente,
  gastoMes: async (negocioId, mes) => {
    const u = await conNegocio(negocioId, (tx) => tx.asistenteUso.findUnique({ where: { negocioId_mes: { negocioId, mes } } }));
    return Number(u?.microUsd ?? 0);
  },
  sumarGasto: async (negocioId, mes, microUsd) => {
    await conNegocio(negocioId, (tx) => tx.asistenteUso.upsert({
      where: { negocioId_mes: { negocioId, mes } },
      create: { negocioId, mes, microUsd: BigInt(microUsd), consultas: 1 },
      update: { microUsd: { increment: BigInt(microUsd) }, consultas: { increment: 1 } },
    }));
  },
};
