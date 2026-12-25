import type { VortexBridge } from '../shared/ipc';

declare global {
  interface Window {
    readonly vortex: VortexBridge;
  }
  interface ImportMetaEnv {
    readonly VITE_API_URL?: string;
    readonly VITE_LIVEKIT_URL?: string;
  }
}
