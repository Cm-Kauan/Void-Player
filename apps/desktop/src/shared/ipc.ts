/** Contrato entre main, preload e renderer. Todo canal novo entra aqui. */
export const ipcChannels = {
  getAppInfo: 'app:get-info',
  copyText: 'app:copy-text',
  loadSession: 'session:load',
  saveSession: 'session:save',
  clearSession: 'session:clear',
} as const;

export interface AppInfo {
  version: string;
  electron: string;
  chromium: string;
  platform: string;
}

export interface VortexBridge {
  getAppInfo(): Promise<AppInfo>;
  copyText(text: string): Promise<void>;
  /** Token de renovação guardado, ou null se não houver ou se não puder ser lido. */
  loadSession(): Promise<string | null>;
  saveSession(refreshToken: string): Promise<void>;
  clearSession(): Promise<void>;
}
