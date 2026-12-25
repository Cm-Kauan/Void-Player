import { contextBridge, ipcRenderer } from 'electron';
import { ipcChannels, type VortexBridge } from '../shared/ipc';

// Expõe funções específicas. Nunca exponha o ipcRenderer inteiro.
const bridge: VortexBridge = {
  getAppInfo: () => ipcRenderer.invoke(ipcChannels.getAppInfo),
  copyText: (text) => ipcRenderer.invoke(ipcChannels.copyText, text),
  loadSession: () => ipcRenderer.invoke(ipcChannels.loadSession),
  saveSession: (refreshToken) => ipcRenderer.invoke(ipcChannels.saveSession, refreshToken),
  clearSession: () => ipcRenderer.invoke(ipcChannels.clearSession),
  listCaptureSources: () => ipcRenderer.invoke(ipcChannels.listCaptureSources),
  chooseCaptureSource: (choice) => ipcRenderer.invoke(ipcChannels.chooseCaptureSource, choice),
  captureEnded: () => ipcRenderer.invoke(ipcChannels.captureEnded),
};

contextBridge.exposeInMainWorld('vortex', bridge);
