import { getDatos } from '@/lib/servidor/api.ts';
import { depsReales } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
export const GET = (req: Request) => getDatos(req, depsReales);
