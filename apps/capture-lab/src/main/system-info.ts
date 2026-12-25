import os from 'node:os';
import { app, screen } from 'electron';
import type { SystemInfo, Usage } from '../shared/lab';

interface GpuInfo {
  gpuDevice?: { vendorId: number; deviceId: number; active: boolean }[];
  auxAttributes?: { glRenderer?: string };
}

/** Só dados técnicos. Nome do PC, usuário e títulos de janela ficam de fora. */
export async function readSystemInfo(): Promise<SystemInfo> {
  const gpu = (await app.getGPUInfo('complete').catch(() => ({}))) as GpuInfo;
  const cpus = os.cpus();
  return {
    platform: process.platform,
    osRelease: os.release(),
    electron: process.versions.electron,
    chromium: process.versions.chrome,
    cpu: cpus[0]?.model.trim() ?? 'desconhecida',
    cpuThreads: cpus.length,
    gpus: (gpu.gpuDevice ?? []).map(({ vendorId, deviceId, active }) => ({
      vendorId,
      deviceId,
      active,
    })),
    gpuRenderer: gpu.auxAttributes?.glRenderer ?? 'desconhecida',
    videoEncode: app.getGPUFeatureStatus().video_encode,
    displays: screen.getAllDisplays().map((display) => ({
      width: Math.round(display.size.width * display.scaleFactor),
      height: Math.round(display.size.height * display.scaleFactor),
      scale: display.scaleFactor,
      hz: display.displayFrequency,
    })),
  };
}

export function readUsage(): Usage {
  const metrics = app.getAppMetrics();
  return {
    cpuSeconds: metrics.reduce((sum, { cpu }) => sum + (cpu.cumulativeCPUUsage ?? 0), 0),
    memoryMb: Math.round(
      metrics.reduce((sum, { memory }) => sum + memory.workingSetSize, 0) / 1024,
    ),
  };
}
