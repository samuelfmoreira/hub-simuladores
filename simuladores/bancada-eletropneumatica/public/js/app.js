// Bancada de eletropneumática: cola da tela. Liga o núcleo (motor.js) à bancada 3D, aos dois diagramas, ao editor
// Ladder, ao estúdio das peças e às abas da lateral (Operar, Montagem, Processo, Missões).
import { motor } from './motor.js';
import { criarBancada3D } from './bancada3d.js';
import { criarFolha, miniatura, NOME_CURTO, gavetas } from './diagramas.js';
import { criarLadder } from './ladder.js';
import { criarEstudio } from './estudio.js';
import { preferenciaImagem, gravarPreferenciaImagem } from './render3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];
const guarda = { ler(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }, por(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* sem armazenamento */ } } };
const fmt = (v, c = 1) => Number(v).toFixed(c).replace('.', ',');

function toast(msg, tipo = '') { const t = document.createElement('div'); t.className = 'toast ' + tipo; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.classList.add('some'), 5200); setTimeout(() => t.remove(), 5800); }

const F = motor.fixos();
/** Relê o kit vivo do núcleo (muda quando o aluno acrescenta ou retira uma unidade a mais). */
function refrescarKit() { Object.assign(F, motor.fixos()); F.rotulo = (i) => (i === 'EST' ? '1A 2A 3A' : F.tipos[F.tipoItem[i]].plano === 'quadro' && F.comps[i] ? F.comps[i].join(' ') : i); F.viasSet = new Set(); F.pn.forEach((c) => c.vias.forEach((v) => F.viasSet.add(`${c.id}:${v}`))); F.bornesSet = new Set(); F.el.forEach((c) => c.bornes.forEach((b) => F.bornesSet.add(`${c.id}:${b}`))); }
refrescarKit();
let corCabo = 'auto';
let S = motor.estado(), pend = null, modo3d = null, mmAtivo = false, proxPonta = 'v', arrumando = false, sobre = null, escolhido = null, ligSobre = null;
// ---------------------------------------------------------------- desfazer e refazer (Ctrl+Z / Ctrl+Y): fotos da montagem antes de cada mudança
const ESTRUTURA = new Set(['montar', 'retirar', 'tubo', 'fio', 'cor', 'limpar', 'guardar', 'gabarito', 'fabrica', 'mover', 'dmover', 'forma']), pilha = [], refeitos = []; let ultFoto = { k: '', t: 0 };
function fotografar(c) { const k = `${c.cmd}:${c.id || c.k || ''}`, t = performance.now(), junta = (c.cmd === 'mover' || c.cmd === 'dmover' || c.cmd === 'forma') && k === ultFoto.k && t - ultFoto.t < 900; ultFoto = { k, t }; if (junta) return;
  pilha.push({ g: motor.foto(), prog: c.cmd === 'gabarito' }); if (pilha.length > 40) pilha.shift(); refeitos.length = 0; }
function voltar(de, para, texto) { const f = de.pop(); if (!f) return toast(de === pilha ? 'Nada para desfazer.' : 'Nada para refazer.'); para.push({ g: motor.foto(), prog: f.prog }); motor.comando({ cmd: 'restaurar', g: f.g, prog: f.prog }); ultFoto = { k: '', t: 0 }; refrescarKit(); S = motor.estado(); if (escolhido && !S.montados.includes(escolhido) && !F.sempre.includes(escolhido)) escolhido = null; pend = null; toast(texto); refletir(); setTimeout(focar, 80); }
const desfazer = () => voltar(pilha, refeitos, 'Desfeito. (Ctrl+Y refaz)'), refazer = () => voltar(refeitos, pilha, 'Refeito.');
/** De um componente (1M1, 4B2, K4) ou de um item, o item da bancada a que ele pertence. */
const itemDe = (x) => (!x ? null : F.tipoItem[x] || F.sempre.includes(x) ? x : F.donos[x] || x);
const compsDe = (item) => new Set([item].concat(F.pn.concat(F.el).filter((c) => F.donos[c.id] === item).map((c) => c.id)));

