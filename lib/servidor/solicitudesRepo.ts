import type { SolicitudCambio, SolicitudPublica } from '../esquemas.ts';
import { uid } from '../formato.ts';
import type { EstadoSolicitud, Solicitud } from '../tipos.ts';
import { conNegocio } from './db.ts';

interface Fila {
  id: string; nombre: string; correo: string; telefono: string; servicio: string; fechaEvento: string; estiloLugar: string;
  lugar: string; invitados: string; presupuesto: string; mensaje: string; estado: string; clienteId: string | null; creado: Date;
}

const vista = (f: Fila): Solicitud => ({
  id: f.id, nombre: f.nombre, correo: f.correo, telefono: f.telefono, servicio: f.servicio, fechaEvento: f.fechaEvento,
  estiloLugar: f.estiloLugar, lugar: f.lugar, invitados: f.invitados, presupuesto: f.presupuesto, mensaje: f.mensaje,
  estado: f.estado as EstadoSolicitud, clienteId: f.clienteId, creado: f.creado.toISOString(),
});

export function guardarSolicitud(negocioId: string, s: SolicitudPublica): Promise<void> {
  const telefono = `${s.prefijo} ${s.telefono.replace(/[^\d]/g, '')}`;
  return conNegocio(negocioId, async (tx) => {
    await tx.solicitud.create({
      data: {
        negocioId, id: uid(), nombre: s.nombre, correo: s.correo.toLowerCase(), telefono, servicio: s.servicio,
        fechaEvento: s.fechaEvento, estiloLugar: s.estiloLugar, lugar: s.lugar, invitados: s.invitados,
        presupuesto: s.presupuesto, mensaje: s.mensaje, autorizaDatos: s.autorizaDatos,
      },
    });
  });
}

export function listarSolicitudes(negocioId: string): Promise<Solicitud[]> {
  return conNegocio(negocioId, async (tx) => (await tx.solicitud.findMany({ orderBy: { creado: 'desc' }, take: 300 })).map(vista));
}

export function actualizarSolicitud(negocioId: string, id: string, cambios: SolicitudCambio): Promise<Solicitud | null> {
  return conNegocio(negocioId, async (tx) => {
    const existe = await tx.solicitud.findUnique({ where: { negocioId_id: { negocioId, id } } });
    if (!existe) return null;
    return vista(await tx.solicitud.update({ where: { negocioId_id: { negocioId, id } }, data: cambios }));
  });
}

export function borrarSolicitud(negocioId: string, id: string): Promise<boolean> {
  return conNegocio(negocioId, async (tx) => (await tx.solicitud.deleteMany({ where: { id } })).count > 0);
}
