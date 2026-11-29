const { contextBridge, ipcRenderer } = require('electron');

/**
 * تنها پل امن بین رابط کاربری و فایل‌سیستم؛ nodeIntegration خاموش است.
 */
contextBridge.exposeInMainWorld('phonebook', {
  load: () => ipcRenderer.invoke('store:load'),
  saveContact: (payload) => ipcRenderer.invoke('contact:save', payload),
  removeContact: (id) => ipcRenderer.invoke('contact:remove', id),
  setFavorite: (id, isFavorite) => ipcRenderer.invoke('contact:favorite', { id, isFavorite }),
  replaceAll: (contacts) => ipcRenderer.invoke('store:replace', contacts),
  saveTextFile: (options) => ipcRenderer.invoke('file:save-text', options),
  pickBackup: () => ipcRenderer.invoke('file:pick-backup'),
  call: (number) => ipcRenderer.invoke('contact:call', number),
  copy: (value) => ipcRenderer.invoke('clipboard:write', value),
  print: () => ipcRenderer.invoke('app:print'),
  revealData: () => ipcRenderer.invoke('app:reveal-data'),
  info: () => ipcRenderer.invoke('app:info'),
  onMenuAction: (callback) => {
    const listener = (_event, action) => callback(action);
    ipcRenderer.on('menu:action', listener);
    return () => ipcRenderer.removeListener('menu:action', listener);
  },
});
