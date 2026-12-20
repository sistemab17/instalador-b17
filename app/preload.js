// Ponte mínima entre a faixa de "nova versão" e o programa. Só duas ações, sem acesso ao sistema do computador.
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('b17Desktop', {
  atualizar: () => ipcRenderer.send('b17:atualizar'),
  baixar: () => ipcRenderer.send('b17:baixar')
});