const api = {
  avisar: (m) => toast(m, 'alerta'),
  imagemCaiu() { toast('O 3D ficou lento neste computador: tirei a sombra de contato para aliviar (a resolução continua cheia). Para voltar, escolha "alta" em Imagem.', 'alerta'); },
  /** interno = comando automático (o 3D achando lugar, o diagrama guardando onde o símbolo caiu): não vira um passo do desfazer. */
  enviar(c, interno) {
    if (c.cmd === 'compressor' && c.emerg === 'alternar') c = { cmd: 'compressor', emerg: !S.pn.comp.emerg };
    const antes = !interno && ESTRUTURA.has(c.cmd) && !(c.cmd === 'montar' && c.id === undefined && !c.tipo) ? pilha.length : -1; if (antes >= 0) fotografar(c);
    const r = motor.comando(c); if (antes >= 0 && r.ok === false && pilha.length > antes) pilha.pop(); if (r.msg) toast(r.msg, r.ok === false ? 'erro' : ''); return Promise.resolve(r);
  },
  /** Clique num ponto de ligação (via ou borne), vindo do 3D ou de um diagrama. */
  /** Ligação feita de uma vez (o 3D, quando o fio é arrastado de um ponto ao outro). */
  ligar(a, b) { pend = null; if (a !== b) { if (F.viasSet.has(a) !== F.viasSet.has(b)) toast('Tubo liga via pneumática com via pneumática; cabo liga borne com borne.', 'alerta'); else api.enviar(F.viasSet.has(a) ? { cmd: 'tubo', a, b } : { cmd: 'fio', a, b, cor: corCabo }); } refletir(); },
  /** Cor escolhida para os próximos cabos ('auto' = vermelho no +24 V, azul no 0 V, preto no resto). */
  corCabo: () => (corCabo === 'auto' ? null : corCabo),
  /** Pintar um cabo que já existe com a cor escolhida (botão direito no cabo, ou tecla C com o ponteiro em cima). */
  pintar(k) { const [a, b] = k.split('|'); if (F.viasSet.has(a)) return; api.enviar({ cmd: 'cor', a, b, cor: corCabo }).then((r) => { if (r.ok !== false) toast(corCabo === 'auto' ? 'Cabo de volta à cor automática.' : `Cabo pintado de ${F.coresCabo[corCabo][0].toLowerCase()}.`); }); },
  ponto(id) {
    const via = F.viasSet.has(id);
    if (mmAtivo && !via) { motor.comando({ cmd: 'multimetro', [proxPonta]: id }); proxPonta = proxPonta === 'v' ? 'p' : 'v'; return refletir(); }
    if (!pend) pend = id; else if (pend === id) pend = null;
    else if (F.viasSet.has(pend) !== via) { toast('Tubo liga via pneumática com via pneumática; cabo liga borne com borne.', 'alerta'); pend = id; }
    else { api.enviar(via ? { cmd: 'tubo', a: pend, b: id } : { cmd: 'fio', a: pend, b: id, cor: corCabo }); pend = null; }
    refletir();
  },
  remover(l) { api.enviar({ cmd: l.tipo, a: l.a, b: l.b, tirar: true }); },
  limpar(que) { api.enviar({ cmd: 'limpar', que }).then((r) => { if (r.ok !== false) toast('Ligações retiradas. Ctrl+Z desfaz.'); }); },
  gabarito(id) { const g = F.gabaritos.find((q) => q.id === id); if (confirm(`Montar "${g.nome}"?\nA montagem atual (tubos, cabos${g.clp ? ' e programa Ladder' : ''}) será substituída.`)) api.enviar({ cmd: 'gabarito', id }); },
  ajustar(c, x, y) { abrirAjuste(c, x, y); },
  /** Clique num símbolo do diagrama: a peça fica escolhida e, com "Seguir a seleção", a câmera vai até ela. */
  selecionar(id) { escolhido = itemDe(id); focar(); if ($('#chkSeguir').checked) p3d.focar(id); },
  /** Mais uma unidade de um tipo da biblioteca. onde = { dg, x, y } (soltou num diagrama) ou { cena: [x, y] } (soltou na bancada 3D); sem onde, o simulador acha o lugar. */
  adicionar(tipo, onde) { return api.enviar({ cmd: 'montar', tipo }).then((r) => { if (r.ok && r.id) { refrescarKit(); const T = F.tipos[tipo]; toast(`${F.rotulo(r.id)} na bancada: ${NOME_CURTO[tipo] || T.nome}.`);
    if (onde && onde.dg) folha.largar(r.id, tipo, onde.x, onde.y); if (onde && onde.cena) p3d.desejar(r.id, onde.cena[0], onde.cena[1]); escolhido = r.id; setTimeout(focar, 120); } return r; }); },
  /**
   * Pegar um componente da biblioteca (aba da esquerda ou faixa de um diagrama). Sem mexer o ponteiro = clique: adiciona.
   * Arrastando, um "fantasma" acompanha o ponteiro e a peça entra onde for solta: na bancada 3D ou no desenho do diagrama.
   */
  arrastar(ev, tipo, origem) {
    if (ev.button > 0) return; if (ev.pointerType === 'mouse') ev.preventDefault(); const x0 = ev.clientX, y0 = ev.clientY; let fant = null;
    const alvo = (x, y) => { const e = document.elementFromPoint(x, y); if (!e) return null; if (e.closest('#doca')) { const q = !$('#doca-folha').hidden ? folha.ptTela(x, y) : null; return q ? { dg: 'folha', x: q[0], y: q[1] } : null; } return e.closest('#cena3d') ? { cena: [x, y] } : null; };
    const anda = (e) => { if (!fant) { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 7) return; const img = p3d.miniatura(tipo); fant = document.createElement('div'); fant.className = 'fantasma'; fant.innerHTML = `${img ? `<img src="${img}" alt="">` : miniatura(tipo)}<span>${NOME_CURTO[tipo] || tipo}</span>`; document.body.appendChild(fant); document.body.classList.add('levando'); }
      fant.style.left = e.clientX + 'px'; fant.style.top = e.clientY + 'px'; const a = alvo(e.clientX, e.clientY); fant.classList.toggle('cabe', !!a); $('#cena3d').classList.toggle('recebe', !!(a && a.cena)); $('#doca').classList.toggle('recebe', !!(a && a.dg)); };
    const fim = (e) => { window.removeEventListener('pointermove', anda); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim); const levou = !!fant; if (fant) fant.remove(); document.body.classList.remove('levando'); $('#cena3d').classList.remove('recebe'); $('#doca').classList.remove('recebe');
      if (e.type === 'pointercancel') return; if (!levou) { if (origem && origem.contains(document.elementFromPoint(e.clientX, e.clientY))) api.adicionar(tipo); return; }
      const a = alvo(e.clientX, e.clientY); if (a) api.adicionar(tipo, a); else toast('Solte o componente em cima da bancada 3D ou do desenho do diagrama.', 'alerta'); };
    window.addEventListener('pointermove', anda); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim);
  },
  /** Realce cruzado. O ponteiro passou por um símbolo, por uma peça do 3D ou por um item da biblioteca (ou saiu: null). */
  sobre(x) { const i = itemDe(x); if (i !== sobre) { sobre = i; focar(); } },
  sobreLig(k) { ligSobre = k || null; p3d.focoLig(k); for (const e of document.querySelectorAll('.dg-svg [data-lig]')) e.classList.toggle('eco', !!k && e.dataset.lig === k); },
  /** Clique numa peça do 3D: fica escolhida (clique no vazio ou Esc para soltar). No modo Arrumar, pegar a peça já escolhe. */
  escolher(item) { escolhido = item; focar(); },
  escolherFixo(item) { if (escolhido !== item) { escolhido = item; focar(); } },
  /** Escolher sem mexer na câmera (o diagrama, depois de arrastar um símbolo; null solta a seleção). */
  marcar(id) { api.escolherFixo(id ? itemDe(id) : null); },
  /** O 3D avisa que uma peça saiu da cena. */
  sumiu(id) { if (escolhido === id) { escolhido = null; setTimeout(focar, 0); } },
  montar(id) { api.enviar({ cmd: 'montar', id }); },
  /** Excluir da bancada, sem pergunta: sai a peça com os tubos e os cabos dela. Ctrl+Z traz tudo de volta. */
  retirar(idOuComp) { const id = F.tipoItem[idOuComp] ? idOuComp : F.donos[idOuComp]; if (!id || F.sempre.includes(id)) return toast('Essa peça é fixa da bancada: não sai.', 'alerta'); if (escolhido === id) escolhido = null; $('#popAjuste').hidden = true; const modulo = /^(BOT|REL|SIN)$/.test(F.tipoItem[id]) ? compsDe(id) : null;
    api.enviar({ cmd: 'retirar', id }).then((r) => { if (modulo && r.ok !== false) toast(`Saiu o módulo inteiro (${[...modulo].filter((c) => /^[SKH]\d/.test(c)).join(', ')}): ele é uma peça só. Para peças soltas, use as avulsas da paleta. Ctrl+Z desfaz.`); }); focar(); },
  excluir() { if (ligSobre) { const [a, b] = ligSobre.split('|'); const k = ligSobre; api.sobreLig(null); return api.remover({ tipo: F.viasSet.has(a) ? 'tubo' : 'fio', a, b, k }); } if (!escolhido) return toast('Clique numa peça (ou num símbolo) e aperte Delete.', 'alerta'); api.retirar(escolhido); },
  estudio(id) { const c = F.pn.concat(F.el).find((q) => q.id === id), alvo = estudio.tem(id) ? id : c && estudio.temItem(c.tipo) ? c.tipo : c && c.tipo === 'rele' ? 'rele' : null; if (alvo) estudio.abrir(alvo); else if (c) toast(`${id}: ${c.nome}`); },
  multimetro() { ligarMM(!mmAtivo); },
  multimetroModo() { motor.comando({ cmd: 'multimetro', modo: S.mm.modo === 'V' ? 'ohm' : 'V' }); if (!mmAtivo) ligarMM(true); },
};
/** Aplica o foco (o que está sob o ponteiro, ou o escolhido) nos dois lados: caixa no 3D e símbolos acesos nos diagramas. */
function focar() { const i = sobre || escolhido, cs = i ? compsDe(i) : new Set(); p3d.foco(i); p3d.selecionar(escolhido); folha.eco(cs);
  const info = escolhido ? p3d.info(escolhido) : null, b = $('#selItem'); b.hidden = !info; clearTimeout(focar.t); if (escolhido && !info && S.montados.includes(escolhido)) focar.t = setTimeout(focar, 250);   /* a peça acabou de entrar e o 3D ainda não a desenhou: tenta de novo */ $$('[data-a="excluir"]').forEach((e) => { e.disabled = !(info && info.sai); }); if (!info) return;
  const tp = F.tipoItem[escolhido]; $('#selNome').textContent = tp && NOME_CURTO[tp] ? `${F.rotulo(escolhido)} · ${NOME_CURTO[tp]}` : info.nome; b.querySelector('[data-s=girar]').hidden = !info.gira; b.querySelector('[data-s=excluir]').hidden = !info.sai; b.querySelector('[data-s=dentro]').hidden = !info.estudio; b.dataset.estudio = info.estudio || ''; }
// seletor da cor do cabo: aparece na barra do diagrama e na dica de "Ligar cabos no 3D"; a escolha vale para os dois
function coresCabo() { for (const e of $$('.cores-cabo')) { e.title = 'Cor dos próximos cabos. Para pintar um cabo que já existe: botão direito nele, ou ponteiro em cima e tecla C.';
  e.innerHTML = `<small>Cor do cabo</small><button data-cor="auto" class="${corCabo === 'auto' ? 'sel' : ''}" title="Automática: vermelho no +24 V, azul no 0 V, preto no resto">auto</button>` + Object.entries(F.coresCabo).map(([k, v]) => `<button data-cor="${k}" class="${corCabo === k ? 'sel' : ''}" style="background:${v[1]}" title="${v[0]}" aria-label="${v[0]}"></button>`).join(''); } }
document.addEventListener('click', (ev) => { const b = ev.target.closest('.cores-cabo [data-cor]'); if (!b) return; corCabo = b.dataset.cor; guarda.por('ep.corcabo', corCabo); coresCabo(); });
function refletir() { folha.pendente(pend); p3d.modo(mmAtivo ? 'mm' : modo3d, pend); const d = $('#dica-ligar');
  d.hidden = !modo3d && !mmAtivo && !arrumando; if (arrumando) d.innerHTML = '<b>Arrumar a bancada.</b> Arraste uma peça para mudar de lugar (ela não atravessa as outras). Puxe as bolinhas dos tubos (azuis) e dos cabos (laranja) para dar a forma que quiser; dois cliques na bolinha voltam ao traçado automático.'; if (mmAtivo) d.innerHTML = `<b>Multímetro.</b> Clique num borne para encostar a ponta <b style="color:#ff6a5e">${proxPonta === 'v' ? 'vermelha' : 'preta'}</b>${proxPonta === 'v' ? '' : ' (COM)'}. Em Ω, desligue a fonte antes.`;
  else if (modo3d) d.innerHTML = modo3d === 'ar' ? `<b>Tubos no 3D.</b> ${pend ? 'Agora clique na outra conexão.' : '<b>Arraste</b> de uma conexão (ponto azul) até a outra, ou clique numa e depois na outra. Puxe um tubo pelo meio para dar forma; clique nele para tirar.'}` : `<b>Cabos no 3D.</b> ${pend ? 'Agora clique no outro borne.' : '<b>Arraste</b> de um borne (ponto amarelo) até o outro, ou clique num e depois no outro. Puxe um cabo pelo meio para dar forma; clique nele para tirar.'} <span class="cores-cabo"></span>`; if (modo3d === 'el') coresCabo(); }
