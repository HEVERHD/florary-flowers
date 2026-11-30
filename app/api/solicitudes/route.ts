import { getSolicitudes, postSolicitudPublica } from '@/lib/servidor/apiSolicitudes.ts';
import { depsSolicitudPublica, depsSolicitudes } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
/** Panel (miembros): lista de solicitudes. */
export const GET = (req: Request) => getSolicitudes(req, depsSolicitudes);
/** Página pública: nueva solicitud desde el formulario. */
export const POST = (req: Request) => postSolicitudPublica(req, depsSolicitudPublica);
