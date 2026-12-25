export const DEFAULT_API_URL = 'http://localhost:3333';

const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

export const isLocalHost = (hostname: string): boolean => localHosts.has(hostname);

/** Devolve a origem da API. Fora da máquina local, só aceita HTTPS. */
export function parseApiOrigin(value: string | undefined): string {
  const url = new URL(value || DEFAULT_API_URL);
  const isLocalHttp = url.protocol === 'http:' && isLocalHost(url.hostname);
  if (url.protocol !== 'https:' && !isLocalHttp) {
    throw new Error('VITE_API_URL deve usar HTTPS, exceto em localhost.');
  }
  return url.origin;
}

/** Endereço do WebSocket da mesma API: ws em localhost, wss com HTTPS. */
export const toWebSocketOrigin = (apiOrigin: string): string => apiOrigin.replace(/^http/, 'ws');
