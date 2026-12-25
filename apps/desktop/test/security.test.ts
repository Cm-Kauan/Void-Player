import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { originOf, resolveAppFile } from '../src/main/security/app-url';
import { buildContentPolicy } from '../src/main/security/content-policy';
import { parseApiOrigin } from '../src/shared/api-url';
import { livekitOrigins, parseLivekitUrl } from '../src/shared/livekit-url';

const root = path.resolve('/app/renderer');

describe('resolveAppFile', () => {
  it('serve arquivos dentro da raiz', () => {
    expect(resolveAppFile(root, 'app://vortex/')).toBe(path.join(root, 'index.html'));
    expect(resolveAppFile(root, 'app://vortex/assets/a.js')).toBe(path.join(root, 'assets/a.js'));
  });

  it.each([
    'app://vortex/..%2f..%2fetc/passwd',
    'app://vortex/%2e%2e%2fsegredo',
    'app://outro/index.html',
    'https://vortex/index.html',
    'app://vortex/%00',
    'app://vortex/%E0%A4%A',
    'não é url',
  ])('recusa %s', (url) => {
    expect(resolveAppFile(root, url)).toBeNull();
  });
});

describe('originOf', () => {
  it('não confunde prefixos parecidos', () => {
    expect(originOf('app://vortex.mal/index.html')).toBe('app://vortex.mal');
  });
});

describe('parseApiOrigin', () => {
  it('usa o endereço local por padrão e descarta o caminho', () => {
    expect(parseApiOrigin(undefined)).toBe('http://localhost:3333');
    expect(parseApiOrigin('https://api.exemplo.com/v1')).toBe('https://api.exemplo.com');
  });

  it.each(['http://api.exemplo.com', 'http://localhost.mal.com', 'file:///etc/passwd'])(
    'recusa %s',
    (url) => {
      expect(() => parseApiOrigin(url)).toThrow(/HTTPS/);
    },
  );
});

describe('parseLivekitUrl', () => {
  it('usa o endereço local por padrão', () => {
    expect(parseLivekitUrl(undefined)).toBe('ws://localhost:7880');
    expect(parseLivekitUrl('wss://midia.exemplo.com/x')).toBe('wss://midia.exemplo.com');
  });

  it.each(['ws://midia.exemplo.com', 'ws://localhost.mal.com', 'http://localhost:7880'])(
    'recusa %s',
    (url) => {
      expect(() => parseLivekitUrl(url)).toThrow(/wss/);
    },
  );

  it('só libera outras regiões no LiveKit Cloud', () => {
    expect(livekitOrigins('wss://app.livekit.cloud')).toContain('wss://*.livekit.cloud');
    expect(livekitOrigins('wss://mal-livekit.cloud')).toHaveLength(2);
  });
});

it('a CSP libera rede só para a API e o LiveKit', () => {
  const policy = buildContentPolicy('https://api.exemplo.com', 'wss://midia.exemplo.com');
  expect(policy).toContain(
    'connect-src https://api.exemplo.com wss://api.exemplo.com wss://midia.exemplo.com https://midia.exemplo.com;',
  );
  expect(policy).not.toContain('unsafe');
});
