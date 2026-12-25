import { contextBridge, ipcRenderer } from 'electron';
import { labChannels, type LabBridge } from '../shared/lab';

const bridge: LabBridge = {
  listSources: () => ipcRenderer.invoke(labChannels.listSources),
  selectSource: (id) => ipcRenderer.invoke(labChannels.selectSource, id),
  getSystemInfo: () => ipcRenderer.invoke(labChannels.getSystemInfo),
  getUsage: () => ipcRenderer.invoke(labChannels.getUsage),
  copyReport: (text) => ipcRenderer.invoke(labChannels.copyReport, text),
  saveReport: (text) => ipcRenderer.invoke(labChannels.saveReport, text),
};

contextBridge.exposeInMainWorld('lab', bridge);
