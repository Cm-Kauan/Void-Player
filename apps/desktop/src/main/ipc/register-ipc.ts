import { app, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { ipcChannels, type AppInfo } from '../../shared/ipc';
import { originOf } from '../security/app-url';

export function registerIpc(trustedOrigin: string): void {
  const handle = <T>(channel: string, handler: () => T): void => {
    ipcMain.handle(channel, (event: IpcMainInvokeEvent) => {
      const frame = event.senderFrame;
      const isTrusted = frame && !frame.parent && originOf(frame.url) === trustedOrigin;
      if (!isTrusted) throw new Error('Origem não autorizada.');
      return handler();
    });
  };

  handle(ipcChannels.getAppInfo, (): AppInfo => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    platform: process.platform,
  }));
}
