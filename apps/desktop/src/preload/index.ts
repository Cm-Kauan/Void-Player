import { contextBridge, ipcRenderer } from 'electron';
import { ipcChannels, type VortexBridge } from '../shared/ipc';

// Expõe funções específicas. Nunca exponha o ipcRenderer inteiro.
const bridge: VortexBridge = {
  getAppInfo: () => ipcRenderer.invoke(ipcChannels.getAppInfo),
};

contextBridge.exposeInMainWorld('vortex', bridge);