function arrumar(on) { arrumando = on; if (on) { if (mmAtivo) ligarMM(false); modo3d = null; pend = null; $('#btnTubo3d').classList.remove('ativo'); $('#btnCabo3d').classList.remove('ativo'); } $('#btnArrumar').classList.toggle('ativo', on); p3d.arrumar(on); refletir(); }
function ligarMM(on) { if (on && arrumando) arrumar(false); mmAtivo = on; proxPonta = 'v'; pend = null; if (on) { modo3d = null; motor.comando({ cmd: 'multimetro', modo: S.mm.modo === 'off' ? 'V' : S.mm.modo, v: null, p: null }); } else motor.comando({ cmd: 'multimetro', modo: 'off', v: null, p: null });
  folha.multimetro(on); $('#btnMM3d').classList.toggle('ativo', on); $('#btnTubo3d').classList.remove('ativo'); $('#btnCabo3d').classList.remove('ativo'); $('#mmFlutua').hidden = !on; refletir(); }

const p3d = criarBancada3D($('#cena3d'), F, api);
const folha = criarFolha($('#doca-folha'), F, api), dgP = folha.pn, dgE = folha.el; corCabo = guarda.ler('ep.corcabo', 'auto'); if (corCabo !== 'auto' && !F.coresCabo[corCabo]) corCabo = 'auto'; coresCabo();
const lad = criarLadder($('#doca-ladder'), F, api);
const estudio = criarEstudio($('#estudio'), api);

// ---------------------------------------------------------------- abas, doca, vistas
function aba(nome) { $$('#abasLado button').forEach((b) => b.classList.toggle('ativa', b.dataset.aba === nome)); $$('.lado .painel').forEach((p) => { p.hidden = p.id !== 'aba-' + nome; }); guarda.por('ep.aba4', nome); }
$('#abasLado').addEventListener('click', (ev) => { if (ev.target.dataset.aba) aba(ev.target.dataset.aba); });
let solta = false;
function doca(nome) { if (!$('#doca-' + nome)) nome = 'folha'; $$('#abasDoca [data-doca]').forEach((b) => b.classList.toggle('ativa', b.dataset.doca === nome)); $$('.doca-corpo').forEach((p) => { p.hidden = p.id !== 'doca-' + nome; }); if ($('#palco').dataset.tam === 'min' && !solta) tamanho('meio'); guarda.por('ep.doca3', nome); }
function tamanho(t) { p3d.pausa(t === 'max' && !solta); $('#palco').dataset.tam = t; $$('#abasDoca [data-tam]').forEach((b) => b.classList.toggle('ativa', b.dataset.tam === t)); guarda.por('ep.tam', t); }
$('#abasDoca').addEventListener('click', (ev) => { if (ev.target.dataset.doca) doca(ev.target.dataset.doca); if (ev.target.dataset.tam) tamanho(ev.target.dataset.tam); });
tamanho(guarda.ler('ep.tam', 'meio')); doca(guarda.ler('ep.doca3', 'folha')); aba(guarda.ler('ep.aba4', 'componentes'));
$('#vistas').addEventListener('click', (ev) => { if (ev.target.dataset.vista) { telaVR.sairDoEspelho(); p3d.vista(ev.target.dataset.vista); } });
function modoLigar(m) { if (mmAtivo) ligarMM(false); if (arrumando) arrumar(false); modo3d = modo3d === m ? null : m; pend = null; $('#btnTubo3d').classList.toggle('ativo', modo3d === 'ar'); $('#btnCabo3d').classList.toggle('ativo', modo3d === 'el'); if (modo3d === 'el') p3d.vista('eletrica'); refletir(); }
$('#btnTubo3d').addEventListener('click', () => modoLigar('ar')); $('#btnCabo3d').addEventListener('click', () => modoLigar('el')); $('#btnMM3d').addEventListener('click', () => { ligarMM(!mmAtivo); if (mmAtivo) p3d.vista('eletrica'); });
$('#mmModo').addEventListener('click', () => api.multimetroModo());
$('#btnArrumar').addEventListener('click', () => arrumar(!arrumando));
$('#selItem').addEventListener('click', (ev) => { const a = ev.target.dataset.s; if (!a || !escolhido) return; if (a === 'girar') { if (!p3d.girar(escolhido)) toast('Não dá para girar aqui: bateria em outra peça ou sairia da placa. Afaste primeiro.', 'alerta'); } else if (a === 'dentro') estudio.abrir($('#selItem').dataset.estudio); else if (a === 'excluir') api.excluir(); else { escolhido = null; focar(); } });
// barras recolhíveis: o botão ☰ esconde os botões e as opções do 3D (e o do diagrama, a barra do diagrama) para sobrar tela
function barra3d(v) { $('#vistas').classList.toggle('recolhida', v); $('#btnBarra').textContent = v ? '☰ Botões' : '☰'; guarda.por('ep.barra3d', v ? 1 : 0); }
$('#btnBarra').addEventListener('click', () => barra3d(!$('#vistas').classList.contains('recolhida'))); barra3d(!!guarda.ler('ep.barra3d', 0));
/** Ocultar tudo: tira da frente o que fica por cima do 3D (botões, nomes, dicas, orelha, seleção, multímetro, faixa do espelho). Fica só o botão de mostrar. */
function tudo3d(v) { $('#palco .cena').classList.toggle('limpa', v); document.body.classList.toggle('cena-limpa', v); const b = $('#btnTudo'); b.textContent = v ? 'Mostrar tudo' : 'Ocultar tudo'; b.setAttribute('aria-pressed', v ? 'true' : 'false'); guarda.por('ep.tudo3d', v ? 1 : 0); }
$('#btnTudo').addEventListener('click', () => tudo3d(!$('#palco .cena').classList.contains('limpa'))); tudo3d(!!guarda.ler('ep.tudo3d', 0));
$('#btnDesfazer').addEventListener('click', desfazer); $('#btnRefazer').addEventListener('click', refazer); $('#btnMais').addEventListener('click', () => { lado(true); aba('componentes'); });
$('#chkRotulos').addEventListener('change', (ev) => p3d.rotulos(ev.target.checked)); $('#chkPressao').addEventListener('change', (ev) => p3d.pressao(ev.target.checked));
$('#selImagem').value = preferenciaImagem(); $('#selImagem').addEventListener('change', (ev) => { gravarPreferenciaImagem(ev.target.value); p3d.imagem(ev.target.value); });
const lado = (v) => { document.body.classList.toggle('sem-lado', !v); guarda.por('ep.lado', v); $('#orelhaLado').firstChild.textContent = v ? '◀' : '▶'; }; $('#orelhaLado').addEventListener('click', () => lado(document.body.classList.contains('sem-lado'))); lado(guarda.ler('ep.lado', true));
$('#btnAjuda').addEventListener('click', () => { $('#ajuda').hidden = false; }); $('#fechaAjuda').addEventListener('click', () => { $('#ajuda').hidden = true; guarda.por('ep.viuAjuda', 1); }); if (!guarda.ler('ep.viuAjuda', 0)) $('#ajuda').hidden = false;
$('#btnEstudio').addEventListener('click', () => estudio.abrir());
new MutationObserver(() => p3d.pausa(!$('#estudio').hidden || ($('#palco').dataset.tam === 'max' && !solta))).observe($('#estudio'), { attributes: true, attributeFilter: ['hidden'] });
// teclado, como num editor: Delete exclui o que está escolhido (ou o tubo/cabo sob o ponteiro), Ctrl+Z desfaz, Ctrl+Y refaz, R gira, Esc solta
window.addEventListener('keydown', (ev) => { const t = ev.target, k = ev.key.toLowerCase(), cmd = ev.ctrlKey || ev.metaKey;
  if (ev.key === 'Escape') { pend = null; escolhido = null; focar(); $('#popAjuste').hidden = true; refletir(); return; }
  if ((t && (t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !/^(range|checkbox|radio|button)$/.test(t.type)))) || !$('#estudio').hidden || !$('#ajuda').hidden) return;
  if ((ev.key === 'Delete' || ev.key === 'Backspace') && (ligSobre || escolhido)) { ev.preventDefault(); api.excluir(); }
  else if (cmd && k === 'z' && !ev.shiftKey) { ev.preventDefault(); desfazer(); } else if (cmd && (k === 'y' || (k === 'z' && ev.shiftKey))) { ev.preventDefault(); refazer(); }
  else if (k === 'b' && !cmd) barra3d(!$('#vistas').classList.contains('recolhida'));
  else if (k === 'h' && !cmd) tudo3d(!$('#palco .cena').classList.contains('limpa'));
  else if (k === 'c' && !cmd && ligSobre && !F.viasSet.has(ligSobre.split('|')[0])) api.pintar(ligSobre);
  else if (k === 'r' && !cmd && escolhido) { const i = p3d.info(escolhido); if (i && i.gira && !p3d.girar(escolhido)) toast('Não dá para girar aqui: bateria em outra peça ou sairia da placa.', 'alerta'); } });

