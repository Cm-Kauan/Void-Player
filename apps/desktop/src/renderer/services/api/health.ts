import { readinessSchema, type Readiness } from '@vortex/contracts';
import { parseApiOrigin } from '../../../shared/api-url';

export const apiOrigin = parseApiOrigin(import.meta.env.VITE_API_URL);

/** Lê a prontidão da API. Um 503 traz corpo válido e não é tratado como queda. */
export async function fetchReadiness(signal: AbortSignal): Promise<Readiness> {
  const response = await fetch(`${apiOrigin}/health/ready`, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(6_000)]),
  });
  if (!response.ok && response.status !== 503) {
    throw new Error(`Resposta inesperada do servidor (${response.status}).`);
  }
  return readinessSchema.parse(await response.json());
}
