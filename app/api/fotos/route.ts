import { getFotos, postFoto } from '@/lib/servidor/apiFotos.ts';
import { depsFotos } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
export const GET = (req: Request) => getFotos(req, depsFotos);
export const POST = (req: Request) => postFoto(req, depsFotos);
