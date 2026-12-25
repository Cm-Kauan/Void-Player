/** Contrato entre main, preload e renderer. Todo canal novo entra aqui. */
export const ipcChannels = {
  getAppInfo: 'app:get-info',
} as const;

export interface AppInfo {
  version: string;
  electron: string;
  chromium: string;
  platform: string;
}

export interface VortexBridge {
  getAppInfo(): Promise<AppInfo>;
}
