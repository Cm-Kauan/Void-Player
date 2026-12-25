import { app, session } from 'electron';

/**
 * Nega tudo por padrão: permissões, novas janelas, navegação e webviews.
 * Microfone e captura de tela serão liberados caso a caso na Fase 3.
 */
export function lockDown(): void {
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) =>
    callback(false),
  );
  session.defaultSession.setPermissionCheckHandler(() => false);
  // Sem idiomas, o Chromium não baixa dicionários de um servidor do Google. Reavaliar com o chat.
  session.defaultSession.setSpellCheckerLanguages([]);

  app.on('web-contents-created', (_event, contents) => {
    contents.setWindowOpenHandler(() => ({ action: 'deny' }));
    contents.on('will-navigate', (event) => event.preventDefault());
    contents.on('will-attach-webview', (event) => event.preventDefault());
  });
}
