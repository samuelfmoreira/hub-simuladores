// Tela do simulador: estado ao vivo por SSE ("r" rápido e "l" lento), comandos por POST, smartPAD, célula 3D e gavetas.
import { criarSmartPad } from './smartpad.js';
import { criarCena } from './cena3d.js';
import { ligarVR } from './tela-vr.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let R = null, L = null, gaveta = null, tDica = null, ultDica = 0;

async function cmd(c) {
  try { const r = await fetch('api/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); return await r.json(); }
  catch (e) { return { ok: false, erro: 'sem resposta do simulador' }; }
}
function dica(txt) { const d = $('#dicaSim'); d.innerHTML = '<b>Simulador:</b> ' + esc(txt) + '<button class="tg-x" title="Fechar a dica" aria-label="Fechar a dica">×</button>'; d.querySelector('.tg-x').onclick = () => { clearTimeout(tDica); d.hidden = true; }; d.hidden = false; clearTimeout(tDica); tDica = setTimeout(() => { d.hidden = true; }, 9000); }
function acao(a) {                                             // cliques na cena 3D
  if (a === 'porta') cmd({ tipo: 'porta', aberta: R.porta }); else if (a === 'emergCel') cmd({ tipo: 'emergCel', on: !R.emergCel });
  else if (a === 'protOk') cmd({ tipo: 'protOk' }); else if (a === 'partida') cmd({ tipo: 'celula', acao: 'partida' });
  else if (a === 'invadir') cmd({ tipo: 'celula', acao: 'invadir' }).then((r) => { if (r && r.ok === false && r.erro) dica(r.erro); });
  else if (a === 'trocarPalete') cmd({ tipo: 'celula', acao: 'trocarPalete' }).then((r) => { if (r && r.ok === false && r.erro) dica(r.erro); });
}

const pad = criarSmartPad($('#smartpad'), { cmd, dica });
const cena = criarCena($('#cena3d'), { acao });

// ---------------------------------------------------------------- realidade virtual: janela do QR Code e espelho do óculos (o celular só observa)
const vr = ligarVR({ comandoPC: criarComandoPC({ onde: document.querySelector('#espBarra').parentElement, chave: 'kukaPC' }),
  cena, chave: 'kuka', textoRecurso: 'alcance do robô visível',
  aoRecurso: (on) => cena.opcao('envelope', on || $('#opEnvelope').checked),          // a pessoa de óculos ligou "Alcance": a tela do PC mostra o mesmo envelope
  filtroForte: (p) => { const A = cena.geo().alcance; return !/^Carona/.test(p.ponto) && p.p[1] < 2.3 && Math.hypot(p.p[0] - A.c[0] / 1000, p.p[2] + A.c[1] / 1000) < A.r / 1000; },   // ela pisou dentro do círculo de alcance (pose em metros da cena): tom vermelho, igual ao do óculos
}); ligarMesaVR({ estado: () => ({ R, L }), cmd, dica });
{ const v = $('#vistas'), pos = () => { $('#demoFaixa').style.top = (v.offsetTop + v.offsetHeight + 6) + 'px'; }; new ResizeObserver(pos).observe(v); pos(); }   // a faixa da demonstração fica logo abaixo da barra de vistas, com uma ou duas linhas de botões
let vrPorta = 0; fetch('api/vr').then((r) => r.json()).then((j) => { if (j.ok) vrPorta = j.porta; }).catch(() => {});

document.querySelectorAll('#vistas button[data-vista]').forEach((b) => b.onclick = () => { vr.sairDoEspelho(); cena.vista(b.dataset.vista); });
for (const [id, k] of [['opPontos', 'pontos'], ['opRastro', 'rastro'], ['opEixos', 'eixos'], ['opRotulos', 'rotulos'], ['opEnvelope', 'envelope']]) $('#' + id).onchange = (e) => cena.opcao(k, e.target.checked);
$('#selCenario').onchange = (e) => cmd({ tipo: 'cenario', id: e.target.value });
document.querySelectorAll('[data-gaveta]').forEach((b) => b.onclick = () => { gaveta = gaveta === b.dataset.gaveta ? null : b.dataset.gaveta; desGaveta(true); });
$('#gavFechar').onclick = () => { gaveta = null; desGaveta(true); };

// ---------------------------------------------------------------- demonstração de um clique (CLP virtual + programa de fábrica)
const DEMOS = [['caixas', 'Paletização de caixas (ventosa)', '12 caixas em 3 camadas; palete cheio sai pela cortina de luz (muting) e entra um vazio'],
  ['paletizacao', 'Paletização com garra', '12 peças em 3 camadas de 2 × 2'], ['pickplace', 'Pick & place com esteira', 'esteira → gabarito de 4 ninhos'],
  ['maquina', 'Alimentação de máquina', 'carga e descarga da morsa com intertravamento da porta'], ['treinamento', 'Contorno com cola', 'trajetória LIN/CIRC na bancada de treinamento']];
function menuDemo(abrir) {
  const m = $('#demoMenu'); m.hidden = !abrir; if (!abrir) return;
  $('#demoLista').innerHTML = DEMOS.map(([id, t, d], i) => `<button class="op ${i ? '' : 'prim'}" data-demo="${id}"><b>${esc(t)}</b><span>${esc(d)}</span></button>`).join('');
  const r = $('#btDemo').getBoundingClientRect(); m.style.top = (r.bottom + 6) + 'px'; m.style.left = Math.max(8, Math.min(innerWidth - m.offsetWidth - 8, r.left)) + 'px';
  m.querySelectorAll('[data-demo]').forEach((b) => b.onclick = async () => { menuDemo(false); const res = await cmd({ tipo: 'demonstracao', on: true, cen: b.dataset.demo }); if (res && res.ok === false && res.erro) dica(res.erro); else if (!vr.espelhando()) cena.vista('processo'); });
}
$('#btDemo').onclick = (e) => { e.stopPropagation(); if (L && L.demonst) cmd({ tipo: 'demonstracao', on: false }); else menuDemo($('#demoMenu').hidden); };
$('#demoFim').onclick = () => cmd({ tipo: 'demonstracao', on: false });
document.addEventListener('click', (e) => { if (!$('#demoMenu').hidden && !e.target.closest('#demoMenu')) menuDemo(false); });
// ---------------------------------------------------------------- ocultar / reexibir o que fica sobre a cena 3D
// Cada painel recolhe pelo próprio botão (◂ / –); "Ocultar painéis" (ou a tecla P) esconde todos e deixa só o botão para trazê-los de volta.
// A escolha fica neste navegador (localStorage 'kukaCamadas').
const camadas = (() => { try { return JSON.parse(localStorage.getItem('kukaCamadas')) || {}; } catch (e) { return {}; } })();
const ALVO = { vistas: '#vistas', opcoes: '#opcoes', demo: '#demoFaixa', esp: '#espBarra' };
function aplicaCamadas() {
  for (const [k, sel] of Object.entries(ALVO)) {
    const el = $(sel), min = !!camadas[k]; el.classList.toggle('min', min);
    const tg = el.querySelector('.tg'); if (!tg) continue;
    if (k === 'vistas') { tg.textContent = min ? 'Vistas ▸' : '◂'; tg.title = min ? 'Mostrar os botões de vista' : 'Recolher os botões de vista'; }
    else { tg.textContent = min ? '+' : '–'; tg.title = min ? 'Mostrar' : 'Recolher'; }
  }
  if (camadas.opcoes) $('#opcoes .op-topo b').textContent = 'Exibir'; else $('#opcoes .op-topo b').textContent = 'Exibir na cena';
  const limpa = !!camadas.todas; $('.cena').classList.toggle('limpa', limpa);
  $('#btCamadas').innerHTML = (limpa ? 'Mostrar painéis' : 'Ocultar painéis') + ' <kbd>P</kbd>';
  try { localStorage.setItem('kukaCamadas', JSON.stringify(camadas)); } catch (e) { /* sem armazenamento: vale só nesta aba */ }
}
document.querySelectorAll('.cena [data-camada]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const k = b.dataset.camada; camadas[k] = !camadas[k]; aplicaCamadas(); }));
$('#btCamadas').onclick = () => { camadas.todas = !camadas.todas; aplicaCamadas(); };
window.addEventListener('keydown', (e) => {
  if ((e.key !== 'p' && e.key !== 'P') || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
  const t = e.target, tag = t && t.tagName; if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (t && t.isContentEditable)) return;   // digitando no smartPAD ou num campo: P é letra
  camadas.todas = !camadas.todas; aplicaCamadas();
});
aplicaCamadas();
function faixaDemo() {
  const d = L && L.demonst, b = $('#btDemo'); b.textContent = d ? '■ Encerrar demonstração' : '▶ Demonstração'; b.classList.toggle('ligada', !!d); $('#demoFaixa').hidden = !d; if (!d) return;
  const nome = (DEMOS.find((x) => x[0] === d.cen) || [0, d.cen])[1].replace(/ \(.*\)$/, '');
  $('#demoFaixa').classList.toggle('parada', !!d.motivo); $('#demoTxt').textContent = d.motivo ? d.motivo + ' O CLP virtual retoma sozinho.' : `${d.trocando ? 'trocando o palete' : `ciclos: ${d.ciclos}`} · ${nome} · CLP virtual (AUT EXT)`; $('#demoTxt').title = `Programa ${d.prog} (cópia do exemplo de fábrica). O CLP real e os programas do aluno não são usados.`;
}

// ---------------------------------------------------------------- estado ao vivo
const ev = new EventSource('api/eventos');
ev.addEventListener('r', (m) => { R = JSON.parse(m.data); pad.rapido(R); cena.rapido(R); topo(); if (gaveta === 'celula') ledsCelula(); if (gaveta === 'rede') ledsRede(); });
ev.addEventListener('l', (m) => {
  const antes = L; L = JSON.parse(m.data); pad.lento(L); cena.lento(L); faixaDemo();
  const sel = $('#selCenario'); if (!antes) sel.innerHTML = L.cenario.lista.map((c) => `<option value="${c.id}">${esc(c.nome)}</option>`).join(''); sel.value = L.cenario.id;
  const d = L.dicas[L.dicas.length - 1]; if (d && d.t > ultDica) { if (antes) dica(d.txt); ultDica = d.t; }
  desGaveta(false);
});
ev.addEventListener('v', (m) => vr.poses(JSON.parse(m.data)));          // poses das cabeças de quem está de óculos (espelho)
ev.onerror = () => { $('#chipModo').textContent = 'Simulador desconectado'; $('#chipModo').className = 'chip erro'; };

function topo() {
  $('#chipModo').textContent = { T1: 'T1', T2: 'T2', AUT: 'AUT', EXT: 'AUT EXT' }[R.modo]; $('#chipModo').className = 'chip ' + (R.modo === 'T1' ? '' : 'alerta');
  const pr = R.emerg || R.emergCel; $('#chipDrives').textContent = pr ? 'EMERGÊNCIA' : R.drives ? 'Acionamentos I' : 'Acionamentos O'; $('#chipDrives').className = 'chip ' + (pr ? 'erro' : R.drives ? 'ok' : '');
  if (L) { const f = L.rede.fonte; $('#chipRede').textContent = f === 'eip' ? 'CLP: EtherNet/IP' : f === 'modbus' ? 'CLP: Modbus TCP' : f === 'demo' ? 'CLP virtual' : 'CLP: aguardando'; $('#chipRede').className = 'chip ' + (f ? 'ok' : ''); }
  const est = { nenhum: 'Sem programa', pronto: 'pronto', rodando: 'rodando', parado: 'parado', fim: 'fim' }[R.R];
  $('#chipProg').textContent = L && L.sel ? `${L.sel.nome} · ${est} · linha ${R.pc + 1}` : 'Sem programa'; $('#chipProg').className = 'chip ' + (R.R === 'rodando' ? 'ok' : R.R === 'parado' ? 'erro' : '');
  $('#chipTcp').textContent = `X ${R.pos.x.toFixed(1)} · Y ${R.pos.y.toFixed(1)} · Z ${R.pos.z.toFixed(1)} · ${String(R.vTcp).padStart(4, ' ')} mm/s`;
}

// ---------------------------------------------------------------- gavetas: missões, célula e E/S, como usar
let htmlGav = '';
function desGaveta(forcar) {
  const g = $('#gaveta'); g.hidden = !gaveta; if (!gaveta || !L) return;
  let tit = '', h = '';
  if (gaveta === 'missoes') {
    tit = 'Missões'; const feitas = L.missoes.filter((m) => m.ok).length;
    h = `<p>${feitas} de ${L.missoes.length} concluídas</p><div class="barra"><i style="width:${(100 * feitas / L.missoes.length).toFixed(0)}%"></i></div>`;
    let tr = '';
    for (const m of L.missoes) {
      if (m.trilha !== tr) { tr = m.trilha; h += `<h3>${esc(tr)}</h3>`; if (m.cenario && m.cenario !== L.cenario.id) h += `<p class="quieto">Troque para o cenário "${esc(L.cenario.lista.find((c) => c.id === m.cenario).nome)}" (seletor no topo) para fazer estas missões.</p>`; }
      h += `<div class="missao ${m.ok ? 'ok' : ''} ${m.cenario && m.cenario !== L.cenario.id ? 'fora' : ''}"><div class="tit"><i>${m.ok ? '✔' : '○'}</i><span>${esc(m.titulo)}</span></div><p>${esc(m.texto)}</p><details><summary>Dica</summary>${esc(m.dica)}</details></div>`;
    }
    h += '<div class="linha-b"><button class="botao" data-g="zerar">Zerar o progresso das missões</button></div>';
  } else if (gaveta === 'celula') {
    tit = 'Célula e E/S'; const c = L.cenario;
    h = `<h3>${esc(c.nome)}</h3><p>${esc(c.resumo)}</p><p class="quieto">Ferramenta montada: Tool[${c.ferramenta}] ${esc(L.tools[c.ferramenta].nome)}. Exemplo pronto no navegador do smartPAD: <b>${esc((L.progs.find((p) => p.fabrica && p.cenario === c.id) || {}).nome || '-')}</b>.</p>
      <div class="linha-b"><button class="botao" data-g="repor">Repor peças / limpar a célula</button>${c.id === 'treinamento' ? '<button class="botao" data-g="limparCola">Limpar a cola</button>' : ''}${c.id === 'caixas' ? '<button class="botao" data-g="trocarPalete">Trocar o palete</button>' : ''}<button class="botao" data-g="home">Levar o robô para HOME (instrutor)</button></div>
      <h3>Operador</h3><div class="linha-b"><button class="botao" data-g="porta" id="gPorta"></button><button class="botao" data-g="protOk">RESET PROTEÇÃO</button><button class="botao" data-g="partida">PARTIDA ($IN[11])</button><button class="botao verm" data-g="emergCel" id="gEmerg">Emergência do painel</button></div>
      <p class="quieto">Os mesmos comandos funcionam clicando na cena 3D: porta da célula, cogumelo, botão azul e botão verde da coluna de comando.</p>
      <h3>Entradas do robô ($IN)</h3><table class="es"><tr><th>Sinal</th><th></th><th>Significado</th></tr>${L.es.IN.map((s) => `<tr><td>$IN[${s.n}]</td><td><span class="led" data-in="${s.n}"></span></td><td>${esc(s.pt)}</td></tr>`).join('')}</table>
      <h3>Saídas do robô ($OUT)</h3><table class="es"><tr><th>Sinal</th><th></th><th>Significado</th></tr>${L.es.OUT.map((s) => `<tr><td>$OUT[${s.n}]</td><td><span class="led" data-out="${s.n}"></span></td><td>${esc(s.pt)}</td></tr>`).join('')}</table>
      <h3>Resultado</h3><p id="gRes" class="quieto"></p>`;
  } else if (gaveta === 'rede') {
    tit = 'Rede e CLP'; const r = L.rede, e = r.estado || { ip: '-', eip: {}, modbus: {} }, ipTxt = e.ip === '0.0.0.0' ? 'todas as placas deste PC' : e.ip;
    const nb = ['Ctrl_Robo', 'Pgno', 'Clp_Bits'], nr = ['Estado1', 'Estado2', 'Rob_Bits', 'Processo1', 'Processo2'];
    const progs = (n) => `<select data-pg="${n}"><option value="">(vazio)</option>${L.progs.map((p) => `<option ${r.pgnoMapa[n] === p.nome ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select>`;
    h = `<h3>Robô na rede</h3><p>IP do robô: <b>${esc(ipTxt)}</b> · quem comanda agora: <b>${r.fonte === 'eip' ? 'CLP por EtherNet/IP' : r.fonte === 'modbus' ? 'CLP por Modbus TCP' : r.fonte === 'demo' ? 'CLP virtual da tela' : 'ninguém'}</b></p>
      <table class="es"><tr><td style="width:110px">EtherNet/IP</td><td style="width:auto">adapter · TCP/UDP 44818, UDP 2222 · 4 bytes do CLP (O→T), 8 bytes para o CLP (T→O) · ${e.eip.aberto ? (e.eip.run ? '<b style="color:#3FB950">conexão de I/O ativa (RUN)</b>' : '<b style="color:#E0A040">conectado, CLP em STOP</b>') : 'aguardando o scanner'}</td></tr>
      <tr><td>Modbus TCP</td><td>servidor · porta ${e.modbus.porta} · Unit ID qualquer · ${e.modbus.ativo ? '<b style="color:#3FB950">CLP escrevendo</b>' : e.modbus.clientes ? 'cliente conectado' : 'aguardando o cliente'}</td></tr>
      <tr><td>Realidade virtual</td><td>${vrPorta ? `HTTPS · TCP ${vrPorta} (porta da tela + 5000) · para o celular no mesmo Wi-Fi · só observa, não é rede do CLP` : 'não iniciou neste PC (o botão Realidade virtual diz o motivo)'}</td></tr></table>
      <div class="linha-b"><a class="botao" href="docs/0495000C01100100_KUKA_KRC4_SIM.eds" download>Baixar EDS</a><a class="botao" href="docs/GVL_ROBO.st" download>GVL_ROBO.st</a><a class="botao" href="docs/PRG_ROBO.st" download>PRG_ROBO.st</a></div>
      <h3>Automático Externo em 4 passos</h3><p>1. Porta da célula fechada e RESET PROTEÇÃO. 2. Chave do smartPAD em <b>AUT EXT</b>. 3. O CLP manda <b>Mov_Enable</b> e <b>Drives_Off</b> em 1, pulsa <b>Drives_On</b>, <b>Conf_Mess</b> e <b>Ext_Start</b>. 4. Quando o robô pedir (<b>Pgno_Req</b>), o CLP põe o número em <b>Pgno</b> e sobe <b>Pgno_Valid</b>.</p>
      <h3>CLP virtual (para treinar sem o CODESYS)</h3><p class="quieto">Faz a mesma sequência do PRG_ROBO.st. Não entra se um CLP de verdade estiver conectado.</p>
      <div class="linha-b"><label>Programa nº <select id="dmPg">${Object.keys(r.pgnoMapa).map((n) => `<option value="${n}" ${r.demo && r.demo.pgno === +n ? 'selected' : ''}>${n} · ${esc(r.pgnoMapa[n])}</option>`).join('')}</select></label><label><input type="checkbox" id="dmRep" ${r.demo && r.demo.repetir ? 'checked' : ''}> repetir o ciclo</label></div>
      <div class="linha-b"><button class="botao ${r.demo ? 'ativo' : 'destaque'}" data-g="demo">${r.demo ? 'Desligar o CLP virtual' : 'Ligar o CLP virtual'}</button>${r.demo ? `<span class="quieto">passo ${r.demo.fase} da sequência</span>` : ''}</div>
      <h3>Tabela PGNO (o que o CELL.SRC chama)</h3><table class="es">${[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `<tr><td>PGNO ${n}</td><td style="width:auto" colspan="2">${progs(n)}</td></tr>`).join('')}</table>
      <h3>CLP → robô (4 bytes)</h3><table class="es"><tr><th>Variável</th><th></th><th>EtherNet/IP · Modbus · no robô · significado</th></tr>${r.mapa.clp.map((t) => `<tr><td style="width:104px">${t.n}</td><td><span class="led" data-rc="${t.bit}" data-nb="${t.bits || 1}"></span></td><td>${t.bits ? `byte ${t.bit >> 3} · holding 0` : `${nb[t.bit >> 3]}.${t.bit & 7} · coil ${t.bit}`} · ${esc(t.sys || '$IN[' + (101 + t.bit) + ']')}<br><span class="quieto">${esc(t.pt)}</span></td></tr>`).join('')}</table>
      <h3>Robô → CLP (8 bytes)</h3><table class="es"><tr><th>Variável</th><th></th><th>EtherNet/IP · Modbus · no robô · significado</th></tr>${r.mapa.robo.map((t) => `<tr><td style="width:104px">${t.n}</td><td>${t.bits ? `<b data-rv="${t.n}">0</b>` : `<span class="led" data-rr="${t.bit}" data-cel="${t.cel || 0}"></span>`}</td><td>${t.bits ? `byte ${t.bit >> 3} · input register ${t.n === 'Pgno_Atual' ? 0 : 1}` : `${nr[t.bit >> 3]}.${t.bit & 7} · discrete input ${t.bit}`} · ${esc(t.sys || (t.cel ? 'célula $IN[' + t.cel + ']' : '$OUT[' + (101 + t.bit) + ']'))}<br><span class="quieto">${esc(t.pt)}</span></td></tr>`).join('')}</table>
      <h3>Só no Modbus: input registers</h3><table class="es">${r.mapa.ir.map((t) => `<tr><td style="width:104px">${t.n}</td><td style="width:auto" colspan="2">input register ${t.end} · ${esc(t.pt)}</td></tr>`).join('')}</table>`;
  } else {
    tit = 'Como usar';
    h = `<h3>Ligar e mover (T1)</h3><p>1. Na faixa abaixo do smartPAD, clique em <b>Meio</b> (botão de habilitação): o indicador <b>I</b> fica verde.<br>2. No canto direito da tela do smartPAD, toque em <b>teclas</b> e escolha Axes, World, Base ou Tool.<br>3. Segure uma tecla <kbd>−</kbd> / <kbd>+</kbd> ao lado do eixo. A velocidade vem do override manual (HOV, mãozinha).</p>
      <h3>Rodar um programa</h3><p>1. No Navigator, marque um programa (os <b>ex_...</b> são exemplos prontos para cada cenário) e toque em <b>Select</b>.<br>2. Com a habilitação no meio, <b>segure Start</b>: primeiro o robô faz a coincidência de bloco (BCO) devagar e para. Segure Start de novo para seguir.<br>3. Em T1 e T2 o programa só anda com o Start segurado. Em AUT é um toque.</p>
      <h3>Programar</h3><p>Programa selecionado em T1: leve o robô ao ponto, toque na linha depois da qual quer inserir, <b>Commands ▸ Motion ▸ PTP</b> (ou LIN/CIRC) e <b>Cmd Ok</b>. Para corrigir um ponto: cursor na linha e <b>Touch-Up</b>. Lógica em <b>Commands ▸ Logic</b> (OUT, PULSE, WAIT, WAITFOR).</p>
      <h3>Automático</h3><p>Clique na <b>chave</b> do smartPAD, escolha AUT e clique na chave de novo. Porta da célula fechada, botão azul RESET PROTEÇÃO, depois toque no indicador de acionamentos e ligue com <b>I</b>.</p>
      <h3>Câmera</h3><p>Arraste para girar, role para aproximar, botão direito (ou dois dedos) para deslocar. Os botões no alto da cena levam às vistas prontas.</p>
      <h3>Realidade virtual</h3><p>Botão <b>Realidade virtual</b> (no alto da cena): o celular, no mesmo Wi-Fi, lê o QR Code e vai para um óculos tipo VR Box. A pessoa vê esta mesma célula, ao vivo, troca de ponto de observação, anda e pode mostrar o <b>alcance do robô</b>. Sem controle, olha para os pés e escolhe no menu. O celular só observa. <b>Ver o que o óculos vê</b> mostra nesta tela, para a turma, a vista de quem está de óculos.</p>
      <h3>O que está simulado</h3><p class="quieto">Robô ${esc(L.robo.modelo)} com as cotas e limites do fabricante, smartPAD com a interface smartHMI do KSS 8.3 em inglês (como no manual consultado), modos T1/T2/AUT, jog, BCO, formulários inline, Touch-Up, calibração XYZ 4 pontos e base 3 pontos. Com o CLP: Automático Externo por EtherNet/IP ou Modbus TCP (botão Rede e CLP). Não simulado nesta versão: masterização, spline, ferramenta fixa, arquivos/USB. O guia completo está no botão Guia do HUB.</p>`;
  }
  $('#gavTitulo').textContent = tit;
  if (forcar || h !== htmlGav) { const corpo = $('#gavCorpo'), y = corpo.scrollTop; const abertos = [...corpo.querySelectorAll('details')].map((d) => d.open); corpo.innerHTML = h; htmlGav = h; corpo.scrollTop = forcar ? 0 : y; if (!forcar) corpo.querySelectorAll('details').forEach((d, i) => { d.open = !!abertos[i]; }); }
  if (gaveta === 'celula') ledsCelula(); if (gaveta === 'rede') ledsRede();
}
function ledsRede() {
  if (!R || !L) return;
  document.querySelectorAll('[data-rc]').forEach((e) => { const b = +e.dataset.rc, n = +e.dataset.nb; if (n > 1) { let v = 0; for (let i = 0; i < n; i++) if (R.IN[100 + b + i]) v |= 1 << i; e.className = ''; e.textContent = v; e.style.fontWeight = '700'; } else e.classList.toggle('on', !!R.IN[100 + b]); });
  document.querySelectorAll('[data-rr]').forEach((e) => { const c = +e.dataset.cel; e.classList.toggle('on', !!(c ? R.IN[c - 1] : R.OUT[100 + +e.dataset.rr])); });
  document.querySelectorAll('[data-rv]').forEach((e) => { e.textContent = e.dataset.rv === 'Pgno_Atual' ? L.rede.pgno : (L.av.cenario === 'treinamento' ? Math.round((L.av.cobertura || 0) * 100) : (L.av.nosNinhos || L.av.noPalete || L.av.naSaida || 0)); });
}
function ledsCelula() {
  if (!R) return;
  document.querySelectorAll('[data-in]').forEach((e) => e.classList.toggle('on', !!R.IN[+e.dataset.in - 1])); document.querySelectorAll('[data-out]').forEach((e) => e.classList.toggle('on', !!R.OUT[+e.dataset.out - 1]));
  const p = $('#gPorta'); if (p) p.textContent = R.porta ? 'Abrir a porta da célula' : 'Fechar a porta da célula'; const e = $('#gEmerg'); if (e) { e.classList.toggle('ativo', R.emergCel); e.textContent = R.emergCel ? 'Destravar a emergência do painel' : 'Emergência do painel'; }
  const r = $('#gRes'); if (r && L) { const a = L.av; r.textContent = a.cenario === 'treinamento' ? `Contorno coberto: ${((a.cobertura || 0) * 100).toFixed(0)} % · cola fora do traço: ${((a.fora || 0) * 100).toFixed(0)} %` : a.cenario === 'pickplace' ? `Peças nos ninhos: ${a.nosNinhos || 0} de 4` : a.cenario === 'paletizacao' ? `Caixas no palete: ${a.noPalete || 0} de 12` : a.cenario === 'caixas' ? `Caixas no palete: ${a.noPaleteCx || 0} de 12 · paletes prontos: ${a.paletes || 0}` : `Peças usinadas: ${a.usinadas || 0} · no rack de saída: ${a.naSaida || 0} de 3`; r.textContent += ` · colisões: ${L.nCol} · quedas: ${a.quedas || 0}`; }
}
$('#gavCorpo').addEventListener('change', (e) => { if (e.target.dataset.pg) cmd({ tipo: 'pgno', n: +e.target.dataset.pg, prog: e.target.value }); });
$('#gavCorpo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g;
  if (g === 'demo') { cmd(L.rede.demo ? { tipo: 'demo', on: false } : { tipo: 'demo', on: true, pgno: +$('#dmPg').value, repetir: $('#dmRep').checked }); return; }
  if (g === 'zerar') cmd({ tipo: 'missoes.zerar' }); else if (g === 'repor') cmd({ tipo: 'celula', acao: 'repor' }); else if (g === 'limparCola') cmd({ tipo: 'celula', acao: 'limparCola' }); else if (g === 'home') cmd({ tipo: 'irHome' }); else if (g === 'trocarPalete') acao('trocarPalete');
  else if (g === 'porta') cmd({ tipo: 'porta', aberta: R.porta }); else if (g === 'protOk') cmd({ tipo: 'protOk' }); else if (g === 'partida') cmd({ tipo: 'celula', acao: 'partida' }); else if (g === 'emergCel') cmd({ tipo: 'emergCel', on: !R.emergCel });
});

// ---------------------------------------------------------------- smartPAD: encaixado (divisor arrastável), solto (janela) ou oculto
// A escolha fica guardada neste navegador (some com "Restaurar original" do HUB).
const jan = { modo: 'encaixado', ant: 'encaixado', larg: 46, x: 30, y: 70, w: 640, h: 620 };
try { Object.assign(jan, JSON.parse(localStorage.getItem('kukaPad') || '{}')); } catch (e) { /* sem armazenamento */ }
function aplicaPad(gravar) {
  const l = $('#lado'), W = window.innerWidth, H = window.innerHeight;
  if (!['encaixado', 'solto', 'oculto'].includes(jan.modo)) jan.modo = 'encaixado';
  jan.larg = Math.max(18, Math.min(78, jan.larg)); jan.w = Math.max(260, Math.min(W - 8, jan.w)); jan.h = Math.max(260, Math.min(H - 8, jan.h)); jan.x = Math.max(4 - jan.w + 120, Math.min(W - 120, jan.x)); jan.y = Math.max(0, Math.min(H - 40, jan.y));
  document.body.classList.toggle('pad-solto', jan.modo === 'solto'); document.body.classList.toggle('pad-oculto', jan.modo === 'oculto');
  document.documentElement.style.setProperty('--pad-larg', jan.larg + '%');
  if (jan.modo === 'solto') { l.style.left = jan.x + 'px'; l.style.top = jan.y + 'px'; l.style.width = jan.w + 'px'; l.style.height = jan.h + 'px'; } else l.style.left = l.style.top = l.style.width = l.style.height = '';
  $('#btPad').textContent = jan.modo === 'oculto' ? 'Mostrar TP' : 'Ocultar TP'; $('#btPad').classList.toggle('destaque', jan.modo === 'oculto');
  $('#btSolto').textContent = jan.modo === 'solto' ? 'Encaixar' : 'Desprender'; $('#padDica').textContent = jan.modo === 'solto' ? 'arraste esta barra para mover e o canto laranja para mudar o tamanho' : 'arraste a borda à direita para mudar o tamanho';
  if (gravar) try { localStorage.setItem('kukaPad', JSON.stringify(jan)); } catch (e) { /* sem armazenamento */ }
}
function arrastar(el, aoMover) {                       // arraste com mouse ou dedo, com captura do ponteiro
  el.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button')) return; e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('arr'); document.body.classList.add('pad-arrastando');
    const ini = { x: e.clientX, y: e.clientY, p: Object.assign({}, jan) }, mover = (ev) => { aoMover(ev.clientX - ini.x, ev.clientY - ini.y, ini.p, ev); aplicaPad(false); };
    const fim = () => { el.removeEventListener('pointermove', mover); el.removeEventListener('pointerup', fim); el.removeEventListener('pointercancel', fim); el.classList.remove('arr'); document.body.classList.remove('pad-arrastando'); aplicaPad(true); };
    el.addEventListener('pointermove', mover); el.addEventListener('pointerup', fim); el.addEventListener('pointercancel', fim);
  });
}
arrastar($('#divisor'), (dx, dy, p, ev) => { jan.larg = ev.clientX / window.innerWidth * 100; });
arrastar($('#padBarra'), (dx, dy, p) => { if (jan.modo !== 'solto') return; jan.x = p.x + dx; jan.y = p.y + dy; });
arrastar($('#padCanto'), (dx, dy, p) => { jan.w = p.w + dx; jan.h = p.h + dy; });
$('#padBarra').addEventListener('click', (e) => { const b = e.target.closest('[data-pad]'); if (!b) return; if (b.dataset.pad === 'oculto') { jan.ant = jan.modo; jan.modo = 'oculto'; } else jan.modo = jan.modo === 'solto' ? 'encaixado' : 'solto'; aplicaPad(true); });
$('#btPad').addEventListener('click', () => { if (jan.modo === 'oculto') jan.modo = jan.ant === 'solto' ? 'solto' : 'encaixado'; else { jan.ant = jan.modo; jan.modo = 'oculto'; } aplicaPad(true); });
$('#padBarra').addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; jan.modo = jan.modo === 'solto' ? 'encaixado' : 'solto'; aplicaPad(true); });
window.addEventListener('resize', () => aplicaPad(false)); aplicaPad(false);
