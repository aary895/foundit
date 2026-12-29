const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('founditDesktop', {
  isDesktop: true,
  platform: process.platform,
});