// ---------------------------------------------------------------- painel dos diagramas solto: janela que se arrasta e se redimensiona
{ const d = $('#doca'), barra = $('#abasDoca'), MINW = 420, MINH = 260;
  const cabe = (g) => { const W = window.innerWidth, H = window.innerHeight; g.w = Math.max(MINW, Math.min(W - 8, g.w)); g.h = Math.max(MINH, Math.min(H - 8, g.h)); g.x = Math.max(60 - g.w, Math.min(W - 80, g.x)); g.y = Math.max(0, Math.min(H - 40, g.y)); return g; };
  const por = (g) => { cabe(g); d.style.left = g.x + 'px'; d.style.top = g.y + 'px'; d.style.width = g.w + 'px'; d.style.height = g.h + 'px'; };
  const padrao = () => ({ x: Math.round(window.innerWidth * 0.43), y: Math.round(window.innerHeight * 0.36), w: Math.round(window.innerWidth * 0.55), h: Math.round(window.innerHeight * 0.6) });
  let geo = guarda.ler('ep.janela', null) || padrao();
  const soltar = (v) => { solta = v; document.body.classList.toggle('doca-solta', v); $('#btnSoltar').textContent = v ? '⧉ Prender' : '⧉ Soltar'; $('#btnSoltar').classList.toggle('ativa', v); if (v) por(geo); else d.style.cssText = ''; guarda.por('ep.solta', v); tamanho($('#palco').dataset.tam || 'meio'); };
  $('#btnSoltar').addEventListener('click', () => soltar(!solta));
  const arrasta = (ev, mexe) => { ev.preventDefault(); const x0 = ev.clientX, y0 = ev.clientY, g0 = Object.assign({}, geo); const anda = (e) => { mexe(g0, e.clientX - x0, e.clientY - y0); por(geo); }, fim = () => { window.removeEventListener('pointermove', anda); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim); guarda.por('ep.janela', geo); }; window.addEventListener('pointermove', anda); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim); };
  // arrasta por qualquer ponto da barra, inclusive por cima de uma aba: só vira arrasto depois de 6 px, e aí o clique na aba não vale
  let moveu = false;
  barra.addEventListener('pointerdown', (ev) => { moveu = false; if (!solta || ev.target.closest('#btnSoltar')) return; const x0 = ev.clientX, y0 = ev.clientY, g0 = Object.assign({}, geo);
    const anda = (e) => { if (!moveu && Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return; moveu = true; geo.x = g0.x + e.clientX - x0; geo.y = g0.y + e.clientY - y0; por(geo); }, fim = () => { window.removeEventListener('pointermove', anda); window.removeEventListener('pointerup', fim); window.removeEventListener('pointercancel', fim); if (moveu) guarda.por('ep.janela', geo); };
    window.addEventListener('pointermove', anda); window.addEventListener('pointerup', fim); window.addEventListener('pointercancel', fim); });
  barra.addEventListener('click', (ev) => { if (moveu) { ev.stopPropagation(); ev.preventDefault(); moveu = false; } }, true);
  barra.addEventListener('dblclick', (ev) => { if (!solta || ev.target.closest('button')) return; const cheia = geo.w >= window.innerWidth - 20; geo = cheia ? padrao() : { x: 4, y: 4, w: window.innerWidth - 8, h: window.innerHeight - 8 }; por(geo); guarda.por('ep.janela', geo); });
  $('#alcaJanela').addEventListener('pointerdown', (ev) => arrasta(ev, (g0, dx, dy) => { geo.w = g0.w + dx; geo.h = g0.h + dy; }));
  window.addEventListener('resize', () => { if (solta) por(geo); });
  if (guarda.ler('ep.solta', false)) soltar(true); }

// ---------------------------------------------------------------- ajuste por controle deslizante (regulador, reguladoras, tempo, pressostato)
const AJ = {
  regulador: { nome: () => 'Regulador de pressão do Lubrefil', min: 0, max: 8, passo: 0.1, ler: () => S.pn.pReg, un: 'bar', cmd: (v) => ({ cmd: 'regulador', p: v }) },
  fluxo: { nome: (c) => `Reguladora de fluxo ${c.id}`, min: 0, max: 100, passo: 1, ler: (c) => S.pn.fluxo[c.id], un: '% aberta', cmd: (v, c) => ({ cmd: 'fluxo', id: c.id, v }) },
  tempo: { nome: (c) => `Relé de tempo ${c.id || 'KT1'}`, min: 0.5, max: 10, passo: 0.1, ler: (c) => S.el.kts[c.id || 'KT1'].ajuste, un: 's', cmd: (v, c) => ({ cmd: 'tempo', id: c.id || 'KT1', v }) },
  pressostato: { nome: (c) => `Pressostato ${c.id || 'B3'}: liga a partir de`, min: 0.5, max: 9, passo: 0.1, ler: (c) => S.pn.pressos[c.id || 'B3'].ajuste, un: 'bar', cmd: (v, c) => ({ cmd: 'pressostato', id: c.id || 'B3', v }) },
};
let ajAtual = null;
function abrirAjuste(c, x, y) { const a = AJ[c.cmd]; if (!a) return; ajAtual = [a, c]; const p = $('#popAjuste'), r = $('#paRange'); $('#paNome').textContent = a.nome(c); r.min = a.min; r.max = a.max; r.step = a.passo; r.value = a.ler(c); $('#paValor').textContent = `${fmt(a.ler(c), a.passo < 1 ? 1 : 0)} ${a.un}`; p.hidden = false;
  p.style.left = Math.max(8, Math.min(window.innerWidth - p.offsetWidth - 8, x - p.offsetWidth / 2)) + 'px'; p.style.top = Math.max(8, Math.min(window.innerHeight - p.offsetHeight - 8, y + 16)) + 'px'; }
$('#paRange').addEventListener('input', (ev) => { if (!ajAtual) return; const [a, c] = ajAtual, v = Number(ev.target.value); motor.comando(a.cmd(v, c)); $('#paValor').textContent = `${fmt(v, a.passo < 1 ? 1 : 0)} ${a.un}`; });
$('#paFechar').addEventListener('click', () => { $('#popAjuste').hidden = true; });

// ---------------------------------------------------------------- aba Operar
const opr = $('#aba-operar');
opr.innerHTML = `
  <h3>Ar comprimido</h3>
  <div class="cartao"><div class="linha"><b>Compressor R5.5i</b><span class="esp"></span><span class="estado" id="oComp"></span></div>
    <div class="medidor"><div class="barra"><div class="zona" style="left:65%;width:10%"></div><i id="oTanqueB"></i></div><span id="oTanque"></span></div>
    <div class="linha"><button class="botao" data-c="compLiga">Ligar</button><button class="botao" data-c="compDesl">Desligar</button><small>carga em 6,5 bar · alívio em 7,5 bar</small></div></div>
  <div class="cartao"><div class="linha"><b>Lubrefil</b><span class="esp"></span><button class="botao" data-c="registro" id="oReg"></button></div>
    <label class="desliza">Regulador <input type="range" id="oPreg" min="0" max="8" step="0.1"><span id="oPregV"></span></label>
    <div class="medidor"><div class="barra"><i id="oRedeB"></i></div><span id="oRede"></span></div><small id="oVazao"></small></div>
  <h3>Comando elétrico</h3>
  <div class="cartao"><div class="linha"><button class="botao" data-c="fonte" id="oFonte"></button><span class="luzes" id="oLuzes"></span></div>
    <div class="linha botoes" id="oBotoes"></div>
    <small>Botões: segure. Chaves e emergências: um clique trava, outro solta.</small></div>
  <h3>Botões pneumáticos e acionamento manual</h3>
  <div class="cartao"><div class="linha botoes" id="oPnBot"></div><div class="linha botoes" id="oManual"></div>
    <small>O acionamento manual (parafuso azul da válvula) serve para testar o circuito de ar sem a parte elétrica.</small></div>
  <h3>Ajustes</h3>
  <div class="cartao"><div id="oAj"></div>
    <small>Reguladoras de fluxo: a da linha da via 2 controla o avanço; a da linha da via 4 controla o recuo.</small></div>`;
