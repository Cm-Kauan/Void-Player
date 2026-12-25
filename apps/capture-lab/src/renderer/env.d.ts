import type { LabBridge } from '../shared/lab';

declare global {
  interface Window {
    readonly lab: LabBridge;
  }
}
