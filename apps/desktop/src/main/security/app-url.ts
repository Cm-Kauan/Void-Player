import path from 'node:path';

export const APP_SCHEME = 'app';
export const APP_ORIGIN = `${APP_SCHEME}://vortex`;

/** `URL.origin` é "null" em esquemas próprios fora do Chromium, então monta a origem à mão. */
export function originOf(rawUrl: string): string | null {
  if (!URL.canParse(rawUrl)) return null;
  const url = new URL(rawUrl);
  return `${url.protocol}//${url.host}`;
}

/** Traduz uma URL app:// em arquivo dentro de `root`, ou null se tentar sair dele. */
export function resolveAppFile(root: string, rawUrl: string): string | null {
  if (originOf(rawUrl) !== APP_ORIGIN) return null;
  let pathname: string;
  try {
    pathname = decodeURIComponent(new URL(rawUrl).pathname);
  } catch {
    return null;
  }
  if (pathname.includes('\0')) return null;
  const file = path.resolve(root, `.${pathname === '/' ? '/index.html' : pathname}`);
  const relative = path.relative(root, file);
  const escapes = relative === '' || relative.startsWith('..') || path.isAbsolute(relative);
  return escapes ? null : file;
}
