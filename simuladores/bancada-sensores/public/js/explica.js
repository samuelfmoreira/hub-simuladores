// Animações que explicam o princípio de cada sensor e o tipo de saída (canvas 2D, sem biblioteca).
// Dois modos: "vivo" (acompanha a estação da bancada: peça na frente, sensor atuado) e demonstração (um ciclo que
// se repete, usado no catálogo e na janela de detalhe).

const W = 440, H = 236;
const COR = { fundo: '#f4f5f1', tinta: '#1c2023', quieto: '#6b7378', luz: '#ff3b2a', luzFraca: 'rgba(255,59,42,.35)', ok: '#19a445', corpo: '#2a2d31', aco: '#9aa3a8', campo: '#2f7fd6' };
const PECAS_DEMO = {
  branco: { nome: 'Plástico branco', cor: '#f2f2ee', rho: 0.9, tau: 0, metal: 0, cap: 0.4, brilho: 0 }, preto: { nome: 'Borracha preta', cor: '#1b1c1e', rho: 0.06, tau: 0, metal: 0, cap: 0.35, brilho: 0 },
  aco: { nome: 'Aço', cor: '#8d949a', rho: 0.35, tau: 0, metal: 1, cap: 1, brilho: 0.4 }, inox: { nome: 'Inox polido', cor: '#d5d9dc', rho: 0.2, tau: 0, metal: 0.8, cap: 1, brilho: 0.9 },
  papelao: { nome: 'Papelão', cor: '#b08a5a', rho: 0.55, tau: 0, metal: 0, cap: 0.3, brilho: 0 }, vazia: { nome: 'Garrafa vazia', cor: 'rgba(160,210,235,.45)', rho: 0.08, tau: 0.85, metal: 0, cap: 0.15, brilho: 0.1 },
  cheia: { nome: 'Garrafa com água', cor: 'rgba(80,150,220,.7)', rho: 0.1, tau: 0.7, metal: 0, cap: 0.9, brilho: 0.1 },
};
/** Sequência da demonstração de cada animação: peças que entram, uma de cada vez. */
const ROTEIRO = { difuso: ['branco', 'preto'], bgs: ['branco', 'preto'], retro: ['papelao', 'inox', 'vazia'], barreira: ['papelao', 'vazia'], 'fibra-barreira': ['papelao', 'vazia'], 'fibra-difusa': ['branco', 'preto'], indutivo: ['aco', 'inox', 'branco'], capacitivo: ['cheia', 'vazia', 'aco'] };

export const TEXTO = {
  difuso: ['Difuso (reflexivo)', 'O emissor e o receptor ficam no mesmo corpo. A luz bate na peça, espalha para todos os lados e uma parte volta ao receptor. Peça clara devolve muito, peça escura devolve pouco, e o fundo também devolve.'],
  bgs: ['Difuso com supressão de fundo', 'O receptor tem dois elementos e uma lente. A luz que volta de perto cai num elemento, a que volta de longe cai no outro (triangulação). O sensor decide pelo ângulo, não pela quantidade de luz: por isso a cor quase não importa e o fundo é ignorado.'],
  retro: ['Retrorreflexivo (com espelho)', 'A luz vai até o refletor e volta. A peça corta o feixe. O filtro polarizado só deixa passar a luz que o refletor girou em 90°: uma peça brilhante devolve a luz sem girar e é barrada.'],
  barreira: ['Barreira (emissor e receptor)', 'O emissor fica de um lado e o receptor do outro. Com o feixe livre o receptor vê luz; a peça corta. É o tipo com mais reserva de sinal: aguenta poeira e distância. Por isso mesmo, peça transparente passa despercebida.'],
  'fibra-barreira': ['Fibra óptica em barreira', 'O LED fica no amplificador. A luz viaja por dentro da fibra, refletindo na parede (reflexão interna total), sai por uma ponta e entra na outra. O amplificador mede quanto voltou e compara com o limiar.'],
  'fibra-difusa': ['Fibra óptica reflexiva', 'Uma ponta só: parte das fibras leva a luz e parte traz de volta o que a peça refletiu. O amplificador mostra o nível de luz e compara com o limiar. Cabe em lugar apertado e aguenta calor que um sensor comum não aguenta.'],
  indutivo: ['Indutivo', 'Uma bobina atrás da face cria um campo magnético de alta frequência. Quando um metal entra no campo, aparecem correntes parasitas nele, que roubam energia. A oscilação cai e o sensor comuta. Só metal causa isso, e cada metal a uma distância diferente.'],
  capacitivo: ['Capacitivo', 'A face é uma placa de capacitor e o que está na frente faz o papel do dielétrico. Qualquer material aumenta a capacitância: metal e água muito, plástico e papelão pouco. Quando passa do ponto ajustado no potenciômetro, o sensor comuta.'],
  'saida-PNP': ['Saída PNP', 'Quando atua, o sensor liga o fio preto ao +24 V. A corrente sai do sensor, entra na entrada do CLP e volta pelo comum, que precisa estar no 0 V.'],
  'saida-NPN': ['Saída NPN', 'Quando atua, o sensor liga o fio preto ao 0 V. A corrente vem do comum (que precisa estar no +24 V), passa pela entrada do CLP e desce pelo sensor.'],
  'saida-PP': ['Saída push-pull', 'O fio preto nunca fica solto: atuado, o sensor liga ao +24 V; em repouso, liga ao 0 V. Serve em entrada PNP e em entrada NPN (nessa, a lógica fica invertida).'],
};

