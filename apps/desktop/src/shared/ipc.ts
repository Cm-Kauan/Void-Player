/** Contrato entre main, preload e renderer. Todo canal novo entra aqui. */
export const ipcChannels = {
  getAppInfo: 'app:get-info',
  copyText: 'app:copy-text',
  loadSession: 'session:load',
  saveSession: 'session:save',
  clearSession: 'session:clear',
  listCaptureSources: 'capture:list',
  chooseCaptureSource: 'capture:choose',
  captureEnded: 'capture:ended',
} as const;

export interface AppInfo {
  version: string;
  electron: string;
  chromium: string;
  platform: string;
}

export interface CaptureSource {
  id: string;
  name: string;
  kind: 'screen' | 'window';
  /** Imagem em `data:`, ou vazio se o sistema não forneceu. */
  thumbnail: string;
}

export interface CaptureChoice {
  sourceId: string;
  audio: boolean;
}

export interface VortexBridge {
  getAppInfo(): Promise<AppInfo>;
  copyText(text: string): Promise<void>;
  /** Token de renovação guardado, ou null se não houver ou se não puder ser lido. */
  loadSession(): Promise<string | null>;
  saveSession(refreshToken: string): Promise<void>;
  clearSession(): Promise<void>;
  listCaptureSources(): Promise<CaptureSource[]>;
  /** Autoriza a próxima captura, uma única vez, para esta fonte. */
  chooseCaptureSource(choice: CaptureChoice): Promise<void>;
  /** Desliga o aviso de transmissão. Quem liga é o main, ao entregar a captura. */
  captureEnded(): Promise<void>;
}
