import { app, clipboard, ipcMain, type IpcMainInvokeEvent } from 'electron';
import { ipcChannels, type AppInfo } from '../../shared/ipc';
import { originOf } from '../security/app-url';
import { clearSession, loadSession, saveSession } from '../security/session-store';

const MAX_TEXT_LENGTH = 500;

function requireText(value: unknown): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > MAX_TEXT_LENGTH) {
    throw new Error('Texto inválido.');
  }
  return value;
}

export function registerIpc(trustedOrigin: string): void {
  const handle = <T>(channel: string, handler: (argument: unknown) => T): void => {
    ipcMain.handle(channel, (event: IpcMainInvokeEvent, argument: unknown) => {
      const frame = event.senderFrame;
      const isTrusted = frame && !frame.parent && originOf(frame.url) === trustedOrigin;
      if (!isTrusted) throw new Error('Origem não autorizada.');
      return handler(argument);
    });
  };

  handle(ipcChannels.getAppInfo, (): AppInfo => ({
    version: app.getVersion(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    platform: process.platform,
  }));
  handle(ipcChannels.copyText, (text) => clipboard.writeText(requireText(text)));
  handle(ipcChannels.loadSession, loadSession);
  handle(ipcChannels.saveSession, (token) => saveSession(requireText(token)));
  handle(ipcChannels.clearSession, clearSession);
}
