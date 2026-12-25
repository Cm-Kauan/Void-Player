import { toWebSocketOrigin } from '../../shared/api-url';

/** CSP do app empacotado: nada de scripts externos e rede só para a API. */
export function buildContentPolicy(apiOrigin: string): string {
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src ${apiOrigin} ${toWebSocketOrigin(apiOrigin)}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}
