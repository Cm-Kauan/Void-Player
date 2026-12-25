export const labChannels = {
  listSources: 'lab:list-sources',
  selectSource: 'lab:select-source',
  getSystemInfo: 'lab:get-system-info',
  getUsage: 'lab:get-usage',
  copyReport: 'lab:copy-report',
  saveReport: 'lab:save-report',
} as const;

export type SourceKind = 'screen' | 'window';

export interface CaptureSource {
  id: string;
  name: string;
  kind: SourceKind;
  thumbnail: string;
}

export interface SystemInfo {
  platform: string;
  osRelease: string;
  electron: string;
  chromium: string;
  cpu: string;
  cpuThreads: number;
  gpus: { vendorId: number; deviceId: number; active: boolean }[];
  gpuRenderer: string;
  videoEncode: string;
  displays: { width: number; height: number; scale: number; hz: number }[];
}

/** Consumo do app inteiro. `cpuSeconds` é acumulado desde o início. */
export interface Usage {
  cpuSeconds: number;
  memoryMb: number;
}

export interface LabBridge {
  listSources(): Promise<CaptureSource[]>;
  selectSource(id: string): Promise<void>;
  getSystemInfo(): Promise<SystemInfo>;
  getUsage(): Promise<Usage>;
  copyReport(text: string): Promise<void>;
  saveReport(text: string): Promise<boolean>;
}
