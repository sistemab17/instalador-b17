// Sistema B17 para Windows: abre o sistema online (o mesmo do navegador) em janela própria.
// Como carrega o site, toda atualização do sistema chega sozinha, sem reinstalar.
const { app, BrowserWindow, shell, Menu, dialog } = require('electron');
const path = require('path');

const CFG = require('./plano.json');
const SITE = 'https://sistemab17.com.br';
const URL_INICIAL = SITE + '/' + CFG.plano;
let janela = null;

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });
  app.whenReady().then(criar);
  app.on('window-all-closed', () => app.quit());
}

function mesmoSite(url) {
  try { return new URL(url).origin === SITE; } catch (e) { return false; }
}

function criar() {
  Menu.setApplicationMenu(null);
  janela = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    title: CFG.nome, autoHideMenuBar: true, show: false, backgroundColor: '#ffffff',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true }
  });
  janela.maximize();
  janela.once('ready-to-show', () => janela.show());

  // Só o próprio sistema abre dentro do aplicativo; qualquer outro endereço (WhatsApp, pagamento...) abre no navegador.
  janela.webContents.setWindowOpenHandler(({ url }) => {
    if (mesmoSite(url)) return { action: 'allow' };
    if (/^https?:|^mailto:|^tel:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  janela.webContents.on('will-navigate', (ev, url) => {
    if (url.startsWith('b17://tentar')) { ev.preventDefault(); janela.loadURL(URL_INICIAL); return; }
    if (!mesmoSite(url) && !url.startsWith('file:')) { ev.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  // Sem internet (ou site fora do ar): tela amigável com botão "Tentar de novo".
  janela.webContents.on('did-fail-load', (e, codigo, desc, url, principal) => {
    if (principal && codigo !== -3) janela.loadFile(path.join(__dirname, 'offline.html'));
  });
  janela.loadURL(URL_INICIAL);
}
