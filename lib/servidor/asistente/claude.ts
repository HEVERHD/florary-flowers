import Anthropic from '@anthropic-ai/sdk';
import { DEFINICIONES } from './herramientas.ts';

/**
 * Llamada real a Claude (solo servidor). La clave se lee de ANTHROPIC_API_KEY, que vive en el
 * gestor de secretos del despliegue (nunca en el código, el repositorio ni el navegador).
 */
export const MODELO_ASISTENTE = 'claude-opus-5-5';

let cliente: Anthropic | null = null;
const obtenerCliente = () => (cliente ??= new Anthropic({ timeout: 60_000, maxRetries: 1 }));

export const claveAsistente = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

export async function llamarClaude(p: { system: string; messages: Anthropic.Beta.BetaMessageParam[] }): Promise<Anthropic.Beta.BetaMessage> {
  return obtenerCliente().beta.messages.create({
    model: MODELO_ASISTENTE,
    max_tokens: 4096, // respuestas cortas de chat; también acota el gasto por llamada
    output_config: { effort: 'low' },
    // Si un filtro de seguridad rechaza la consulta, la API la reintenta con otro modelo.
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    cache_control: { type: 'ephemeral' },
    system: p.system,
    tools: DEFINICIONES as unknown as Anthropic.Beta.BetaToolUnion[],
    messages: p.messages,
  });
}
