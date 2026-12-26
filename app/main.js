// Sistema B17 para Windows: abre o sistema online (o mesmo do navegador) em janela própria.
// Como carrega o site, toda atualização do sistema chega sozinha, sem reinstalar.
const { app, BrowserWindow, shell, Menu, ipcMain } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const { criar: criarAtualizador } = require('./atualizador');

const CFG = require('./plano.json');
const SITE = 'https://sistemab17.com.br';
// A versão "demo" abre a demonstração pública (dados separados do sistema real); os planos abrem o PDV do plano.
const URL_INICIAL = SITE + (CFG.plano === 'demo' ? '/demo.html' : '/' + CFG.plano);
let janela = null;
let atualizador = null;
// Endereços que abrem DENTRO do programa: o do sistema e, na manutenção, o da hospedagem reserva para onde o site manda o cliente.
const ORIGENS = new Set([SITE]);

if (!app.requestSingleInstanceLock()) { app.quit(); }
else {
  app.on('second-instance', () => { if (janela) { if (janela.isMinimized()) janela.restore(); janela.focus(); } });
  app.whenReady().then(criar);
  app.on('window-all-closed', () => app.quit());
}

function mesmoSite(url) {
  try { return ORIGENS.has(new URL(url).origin); } catch (e) { return false; }
}
// A página de manutenção do sistema manda o cliente para a hospedagem reserva: nesse caso seguimos dentro do programa.
function naManutencao() {
  try { const u = new URL(janela.webContents.getURL()); return u.origin === SITE && u.pathname === '/manutencao.html'; } catch (e) { return false; }
}

// Faixa "nova versão" no topo da página (desenhada por cima do sistema, sem mexer nele).
function mostrarFaixa() {
  if (!janela || !atualizador) return;
  const e = atualizador.estado();
  if (e.fase !== 'pronta' && e.fase !== 'falhou') return;
  const pronta = e.fase === 'pronta';
  const texto = pronta ? 'Há uma versão nova do programa (' + e.versao + '). Atualize para continuar com tudo em dia.' : 'Há uma versão nova do programa (' + e.versao + '), mas não consegui baixar sozinho.';
  const botao = pronta ? 'Atualizar agora' : 'Baixar a versão nova';
  const acao = pronta ? 'atualizar' : 'baixar';
  const js = '(function(){var id="b17-faixa-atualizacao";var o=document.getElementById(id);if(o)o.remove();if(!document.body||!window.b17Desktop)return;'
    + 'var d=document.createElement("div");d.id=id;d.style.cssText="position:fixed;left:0;right:0;top:0;z-index:2147483647;background:#0b5d3b;color:#fff;font:14px/1.3 Arial,sans-serif;padding:10px 16px;display:flex;gap:12px;align-items:center;justify-content:center;box-shadow:0 2px 8px rgba(0,0,0,.3)";'
    + 'var t=document.createElement("span");t.textContent=' + JSON.stringify(texto) + ';var b=document.createElement("button");b.textContent=' + JSON.stringify(botao) + ';'
    + 'b.style.cssText="background:#ffd400;color:#111;border:0;border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer";b.onclick=function(){window.b17Desktop.' + acao + '()};'
    + 'var x=document.createElement("button");x.textContent="Depois";x.style.cssText="background:transparent;color:#fff;border:1px solid #fff;border-radius:8px;padding:6px 10px;cursor:pointer";x.onclick=function(){d.remove()};'
    + 'd.appendChild(t);d.appendChild(b);d.appendChild(x);document.body.appendChild(d)})();';
  janela.webContents.executeJavaScript(js).catch(() => {});
}

function criar() {
  Menu.setApplicationMenu(null);
  janela = new BrowserWindow({
    width: 1280, height: 800, minWidth: 900, minHeight: 600,
    title: CFG.nome, autoHideMenuBar: true, show: false, backgroundColor: '#ffffff',
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') }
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
    if (!mesmoSite(url) && /^https:/i.test(url) && naManutencao()) { ORIGENS.add(new URL(url).origin); return; }
    if (!mesmoSite(url) && !url.startsWith('file:')) { ev.preventDefault(); if (/^https?:/i.test(url)) shell.openExternal(url); }
  });
  // Sem internet (ou site fora do ar): tela amigável com botão "Tentar de novo".
  janela.webContents.on('did-fail-load', (e, codigo, desc, url, principal) => {
    if (principal && codigo !== -3) janela.loadFile(path.join(__dirname, 'offline.html'));
  });
  janela.webContents.on('did-finish-load', mostrarFaixa);

  // Atualização automática: confere logo depois de abrir e a cada 10 minutos.
  atualizador = criarAtualizador({
    base: SITE, plano: CFG.plano, versaoAtual: app.getVersion(),
    pasta: path.join(app.getPath('userData'), 'atualizacao'),
    executar: (arq, args) => { const f = spawn(arq, args, { detached: true, stdio: 'ignore' }); f.unref(); },
    aoMudar: mostrarFaixa
  });
  ipcMain.on('b17:atualizar', () => { if (atualizador.instalar()) setTimeout(() => app.quit(), 300); });
  ipcMain.on('b17:baixar', () => shell.openExternal(SITE + '/api/instalador?plano=' + encodeURIComponent(CFG.plano)));
  setTimeout(() => atualizador.verificar(), 20 * 1000);
  setInterval(() => atualizador.verificar(), 10 * 60 * 1000);

  janela.loadURL(URL_INICIAL);
}
