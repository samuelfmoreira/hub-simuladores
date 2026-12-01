// Teste da colisão dos objetos móveis (corpo de prova e carrinho): nada atravessa nada. Geometria pura, sem rede.
const { Mundo } = require('../src/mundo.js');
const COL = require('../public/core/szv-colisao.js');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
const livreAgora = (m) => Object.keys(m.moveis).every((id) => { const o = {}; for (const k of Object.keys(m.moveis)) if (k !== id) o[k] = m.moveis[k].c; return COL.livre(id, m.moveis[id].c[0], m.moveis[id].c[1], o); });
let m = new Mundo();
ok(livreAgora(m), 'posições iniciais livres');
ok(!m.mover('carro', -2300, 900) && m.ultimoImpedimento === 'coluna de comando' && m.moveis.carro.c[0] === -3300, 'colocar o carrinho dentro da coluna de comando: recusado, fica onde estava');
for (const [nome, x, y] of [['coluna de aço', 3800, 3800], ['palete', -3900, 4800], ['célula (mesa, cerca e SZ-V)', 0, 100]]) ok(!m.mover('carro', x, y) && m.ultimoImpedimento === nome, `carrinho dentro de "${nome}": recusado`);
m.mover('carro', -3300, 900); m.mover('carro', -1000, 900, true);
ok(m.moveis.carro.c[0] <= -3065 && m.moveis.carro.c[0] >= -3080 && m.moveis.carro.c[1] === 900, `arrastar o carrinho por cima da coluna de comando: para encostado (x = ${m.moveis.carro.c[0]})`);
m.mover('carro', -3300, 300, true); m.mover('carro', -3300, 1700, true); m.mover('carro', -1000, 1700, true);
ok(m.moveis.carro.c[0] === -1000, 'contornando a coluna por cima, o carrinho passa');
m = new Mundo(); m.mover('carro', 2000, 2300);
ok(!m.mover('peca', 2000, 2300) && m.ultimoImpedimento === 'carrinho', 'corpo de prova em cima do carrinho: recusado');
m.mover('peca', 1000, 2300); m.mover('peca', 3000, 2300, true);
ok(m.moveis.peca.c[0] < 2000 - 360 - 125 + 1, `corpo de prova arrastado contra o carrinho: para na borda (x = ${m.moveis.peca.c[0]})`);
m = new Mundo(); m.mover('carro', 0, 800); m.mover('carro', 0, -900, true);
ok(m.moveis.carro.c[1] >= 60 + 260, `carrinho empurrado para baixo da mesa / em cima do SZ-V: para na frente da célula (y = ${m.moveis.carro.c[1]})`);
m.mover('carro', 0, 2000); m.mover('carro', 30000, 2000, true);
ok(m.moveis.carro.c[0] <= 6000 - 360, `carrinho contra a parede: para nela (x = ${m.moveis.carro.c[0]})`);
// arrasto rápido (um salto de 4 m de uma vez) não pula a cerca fina nem a coluna
m = new Mundo(); m.mover('carro', -3300, 900); m.mover('carro', 700, 900, true);
ok(m.moveis.carro.c[0] < -3000, 'arrasto rápido de 4 m: não pula por cima da coluna');
// muitos arrastos ao acaso: os objetos nunca terminam dentro de nada
m = new Mundo(); let rnd = 12345; const r = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648); let sempre = true;
for (let i = 0; i < 3000; i++) { m.mover(r() < 0.5 ? 'carro' : 'peca', -6500 + r() * 13000, -1500 + r() * 9000, true); if (!livreAgora(m)) { sempre = false; break; } }
ok(sempre, '3000 arrastos ao acaso: nenhum objeto termina dentro de um obstáculo ou do outro');
// os botões da aba Célula continuam levando os objetos aos lugares de sempre
m = new Mundo();
ok(m.mover('peca', 350, 900) && m.mover('carro', 2000, 2300) && m.mover('peca', 2200, 3800) && m.mover('carro', -3300, 2500), 'posições dos botões da aba Célula: todas livres');
console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
