import { postAsistente } from '@/lib/servidor/asistente/api.ts';
import { depsAsistente } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
export const POST = (req: Request) => postAsistente(req, depsAsistente);
