/* Junta tudo (CSS, fontes, imagens e scripts) num arquivo só: laboratorio.html. Abre com dois cliques, sem internet e sem Node. */
'use strict';
const fs = require('fs'), path = require('path'), P = path.join(__dirname, '..', 'public'), le = (f) => fs.readFileSync(path.join(P, f)), MIME = { woff2: 'font/woff2', jpg: 'image/jpeg', svg: 'image/svg+xml' }, b64 = (f) => `data:${MIME[f.split('.').pop()]};base64,${le(f).toString('base64')}`;
let h = le('index.html').toString();
h = h.replace(/<!--ICO-->[\s\S]*?<!--\/ICO-->/, () => `<link rel="icon" href="${b64('marca.svg')}">`);
h = h.replace(/<!--CSS-->([\s\S]*?)<!--\/CSS-->/, (_, t) => '<style>' + [...t.matchAll(/href="([^"]+)"/g)].map((m) => le(m[1]).toString().replace(/url\(\.\.\/([^)]+)\)/g, (__, f) => `url(${b64(f)})`)).join('\n') + '</style>');
h = h.replace(/<!--JS-->([\s\S]*?)<!--\/JS-->/, (_, t) => [...t.matchAll(/src="([^"]+)"/g)].map((m) => { let s = le(m[1]).toString().replace(/<\/script/gi, '<\\/script'); if (m[1] === 'js/inicio.js') s = s.replace(/img\/(\w+\.jpg)/g, (f) => b64(f)); return `<script>/* ${m[1]} */\n${s}\n</script>`; }).join('\n'));
const sobra = h.match(/(?:src|href)="(?!data:|#|https?:)[^"$]+"/g); if (sobra) console.log('atenção, referência externa:', sobra.slice(0, 5));
const saida = path.join(__dirname, '..', 'laboratorio.html'); fs.writeFileSync(saida, h); console.log(`laboratorio.html: ${(h.length / 1048576).toFixed(1)} MB`);
