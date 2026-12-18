// Monta o simulador em dois arquivos, cada um completo e sem depender de mais nada:
//   bancada-sensores.html  a tela do PC (tela, estilo, three.js, QR Code e o núcleo da simulação, tudo dentro);
//   vr.html                a página do celular para a realidade virtual (a mesma cena 3D, vista de dentro do óculos).
// Só é preciso rodar depois de mexer no código:   npm install esbuild   e depois   node tools/montar.js
// Os arquivos prontos já vão no pacote. Quem só usa o simulador não precisa disto.
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const raiz = path.join(__dirname, '..'), pub = path.join(raiz, 'public');
const versao = require(path.join(raiz, 'package.json')).version;
const icone = 'data:image/svg+xml;base64,' + fs.readFileSync(path.join(pub, 'favicon.svg')).toString('base64');
const naoFecha = (t) => t.replace(/<\/script/gi, '<\\/script');                 // código dentro de <script>: não pode conter o fechamento da própria marca
const pacote = (entrada) => naoFecha(esbuild.buildSync({
  entryPoints: [path.join(pub, 'js', entrada)], bundle: true, format: 'esm', minify: !process.env.SEM_MINIFICAR, write: false, target: 'es2022', legalComments: 'none', charset: 'utf8',
  alias: { three: path.join(pub, 'vendor', 'three', 'three.module.min.js'), 'three/addons': path.join(pub, 'vendor', 'three', 'addons') },
}).outputFiles[0].text);

/** Junta uma página de public/ num arquivo só. trocas = [[texto que está na página, o que entra no lugar], ...] */
function montar(pagina, saida, trocas) {
  let html = fs.readFileSync(path.join(pub, pagina), 'utf8');
  for (const [de, para] of trocas) { if (!html.includes(de)) throw new Error(`não achei em ${pagina}: ${de}`); html = html.replace(de, () => para); }
  html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '');
  const arq = path.join(raiz, saida); fs.writeFileSync(arq, html);
  console.log(`${saida} montado: versão ${versao}, ${(fs.statSync(arq).size / 1048576).toFixed(2)} MB`);
}

montar('index.html', 'bancada-sensores.html', [
  ['<link rel="icon" href="favicon.svg">', `<link rel="icon" href="${icone}">`],
  ['<link rel="stylesheet" href="css/estilo.css">', `<style>\n${fs.readFileSync(path.join(pub, 'css', 'estilo.css'), 'utf8')}\n</style>`],
  // gerador de QR Code (MIT, licença em public/vendor/qrcode-generator/LICENSE): vai dentro do arquivo, a escola pode estar sem internet
  ['<script src="vendor/qrcode-generator/qrcode.js"></script>', `<script>\n${naoFecha(fs.readFileSync(path.join(pub, 'vendor', 'qrcode-generator', 'qrcode.js'), 'utf8'))}\n</script>`],
  ['<script type="module" src="js/app.js"></script>', `<script type="module">\n${pacote('app.js')}\n</script>`],
  ['<title>Bancada de sensores industriais</title>', `<title>Bancada de sensores industriais</title>\n<meta name="generator" content="bancada-sensores ${versao}">`],
]);
montar('vr.html', 'vr.html', [
  ['<link rel="icon" href="favicon.svg">', `<link rel="icon" href="${icone}">`],
  ['<link rel="stylesheet" href="css/vr.css">', `<style>\n${fs.readFileSync(path.join(pub, 'css', 'vr.css'), 'utf8')}\n</style>`],
  ['<script type="module" src="js/vr.js"></script>', `<script type="module">\n${pacote('vr.js')}\n</script>`],
  ['<title>Bancada de sensores · realidade virtual</title>', `<title>Bancada de sensores · realidade virtual</title>\n<meta name="generator" content="bancada-sensores ${versao}">`],
]);
