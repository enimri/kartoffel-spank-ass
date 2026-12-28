// The only bridge between the game page and the desktop wrapper.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  info: ipcRenderer.sendSync('app:info'),
  quit: () => ipcRenderer.send('app:quit'),
  toggleFullscreen: () => ipcRenderer.send('app:fullscreen'),
  readSave: () => ipcRenderer.sendSync('save:read'),
  writeSave: json => ipcRenderer.invoke('save:write', json),
  logError: msg => ipcRenderer.send('log:error', String(msg)),
  // Steam
  achievement: name => ipcRenderer.send('steam:achievement', String(name)),
  cloudRead: () => ipcRenderer.sendSync('steam:cloudRead'),
  cloudWrite: json => ipcRenderer.send('steam:cloudWrite', json),
  openStore: () => ipcRenderer.send('steam:openStore'),
  // only used by `npm run shots` / `npm run trailer`
  resize: (w, h) => ipcRenderer.invoke('shots:resize', w, h),
  capture: name => ipcRenderer.invoke('shots:capture', name),
  transparent: on => ipcRenderer.invoke('shots:transparent', on),
  saveFile: (name, bytes) => ipcRenderer.invoke('shots:saveFile', name, bytes),
  shotsDone: () => ipcRenderer.send('shots:done'),
});
