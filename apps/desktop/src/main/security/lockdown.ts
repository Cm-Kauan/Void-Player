import { app, session, type WebContents } from 'electron';
import { originOf } from './app-url';

/**
 * Nega tudo por padrão: permissões, novas janelas, navegação e webviews.
 * O app pode usar só o microfone, a captura de tela (que ainda depende da escolha da pessoa,
 * em `screen-capture.ts`) e a tela cheia. A câmera continua bloqueada.
 */
export function lockDown(trustedOrigin: string): void {
  const isTrusted = (contents: WebContents | null, url: string | undefined): boolean =>
    contents !== null &&
    originOf(contents.getURL()) === trustedOrigin &&
    url !== undefined &&
    originOf(url) === trustedOrigin;
  const isAllowed = (permission: string, media: readonly string[]): boolean =>
    permission === 'display-capture' ||
    permission === 'fullscreen' ||
    (permission === 'media' && media.length > 0 && media.every((type) => type === 'audio'));

  session.defaultSession.setPermissionRequestHandler((contents, permission, callback, details) => {
    const media = ('mediaTypes' in details && details.mediaTypes) || [];
    callback(
      details.isMainFrame &&
        isTrusted(contents, details.requestingUrl) &&
        isAllowed(permission, media),
    );
  });
  session.defaultSession.setPermissionCheckHandler((contents, permission, origin, details) => {
    const media = details.mediaType ? [details.mediaType] : [];
    return details.isMainFrame && isTrusted(contents, origin) && isAllowed(permission, media);
  });
  // Sem idiomas, o Chromium não baixa dicionários de um servidor do Google. Reavaliar com o chat.
  session.defaultSession.setSpellCheckerLanguages([]);

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