/** Botões, acionamentos e ajustes das peças que estão na bancada agora (refeito quando a bancada muda). */
let chaveOpr = '', luzIds = [];
function montarOperar() {
  const ch = S.montados.join() + '|' + S.kitRev; if (ch === chaveOpr) return; chaveOpr = ch;
  const na = new Set(S.montados), on = (c) => { const d = F.donos[c.id]; return !d || na.has(d); }, el = F.el.filter(on), pn = F.pn.filter(on), vazio = (t) => `<small>${t}</small>`;
  $('#oBotoes').innerHTML = el.filter((c) => c.tipo === 'botao' || c.tipo === 'chave' || c.tipo === 'emergencia').map((c) => (c.tipo === 'botao' ? `<button class="pb ${c.cor}" data-b="${c.id}" title="${c.nome}">${c.id}</button>` : `<button class="pb ${c.tipo === 'chave' ? 'chave' : 'emerg'}" data-k="${c.id}" title="${c.nome}">${c.id}</button>`)).join('') || vazio('Sem módulo de botoeiras no quadro.');
  $('#oPnBot').innerHTML = pn.filter((c) => c.tipo === 'v32_botao').map((c) => `<button class="pb ${c.cor || (c.id === '1S2' ? 'vermelho' : 'verde')}" data-b="${c.id}" title="${c.nome}">${c.id}</button>`).join('') || vazio('Sem válvula de botão na placa.');
  $('#oManual').innerHTML = pn.filter((c) => /^v[35]2_(sol|pil)/.test(c.tipo)).map((c) => (c.tipo === 'v52_sol2' || c.tipo === 'v52_pil' ? [['14', ' ◀'], ['12', ' ▶']] : [['14', '']]).map(([l, t]) => `<button class="pb manual" data-m="${c.id}" data-l="${l}" title="Acionamento manual auxiliar da válvula ${c.id}">${c.id}${t}</button>`).join('')).join('') || vazio('Sem válvula direcional na placa.');
  $('#oAj').innerHTML = pn.filter((c) => c.tipo === 'fluxo').map((c) => `<label class="desliza">${c.id} <input type="range" data-f="${c.id}" min="0" max="100" step="1"><span></span></label>`).join('')
    + el.filter((c) => c.tipo === 'temporizador').map((c) => `<label class="desliza">${c.id} <input type="range" data-t="${c.id}" min="0.5" max="10" step="0.1"><span></span></label>`).join('')
    + pn.filter((c) => c.tipo === 'pressostato').map((c) => `<label class="desliza">${c.id} <input type="range" data-p="${c.id}" min="0.5" max="9" step="0.1"><span></span></label>`).join('') || vazio('Nenhuma reguladora, relé de tempo ou pressostato na bancada.');
  luzIds = el.filter((c) => ['lampada', 'sirene', 'rele', 'temporizador'].includes(c.tipo)).map((c) => c.id);
}
opr.addEventListener('click', (ev) => { const c = ev.target.dataset.c, k = ev.target.dataset.k; if (c === 'compLiga') api.enviar({ cmd: 'compressor', v: true }); else if (c === 'compDesl') api.enviar({ cmd: 'compressor', v: false }); else if (c === 'registro') api.enviar({ cmd: 'registro' }); else if (c === 'fonte') api.enviar({ cmd: 'fonte' }); if (k) api.enviar({ cmd: 'chave', id: k }); });
opr.addEventListener('pointerdown', (ev) => { const b = ev.target.dataset.b, mv = ev.target.dataset.m; if (!b && !mv) return; const c = b ? { cmd: 'botao', id: b } : { cmd: 'manual', id: mv, lado: ev.target.dataset.l }; api.enviar(Object.assign({ v: true }, c)); ev.target.classList.add('apertado'); const alvo = ev.target;
  const solta = () => { api.enviar(Object.assign({ v: false }, c)); alvo.classList.remove('apertado'); window.removeEventListener('pointerup', solta); window.removeEventListener('pointercancel', solta); }; window.addEventListener('pointerup', solta); window.addEventListener('pointercancel', solta); });
opr.addEventListener('input', (ev) => { const t = ev.target, d = t.dataset; if (t.id === 'oPreg') motor.comando({ cmd: 'regulador', p: +t.value }); else if (d.f) motor.comando({ cmd: 'fluxo', id: d.f, v: +t.value }); else if (d.t) motor.comando({ cmd: 'tempo', id: d.t, v: +t.value }); else if (d.p) motor.comando({ cmd: 'pressostato', id: d.p, v: +t.value }); });
const NOME_COMP = { parado: 'parado', partindo: 'partindo (estrela-triângulo)', carga: 'em carga', alivio: 'em alívio', espera: 'em espera' };
const poe = (e, v) => { if (document.activeElement !== e) e.value = v; };
function vivoOperar() {
  montarOperar(); const pn = S.pn, el = S.el;
  $('#oComp').textContent = pn.comp.emerg ? 'EMERGÊNCIA' : `${NOME_COMP[pn.comp.estado]} · ${pn.comp.temp} °C`; $('#oTanque').textContent = `${fmt(pn.tanque)} bar no reservatório`; $('#oTanqueB').style.width = Math.min(100, pn.tanque * 10) + '%';
  $('#oReg').textContent = pn.registro ? 'Válvula de fechamento: ABERTA' : 'Válvula de fechamento: FECHADA'; $('#oReg').classList.toggle('sel', pn.registro);
  poe($('#oPreg'), pn.pReg); $('#oPregV').textContent = `${fmt(pn.pReg)} bar`; $('#oRede').textContent = `${fmt(pn.rede)} bar na bancada`; $('#oRedeB').style.width = Math.min(100, pn.rede * 10) + '%'; $('#oVazao').textContent = `Consumo: ${pn.vazao} NL/min${pn.vazamentos.length ? ' · há ar escapando!' : ''}`;
  $('#oFonte').textContent = el.curto ? 'Fonte G1: CURTO' : el.fonte ? 'Fonte G1: LIGADA' : 'Fonte G1: desligada'; $('#oFonte').classList.toggle('sel', el.fonte);
  const luz = luzIds.map((id) => `<i class="lz ${/^H/.test(id) ? 'H' + (((+id.slice(1) - 1) % 4) + 1) : ''} ${(el.kts[id] ? el.kts[id].on : id in el.rele ? el.rele[id] : el.energ[id]) ? 'on' : ''}">${id}</i>`).join(''), eL = $('#oLuzes'); if (eL.dataset.h !== luz) { eL.innerHTML = luz; eL.dataset.h = luz; }
  $$('[data-k]', opr).forEach((b) => b.classList.toggle('travado', !!el.acion[b.dataset.k]));
  $$('[data-f]', opr).forEach((r) => { poe(r, pn.fluxo[r.dataset.f]); r.nextElementSibling.textContent = pn.fluxo[r.dataset.f] + ' %'; });
  $$('[data-t]', opr).forEach((r) => { const q = el.kts[r.dataset.t]; if (!q) return; poe(r, q.ajuste); r.nextElementSibling.textContent = fmt(q.ajuste) + ' s'; });
  $$('[data-p]', opr).forEach((r) => { const q = pn.pressos[r.dataset.p]; if (!q) return; poe(r, q.ajuste); r.nextElementSibling.textContent = `${fmt(q.ajuste)} bar${q.on ? ' ●' : ''}`; });
}

// ---------------------------------------------------------------- aba Biblioteca: todos os componentes, com a peça em 3D e o símbolo, para clicar ou arrastar
const cmp = $('#aba-componentes'); let bibFiltro = guarda.ler('ep.bib', 'tudo'), bibBusca = '', bibVer = guarda.ler('ep.bibver', 'peca');
cmp.innerHTML = `<h3>Biblioteca de componentes</h3>
  <p class="dica"><b>Arraste</b> um componente para a <b>bancada 3D</b> ou para a <b>folha do diagrama</b> (um clique também adiciona). Pneumáticos e elétricos vão para a mesma folha. Cada grupo é uma <b>gaveta</b>: clique no nome para abrir ou fechar. Para tirar: clique na peça ou no símbolo e aperte <b>Delete</b>. Errou? <b>Ctrl+Z</b>.</p>
  <div class="bib-filtro"><button data-bf="tudo">Tudo</button><button data-bf="pn">Pneumática</button><button data-bf="el">Elétrica</button><input type="search" id="bibBusca" placeholder="Procurar..." aria-label="Procurar componente"></div>
  <div class="bib-filtro ver"><small>Mostrar:</small><button data-bv="peca" title="A peça em 3D, com o símbolo no canto">Peça 3D</button><button data-bv="simb" title="O símbolo do diagrama, grande">Símbolo</button><span class="esp"></span><button data-bg="1" title="Abrir ou fechar todas as gavetas">Gavetas ±</button></div>
  <div id="cLista"></div>
  <h3>Na bancada agora <small id="cQtd"></small></h3><div class="bib-unid" id="cUnid"></div>
  <div class="linha"><button class="botao" data-c="arrumar" title="Arrastar as peças no 3D e moldar tubos e cabos">Arrumar a bancada</button><button class="botao" data-c="guardar" title="Tira tudo o que está na placa. O quadro elétrico fica.">Limpar a placa</button><button class="botao" data-c="fabrica" title="Cada peça volta para o lugar de fábrica; símbolos, tubos e cabos voltam ao traçado automático">Lugares de fábrica</button></div>`;
