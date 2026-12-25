import { toWebSocketOrigin } from '../../shared/api-url';
import { livekitOrigins } from '../../shared/livekit-url';

/** CSP do app empacotado: nada de scripts externos e rede só para a API e o LiveKit. */
export function buildContentPolicy(apiOrigin: string, livekitUrl: string): string {
  const network = [apiOrigin, toWebSocketOrigin(apiOrigin), ...livekitOrigins(livekitUrl)];
  return [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "font-src 'self'",
    "img-src 'self' data:",
    `connect-src ${network.join(' ')}`,
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}
