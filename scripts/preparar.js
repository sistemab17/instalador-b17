// Uso: node scripts/preparar.js <basico|pro|max|mf>
// Ajusta nome, ícone e plano do instalador antes de montar o .exe.
const fs = require('fs'), path = require('path');
const NOMES = { basico: 'Básico', pro: 'Pro', max: 'Max', mf: 'Método MF' };
const plano = (process.argv[2] || '').toLowerCase();
if (!NOMES[plano]) { console.error('Plano inválido. Use: basico, pro, max ou mf'); process.exit(1); }
const raiz = path.join(__dirname, '..');
const pkgFile = path.join(raiz, 'package.json');
const pkg = JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
pkg.build.productName = 'Sistema B17 ' + NOMES[plano];
pkg.build.appId = 'br.com.sistemab17.desktop.' + plano;
pkg.build.nsis.artifactName = 'Instalador-Sistema-B17-' + plano + '.${ext}';
pkg.build.nsis.shortcutName = 'Sistema B17 ' + NOMES[plano];
fs.writeFileSync(pkgFile, JSON.stringify(pkg, null, 2));
fs.mkdirSync(path.join(raiz, 'build'), { recursive: true });
fs.copyFileSync(path.join(raiz, 'icones', plano + '.png'), path.join(raiz, 'build', 'icon.png'));
fs.writeFileSync(path.join(raiz, 'app', 'plano.json'), JSON.stringify({ plano, nome: 'Sistema B17 ' + NOMES[plano] }));
console.log('Preparado para o plano:', plano);