export function criarExplicacao(cv) {
  const g = cv.getContext('2d'); let tipo = null, vivo = null, raf = 0; const t0 = performance.now();
  let r = 0;
  /** O desenho é feito no tamanho exato em que aparece na tela: antes era esticado e saía borrado. */
  function nitido() { const q = Math.max(1, Math.min(4, Math.round(((cv.clientWidth || W) / W) * (window.devicePixelRatio || 1) * 20) / 20)); if (q !== r) { r = q; cv.width = Math.round(W * r); cv.height = Math.round(H * r); } g.setTransform(cv.width / W, 0, 0, cv.height / H, 0, 0); }
  nitido(); let kv = 0, pv = null, tv = 0; const suave = (k) => k * k * (3 - 2 * k);

  // ---------------------------------------------------------------- peças de desenho
  const rr = (x, y, w, h, raio, cor, borda) => { g.beginPath(); g.roundRect(x, y, w, h, raio); if (cor) { g.fillStyle = cor; g.fill(); } if (borda) { g.strokeStyle = borda; g.lineWidth = 1.2; g.stroke(); } };
  const txt = (s, x, y, o = {}) => { g.font = `${o.b ? 700 : 400} ${Math.round((o.t || 11) * 1.14 * 10) / 10}px Arial, Helvetica, sans-serif`; g.fillStyle = o.cor || COR.tinta; g.textAlign = o.a || 'left'; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const linha = (pts, cor, larg = 1.5, traco = null) => { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.strokeStyle = cor; g.lineWidth = larg; g.setLineDash(traco || []); g.stroke(); g.setLineDash([]); };
  const bola = (x, y, raio, cor) => { g.beginPath(); g.arc(x, y, raio, 0, 7); g.fillStyle = cor; g.fill(); };
  const led = (x, y, on, cor = '#ff8a1e') => { if (on) bola(x, y, 7, cor + '55'); bola(x, y, 4, on ? cor : '#4a4d50'); };
  /** Bolinhas de luz andando de A até B. frac = fração do caminho já "ligada" (para o feixe nascer). */
  function fotons(ax, ay, bx, by, t, cor = COR.luz, n = 6, vel = 1, raio = 2.4) { for (let i = 0; i < n; i++) { const k = ((t * vel + i / n) % 1 + 1) % 1; const L = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / L, uy = (by - ay) / L, x = ax + (bx - ax) * k, y = ay + (by - ay) * k, c = Math.min(11, L * k); if (c > 1) { const gr = g.createLinearGradient(x - ux * c, y - uy * c, x, y); gr.addColorStop(0, 'rgba(255,59,42,0)'); gr.addColorStop(1, cor); linha([[x - ux * c, y - uy * c], [x, y]], gr, raio * 1.1); } bola(x, y, raio, cor); } }
  function sensor(x, y, w, h, nome, on, cor = COR.corpo) { rr(x, y, w, h, 6, cor, '#000'); txt(nome, x + w / 2, y + h - 9, { a: 'center', cor: '#e9ecea', t: 9 }); led(x + 12, y + 11, on); }
  function peca(p, x, y, w, h) { rr(x, y, w, h, 4, p.cor, '#0006'); if (p.tau > 0.5) { g.strokeStyle = '#5b9bc0'; g.lineWidth = 1.2; g.strokeRect(x + 2.5, y + 2.5, w - 5, h - 5); } }
  const legenda = (s, cor = COR.tinta) => { rr(8, H - 30, W - 16, 22, 4, '#fff', '#c9ccc6'); txt(s, W / 2, H - 19, { a: 'center', t: 11.5, cor, b: true }); };
  const estado = (on, s) => { rr(W - 132, 8, 124, 20, 4, on ? '#ff8a1e' : '#e3e5e0', on ? '#a14e00' : '#b9bdb7'); txt(s, W - 70, 18, { a: 'center', b: true, t: 10.5 }); };
  const rotuloPeca = (p, x, y) => txt(p.nome, x, y, { a: 'center', t: 10, cor: COR.quieto });

  /** Onde está a peça agora: no modo vivo ela está parada ou não existe; na demonstração ela entra e sai. */
  function cena(t) {
    if (vivo) {                                                                     // ao vivo: a peça entra e sai deslizando, em vez de aparecer e sumir
      const dt = Math.min(0.1, Math.max(0, t - tv)); tv = t; if (vivo.peca) { if (pv !== vivo.peca && pv && vivo.peca.nome !== pv.nome && kv > 0.5) kv = 0.15; pv = vivo.peca; } kv = Math.max(0, Math.min(1, kv + (vivo.peca ? dt : -dt) * 3.4));
      return { p: kv > 0 ? pv : null, k: suave(kv), ativo: vivo.ativo, saida: vivo.saida, demo: false };
    }
    const lista = ROTEIRO[tipo] || ['branco'], ciclo = 5.2, i = Math.floor(t / ciclo) % lista.length, u = (t % ciclo) / ciclo;
    const k = suave(u < 0.1 ? 0 : u < 0.26 ? (u - 0.1) / 0.16 : u < 0.72 ? 1 : u < 0.86 ? 1 - (u - 0.72) / 0.14 : 0);
    return { p: PECAS_DEMO[lista[i]], k, demo: true, u };
  }

  // ---------------------------------------------------------------- uma função por princípio
  const ANIM = {
    difuso(t, c, fibra = false) {
      const xs = 92, xo = 250, xf = 412, ye = 92, yr = 126, tem = c.k > 0.9;
      rr(xf, 44, 10, 130, 2, '#b9bec2', '#7d8482'); txt('fundo', xf + 5, 36, { a: 'center', t: 10, cor: COR.quieto });
      if (c.p && c.k > 0) { peca(c.p, xo, 60 - (1 - c.k) * 120, 46, 100); if (tem) rotuloPeca(c.p, xo + 23, 172); }
      const fim = tem ? xo : xf, refl = tem ? c.p.rho + c.p.brilho * 0.6 : 0.16;
      fotons(xs, ye, fim, ye, t, COR.luz, 7, 0.7);
      const n = Math.max(1, Math.round(refl * 9));
      for (let i = 0; i < n; i++) { const ang = Math.PI + (i - (n - 1) / 2) * 0.22, k = ((t * 0.7 + i * 0.37) % 1), d = (fim - xs) * 1.05 * k; const x = fim + Math.cos(ang) * d, y = ye + Math.sin(ang) * d * 0.9 + (yr - ye) * k * (i === Math.floor(n / 2) ? 1 : 0.2); if (x > xs) bola(x, y, 2, i === Math.floor(n / 2) ? COR.luz : COR.luzFraca); }
      const ve = c.demo ? refl * (tem ? 1 : 0.25) > 0.2 : !!c.ativo;
      if (fibra) return ve;
      sensor(20, 70, 72, 78, 'difuso', ve); bola(xs, ye, 5, '#8a1418'); bola(xs, yr, 5, '#3a0a0c'); txt('emissor', 26, ye, { t: 9, cor: '#e9ecea' }); txt('receptor', 26, yr, { t: 9, cor: '#e9ecea' });
      estado(ve, ve ? 'vê luz' : 'pouca luz');
      legenda(!tem ? 'Sem peça: só o fundo devolve um pouco de luz' : c.p.rho > 0.4 ? `${c.p.nome}: devolve muita luz` : `${c.p.nome}: devolve pouca luz, pode não comutar`);
      return ve;
    },
    bgs(t, c) {
      const xs = 96, ye = 82, yl = 128, xf = 404, corte = 228;
      const xo = c.demo ? 150 + 150 * (0.5 - 0.5 * Math.cos(c.u * Math.PI * 2 * 1)) : 170, tem = c.demo ? c.u < 0.8 : !!c.p;
      rr(xf, 40, 10, 130, 2, '#b9bec2', '#7d8482'); txt('fundo', xf + 5, 32, { a: 'center', t: 10, cor: COR.quieto });
      linha([[corte, 40], [corte, 176]], '#2f7fd6', 1.4, [5, 4]); txt('distância de corte', corte, 184, { a: 'center', t: 10, cor: '#2f7fd6', b: true });
      const alvo = tem ? xo : xf; if (tem && c.p) { peca(c.p, xo, 54, 40, 96); }
      const yd = yl + (yl - ye) * 56 / (alvo - xs), perto = alvo < corte;
      sensor(14, 54, 82, 118, '', perto && tem); txt('emissor', 30, ye, { t: 9, cor: '#e9ecea' }); txt('lente', 62, yl - 14, { t: 9, cor: '#e9ecea' }); bola(xs, ye, 5, '#8a1418'); g.beginPath(); g.ellipse(xs, yl, 3.5, 9, 0, 0, 7); g.fillStyle = '#9fd3ea'; g.fill();
      rr(34, 132, 9, 15, 1, perto ? '#4a4d50' : '#ffd21e', '#000'); rr(34, 147, 9, 20, 1, perto ? '#35d04a' : '#4a4d50', '#000'); txt('longe', 46, 139, { t: 8, cor: '#e9ecea' }); txt('perto', 46, 158, { t: 8, cor: '#e9ecea' });
      fotons(xs, ye, alvo, ye, t, COR.luz, 6, 0.8); linha([[alvo, ye], [xs, yl], [43, Math.min(165, yd)]], COR.luz, 1.3); fotons(alvo, ye, xs, yl, t, COR.luz, 4, 0.8, 2);
      estado(perto && tem, perto && tem ? 'detecta' : 'ignora');
      legenda(!tem ? 'Sem peça: a luz do fundo cai no elemento "longe" e é ignorada' : perto ? 'Antes do corte: a luz volta num ângulo maior e cai em "perto"' : 'Depois do corte: cai em "longe" e o sensor ignora');
    },
    retro(t, c) {
      const xs = 92, xr = 400, ya = 96, yb = 122, xo = 236, tem = c.k > 0.9, brilha = tem && c.p.brilho > 0.6, transp = tem && c.p.tau > 0.5;
      rr(xr, 60, 14, 100, 2, '#efe6a2', '#a89a3e'); for (let y = 66; y < 158; y += 9) { bola(xr + 4, y, 2.6, '#c4b45a'); bola(xr + 10, y + 4.5, 2.6, '#c4b45a'); } txt('refletor', xr + 7, 50, { a: 'center', t: 10, cor: COR.quieto });
      if (c.p && c.k > 0) { peca(c.p, xo, 58 - (1 - c.k) * 120, 44, 104); if (tem) rotuloPeca(c.p, xo + 22, 176); }
      const fim = tem && !transp ? xo : xr;
      fotons(xs, ya, fim, ya, t, COR.luz, 7, 0.7); txt('↔', (xs + (tem ? xo : xr)) / 2 - 20, ya - 12, { t: 14, cor: COR.luz, b: true });
      const volta = !tem || transp || brilha;
      if (volta) { fotons(brilha ? xo : xr, yb, xs + 8, yb, t, transp ? COR.luzFraca : COR.luz, 7, 0.7); txt(brilha ? '↔' : '↕', ((brilha ? xo : xr) + xs) / 2 + 30, yb + 13, { t: 14, cor: COR.luz, b: true }); }
      const ve = c.demo ? (!tem || transp) : !!c.ativo;
      sensor(20, 70, 72, 78, 'retrorreflexivo', !ve); rr(92, yb - 9, 5, 18, 1, '#6fd0e8', '#1a6f88'); txt('filtro ↕', 96, yb + 20, { t: 9, cor: '#1a6f88', b: true });
      if (brilha) { linha([[100, yb - 8], [116, yb + 8]], '#c62828', 3); linha([[116, yb - 8], [100, yb + 8]], '#c62828', 3); }
      estado(!ve, ve ? 'feixe livre' : 'feixe cortado');
      legenda(!tem ? 'Feixe livre: o refletor gira a luz em 90° e ela passa no filtro' : brilha ? 'Peça brilhante: devolve a luz sem girar, o filtro barra' : transp ? 'Garrafa transparente: quase toda a luz atravessa duas vezes' : 'Peça opaca: corta o feixe');
    },
    barreira(t, c, fibra = false) {
      const xs = 88, xr = 352, y = 108, xo = 204, tem = c.k > 0.9, transp = tem && c.p.tau > 0.5;
      if (c.p && c.k > 0) { peca(c.p, xo, 58 - (1 - c.k) * 120, 44, 100); if (tem) rotuloPeca(c.p, xo + 22, 172); }
      const corta = tem && !transp; fotons(xs, y, corta ? xo : xr, y, t, COR.luz, 9, 0.6); if (transp) fotons(xo + 44, y, xr, y, t, COR.luzFraca, 4, 0.6, 3.4);
      const ve = c.demo ? !corta : !!c.ativo; if (fibra) return ve;
      sensor(16, 72, 72, 72, 'emissor', true, '#3a3f44'); sensor(352, 72, 72, 72, 'receptor', !ve); bola(xs, y, 5, '#8a1418'); bola(xr, y, 5, ve ? '#ff6a5a' : '#3a0a0c');
      estado(!ve, ve ? 'feixe livre' : 'feixe cortado');
      legenda(!tem ? 'Feixe livre: o receptor vê toda a luz do emissor' : transp ? 'Garrafa transparente: tira só 15 % da luz, o receptor nem percebe' : 'Peça opaca: corta o feixe e o receptor fica no escuro');
    },
    fibra(t, c, reflexiva) {
      const ve = reflexiva ? ANIM.difuso(t, Object.assign({}, c), true) : ANIM.barreira(t, c, true);
      g.fillStyle = COR.fundo; g.fillRect(0, 0, reflexiva ? 100 : 96, H - 34); if (!reflexiva) g.fillRect(346, 0, W - 346, H - 34);
      rr(12, 148, 96, 40, 5, '#1d1f22', '#000'); txt('E3X-HD', 60, 180, { a: 'center', t: 8, cor: '#b9c1bd' });
      const tem = c.k > 0.9, nivel = reflexiva ? Math.round(9999 * Math.min(1, (tem ? c.p.rho : 0.05) * 0.9)) : Math.round(3000 * (tem ? c.p.tau : 1)), limiar = reflexiva ? 2500 : 2775;
      txt(String(limiar), 54, 162, { a: 'right', t: 12, cor: '#35d04a', b: true }); txt(String(nivel), 100, 162, { a: 'right', t: 12, cor: '#ff4a3d', b: true });
      const zig = (x0, y0, x1, y1, fase) => { rr(Math.min(x0, x1), y0 - 5, Math.abs(x1 - x0), 10, 5, '#2b2f33', '#000'); const pts = []; const n = 9; for (let i = 0; i <= n; i++) pts.push([x0 + (x1 - x0) * i / n, y0 + (i % 2 ? 3 : -3)]); linha(pts, COR.luzFraca, 1.2); const k = ((t * 0.9 + fase) % 1); bola(x0 + (x1 - x0) * k, y0 + (Math.round(k * n) % 2 ? 3 : -3), 2.2, COR.luz); };
      if (reflexiva) { linha([[60, 148], [60, 109], [70, 109]], '#2b2f33', 10); zig(64, 109, 92, 109, 0); bola(92, 92, 4, '#8a1418'); bola(92, 126, 4, '#3a0a0c'); txt('ponta única', 18, 86, { t: 9.5, cor: COR.quieto }); }
      else { linha([[40, 148], [40, 108], [50, 108]], '#2b2f33', 10); zig(44, 108, 88, 108, 0); linha([[84, 188], [84, 206], [396, 206], [396, 108], [352, 108]], '#2b2f33', 10); zig(352, 108, 396, 108, 0.5); txt('fibra de ida', 18, 86, { t: 9.5, cor: COR.quieto }); txt('fibra de volta', 422, 86, { t: 9.5, cor: COR.quieto, a: 'right' }); }
      const on = c.demo ? (reflexiva ? nivel >= limiar : nivel < limiar) : !!c.saida;
      estado(on, on ? 'saída ligada' : 'saída desligada');
      legenda(reflexiva ? (tem ? `${c.p.nome}: nível ${nivel}, limiar ${limiar}` : `Sem peça: nível ${nivel}, abaixo do limiar`) : (tem ? `${c.p.nome}: nível cai para ${nivel}. Limiar em ${limiar}` : `Feixe livre: nível ${nivel}, acima do limiar ${limiar}`));
      return ve;
    },
    indutivo(t, c) {
      const xf = 150, tem = c.k > 0.02, xo = 330 - c.k * 150, metal = c.p ? c.p.metal : 0;
      const amort = tem ? metal * Math.max(0, Math.min(1, (330 - xo) / 150)) : 0, amp = 1 - 0.78 * amort, on = c.demo ? amp < 0.5 : !!c.ativo;
      for (let i = 1; i <= 4; i++) { const k = (i + (t * 1.2 % 1)) / 5; g.beginPath(); g.ellipse(xf + 48 * k, 104, 52 * k, 62 * k, 0, 0, 7); g.strokeStyle = `rgba(47,127,214,${(1 - k) * 0.75 * (0.35 + 0.65 * amp)})`; g.lineWidth = 2; g.stroke(); }
      rr(20, 72, 130, 64, 4, '#c9c5b6', '#6d6a60'); for (let x = 30; x < 140; x += 7) linha([[x, 72], [x + 5, 136]], '#a09c8d', 1); rr(140, 72, 12, 64, 3, '#e8730c', '#7a3a00');
      for (let y = 80; y <= 128; y += 8) { bola(132, y, 3.4, '#b06a2a'); } txt('bobina', 96, 62, { a: 'center', t: 10, cor: COR.quieto }); led(34, 84, on, '#ffd21e');
      if (c.p && tem) { rr(xo, 62, 22, 86, 3, c.p.cor, '#0006'); rotuloPeca(c.p, xo + 11, 158); if (metal > 0) for (const y of [84, 106, 128]) { g.beginPath(); g.arc(xo + 11, y, 7, t * 6, t * 6 + 4.6); g.strokeStyle = `rgba(255,59,42,${0.25 + amort * 0.75})`; g.lineWidth = 2; g.stroke(); } }
      rr(270, 6, 162, 46, 4, '#10151a', '#000'); const pts = []; for (let x = 0; x <= 150; x += 3) pts.push([276 + x, 29 + Math.sin(x * 0.35 + t * 14) * 17 * amp]); linha(pts, '#35d04a', 1.5); linha([[276, 29 - 8.5], [426, 29 - 8.5]], '#ff8a1e', 1, [3, 3]); txt('oscilação', 276, 60, { t: 9.5, cor: COR.quieto });
      legenda(!tem ? 'Sem metal por perto: a oscilação fica cheia' : metal ? (on ? `${c.p.nome}: as correntes parasitas derrubam a oscilação. Comuta` : `${c.p.nome}: ainda longe, a oscilação caiu pouco`) : `${c.p.nome}: não é metal, nada acontece`);
      rr(W - 132, 62, 124, 20, 4, on ? '#ff8a1e' : '#e3e5e0', on ? '#a14e00' : '#b9bdb7'); txt(on ? 'detecta' : 'não detecta', W - 70, 72, { a: 'center', b: true, t: 10.5 });
    },
    capacitivo(t, c) {
      const xf = 150, tem = c.k > 0.02, xo = 330 - c.k * 140, cap = c.p ? c.p.cap : 0;
      const efeito = tem ? cap * Math.max(0, Math.min(1, (330 - xo) / 140)) : 0, on = c.demo ? efeito > 0.5 : !!c.ativo;
      rr(20, 72, 130, 64, 4, '#33373b', '#000'); rr(140, 72, 12, 64, 3, '#41464b', '#000'); rr(144, 92, 5, 24, 1, '#ffd21e'); rr(144, 76, 5, 10, 1, '#c9c5b6'); rr(144, 122, 5, 10, 1, '#c9c5b6'); txt('eletrodo', 96, 62, { a: 'center', t: 10, cor: COR.quieto }); led(34, 84, on, '#ffd21e');
      for (let i = 0; i < 5; i++) { const a = 22 + i * 13 + efeito * 16; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(xf + 2, 104); g.quadraticCurveTo(xf + a * 1.6, 104 + s * (8 + i * 4), xf + 2, 104 + s * (22 + i * 1.5)); g.strokeStyle = `rgba(47,127,214,${0.25 + 0.6 * efeito + 0.15 * Math.sin(t * 5 + i)})`; g.lineWidth = 1.4 + efeito; g.stroke(); } }
      if (c.p && tem) { peca(c.p, xo, 58, 34, 94); rotuloPeca(c.p, xo + 17, 162); }
      rr(270, 20, 162, 14, 3, '#e3e5e0', '#b9bdb7'); rr(271, 21, 160 * Math.min(1, 0.12 + efeito * 0.88), 12, 2, on ? '#ff8a1e' : COR.campo); linha([[271 + 160 * 0.56, 16], [271 + 160 * 0.56, 38]], COR.tinta, 1.5); txt('capacitância', 272, 44, { t: 9, cor: COR.quieto }); txt('ponto ajustado', 271 + 160 * 0.56, 10, { t: 9, cor: COR.tinta, a: 'center' });
      rr(W - 132, 52, 124, 20, 4, on ? '#ff8a1e' : '#e3e5e0', on ? '#a14e00' : '#b9bdb7'); txt(on ? 'detecta' : 'não detecta', W - 70, 62, { a: 'center', b: true, t: 10.5 });
      legenda(!tem ? 'Sem nada na frente: capacitância baixa' : cap > 0.6 ? `${c.p.nome}: aumenta muito a capacitância` : `${c.p.nome}: aumenta pouco, não passa do ponto ajustado`);
    },
    saida(t, c, tipoS) {
      const on = c.demo ? (t % 4) > 2 : !!c.saida, npn = tipoS === 'NPN', pp = tipoS === 'PP', yP = 34, yN = 176;
      linha([[14, yP], [W - 14, yP]], '#c62828', 3); txt('+24 V', 16, yP - 11, { b: true, cor: '#c62828' }); linha([[14, yN], [W - 14, yN]], '#1f5fb4', 3); txt('0 V', 16, yN + 12, { b: true, cor: '#1f5fb4' });
      rr(60, 62, 130, 86, 6, COR.corpo, '#000'); txt(`sensor ${pp ? 'push-pull' : tipoS}`, 125, 76, { a: 'center', cor: '#e9ecea', b: true }); led(74, 136, on);
      linha([[90, 62], [90, yP]], '#7a4a21', 4); txt('marrom', 96, 48, { t: 9.5 }); linha([[90, 148], [90, yN]], '#1f5fb4', 4); txt('azul', 96, 162, { t: 9.5 });
      const ys = 108; bola(160, ys, 4, '#e9ecea');                                       // ponto do fio preto dentro do sensor
      const chave = (alto, fechada) => { const y0 = alto ? 88 : 128; bola(160, y0, 3, '#e9ecea'); linha([[160, y0], [fechada ? 160 : 150, ys]], '#e9ecea', 2.4); linha([[160, y0], [160, alto ? 80 : 136], [110, alto ? 80 : 136], [110, alto ? 62 : 148]], '#8a8f8b', 1.4); };
      if (!npn) chave(true, on); if (npn || pp) chave(false, npn ? on : !on);
      linha([[160, ys], [300, ys]], '#17181a', 4); txt('preto (saída)', 230, ys - 11, { a: 'center', t: 9.5 });
      rr(300, 80, 96, 56, 6, '#3b4147', '#000'); txt('entrada', 348, 98, { a: 'center', cor: '#e9ecea', b: true }); txt('do CLP', 348, 112, { a: 'center', cor: '#e9ecea' }); led(384, 126, pp ? on : on, '#35d04a');
      const yc = npn ? yP : yN; linha([[348, npn ? 80 : 136], [348, yc]], npn ? '#c62828' : '#1f5fb4', 4); txt(`comum no ${npn ? '+24 V' : '0 V'}`, 354, npn ? 58 : 158, { t: 9.5, b: true });
      if (on) { const cam = npn ? [[348, yP], [348, 80], [300, ys], [160, ys], [160, 128], [110, 136], [90, 148], [90, yN]] : [[90, yP], [90, 62], [110, 80], [160, 88], [160, ys], [300, ys], [348, 136], [348, yN]];
        let tot = 0; const seg = cam.slice(1).map((p, i) => { const d = Math.hypot(p[0] - cam[i][0], p[1] - cam[i][1]); tot += d; return d; });
        for (let i = 0; i < 9; i++) { let d = ((t * 0.45 + i / 9) % 1) * tot, j = 0; while (j < seg.length - 1 && d > seg[j]) { d -= seg[j]; j++; } const k = d / seg[j]; bola(cam[j][0] + (cam[j + 1][0] - cam[j][0]) * k, cam[j][1] + (cam[j + 1][1] - cam[j][1]) * k, 3, '#ffd21e'); } }
      estado(on, on ? 'sensor atuado' : 'sensor em repouso');
      legenda(on ? (npn ? 'Atuado: a corrente vem do comum, passa na entrada e desce pelo sensor' : 'Atuado: a corrente sai do sensor, passa na entrada e volta pelo comum') : pp ? 'Em repouso: o preto fica firme no 0 V (não fica solto)' : 'Em repouso: o fio preto fica solto e não circula corrente');
    },
  };

  function desenhar(t) {
    nitido(); g.fillStyle = COR.fundo; g.fillRect(0, 0, W, H);
    const c = cena(t);
    if (tipo === 'fibra-barreira') ANIM.fibra(t, c, false); else if (tipo === 'fibra-difusa') ANIM.fibra(t, c, true);
    else if (tipo && tipo.startsWith('saida-')) ANIM.saida(t, c, tipo.slice(6)); else if (ANIM[tipo]) ANIM[tipo](t, c);
    if (c.demo && !(tipo || '').startsWith('saida-')) txt('demonstração', 10, 12, { t: 9.5, cor: COR.quieto });
  }
  function laco() { if (!cv.isConnected) { raf = 0; return; } raf = requestAnimationFrame(laco); if (cv.offsetParent !== null && tipo) desenhar((performance.now() - t0) / 1000); }
  return {
    /** tipo: princípio do sensor ou 'saida-PNP' / 'saida-NPN' / 'saida-PP'. v: null (demonstração) ou { peca, ativo, saida }. */
    definir(novoTipo, v = null) { tipo = novoTipo; vivo = v; if (!raf) raf = requestAnimationFrame(laco); },
    quadro(t) { desenhar(t); },
  };
}
