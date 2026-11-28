import { postSync } from '@/lib/servidor/api.ts';
import { depsReales } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
export const POST = (req: Request) => postSync(req, depsReales);
