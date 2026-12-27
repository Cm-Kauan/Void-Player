import { z } from 'zod';

const origins = z
  .string()
  .transform((value) =>
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  .pipe(
    z
      .array(
        z.string().regex(/^[a-z][a-z0-9+.-]*:\/\/[^/*\s]+$/i, 'origem inválida (sem "*" ou "/")'),
      )
      .min(1),
  );

/** Valor público do `.env.example`. Serve só para desenvolvimento. */
const EXAMPLE_JWT_SECRET = 'troque-este-segredo-so-para-desenvolvimento';
/** O mesmo de `infra/livekit.dev.yaml`, também público. */
const EXAMPLE_LIVEKIT_SECRET = 'segredo-do-livekit-so-para-desenvolvimento';

const localHosts = ['localhost', '127.0.0.1', '[::1]'];

/** Fora da máquina local, a conexão com o LiveKit precisa ser criptografada. */
function isSafeLivekitUrl(value: string): boolean {
  const url = URL.parse(value);
  return url?.protocol === 'wss:' || (url?.protocol === 'ws:' && localHosts.includes(url.hostname));
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    HOST: z.string().min(1).default('127.0.0.1'),
    PORT: z.coerce.number().int().min(1).max(65535).default(3333),
    /** IPs ou faixas dos proxies reversos, separados por vírgula. Vazio ignora o IP que eles informam. */
    TRUSTED_PROXIES: z
      .string()
      .regex(/^[\da-z.:/, ]*$/i, 'use IPs, faixas ou "uniquelocal", separados por vírgula')
      .default(''),
    LOG_LEVEL: z
      .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
      .default('info'),
    DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, 'deve começar com postgresql://'),
    CORS_ORIGINS: origins,
    JWT_SECRET: z.string().min(32, 'use pelo menos 32 caracteres'),
    LIVEKIT_URL: z.string().refine(isSafeLivekitUrl, 'use wss://, ou ws:// em localhost'),
    LIVEKIT_API_KEY: z.string().min(1),
    LIVEKIT_API_SECRET: z.string().min(32, 'use pelo menos 32 caracteres'),
  })
  .refine((env) => env.NODE_ENV !== 'production' || env.JWT_SECRET !== EXAMPLE_JWT_SECRET, {
    path: ['JWT_SECRET'],
    message: 'o valor de exemplo não pode ser usado em produção',
  })
  .refine(
    (env) => env.NODE_ENV !== 'production' || env.LIVEKIT_API_SECRET !== EXAMPLE_LIVEKIT_SECRET,
    {
      path: ['LIVEKIT_API_SECRET'],
      message: 'o valor de exemplo não pode ser usado em produção',
    },
  );

export type Env = z.infer<typeof envSchema>;

/** Valida o ambiente no início. A mensagem cita nomes de variáveis, nunca valores. */
export function loadEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (result.success) return result.data;
  const details = result.error.issues
    .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
    .join('\n');
  throw new Error(`Configuração de ambiente inválida:\n${details}`);
}