cmp.addEventListener('pointerdown', (ev) => { const b = ev.target.closest('[data-mais]'); if (b && !b.disabled) api.arrastar(ev, b.dataset.mais, b); });
cmp.addEventListener('click', (ev) => { const d = ev.target.dataset, m = ev.target.closest('[data-mais]'); if (m && ev.detail === 0 && !m.disabled) return api.adicionar(m.dataset.mais);          // pelo teclado (Enter): o ponteiro passa pelo arrasto
  const gv = ev.target.closest('[data-gav]'); if (gv) return gavetas.trocar(gv.dataset.gav);
  if (d.bv) { bibVer = d.bv; guarda.por('ep.bibver', bibVer); chaveCmp = ''; return vivoComponentes(); }
  if (d.bg) { const f = gavetas.fechadas(), todas = F.catalogo.map((g) => g.cat), fechar = f.size < todas.length; for (const c of todas) if (f.has(c) !== fechar) gavetas.trocar(c); return; }
  if (d.bf) { bibFiltro = d.bf; guarda.por('ep.bib', bibFiltro); chaveCmp = ''; vivoComponentes(); } else if (d.tira) api.retirar(d.tira); else if (d.ver) { escolhido = d.ver; focar(); p3d.focar(F.rotulo(d.ver).split(' ')[0]); }
  else if (d.c === 'arrumar') arrumar(!arrumando); else if (d.c === 'guardar') api.enviar({ cmd: 'guardar' }); else if (d.c === 'fabrica') api.enviar({ cmd: 'fabrica' }); });
