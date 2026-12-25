import { z } from 'zod';

/** GET /health: o processo está vivo. Não consulta dependências. */
export const healthSchema = z.object({
  status: z.literal('ok'),
  version: z.string(),
});
export type Health = z.infer<typeof healthSchema>;

/** GET /health/ready: 200 se tudo responde, 503 com o mesmo corpo se algo falhou. */
export const readinessSchema = z.object({
  status: z.enum(['ready', 'degraded']),
  version: z.string(),
  checks: z.object({ database: z.enum(['up', 'down']) }),
});
export type Readiness = z.infer<typeof readinessSchema>;
