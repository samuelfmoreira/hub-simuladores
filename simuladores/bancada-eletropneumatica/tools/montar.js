// Monta o simulador num arquivo só: bancada-eletropneumatica.html (tela, estilo, three.js e o núcleo da simulação, tudo dentro).
// Só é preciso rodar depois de mexer no código:   npm install esbuild   e depois   node tools/montar.js
// O arquivo pronto já vai no pacote. Quem só usa o simulador não precisa disto.
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const raiz = path.join(__dirname, '..'), pub = path.join(raiz, 'public');
const r = esbuild.buildSync({
  entryPoints: [path.join(pub, 'js', 'app.js')], bundle: true, format: 'esm', minify: !process.env.SEM_MINIFICAR, write: false, target: 'es2022', legalComments: 'none', charset: 'utf8',
  define: { __GANCHO__: process.env.GANCHO ? 'true' : 'false' },
  alias: { three: path.join(pub, 'vendor', 'three', 'three.module.min.js'), 'three/addons': path.join(pub, 'vendor', 'three', 'addons') },
});
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const css = fs.readFileSync(path.join(pub, 'css', 'estilo.css'), 'utf8');
const icone = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(pub, 'favicon.svg')).toString('base64');
const versao = require(path.join(raiz, 'package.json')).version;
let html = fs.readFileSync(path.join(pub, 'index.html'), 'utf8');
const troca = (de, para) => { if (!html.includes(de)) throw new Error('não achei no index.html: ' + de); html = html.replace(de, () => para); };
troca('<link rel="icon" href="favicon.svg">', `<link rel="icon" href="${icone}">`);
troca('<link rel="stylesheet" href="css/estilo.css">', `<style>\n${css}\n</style>`);
html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '');
troca('<script type="module" src="js/app.js"></script>', `<script type="module">\n${js}\n</script>`);
troca('<title>Bancada de eletropneumática</title>', `<title>Bancada de eletropneumática</title>\n<meta name="generator" content="bancada-eletropneumatica ${versao}">`);
const saida = path.join(raiz, 'bancada-eletropneumatica.html');
fs.writeFileSync(saida, html);
console.log(`bancada-eletropneumatica.html montado: versão ${versao}, ${(fs.statSync(saida).size / 1048576).toFixed(2)} MB`);