$('#bibBusca').addEventListener('input', (ev) => { bibBusca = ev.target.value.trim().toLowerCase(); chaveCmp = ''; vivoComponentes(); });
cmp.addEventListener('pointerover', (ev) => api.sobre(ev.target.dataset.ver || ev.target.dataset.tira || null)); cmp.addEventListener('pointerleave', () => api.sobre(null));
/** As miniaturas 3D são desenhadas uma por vez, nos intervalos, para a tela não travar ao abrir a aba. */
let filaMini = null;
function pedirMinis() { if (filaMini) return; const passo = () => { const e = cmp.querySelector('img[data-mini]:not([src])'); if (!e) { filaMini = null; return; } const u = p3d.miniatura(e.dataset.mini); if (u) e.src = u; else { e.removeAttribute('data-mini'); e.hidden = true; e.parentNode.classList.add('so-simb'); } filaMini = setTimeout(passo, 30); }; filaMini = setTimeout(passo, 30); }
let chaveCmp = '';
gavetas.ouvir(() => { chaveCmp = ''; if (!$('#aba-componentes').hidden) vivoComponentes(); });
function vivoComponentes() { const ch = [S.montados.join(), S.kitRev, arrumando, bibFiltro, bibBusca, bibVer].join('|'); if (ch === chaveCmp) return; chaveCmp = ch;
  $('#cQtd').textContent = `${S.montados.length} peça(s)`; cmp.querySelector('[data-c=arrumar]').classList.toggle('sel', arrumando); $$('[data-bf]', cmp).forEach((b) => b.classList.toggle('sel', b.dataset.bf === bibFiltro)); $$('[data-bv]', cmp).forEach((b) => b.classList.toggle('sel', b.dataset.bv === bibVer)); $('#cLista').classList.toggle('ver-simb', bibVer === 'simb');
  const rolagem = cmp.scrollTop, serve = (t) => { const T = F.tipos[t]; return (bibFiltro === 'tudo' || (bibFiltro === 'el' ? T.plano === 'quadro' : T.plano === 'placa')) && (!bibBusca || `${T.nome} ${NOME_CURTO[t] || ''}`.toLowerCase().includes(bibBusca)); };
  const fech = gavetas.fechadas();
  $('#cLista').innerHTML = F.catalogo.map((g) => { const ts = g.tipos.filter(serve); if (!ts.length) return ''; const aberta = !!bibBusca || !fech.has(g.cat), na = S.montados.filter((i) => g.tipos.includes(F.tipoItem[i])).length;
    return `<button class="bib-cat gaveta ${aberta ? 'aberta' : ''}" data-gav="${g.cat}" title="Abrir ou fechar esta gaveta">${g.cat}<small>${ts.length} tipo(s)${na ? ` · ${na} na bancada` : ''}</small></button>` + (aberta ? `<div class="bib-grade">${ts.map((t) => { const T = F.tipos[t], n = S.montados.filter((i) => F.tipoItem[i] === t).length, cheio = T.unico && n, u = p3d.miniatura.pronta(t);
    return `<button class="bib-item" data-mais="${t}" ${cheio ? 'disabled' : ''} title="${T.nome}${cheio ? ' (só existe um; já está na bancada)' : ''}"><span class="bib-img"><img data-mini="${t}" alt="" draggable="false"${u ? ` src="${u}"` : ''}>${miniatura(t) || '<em>processo</em>'}</span><b>${NOME_CURTO[t] || T.nome}</b>${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}</div>` : ''); }).join('') || '<p class="dica">Nenhum componente com esse nome.</p>';
  $('#cUnid').innerHTML = S.montados.map((i) => `<span class="un"><button class="mini" data-ver="${i}" title="${F.tipos[F.tipoItem[i]].nome}: mostrar no 3D e selecionar">${F.rotulo(i)}</button><button class="mini tira" data-tira="${i}" title="Excluir da bancada">×</button></span>`).join('') || '<small>Bancada vazia: arraste um componente da biblioteca.</small>';
  cmp.scrollTop = rolagem; pedirMinis(); }

// ---------------------------------------------------------------- aba Montagem
const mon = $('#aba-montagem');
mon.innerHTML = `<h3>O que o simulador está vendo <small id="mQtd"></small></h3><div id="mDiag"></div>
  <h3>Montagens prontas (gabaritos)</h3><div class="gabaritos">${F.gabaritos.map((g) => `<div class="item"><div class="cab"><b>${g.nome}</b><small>${g.texto}</small></div><div class="instalar"><button class="botao" data-g="${g.id}">Montar</button>${g.clp ? '<small>com programa Ladder</small>' : '<small>sem CLP</small>'}</div></div>`).join('')}</div>
  <h3>Desmontar</h3><div class="linha"><button class="botao" data-x="tubos">Tirar os tubos</button><button class="botao" data-x="fios">Tirar os cabos</button><button class="botao" data-x="tudo">Tudo</button></div>
  <p class="dica">Como numa bancada de verdade: antes de mexer nos tubos, feche a válvula de fechamento; antes de mexer nos cabos, desligue a fonte.</p>`;
mon.addEventListener('click', (ev) => { const g = ev.target.dataset.g, x = ev.target.dataset.x; if (g) api.gabarito(g); if (x) api.limpar(x); const d = ev.target.closest('[data-ver]'); if (d) p3d.focar(d.dataset.ver); });
let chaveDiag = '';
function vivoMontagem() { const ch = S.diag.map((d) => d.msg).join('|') + S.tubos.length + '/' + S.fios.length; if (ch === chaveDiag) return; chaveDiag = ch;
  $('#mQtd').textContent = `${S.tubos.length} tubo(s) · ${S.fios.length} cabo(s)`;
  $('#mDiag').innerHTML = S.diag.length ? S.diag.map((d) => `<div class="dg-msg ${d.nivel}" data-ver="${d.id}">${d.msg}</div>`).join('') : `<div class="dg-msg ok">${S.tubos.length + S.fios.length ? 'Nenhum problema de ligação encontrado.' : 'Bancada sem ligações. Arraste os componentes da aba Biblioteca e ligue pelo diagrama, ou monte um gabarito.'}</div>`; }

// ---------------------------------------------------------------- aba Processo
const prc = $('#aba-processo');
prc.innerHTML = `<h3>Alimentar, carimbar e expulsar</h3><p class="dica">O cilindro <b>1A</b> empurra a peça de baixo do magazine até a estação. O <b>3A</b> (simples ação) desce e carimba. O <b>2A</b> expulsa a peça para a rampa e ela cai na caixa.</p>
  <table class="mat"><tr><th>Peças no magazine</th><td id="pMag"></td></tr><tr><th>Na estação</th><td id="pEst"></td></tr><tr><th>Na caixa</th><td id="pCaixa"></td></tr><tr><th>Carimbadas</th><td id="pCar"></td></tr><tr><th>Derrubadas</th><td id="pRef"></td></tr><tr><th>Batidas</th><td id="pBat"></td></tr></table>
  <div class="linha"><button class="botao" data-p="repor" title="Enche o magazine e tira as peças que ficaram na estação">Repor as peças</button><button class="botao" data-p="zerar">Zerar contadores</button></div>
  <h3>Cilindros</h3><table class="mat cil"><tr><th></th><th>posição</th><th>câmara A</th><th>câmara B</th><th>avanço</th><th>recuo</th></tr>${['1A', '2A', '3A'].map((id) => `<tr data-cil="${id}"><th>${id}</th><td></td><td></td><td></td><td></td><td></td></tr>`).join('')}</table>
  <p class="dica">Tempos medidos do último movimento completo. Força teórica do Ø20 a 6 bar: 189 N no avanço e 158 N no recuo.</p>
  <h3>Sensores</h3><div class="luzes" id="pSens"></div>`;
prc.addEventListener('click', (ev) => { const p = ev.target.dataset.p; if (p) api.enviar({ cmd: p }); });
function vivoProcesso() { const P = S.proc; $('#pMag').textContent = `${P.mag} de ${F.magCheio}`; $('#pEst').textContent = P.est ? (P.est.carimbada ? 'peça carimbada' : 'peça sem carimbo') : P.frente ? 'peça a caminho' : 'vazia'; $('#pCaixa').textContent = P.caixa; $('#pCar').textContent = P.carimbadas; $('#pRef').textContent = P.refugo; $('#pBat').textContent = P.batidas; $('#pBat').classList.toggle('ruim', P.batidas > 0);
  $$('[data-cil]', prc).forEach((tr) => { const id = tr.dataset.cil, c = S.pn.cil[id], T = S.tempos[id], td = tr.children; td[1].textContent = `${Math.round(c.x * 1000)} mm`; td[2].textContent = `${fmt(c.pA)} bar`; td[3].textContent = id === '3A' ? 'mola' : `${fmt(c.pB)} bar`; td[4].textContent = T.avanco ? `${fmt(T.avanco, 2)} s` : '—'; td[5].textContent = T.recuo ? `${fmt(T.recuo, 2)} s` : '—'; });
  $('#pSens').innerHTML = Object.entries(S.el.sens).map(([id, s]) => `<i class="lz sens ${s.ativo ? 'on' : ''}" title="${s.energ ? 'alimentado' : 'sem alimentação'}">${id}${s.energ ? '' : ' ⚠'}</i>`).join(''); }

// ---------------------------------------------------------------- aba Missões
const mis = $('#aba-missoes'); let chaveMis = '';
function vivoMissoes() { const ch = S.feitas.join(','); if (ch === chaveMis) return; const novas = S.feitas.filter((f) => chaveMis !== '∅' && !chaveMis.split(',').includes(f)); chaveMis = ch;
  if (mis.dataset.pronto) novas.forEach((id) => toast(`Missão cumprida: ${F.missoes.find((m) => m.id === id).titulo}`, 'ok')); mis.dataset.pronto = 1;
  mis.innerHTML = `<div class="progresso"><div style="width:${(S.feitas.length / F.missoes.length) * 100}%"></div></div><p class="dica">${S.feitas.length} de ${F.missoes.length} missões. O simulador confere sozinho.</p><div class="missoes">${F.missoes.map((m, i) => `<div class="item ${S.feitas.includes(m.id) ? 'feita' : ''}"><div class="cab"><b>${i + 1}. ${m.titulo}</b><span class="tag ${S.feitas.includes(m.id) ? 'PNP' : ''}">${S.feitas.includes(m.id) ? 'feita' : ''}</span><small>${m.texto}</small></div><p class="dica"><b>Dica:</b> ${m.dica}</p></div>`).join('')}</div><div class="linha"><button class="botao" id="misZera">Recomeçar as missões</button></div>`;
  $('#misZera').addEventListener('click', () => { if (confirm('Apagar o progresso das missões?')) { api.enviar({ cmd: 'missoes', zerar: true }); chaveMis = ''; } }); }

// ---------------------------------------------------------------- topo e laço
function bits(e, vals, pre, classe = '') { const h = `<b>${pre}</b>` + vals.map((v) => `<i class="${classe} ${v ? 'on' : ''}"></i>`).join(''); if (e.dataset.h !== h) { e.innerHTML = h; e.dataset.h = h; } }
function chip(e, txt, cls) { if (e.textContent !== txt) e.textContent = txt; e.className = 'chip ' + cls; }
function vivoTopo() { const pn = S.pn, C = S.clp;
  chip($('#chipAr'), `Ar ${fmt(pn.rede)} bar`, pn.vazamentos.length ? 'erro' : pn.rede > 2.5 ? 'ok' : 'alerta'); chip($('#chipFonte'), S.el.curto ? 'Fonte: CURTO' : S.el.fonte ? 'Fonte 24 V' : 'Fonte desligada', S.el.curto ? 'erro' : S.el.fonte ? 'ok' : '');
  chip($('#chipClp'), !C.on ? 'CLP sem alimentação' : C.run ? 'CLP em RUN' : 'CLP em STOP', !C.on ? '' : C.run ? 'ok' : 'alerta'); bits($('#chipI'), C.I, 'I'); bits($('#chipQ'), C.Q.map((q, i) => q && C.on && C.run), 'Q', 'q');
  const er = S.diag.filter((d) => d.nivel === 'erro').length; chip($('#chipDiag'), S.diag.length ? `${S.diag.length} aviso(s)` : 'Montagem ok', er ? 'erro' : S.diag.length ? 'alerta' : 'ok');
  if (mmAtivo) { const mm = S.mm; $('#mmNum').textContent = mm.modo === 'V' ? `${mm.texto} V` : `${mm.texto} Ω${mm.bip ? ' ♪' : ''}`; $('#mmPontas').textContent = mm.aviso || `vermelha: ${mm.v || '—'} · preta: ${mm.p || '—'}`; } }
$('#chipDiag').addEventListener('click', () => aba('montagem'));

// ---------------------------------------------------------------- elo: a linha que liga o símbolo do diagrama à peça no 3D
{ const e = $('#elo'), linha = $('#eloLinha'), A = $('#eloA'), Bp = $('#eloB');
  const quadro = () => { requestAnimationFrame(quadro); const i = sobre || escolhido; let a = null, b = null;
    if (i && $('#estudio').hidden) { const cs = compsDe(i); a = (!$('#doca-folha').hidden && folha.centroTela(cs)) || null; if (a && ($('#palco').dataset.tam !== 'max' || solta)) b = p3d.centroTela(i);
      if (b && solta) { const r = $('#doca').getBoundingClientRect(); if (b[0] > r.left && b[0] < r.right && b[1] > r.top && b[1] < r.bottom) b = null; } }
    const on = !!(a && b); if (e.hasAttribute('hidden') === on) e.toggleAttribute('hidden', !on); if (!on) return;
    const my = (a[1] + b[1]) / 2; linha.setAttribute('d', `M${a[0]} ${a[1]}C${a[0]} ${my} ${b[0]} ${my} ${b[0]} ${b[1]}`); A.setAttribute('cx', a[0]); A.setAttribute('cy', a[1]); Bp.setAttribute('cx', b[0]); Bp.setAttribute('cy', b[1]); };
  requestAnimationFrame(quadro); }

// ---------------------------------------------------------------- trajeto-tempo: registro ao vivo dos cilindros e dos sinais
const traj = (() => {
  const host = $('#doca-trajeto'); host.innerHTML = `<div class="dg-barra"><b>Trajeto-tempo</b><span class="leg">posição dos cilindros e sinais, ao vivo</span><span class="esp"></span><label class="chave">Janela <select id="tjJanela"><option value="10">10 s</option><option value="20" selected>20 s</option><option value="40">40 s</option></select></label><button class="botao" id="tjPausa">Pausar</button><button class="botao" id="tjLimpa">Limpar</button></div><div class="dg-area tj-area"><canvas id="tjTela"></canvas></div>`;
  const tela = $('#tjTela'), g = tela.getContext('2d'); let dados = [], pausado = false, congelado = null;
  $('#tjPausa').addEventListener('click', () => { pausado = !pausado; congelado = pausado ? dados.slice() : null; $('#tjPausa').textContent = pausado ? 'Continuar' : 'Pausar'; $('#tjPausa').classList.toggle('sel', pausado); });
  $('#tjLimpa').addEventListener('click', () => { dados = []; congelado = pausado ? [] : null; });
  /** Trilhas: o que está na bancada agora. Cilindros (analógico), sensores, solenoides, relés e botões. */
  function trilhas() { const na = new Set(S.montados), on = (c) => { const d = F.donos[c.id]; return !d || na.has(d); }, pn = F.pn.filter(on), el = F.el.filter(on);
    return pn.filter((c) => /^cil/.test(c.tipo)).map((c) => ({ id: c.id, an: true, v: (s) => (s.pn.cil[c.id] ? s.pn.cil[c.id].x / c.curso : 0) }))
      .concat(el.filter((c) => c.tipo === 'sensor').map((c) => ({ id: c.id, v: (s) => (s.el.sens[c.id] && s.el.sens[c.id].ativo ? 1 : 0) })), el.filter((c) => c.tipo === 'solenoide').map((c) => ({ id: c.id, v: (s) => (s.el.energ[c.id] ? 1 : 0) })),
        el.filter((c) => c.tipo === 'rele' || c.tipo === 'temporizador').map((c) => ({ id: c.id, v: (s) => ((c.tipo === 'rele' ? s.el.rele[c.id] : s.el.kts[c.id] && s.el.kts[c.id].on) ? 1 : 0) })),
        el.filter((c) => c.tipo === 'botao' || c.tipo === 'chave' || c.tipo === 'emergencia').map((c) => ({ id: c.id, v: (s) => (s.el.acion[c.id] ? 1 : 0) })), pn.filter((c) => c.tipo === 'v32_botao').map((c) => ({ id: c.id, v: (s) => (s.pn.botao[c.id] ? 1 : 0) }))).slice(0, 28); }
  return {
    quantas: () => [dados.length, trilhas().map((k) => k.id)],
    amostra() { const m = {}; for (const k of trilhas()) m[k.id] = k.v(S); dados.push({ t: S.t, m }); if (dados.length > 1300) dados.splice(0, dados.length - 1300); },
    desenhar() { const r = tela.parentNode.getBoundingClientRect(), dpr = window.devicePixelRatio || 1, T = trilhas(), W = Math.max(200, r.width), LIN = (k) => (k.an ? 44 : 22), H = Math.max(r.height, 30 + T.reduce((a, k) => a + LIN(k) + 6, 0));
      if (tela.width !== Math.round(W * dpr) || tela.height !== Math.round(H * dpr)) { tela.width = Math.round(W * dpr); tela.height = Math.round(H * dpr); tela.style.width = W + 'px'; tela.style.height = H + 'px'; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); const D = congelado || dados, jan = +$('#tjJanela').value, t1 = D.length ? D[D.length - 1].t : 0, t0 = t1 - jan, X0 = 64, X = (t) => X0 + (t - t0) / jan * (W - X0 - 12);
      g.font = '11px Arial'; g.textBaseline = 'middle'; g.strokeStyle = '#d8dbd6'; g.fillStyle = '#6b7277'; g.lineWidth = 1; for (let s = Math.ceil(t0); s <= t1; s++) { if (jan > 20 && s % 2) continue; const x = Math.round(X(s)) + 0.5; g.beginPath(); g.moveTo(x, 18); g.lineTo(x, H - 4); g.stroke(); g.fillText(`${s} s`, x + 3, 9); }
      let y = 24; for (const k of T) { const h = LIN(k), base = y + h; g.fillStyle = '#16181a'; g.font = '700 12px Arial'; g.fillText(k.id, 8, y + h / 2); if (k.an) { g.fillStyle = '#8a9196'; g.font = '10px Arial'; g.fillText('100 %', 30, y + 5); g.fillText('0', 52, base - 4); }
        g.strokeStyle = '#c3c7c2'; g.lineWidth = 1; g.beginPath(); g.moveTo(X0, base + 0.5); g.lineTo(W - 12, base + 0.5); g.stroke();
        g.strokeStyle = k.an ? '#0a57c2' : /^\d*[BM]/.test(k.id) || /^\d+B/.test(k.id) ? '#c77700' : '#16803a'; g.lineWidth = 2; g.beginPath(); let ant = null, comecou = false;
        for (const d of D) { if (d.t < t0) continue; const v = d.m[k.id]; if (v === undefined) { comecou = false; ant = null; continue; } const x = X(d.t), yy = base - v * (h - 4); if (!comecou) { g.moveTo(x, yy); comecou = true; } else { if (!k.an && ant !== v) g.lineTo(x, base - ant * (h - 4)); g.lineTo(x, yy); } ant = v; }
        g.stroke(); if (!k.an && comecou) { g.lineTo(X(t1), base); g.lineTo(X0, base); g.globalAlpha = 0.16; g.fillStyle = g.strokeStyle; g.fill(); g.globalAlpha = 1; } y += h + 6; }
      if (!T.length) { g.fillStyle = '#6b7277'; g.font = '13px Arial'; g.fillText('Ponha um cilindro ou um componente elétrico na bancada para começar o registro.', 16, 40); } },
  };
})();

// ---------------------------------------------------------------- realidade virtual: janela do QR Code, espelho do óculos e a ponte com o celular
// A simulação roda nesta página, e não no servidor. Por isso é esta página que conta ao celular o que está acontecendo:
//   - guarda no servidor o kit de peças (quando muda) e publica o retrato 20 vezes por segundo, só enquanto há celular ligado;
//   - recebe do servidor as poses dos óculos (espelho) e os comandos que o óculos pode dar (lista fechada, conferida lá e de novo aqui).
// Com o arquivo aberto por dois cliques (sem o servidor do simulador) não há realidade virtual: o botão explica.
const telaVR = (() => {
  const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'epPC' }), cena: p3d, chave: 'ep' }); ligarMesaVR();
  const semServidor = location.protocol === 'file:', minhaTela = Math.random().toString(36).slice(2, 12).padEnd(6, 'x');
  let celulares = 0, kitNoServidor = -1, indo = false, interage = guarda.ler('ep.vrInterage', true) !== false, avisouOutra = 0, desde409 = 0;
  const posta = (rota, obj) => fetch(rota, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(obj) });
  const mandaTrava = () => posta('api/vr/trava', { interage }).catch(() => {});
  $('#vrInterage').checked = interage;
  $('#vrInterage').addEventListener('change', (ev) => { interage = ev.target.checked; guarda.por('ep.vrInterage', interage); mandaTrava(); toast(interage ? 'O óculos pode acionar botoeiras, chave, emergência e o manual das válvulas.' : 'O óculos agora só observa.'); });
  if (semServidor) { $('#btVR').onclick = () => toast('A realidade virtual precisa do simulador iniciado pelo HUB ou pelo INICIAR_COM_REALIDADE_VIRTUAL.bat. Este arquivo foi aberto direto, sem o servidor do simulador.', 'alerta'); return Object.assign(vr, { publicar() {} }); }
  const NOME = { botao: 'botão', manual: 'acionamento manual da válvula' };
  /** Comando que veio do óculos: só os três da lista, e só com a caixa marcada. */
  function doOculos(c) {
    if (!interage || !c || typeof c.id !== 'string') return;
    if (c.cmd === 'botao') motor.comando({ cmd: 'botao', id: c.id, v: !!c.v });
    else if (c.cmd === 'manual' && (c.lado === '14' || c.lado === '12')) motor.comando({ cmd: 'manual', id: c.id, lado: c.lado, v: !!c.v });
    else if (c.cmd === 'chave') { const r = motor.comando({ cmd: 'chave', id: c.id, v: !!c.v }); if (r.ok !== false) toast(`Óculos: ${c.id} ${c.v ? 'acionado' : 'solto'}.`); return; }
    else return;
    if (c.v) toast(`Óculos: ${NOME[c.cmd]} ${c.id} apertado.`);
  }
  let corrente = null;
  function ligar() {
    corrente = new EventSource('api/vr/tela');
    corrente.onopen = () => { kitNoServidor = -1; mandaTrava(); publicarKit(); };
    corrente.addEventListener('n', (m) => { celulares = JSON.parse(m.data).celulares || 0; });
    corrente.addEventListener('v', (m) => vr.poses(JSON.parse(m.data)));
    corrente.addEventListener('c', (m) => { try { doOculos(JSON.parse(m.data)); } catch (e) { /* comando malformado: ignora */ } });
  }
  function publicarKit() { const rev = S.kitRev; return posta('api/vr/fixos', motor.fixos()).then((r) => { if (r.ok) kitNoServidor = rev; }).catch(() => {}); }
  /** Chamado a cada retrato novo (20 por segundo). O kit vai antes do retrato que depende dele. */
  async function publicar(estado) {
    if (indo) return; if (estado.kitRev !== kitNoServidor) { indo = true; await publicarKit(); indo = false; return; }
    if (!celulares) return; indo = true;
    try { const r = await posta('api/vr/estado?tela=' + minhaTela, Object.assign({}, estado, { vrInterage: interage }));
      /* recusado porque outra janela publica: só avisa se continuar assim por 5 s (ao recarregar a página, a janela antiga ainda vale por 3 s) */
      if (r.status !== 409) desde409 = 0; else if (!desde409) desde409 = performance.now(); else if (performance.now() - desde409 > 5000 && (!avisouOutra || performance.now() - avisouOutra > 60000)) { avisouOutra = performance.now(); toast('Outra janela deste simulador já está mostrando a bancada no óculos. Feche uma das duas.', 'alerta'); } } catch (e) { /* o servidor saiu do ar: a corrente religa sozinha */ }
    indo = false;
  }
  ligar();
  return Object.assign(vr, { publicar });
})();

motor.aoEstado((novo) => {
  if (novo.kitRev !== F.kitRev) refrescarKit();              // entrou ou saiu uma unidade a mais: a tela relê o kit antes de desenhar
  S = novo; p3d.atualizar(S); vivoTopo(); telaVR.publicar(S);
  if (!$('#doca-folha').hidden) folha.atualizar(S); lad.atualizar(S); traj.amostra(); if (!$('#doca-trajeto').hidden) traj.desenhar();
  if (!$('#aba-operar').hidden) vivoOperar(); if (!$('#aba-componentes').hidden) vivoComponentes(); if (!$('#aba-montagem').hidden) vivoMontagem(); if (!$('#aba-processo').hidden) vivoProcesso(); vivoMissoes();
});
refletir();
if (typeof __GANCHO__ !== 'undefined' && __GANCHO__) window.__ep = { p3d, api, motor, estudio, folha, dgP, dgE, traj, telaVR, foco: () => [sobre, escolhido], pilha: () => [pilha.length, refeitos.length] };       // só existe na montagem de teste (GANCHO=1)
