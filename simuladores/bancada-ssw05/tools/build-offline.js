/* Gera dist/simulador-ssw05.html: um único arquivo que abre com dois cliques, sem Node e sem rede.
   Uso: npm run build-offline   (precisa do esbuild: npm install, uma vez) */
const fs = require('fs'), path = require('path'), esbuild = require('esbuild');
const ROOT = path.join(__dirname, '..'), PUB = path.join(ROOT, 'public');
const pkg = require(path.join(ROOT, 'package.json'));
const read = f => fs.readFileSync(path.join(PUB, f), 'utf8');
const safe = js => js.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--');

(async () => {
  let html = read('index.html');
  // 1) CSS embutido
  html = html.replace(/<link rel="stylesheet" href="\/css\/style\.css">/, () => `<style>\n${read('css/style.css')}\n</style>`);
  // 2) three.js + vista 3D num único script (sem módulos externos)
  const tmp = path.join(ROOT, 'tools', '.view3d.entry.js');
  fs.writeFileSync(tmp, read('js/view3d.js').replace(/from ['"]three\/addons\/([^'"]+)['"]/g, "from 'three/examples/jsm/$1'"));
  const out = await esbuild.build({ entryPoints: [tmp], bundle: true, format: 'iife', minify: true, write: false, nodePaths: [path.join(ROOT, 'node_modules')], absWorkingDir: ROOT, logLevel: 'error' });
  fs.unlinkSync(tmp);
  const view3d = out.outputFiles[0].text;
  html = html.replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '');
  // realidade virtual: só existe com o servidor (o celular precisa da porta HTTPS). No arquivo único saem o gerador de QR Code e a ponte, e o botão some
  html = html.replace(/<script src="\/vendor\/qrcode-generator\/qrcode\.js"><\/script>\n?/, '').replace(/<script type="module" src="\/js\/tela-vr-ssw\.js"><\/script>\n?/, '').replace(/(<\/head>)/, '<style>.bt-vr{display:none!important}</style>\n$1');
  html = html.replace(/<script type="module" src="\/js\/view3d\.js"><\/script>/, () => `<script>\n${safe(view3d)}\n</script>`);
  // 3) demais scripts embutidos
  html = html.replace(/<script src="\/js\/([\w-]+\.js)"><\/script>/g, (m, f) => `<script>\n/* ${f} */\n${safe(read('js/' + f))}\n</script>`);
  // 4) fotos e manual embutidos
  const imgDir = path.join(PUB, 'img', 'componentes'), imgs = {};
  fs.readdirSync(imgDir).filter(f => /\.(jpe?g|png)$/i.test(f)).forEach(f => { imgs[f] = `data:image/${/png$/i.test(f) ? 'png' : 'jpeg'};base64,` + fs.readFileSync(path.join(imgDir, f)).toString('base64'); });
  const pdfPath = path.join(PUB, 'docs', 'manual-ssw05.pdf');
  const pdf = fs.existsSync(pdfPath) ? fs.readFileSync(pdfPath).toString('base64') : '';
  const boot = `<script>window.SSW_OFFLINE = true; window.SSW_IMG = ${JSON.stringify(imgs)};</script>\n<script>window.SSW_PDF_B64 = "${pdf}";</script>\n`;
  html = html.replace(/(<\/head>)/, boot + '$1');
  if (/src="\/(js|css|vendor)\//.test(html)) throw new Error('ainda há referência a arquivo externo');
  fs.mkdirSync(path.join(ROOT, 'dist'), { recursive: true });
  const dest = path.join(ROOT, 'dist', 'simulador-ssw05.html');
  fs.writeFileSync(dest, html);
  console.log(`OK: ${path.relative(ROOT, dest)} — ${(fs.statSync(dest).size / 1048576).toFixed(1)} MB (versão ${pkg.version})`);
})().catch(e => { console.error(e); process.exit(1); });
