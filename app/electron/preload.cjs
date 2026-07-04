/**
 * Vision Engine - Electron Preload Script
 * 安全的桥接：暴露必要的API给渲染进程
 */

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 后端服务
  getBackendPort: () => ipcRenderer.invoke('get-backend-port'),
  checkBackend: () => ipcRenderer.invoke('check-backend'),

  // 文件对话框
  selectFile: (options) => ipcRenderer.invoke('select-file', options),

  // 外部链接
  openExternal: (url) => ipcRenderer.invoke('open-external', url),

  // 平台信息
  platform: process.platform,
  isElectron: true,
});

console.log('[Preload] Electron API bridge loaded');
