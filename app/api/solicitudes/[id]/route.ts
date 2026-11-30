import { deleteSolicitud, patchSolicitud } from '@/lib/servidor/apiSolicitudes.ts';
import { depsSolicitudes } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };
export const PATCH = async (req: Request, { params }: Ctx) => patchSolicitud(req, (await params).id, depsSolicitudes);
export const DELETE = async (req: Request, { params }: Ctx) => deleteSolicitud(req, (await params).id, depsSolicitudes);
