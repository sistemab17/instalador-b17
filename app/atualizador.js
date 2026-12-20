// Atualização automática do programa: pergunta ao servidor se há instalador mais novo, baixa em segundo plano,
// confere a assinatura (sha256) e, quando o cliente aceita, roda o instalador em modo silencioso.
// Sem dependência do Electron (testável sozinho): quem usa passa as peças de fora.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { Readable } = require('stream');

function comparaVersao(a, b) { // >0 se a é mais nova que b
  const x = String(a || '0').split('.').map(Number), y = String(b || '0').split('.').map(Number);
  for (let i = 0; i < 3; i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; }
  return 0;
}

function criar({ base, plano, versaoAtual, pasta, fetchFn = fetch, executar, aoMudar = () => {}, tempoMs = 20000 }) {
  let estado = { fase: 'nada' }; // nada | baixando | pronta | falhou
  let ocupado = false;
  const mudar = (e) => { estado = e; try { aoMudar(estado); } catch (err) { /* ignora */ } };

  async function pedir(url, ms) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), ms);
    try { return await fetchFn(url, { signal: ctl.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
  }

  function limparAntigos(manter) {
    try { for (const f of fs.readdirSync(pasta)) if (f !== manter) fs.rmSync(path.join(pasta, f), { force: true }); } catch (e) { /* ignora */ }
  }

  async function baixar(info) {
    fs.mkdirSync(pasta, { recursive: true });
    const nome = `Instalador-Sistema-B17-${plano}-${info.versao}.exe`;
    const final = path.join(pasta, nome), parte = final + '.parte';
    limparAntigos(fs.existsSync(final) ? nome : '');
    if (fs.existsSync(final)) { // já baixado antes (programa fechado e aberto de novo): só confere
      if (await sha(final) === info.sha256) return final;
      fs.rmSync(final, { force: true });
    }
    const r = await pedir(base + info.url, 10 * 60 * 1000);
    if (!r.ok || !r.body) throw new Error('download ' + r.status);
    const h = crypto.createHash('sha256'); let n = 0;
    await new Promise((resolve, reject) => {
      const saida = fs.createWriteStream(parte);
      const ent = Readable.fromWeb(r.body);
      ent.on('data', (c) => { h.update(c); n += c.length; });
      ent.on('error', reject); saida.on('error', reject); saida.on('finish', resolve);
      ent.pipe(saida);
    });
    if (n !== info.tamanho || h.digest('hex') !== info.sha256) { fs.rmSync(parte, { force: true }); throw new Error('arquivo baixado não confere'); }
    fs.renameSync(parte, final);
    return final;
  }
  function sha(arq) {
    return new Promise((resolve, reject) => { const h = crypto.createHash('sha256'); const s = fs.createReadStream(arq); s.on('data', (c) => h.update(c)); s.on('error', reject); s.on('end', () => resolve(h.digest('hex'))); });
  }

  async function verificar() {
    if (ocupado || estado.fase === 'pronta') return estado;
    ocupado = true;
    try {
      let info = null;
      try {
        const r = await pedir(`${base}/api/instalador-versao?plano=${encodeURIComponent(plano)}`, 15000);
        if (r.ok) info = await r.json();
      } catch (e) { return estado; } // sem internet / site fora: tenta de novo na próxima
      if (!info || !info.versao || !info.sha256 || comparaVersao(info.versao, versaoAtual) <= 0) { if (estado.fase !== 'nada') mudar({ fase: 'nada' }); return estado; }
      if (estado.fase === 'falhou' && estado.versao === info.versao && Date.now() - estado.quando < 30 * 60 * 1000) return estado;
      mudar({ fase: 'baixando', versao: info.versao });
      try {
        const arquivo = await baixar(info);
        mudar({ fase: 'pronta', versao: info.versao, arquivo });
      } catch (e) {
        mudar({ fase: 'falhou', versao: info.versao, motivo: String(e && e.message || e), quando: Date.now() });
      }
      return estado;
    } finally { ocupado = false; }
  }

  function instalar() {
    if (estado.fase !== 'pronta') return false;
    executar(estado.arquivo, ['/S', '--updated', '--force-run']);
    return true;
  }

  return { verificar, instalar, estado: () => estado };
}

module.exports = { criar, comparaVersao };
