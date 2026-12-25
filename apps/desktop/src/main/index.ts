import path from 'node:path';
import { app, BrowserWindow } from 'electron';
import { parseApiOrigin } from '../shared/api-url';
import { registerIpc } from './ipc/register-ipc';
import { declareAppScheme, serveApp } from './security/app-protocol';
import { APP_ORIGIN, originOf } from './security/app-url';
import { lockDown } from './security/lockdown';
import { createMainWindow } from './window';

/** Em desenvolvimento o electron-vite informa o servidor do Vite. Empacotado, é ignorado. */
const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const startUrl = devServerUrl ?? `${APP_ORIGIN}/index.html`;

function start(): void {
  const rendererRoot = path.join(import.meta.dirname, '../renderer');
  lockDown();
  serveApp(rendererRoot, parseApiOrigin(import.meta.env.VITE_API_URL));
  registerIpc(originOf(startUrl) ?? APP_ORIGIN);
  createMainWindow(startUrl);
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
