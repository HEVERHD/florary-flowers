import type { SyncBody } from '../esquemas.ts';
import type { Ajustes, Cliente, Documento, Insumo, ItemCatalogo } from '../tipos.ts';
import type { DatosNegocio } from './api.ts';
import { conNegocio } from './db.ts';
import type { Prisma } from '../generated/prisma/client.ts';

/** Orden de creación: lo nuevo aparece primero (segundos desde 2026, cabe en INT). */
const ordenNuevo = () => Math.floor(Date.now() / 1000) - 1_767_225_600;

export function leerNegocio(negocioId: string): Promise<DatosNegocio> {
  return conNegocio(negocioId, async (tx) => {
    const [negocio, documentos, catalogo, insumos, clientes] = await Promise.all([
      tx.negocio.findUnique({ where: { id: negocioId }, select: { ajustes: true } }),
      tx.documento.findMany({ select: { contenido: true } }),
      tx.catalogo.findMany({ orderBy: { orden: 'desc' } }),
      tx.insumo.findMany({ orderBy: { orden: 'desc' } }),
      tx.cliente.findMany({ orderBy: { nombre: 'asc' } }),
    ]);
    if (!negocio) throw new Error('negocio no visible');
    return {
      ajustes: negocio.ajustes as unknown as Ajustes,
      documentos: documentos.map((d) => d.contenido as unknown as Documento).sort((a, b) => (b.creado ?? 0) - (a.creado ?? 0)),
      catalogo: catalogo.map((c): ItemCatalogo => ({
        id: c.id, descripcion: c.descripcion, precio: c.precio, categoria: c.categoria,
        ...(c.receta ? { receta: c.receta as unknown as ItemCatalogo['receta'] } : {}),
      })),
      insumos: insumos.map((i): Insumo => ({
        id: i.id, categoria: i.categoria as Insumo['categoria'], nombre: i.nombre, precio: i.precio,
        unidad: i.unidad, porPaquete: i.porPaquete, revisar: i.revisar,
      })),
      clientes: clientes.map((c): Cliente => ({
        id: c.id, nombre: c.nombre, tipoDoc: c.tipoDoc as Cliente['tipoDoc'], documento: c.documento,
        telefono: c.telefono, correo: c.correo, ciudad: c.ciudad, notas: c.notas,
      })),
    };
  });
}

export function escribirCambios(negocioId: string, c: SyncBody): Promise<void> {
  return conNegocio(negocioId, async (tx) => {
    if (c.ajustes) await tx.negocio.update({ where: { id: negocioId }, data: { ajustes: c.ajustes as unknown as Prisma.InputJsonValue } });

    for (const d of c.documentos.guardar) {
      const campos = { tipo: d.tipo, numero: d.numero, estado: d.estado, cliente: d.cliente, contenido: d as unknown as Prisma.InputJsonValue };
      await tx.documento.upsert({ where: { negocioId_id: { negocioId, id: d.id } }, create: { negocioId, id: d.id, ...campos }, update: campos });
    }
    if (c.documentos.borrar.length) await tx.documento.deleteMany({ where: { id: { in: c.documentos.borrar } } });

    for (const it of c.catalogo.guardar) {
      const campos = {
        descripcion: it.descripcion, precio: it.precio, categoria: it.categoria,
        receta: it.receta ? (it.receta as unknown as Prisma.InputJsonValue) : undefined,
      };
      await tx.catalogo.upsert({ where: { negocioId_id: { negocioId, id: it.id } }, create: { negocioId, id: it.id, orden: ordenNuevo(), ...campos }, update: campos });
    }
    if (c.catalogo.borrar.length) await tx.catalogo.deleteMany({ where: { id: { in: c.catalogo.borrar } } });

    for (const i of c.insumos.guardar) {
      const campos = { categoria: i.categoria, nombre: i.nombre, precio: i.precio, unidad: i.unidad, porPaquete: i.porPaquete, revisar: i.revisar };
      await tx.insumo.upsert({ where: { negocioId_id: { negocioId, id: i.id } }, create: { negocioId, id: i.id, orden: ordenNuevo(), ...campos }, update: campos });
    }
    if (c.insumos.borrar.length) await tx.insumo.deleteMany({ where: { id: { in: c.insumos.borrar } } });

    for (const cl of c.clientes.guardar) {
      const { id, ...campos } = cl;
      await tx.cliente.upsert({ where: { negocioId_id: { negocioId, id } }, create: { negocioId, id, ...campos }, update: campos });
    }
    if (c.clientes.borrar.length) await tx.cliente.deleteMany({ where: { id: { in: c.clientes.borrar } } });
  });
}
