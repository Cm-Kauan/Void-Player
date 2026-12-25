import { isLocalHost } from './api-url';

export const DEFAULT_LIVEKIT_URL = 'ws://localhost:7880';

/** Endereço do LiveKit. Fora da máquina local, só aceita conexão criptografada. */
export function parseLivekitUrl(value: string | undefined): string {
  const url = new URL(value || DEFAULT_LIVEKIT_URL);
  if (url.protocol !== 'wss:' && !(url.protocol === 'ws:' && isLocalHost(url.hostname))) {
    throw new Error('VITE_LIVEKIT_URL deve usar wss://, exceto em localhost.');
  }
  return `${url.protocol}//${url.host}`;
}

/** Origens que o SDK do LiveKit acessa: a sinalização e as consultas HTTP do mesmo servidor. */
export function livekitOrigins(livekitUrl: string): string[] {
  const origins = [livekitUrl, livekitUrl.replace(/^ws/, 'http')];
  // O LiveKit Cloud redireciona para o servidor da região mais próxima.
  if (new URL(livekitUrl).hostname.endsWith('.livekit.cloud')) {
    origins.push('wss://*.livekit.cloud', 'https://*.livekit.cloud');
  }
  return origins;
}
