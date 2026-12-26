// Uso: node scripts/preparar.js <basico|pro|max|mf|demo> [versao]   (ex.: node scripts/preparar.js pro 1.0.12)
// Ajusta nome, ícone e plano do instalador antes de montar o .exe.
const fs = require('fs'), path = require('path');
const NOMES = { basico: 'Básico', pro: 'Pro', max: 'Max', mf: 'Método MF', demo: 'Demo' };
const plano = (process.argv[2] || '').toLowerCase();
if (!NOMES[plano]) { console.error('Plano inválido. Use: basico, pro, max, mf ou demo'); process.exit(1); }
const versao = /^\d+\.\d+\.\d+$/.test(process.argv[3] || '') ? process.argv[3] : null;
const raiz = path.join(__dirname, '..');
const pkgFile = path.join(raiz, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
if (versao) pkg.version = versao; // o programa compara esta versão com a do instalador enviado no painel
pkg.name = 'sistema-b17-' + plano; // pasta de instalação própria de cada plano
pkg.build.productName = 'Sistema B17 ' + NOMES[plano];
pkg.build.appId = 'br.com.sistemab17.desktop.' + plano;
pkg.build.nsis.artifactName = 'Instalador-Sistema-B17-' + plano + (versao ? '-' + versao : '') + '.${ext}';
pkg.build.nsis.shortcutName = 'Sistema B17 ' + NOMES[plano];
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
fs.mkdirSync(path.join(raiz, 'build'), { recursive: true });
fs.copyFileSync(path.join(raiz, 'icones', plano + '.png'), path.join(raiz, 'build', 'icon.png'));
fs.writeFileSync(path.join(raiz, 'app', 'plano.json'), JSON.stringify({ plano, nome: 'Sistema B17 ' + NOMES[plano] }));
console.log('Preparado para o plano:', plano);
