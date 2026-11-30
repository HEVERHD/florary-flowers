import { getDistancia } from '@/lib/servidor/apiLugares.ts';
import { depsLugares } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
export const GET = (req: Request) => getDistancia(req, depsLugares);
