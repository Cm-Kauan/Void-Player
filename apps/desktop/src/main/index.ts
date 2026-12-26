import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { parseApiOrigin } from '../shared/api-url';
import { parseLivekitUrl } from '../shared/livekit-url';
import { ScreenCapture } from './capture/screen-capture';
import { SharingIndicator } from './capture/sharing-indicator';
import { registerIpc } from './ipc/register-ipc';
import { declareAppScheme, serveApp } from './security/app-protocol';
import { APP_ORIGIN, originOf } from './security/app-url';
import { lockDown } from './security/lockdown';
import { prepareEncryption } from './security/session-store';
import { createMainWindow } from './window';

/** Em desenvolvimento o electron-vite informa o servidor do Vite. Empacotado, é ignorado. */
const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const startUrl = devServerUrl ?? `${APP_ORIGIN}/index.html`;

function start(): void {
  const rendererRoot = path.join(import.meta.dirname, '../renderer');
  const origin = originOf(startUrl) ?? APP_ORIGIN;
  lockDown(origin);
  serveApp(
    rendererRoot,
    parseApiOrigin(import.meta.env.VITE_API_URL),
    parseLivekitUrl(import.meta.env.VITE_LIVEKIT_URL),
  );
  prepareEncryption().catch((error: unknown) => console.error('Criptografia indisponível:', error));
  const window = createMainWindow();
  const indicator = new SharingIndicator(window);
  registerIpc(origin, new ScreenCapture(window, indicator), indicator);
  window.loadURL(startUrl).catch((error: unknown) => {
    console.error('Falha ao carregar a interface:', error);
    window.show();
  });
}

if (app.requestSingleInstanceLock()) {
  declareAppScheme();
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows();
    if (window?.isMinimized()) window.restore();
    window?.focus();
  });
  app.on('window-all-closed', () => app.quit());
  app.whenReady().then(start, (error: unknown) => {
    console.error(error);
    app.exit(1);
  });
} else {
  app.quit();
}
