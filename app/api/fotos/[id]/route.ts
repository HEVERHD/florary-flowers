import { deleteFoto, patchFoto } from '@/lib/servidor/apiFotos.ts';
import { depsFotos } from '@/lib/servidor/deps.ts';

export const dynamic = 'force-dynamic';
type Ctx = { params: Promise<{ id: string }> };
export const PATCH = async (req: Request, { params }: Ctx) => patchFoto(req, (await params).id, depsFotos);
export const DELETE = async (req: Request, { params }: Ctx) => deleteFoto(req, (await params).id, depsFotos);
