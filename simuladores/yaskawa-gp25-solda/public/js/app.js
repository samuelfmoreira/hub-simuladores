// Tela do simulador: estado ao vivo por SSE ("r" rápido e "l" lento), comandos por POST, programming pendant, célula 3D e gavetas.
import { criarPendant } from './pendant.js';
import { criarCena } from './cena3d.js';
import { criarExibir } from './exibir.js';
import { criarComandoPC } from '../vr-nucleo/comando-pc.js';   // núcleo da realidade virtual do HUB: teclado e mouse do PC no óculos
import { ligarMesaVR } from './vr-mesa.js';                 // a mesa de comandos do óculos (aponta para os botões desta tela)

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let R = null, L = null, gaveta = null, tDica = null, ultDica = 0, ex = null;

async function cmd(c) {
  try { const r = await fetch('api/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(c) }); return await r.json(); }
  catch (e) { return { ok: false, erro: 'sem resposta do simulador' }; }
}
function dica(txt) { const d = $('#dicaSim'); $('#dicaTxt').innerHTML = '<b>Simulador:</b> ' + esc(txt); d.hidden = false; clearTimeout(tDica); tDica = setTimeout(() => { d.hidden = true; }, 9000); }
function acao(a) {                                             // cliques na cena 3D
  if (a === 'porta') cmd({ tipo: 'porta', aberta: R.porta }); else if (a === 'emergCel') cmd({ tipo: 'emergCel', on: !R.emergCel });
  else if (a === 'protOk') cmd({ tipo: 'protOk' }); else if (a === 'partida') cmd({ tipo: 'celula', acao: 'partida' });
  else if (a === 'invadirEnt' || a === 'invadirSai') cmd({ tipo: 'celula', acao: a });
}

const pad = criarPendant($('#pendant'), { cmd, dica });
const cena = criarCena($('#cena3d'), { acao, dica: (t) => dica(t) });

document.querySelectorAll('#vistas button[data-vista]').forEach((b) => b.onclick = () => { if (espOn) espLiga(false); camManual(); cena.vista(b.dataset.vista); });
for (const [id, k] of [['opPontos', 'pontos'], ['opRastro', 'rastro'], ['opEixos', 'eixos'], ['opRotulos', 'rotulos'], ['opEnvelope', 'envelope'], ['opQualidade', 'qualidade'], ['opDiag', 'diag'], ['opSom', 'som']]) $('#' + id).onchange = (e) => cena.opcao(k, e.target.checked);
document.querySelectorAll('[data-gaveta]').forEach((b) => b.onclick = () => { gaveta = gaveta === b.dataset.gaveta ? null : b.dataset.gaveta; desGaveta(true); });
$('#gavFechar').onclick = () => { gaveta = null; desGaveta(true); };

// ---------------------------------------------------------------- estado ao vivo
const ev = new EventSource('api/eventos');
ev.addEventListener('r', (m) => { R = JSON.parse(m.data); pad.rapido(R); cena.rapido(R); topo(); if (gaveta === 'celula') ledsCelula(); if (gaveta === 'rede') ledsRede(); });
ev.addEventListener('l', (m) => {
  const antes = L; L = JSON.parse(m.data); pad.lento(L); cena.lento(L);
  const d = L.dicas[L.dicas.length - 1]; if (d && d.t > ultDica) { if (antes) dica(d.txt); ultDica = d.t; }
  desGaveta(false); desShow();
});
ev.onerror = () => { $('#chipModo').textContent = 'Simulador desconectado'; $('#chipModo').className = 'chip erro'; };

function topo() {
  $('#chipModo').textContent = R.modo; $('#chipModo').className = 'chip ' + (R.modo === 'TEACH' ? '' : 'alerta');
  const pr = R.emerg || R.emergCel; $('#chipDrives').textContent = R.al ? 'ALARME' : pr ? 'EMERGÊNCIA' : R.servo === 2 ? 'Servo ON' : R.servo === 1 ? 'Servo: pronto' : 'Servo OFF'; $('#chipDrives').className = 'chip ' + (pr || R.al ? 'erro' : R.servo === 2 ? 'ok' : '');
  if (L) { const f = L.rede.fonte; $('#chipRede').textContent = f === 'eip' ? 'CLP: EtherNet/IP' : f === 'modbus' ? 'CLP: Modbus TCP' : f === 'demo' ? (L.show ? 'CLP virtual · demonstração' : 'CLP virtual') : 'CLP: aguardando'; $('#chipRede').className = 'chip ' + (f ? 'ok' : ''); }
  $('#chipProg').textContent = `${R.job} · ${R.E === 'rodando' ? (R.esp ? 'esperando ' + R.esp : 'rodando') : R.hold ? 'HOLD' : 'parado'} · linha ${String(R.pc).padStart(4, '0')}`; $('#chipProg').className = 'chip ' + (R.E === 'rodando' ? 'ok' : R.hold ? 'erro' : '');
  const c = R.cel; $('#chipSolda').textContent = c.arco ? `Arco ${c.a} A · ${c.v.toFixed(1)} V` : c.fase === 'pre' || c.fase === 'abrindo' ? 'Abrindo o arco' : c.gas ? 'Gás aberto' : 'Arco apagado'; $('#chipSolda').className = 'chip ' + (c.arco ? 'alerta' : '');
  $('#chipTcp').textContent = `X ${R.pos[0].toFixed(1)} · Y ${R.pos[1].toFixed(1)} · Z ${R.pos[2].toFixed(1)} · ${String(R.vTcp).padStart(4, ' ')} mm/s`;
}

// ---------------------------------------------------------------- gavetas: missões, célula e E/S, rede, como usar
let htmlGav = '';
const DEF = { fora: 'fora da junta', frio: 'falta de fusão (rápido demais)', furo: 'furo (lento demais)', angulo: 'ângulo da tocha', poros: 'porosidade (gás / bocal sujo)', solto: 'carroceria sem grampo' };
function desGaveta(forcar) {
  const g = $('#gaveta'); g.hidden = !gaveta; if (!gaveta || !L) return;
  let tit = '', h = '';
  if (gaveta === 'missoes') {
    tit = 'Missões'; const feitas = L.missoes.filter((m) => m.ok).length;
    h = `<p>${feitas} de ${L.missoes.length} concluídas</p><div class="barra"><i style="width:${(100 * feitas / L.missoes.length).toFixed(0)}%"></i></div>`;
    let tr = '';
    for (const m of L.missoes) {
      if (m.trilha !== tr) { tr = m.trilha; h += `<h3>${esc(tr)}</h3>`; }
      h += `<div class="missao ${m.ok ? 'ok' : ''}"><div class="tit"><i>${m.ok ? '✔' : '○'}</i><span>${esc(m.titulo)}</span></div><p>${esc(m.texto)}</p><details><summary>Dica</summary>${esc(m.dica)}</details></div>`;
    }
    h += '<div class="linha-b"><button class="botao" data-g="zerar">Zerar o progresso das missões</button></div>';
  } else if (gaveta === 'celula') {
    tit = 'Célula e E/S'; const c = L.cenario, a = L.av || {};
    h = `<h3>${esc(c.nome)}</h3><p>${esc(c.resumo)}</p><p class="quieto">Ferramenta montada: TOOL 00 ${esc(L.tools[0].nome)}. Jobs de exemplo no pendant (JOB ▸ SELECT JOB): <b>SOLDA-CARROCERIA</b>, CORDAO-SOLEIRA, LIMPA-TOCHA e MASTER.</p>
      <h3>Linha de skids</h3><div class="linha-b"><button class="botao" data-g="pedir">Pedir carroceria (como OT#(6))</button><button class="botao" data-g="liberar">Liberar a saída (como OT#(2))</button></div>
      <h3>Operador</h3><div class="linha-b"><button class="botao" data-g="porta" id="gPorta"></button><button class="botao" data-g="protOk">RESET PROTEÇÃO</button><button class="botao" data-g="partida">PARTIDA (IN#(5))</button><button class="botao verm" data-g="emergCel" id="gEmerg">Emergência do painel</button></div>
      <p class="quieto">Os mesmos comandos funcionam clicando na cena 3D: porta da célula, cogumelo, botão azul e botão verde da coluna de comando. Clicar em uma cortina de luz simula uma pessoa cruzando o feixe.</p>
      <h3>Instrutor</h3><div class="linha-b"><button class="botao" data-g="gas" id="gGas"></button><button class="botao" data-g="arame" id="gArame"></button><button class="botao" data-g="limparSolda">Apagar os cordões desta carroceria</button><button class="botao" data-g="repor">Reiniciar a estação</button><button class="botao" data-g="home">Levar o robô para a posição de trabalho</button></div>
      <h3>Resultado</h3><p id="gRes" class="quieto"></p>
      <table class="es"><tr><th style="width:44px">Cordão</th><th style="width:auto">Junta</th><th style="width:70px">Conforme</th><th style="width:auto">Defeitos</th></tr>${(a.cordoes || []).map((k) => `<tr><td>${k.id}</td><td style="width:auto">${esc(k.nome)} (${k.len} mm)</td><td style="width:70px;color:${k.ok ? '#3FB950' : k.feito ? '#E5534B' : '#9AA4A8'}">${k.feito ? (k.bom * 100).toFixed(0) + ' %' : 'a soldar'}</td><td style="width:auto">${Object.keys(k.defeitos).filter((d) => k.defeitos[d]).map((d) => DEF[d]).join('; ') || (k.feito ? 'nenhum' : '')}</td></tr>`).join('')}</table>
      <p class="quieto">Critério: 90 % do comprimento conforme. Conforme = desvio lateral até 1,5 mm, tocha até 22° da perpendicular, corrente ÷ velocidade entre 1,2 e 3,0 A por cm/min, gás presente, bocal limpo e carroceria grampeada.</p>
      <h3>Entradas de uso geral (IN#)</h3><table class="es"><tr><th>Sinal</th><th></th><th>Significado</th></tr>${L.es.IN.map((s) => `<tr><td>IN#(${s.n})</td><td><span class="led" data-in="${s.n}"></span></td><td><b>${esc(s.nome)}</b><br>${esc(s.pt)}</td></tr>`).join('')}</table>
      <h3>Saídas de uso geral (OT#)</h3><table class="es"><tr><th>Sinal</th><th></th><th>Significado</th></tr>${L.es.OT.map((s) => `<tr><td>OT#(${s.n})</td><td><span class="led" data-out="${s.n}"></span></td><td><b>${esc(s.nome)}</b><br>${esc(s.pt)}</td></tr>`).join('')}</table>`;
  } else if (gaveta === 'rede') {
    tit = 'Rede e CLP'; const r = L.rede, e = r.estado || { ip: '-', eip: {}, modbus: {} }, ipTxt = e.ip === '0.0.0.0' ? 'todas as placas deste PC' : e.ip;
    const nb = ['Ctrl_Robo', 'Num_Job', 'Clp_Bits', 'Reserva'], nr = ['Estado1', 'Estado2', 'Rob_Bits', 'Processo1', 'Processo2'];
    h = `<h3>Robô na rede</h3><p>IP do robô: <b>${esc(ipTxt)}</b> · quem comanda agora: <b>${r.fonte === 'eip' ? 'CLP por EtherNet/IP' : r.fonte === 'modbus' ? 'CLP por Modbus TCP' : r.fonte === 'demo' ? 'CLP virtual da tela' : 'ninguém'}</b></p>
      <table class="es"><tr><td style="width:110px">EtherNet/IP</td><td style="width:auto">adapter · TCP/UDP 44818, UDP 2222 · 4 bytes do CLP (O→T, assembly 150), 8 bytes para o CLP (T→O, assembly 100) · ${e.eip.aberto ? (e.eip.run ? '<b style="color:#3FB950">conexão de I/O ativa (RUN)</b>' : '<b style="color:#E0A040">conectado, CLP em STOP</b>') : 'aguardando o scanner'}</td></tr>
      <tr><td>Modbus TCP</td><td>servidor · porta ${e.modbus.porta} · Unit ID qualquer · ${e.modbus.ativo ? '<b style="color:#3FB950">CLP escrevendo</b>' : e.modbus.clientes ? 'cliente conectado' : 'aguardando o cliente'}</td></tr></table>
      <div class="linha-b"><a class="botao" href="docs/002C000C10250100_YRC1000_SIM.eds" download>Baixar EDS</a><a class="botao" href="docs/GVL_ROBO.st" download>GVL_ROBO.st</a><a class="botao" href="docs/PRG_ROBO.st" download>PRG_ROBO.st</a></div>
      <h3>Modo REMOTE em 5 passos</h3><p>1. Porta fechada e RESET PROTEÇÃO. 2. Chave do pendant em <b>REMOTE</b>. 3. O CLP pulsa <b>Ext_Servo_On</b> até <b>Servo_On</b> = 1. 4. Pulsa <b>Call_Master_Job</b> até <b>Top_Master_Job</b> = 1 e escreve <b>Num_Job</b>. 5. Pulsa <b>Ext_Start</b>: <b>Running</b> = 1 até o job mestre chegar ao END.</p>
      <h3>CLP virtual (para treinar sem o CODESYS)</h3><p class="quieto">Faz a sequência do modo REMOTE do PRG_ROBO.st, com uma diferença: se o job parar no meio por emergência ou porta aberta, o CLP virtual religa o servo e continua de onde parou (o PRG_ROBO.st volta ao início do job mestre). Não entra se um CLP de verdade estiver conectado.</p>
      ${L.show ? `<p><b>Demonstração em andamento:</b> o CLP virtual está no comando (Num_Job 1, repetindo o ciclo) · passo ${r.demo ? r.demo.fase : 0} da sequência. Para usar o CLP virtual por conta própria, saia da demonstração.</p>` : `<div class="linha-b"><label>Num_Job <select id="dmPg"><option value="1">1 · SOLDA-CARROCERIA</option><option value="2">2 · LIMPA-TOCHA</option><option value="3">3 · CORDAO-SOLEIRA</option></select></label><label><input type="checkbox" id="dmRep" ${r.demo && r.demo.repetir ? 'checked' : ''}> repetir o ciclo</label></div>
      <div class="linha-b"><button class="botao ${r.demo ? 'ativo' : 'destaque'}" data-g="demo">${r.demo ? 'Desligar o CLP virtual' : 'Ligar o CLP virtual'}</button>${r.demo ? `<span class="quieto">passo ${r.demo.fase} da sequência · Num_Job ${r.demo.num}</span>` : ''}</div>`}
      <h3>CLP → robô (4 bytes)</h3><table class="es"><tr><th>Variável</th><th></th><th>EtherNet/IP · Modbus · no robô · significado</th></tr>${r.mapa.clp.map((t) => `<tr><td style="width:118px">${t.n}</td><td><span class="led" data-rc="${t.bit}" data-nb="${t.bits || 1}"></span></td><td>${t.bits ? `byte ${t.bit >> 3} · holding 0` : `${nb[t.bit >> 3]}.${t.bit & 7} · coil ${t.bit}`} · ${esc(t.sys || 'IN#(' + (9 + t.bit) + ')')}<br><span class="quieto">${esc(t.pt)}</span></td></tr>`).join('')}</table>
      <h3>Robô → CLP (8 bytes)</h3><table class="es"><tr><th>Variável</th><th></th><th>EtherNet/IP · Modbus · no robô · significado</th></tr>${r.mapa.robo.map((t) => `<tr><td style="width:118px">${t.n}</td><td>${t.bits ? `<b data-rv="${t.n}">0</b>` : `<span class="led" data-rr="${t.n}" data-cel="${t.cel || 0}" data-bit="${t.bit}"></span>`}</td><td>${t.bits ? `byte ${t.bit >> 3} · input register ${t.n === 'Num_Job_Atual' ? 0 : 1}` : `${nr[t.bit >> 3]}.${t.bit & 7} · discrete input ${t.bit}`} · ${esc(t.sys || (t.cel ? 'IN#(' + t.cel + ')' : 'OT#(' + (t.bit + 1) + ')'))}<br><span class="quieto">${esc(t.pt)}</span></td></tr>`).join('')}</table>
      <h3>Só no Modbus: input registers</h3><table class="es">${r.mapa.ir.map((t) => `<tr><td style="width:150px">${t.n}</td><td style="width:auto" colspan="2">input register ${t.end} · ${esc(t.pt)}</td></tr>`).join('')}</table>`;
  } else {
    tit = 'Como usar';
    h = `<h3>Realidade virtual</h3><p>O botão roxo <b>Realidade virtual</b>, no alto da cena, mostra um QR Code. Com o celular no mesmo Wi-Fi deste computador, leia o código, aceite o aviso de conexão (o simulador usa um certificado próprio), toque em <b>Entrar com o óculos</b> e encaixe o celular num óculos do tipo VR Box. Você vê a célula em tamanho real, com as informações ao vivo. Pelo olhar, olhe para os pés: aparece um menu, e ficar olhando um botão por 1 segundo escolhe (próximo ponto, painel, andar, máscara de solda). Pelo teclado ou mouse deste PC, as setas andam e viram, V dá meia-volta, Espaço clica e C abre a mesa de comandos, com o pendant dentro do óculos. Você escolhe olhar ou PC na janela do QR Code, antes de entrar. Quando alguém está de óculos, o botão <b>Ver o que o óculos vê</b> mostra nesta tela, ao vivo, o que a pessoa está vendo. O celular só observa: não comanda o robô.</p>
      <h3>Dois jeitos de usar</h3><p><b>Treinamento (o jeito real):</b> você opera o pendant, ensina e programa os jobs, programa o CLP no CODESYS (Ladder ou ST) e liga os dois pela rede (EtherNet/IP ou Modbus TCP). É para isso que servem as Missões e o botão Rede.<br><b>Demonstração:</b> o botão verde <b>▶ Demonstração</b>, no alto da cena, faz tudo sozinho em um clique: prepara a célula, põe a chave em REMOTE e liga o CLP virtual. A estação solda uma carroceria atrás da outra e a câmera acompanha. Seus jobs e ajustes ficam guardados e voltam quando você sai. Durante a demonstração dá para apertar a emergência, abrir a porta ou cortar o gás e ver a reação; <b>Normalizar e continuar</b> desfaz.</p>
      <h3>Ligar e mover (TEACH)</h3><p>1. Chave de modo em <b>TEACH</b> (clique no nome, no alto do pendant).<br>2. Aperte <kbd>SERVO ON READY</kbd>: a lâmpada SERVO ON pisca.<br>3. Na faixa abaixo do pendant, clique em <b>Meio</b> (enable switch): a lâmpada fica acesa.<br>4. <kbd>COORD</kbd> escolhe JOINT, XYZ, TOOL ou USER. Segure uma tecla de eixo. <kbd>FAST</kbd> e <kbd>SLOW</kbd> mudam a velocidade manual.</p>
      <h3>Teclas que no robô se apertam juntas</h3><p>Com o mouse não dá para apertar duas teclas: <kbd>SHIFT</kbd> e <kbd>INTERLOCK</kbd> ficam <b>travadas</b> (contorno laranja) até a próxima tecla. Ex.: <kbd>INTERLOCK</kbd> e depois segurar <kbd>TEST START</kbd>.</p>
      <h3>Conferir e rodar um job</h3><p><b>JOB ▸ SELECT JOB</b> escolhe o job. Em TEACH, segure <kbd>FWD</kbd> para ir passo a passo, ou <kbd>INTERLOCK</kbd> + <kbd>TEST START</kbd> para rodar seguido (sem arco, a não ser com <kbd>WELD ON/OFF</kbd> aceso). Para valer: chave em <b>PLAY</b>, porta fechada, botão azul <b>RESET PROTEÇÃO</b>, <kbd>SERVO ON READY</kbd> e o botão verde <b>START</b>.</p>
      <h3>Ensinar</h3><p>Em TEACH, com o servo ligado, leve o robô ao ponto. <kbd>MOTION TYPE</kbd> escolhe MOVJ, MOVL ou MOVC; toque na velocidade da linha de edição para mudar. <kbd>ENTER</kbd> grava o passo na última linha; no meio do job, <kbd>INSERT</kbd> e depois <kbd>ENTER</kbd>. <kbd>MODIFY</kbd> + <kbd>ENTER</kbd> regrava a posição; <kbd>DELETE</kbd> + <kbd>ENTER</kbd> apaga a linha. <kbd>INFORM LIST</kbd> traz as outras instruções.</p>
      <h3>Tela pequena?</h3><p>O pendant real tem tela de 5,7". Use <b>Ampliar tela</b> (ou dois cliques na tela) para abrir a tela em uma janela grande; <b>Desprender</b> solta o aparelho inteiro.</p>
      <h3>Câmera</h3><p>Arraste para girar, role para aproximar, botão direito (ou dois dedos) para deslocar. Os botões no alto da cena levam às vistas prontas.</p>
      <h3>Limpar a cena</h3><p>Tudo que fica por cima da cena 3D pode ser ocultado e reexibido: os botões das vistas, as opções, as dicas, o painel da demonstração, a faixa do espelho, os rótulos e o pendant. Cada um tem um <kbd>×</kbd> no canto. O botão <b>Exibir</b>, no topo, lista todos, com <b>Ocultar tudo</b> e <b>Mostrar tudo</b>. A tecla <kbd>P</kbd> oculta ou mostra tudo de uma vez.</p>
      <h3>O que está simulado</h3><p class="quieto">Robô ${esc(L.robo.modelo)} com as cotas, limites e velocidades da ficha da Yaskawa, controlador YRC1000 com o programming pendant padrão (aplicação de arco), jog em JOINT / XYZ / TOOL / USER, ensino de passos, FWD / BWD / TEST START, PLAY com ciclo STEP / 1 CYCLE / AUTO, INFORM (movimento, E/S, controle, aritmética, ARCON / ARCOF / ARCSET), calibração de ferramenta e coordenada de usuário, modo REMOTE por EtherNet/IP ou Modbus TCP. Não simulado nesta versão: weaving, sensor de arco, variáveis de posição, eixos externos, ladder de E/S concorrente, função de segurança funcional. O guia completo está no botão Guia do HUB.</p>`;
  }
  $('#gavTitulo').textContent = tit;
  if (forcar || h !== htmlGav) { const corpo = $('#gavCorpo'), y = corpo.scrollTop; const abertos = [...corpo.querySelectorAll('details')].map((d) => d.open), sel = corpo.querySelector('#dmPg'), selV = sel ? sel.value : null; corpo.innerHTML = h; htmlGav = h; corpo.scrollTop = forcar ? 0 : y; if (!forcar) corpo.querySelectorAll('details').forEach((d, i) => { d.open = !!abertos[i]; }); const s2 = corpo.querySelector('#dmPg'); if (s2) s2.value = L.rede.demo ? String(L.rede.demo.num) : selV || '1'; }
  if (gaveta === 'celula') ledsCelula(); if (gaveta === 'rede') ledsRede();
}
function ledsRede() {
  if (!R || !L) return; const clp = L.rede.clp, sn = L.es.sin;
  document.querySelectorAll('[data-rc]').forEach((e) => { const b = +e.dataset.rc, n = +e.dataset.nb; if (n > 1) { e.className = ''; e.textContent = clp[b >> 3]; e.style.fontWeight = '700'; } else e.classList.toggle('on', !!(clp[b >> 3] & (1 << (b & 7)))); });
  document.querySelectorAll('[data-rr]').forEach((e) => { const c = +e.dataset.cel, i = sn.indexOf(e.dataset.rr); e.classList.toggle('on', !!(c ? R.IN[c - 1] : i >= 0 ? R.sin[i] : R.OT[+e.dataset.bit])); });
  document.querySelectorAll('[data-rv]').forEach((e) => { e.textContent = e.dataset.rv === 'Num_Job_Atual' ? (R.E === 'rodando' ? clp[1] : 0) : (L.av.prontas || 0); });
}
function ledsCelula() {
  if (!R) return;
  document.querySelectorAll('[data-in]').forEach((e) => e.classList.toggle('on', !!R.IN[+e.dataset.in - 1])); document.querySelectorAll('[data-out]').forEach((e) => e.classList.toggle('on', !!R.OT[+e.dataset.out - 1]));
  const p = $('#gPorta'); if (p) p.textContent = R.porta ? 'Abrir a porta da célula' : 'Fechar a porta da célula'; const e = $('#gEmerg'); if (e) { e.classList.toggle('ativo', R.emergCel); e.textContent = R.emergCel ? 'Destravar a emergência do painel' : 'Emergência do painel'; }
  const g = $('#gGas'); if (g) { g.textContent = R.cel.gasOk ? 'Simular falta de gás' : 'Restabelecer o gás'; g.classList.toggle('ativo', !R.cel.gasOk); } const w = $('#gArame'); if (w) { w.textContent = R.cel.arameOk ? 'Simular fim do arame' : 'Trocar a barrica de arame'; w.classList.toggle('ativo', !R.cel.arameOk); }
  const r = $('#gRes'); if (r && L) { const a = L.av || {}; r.textContent = `Carrocerias que saíram: ${a.prontas || 0} · aprovadas: ${a.aprovadas || 0} · retrabalho: ${a.retrabalho || 0} · colisões: ${L.nCol} · respingo no bocal: ${R.cel.resp} % · arame usado: ${a.arameM || 0} m`; }
}
$('#gavCorpo').addEventListener('click', (e) => {
  const b = e.target.closest('[data-g]'); if (!b) return; const g = b.dataset.g, diz = (r) => { if (r && r.ok === false && r.erro) dica(r.erro); };
  if (g === 'demo') { cmd(L.rede.demo ? { tipo: 'demo', on: false } : { tipo: 'demo', on: true, num: +$('#dmPg').value, repetir: $('#dmRep').checked }).then(diz); return; }
  if (g === 'zerar') cmd({ tipo: 'missoes.zerar' }); else if (g === 'home') cmd({ tipo: 'irHome' }).then(diz);
  else if (g === 'repor' || g === 'pedir' || g === 'liberar' || g === 'limparSolda' || g === 'partida') cmd({ tipo: 'celula', acao: g }).then(diz);
  else if (g === 'gas') cmd({ tipo: 'celula', acao: 'gas', on: !R.cel.gasOk }); else if (g === 'arame') cmd({ tipo: 'celula', acao: 'arame', on: !R.cel.arameOk });
  else if (g === 'porta') cmd({ tipo: 'porta', aberta: R.porta }); else if (g === 'protOk') cmd({ tipo: 'protOk' }).then(diz); else if (g === 'emergCel') cmd({ tipo: 'emergCel', on: !R.emergCel });
});

// ---------------------------------------------------------------- demonstração em um clique
// O núcleo faz tudo (prepara a célula, REMOTE, CLP virtual). A tela mostra a etapa e leva a câmera junto.
let showChave = '', camAuto = true;
function camManual() { if (!L || !L.show || !camAuto) return; camAuto = false; $('#showCam').checked = false; }
function camDaEtapa(s) {
  const G = cena.geo(); if (!G) return null;
  if (s.e === 'partida') return 'geral';
  if (s.e === 'entrando') return { pos: [-2600, -6900, 1500], alvo: [1700, -2300, -250] };            // de fora do gradil, olhando a entrada da linha
  if (s.e === 'grampo') return 'processo';
  if (s.e === 'solda' && s.cordao) {                                                                  // perto do cordão, do lado oposto ao braço
    const c = G.cordoes.find((x) => x.id === s.cordao); if (!c) return null; const m = c.pts[c.pts.length >> 1], teto = c.normal[2] > 0.5, lado = m[1] < 0 ? -1 : 1;
    return teto ? { pos: [m[0] - 900, m[1] + 1000, m[2] + 500], alvo: m } : { pos: [m[0] - 600, m[1] + lado * 1000, m[2] + 280], alvo: m };   // rente à lateral: o braço fica atrás da tocha, não na frente
  }
  if (s.e === 'limpeza') { const p = G.limpeza.p; return { pos: [p[0] - 1150, p[1] + 1050, p[2] + 650], alvo: [p[0], p[1], p[2] + 60] }; }
  if (s.e === 'saindo') return { pos: [-2600, 7600, 1700], alvo: [1700, 2900, -250] };                // de fora do gradil, olhando a saída da linha
  return null;
}
function desShow() {
  const s = L && L.show, p = $('#showPainel'), b = $('#btShow');
  document.body.classList.toggle('em-show', !!s); p.hidden = !s; b.classList.toggle('ativo', !!s); b.textContent = s ? '■ Sair da demonstração' : '▶ Demonstração';
  if (!s) { if (ex) ex.atencao('demo', false); if (showChave) { showChave = ''; cena.vista('geral'); } camAuto = true; $('#showCam').checked = true; return; }
  if (ex) ex.atencao('demo', !!s.parado);   // demonstração parada com o painel oculto: o botão Exibir avisa
  p.classList.toggle('parado', !!s.parado); $('#showTxt').textContent = s.parado ? s.parado + ' Resolva na cena, no pendant ou use o botão abaixo.' : s.txt; $('#showNorm').hidden = !s.parado;
  $('#showCont').textContent = `carrocerias prontas: ${s.prontas} · aprovadas: ${s.aprovadas}`;
  const chave = s.e + ':' + s.cordao; if (chave === showChave) return; showChave = chave;
  if (camAuto && !espOn) { const v = camDaEtapa(s); if (v) cena.vista(v); }      // com o espelho do óculos ligado, quem manda na câmera é a cabeça da pessoa
}
$('#btShow').onclick = () => cmd({ tipo: 'show', on: !(L && L.show) }).then((r) => { if (r && r.ok === false && r.erro) dica(r.erro); });
$('#showSair').onclick = () => cmd({ tipo: 'show', on: false });
$('#showNorm').onclick = () => cmd({ tipo: 'show', acao: 'normalizar' }).then((r) => { if (r && r.ok === false && r.erro) dica(r.erro); });
$('#showCam').onchange = (e) => { camAuto = e.target.checked; if (camAuto && L && L.show) { const v = camDaEtapa(L.show); if (v) cena.vista(v); } };
cena.canvas.addEventListener('pointerdown', camManual); cena.canvas.addEventListener('wheel', camManual, { passive: true });

// ---------------------------------------------------------------- realidade virtual: janela com o QR Code que o celular lê
// A página do celular (vr.html) sai por HTTPS, numa porta própria do simulador: o giroscópio só funciona em página segura.
let vrTimer = null, vrUrlAnt = '', vrComando = 'olhar'; try { if (localStorage.getItem('gp25vrComando') === 'pc') vrComando = 'pc'; } catch (e) { /* sem armazenamento */ }
for (const r of document.querySelectorAll('input[name=vrComando]')) { r.checked = r.value === vrComando; r.onchange = () => { if (!r.checked) return; vrComando = r.value; try { localStorage.setItem('gp25vrComando', vrComando); } catch (e) { /* sem armazenamento */ } vrAtualiza(); }; }
async function vrAtualiza() {
  let v; try { v = await (await fetch('api/vr')).json(); } catch (e) { v = { ok: false, erro: 'o simulador não respondeu', ips: [], conectados: 0 }; }
  const sel = $('#vrIp'), ips = v.ips || [], aqui = /^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) && !/^127\./.test(location.hostname) ? location.hostname : '';
  const lista = ips.map((x) => x.ip).join(); if (sel.dataset.lista !== lista) { sel.dataset.lista = lista; sel.innerHTML = ips.map((x) => `<option value="${esc(x.ip)}">${esc(x.ip)} · ${esc(x.placa)}${x.virtual ? ' (rede virtual do HUB)' : ''}</option>`).join(''); if (aqui && ips.some((x) => x.ip === aqui)) sel.value = aqui; }
  $('#vrLabIp').hidden = ips.length < 2; const ip = sel.value || (ips[0] && ips[0].ip) || '', erro = $('#vrErro');
  erro.hidden = v.ok && !!ip; if (!v.ok) erro.textContent = 'A realidade virtual não iniciou neste simulador: ' + (v.erro || 'motivo desconhecido') + '.'; else if (!ip) erro.textContent = 'Este computador não está em nenhuma rede. Ligue o Wi-Fi (ou o cabo de rede) e abra esta janela de novo.';
  for (const b of [$('#vrPC'), $('#vrPCm'), $('#vrPCconf')]) b.hidden = vrComando !== 'pc';
  const url = v.ok && ip ? `https://${ip}:${v.porta}/vr.html?comando=${vrComando}` : '';      // a escolha do comando vai no próprio QR Code
  if (url !== vrUrlAnt) { vrUrlAnt = url; $('#vrUrl').textContent = url; if (url && window.qrcode) { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); $('#vrQr').innerHTML = q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); } else $('#vrQr').textContent = ''; }
  const n = v.conectados || 0, lg = $('#vrLigados'); lg.textContent = n ? (n === 1 ? '1 celular ligado agora' : n + ' celulares ligados agora') : 'Nenhum celular ligado ainda'; lg.classList.toggle('on', n > 0);
}
function vrAbre(on) { $('#vrFundo').hidden = !on; clearInterval(vrTimer); vrTimer = null; if (on) { vrUrlAnt = ''; vrAtualiza(); vrTimer = setInterval(vrAtualiza, 2000); } }
$('#btVR').onclick = () => vrAbre(true); $('#vrFechar').onclick = () => vrAbre(false); $('#vrIp').onchange = vrAtualiza;
// núcleo da realidade virtual do HUB: o teclado e o mouse deste PC andam, viram e clicam no óculos; a mesa de comandos leva o pendant para dentro dele
const comandoPC = criarComandoPC({ onde: $('#espBarra').parentElement, chave: 'gp25PC' }); ligarMesaVR();
$('#vrPC').onclick = () => { vrAbre(false); comandoPC.ligar(); }; $('#vrPCm').onclick = () => { vrAbre(false); comandoPC.ligar(true); }; $('#vrPCconf').onclick = () => comandoPC.configurar();
// ---- espelho do óculos: a cena desta tela passa a ser desenhada da cabeça de quem está em realidade virtual
let vrPoses = [], espOn = false, espId = '';
function espAtualiza() {
  const n = vrPoses.length; $('#btEspelho').hidden = !n && !espOn; $('#vrEspelho').disabled = !n; $('#vrEspelho').textContent = n ? 'Ver nesta tela o que o óculos vê' : 'Ver nesta tela o que o óculos vê (ninguém entrou ainda)';
  $('#btEspelho').textContent = espOn ? 'Sair do espelho' : 'Ver o que o óculos vê'; $('#btEspelho').classList.toggle('ativo', espOn);
  $('#espBarra').hidden = !espOn; if (!espOn) { $('#espMascara').hidden = true; return; }
  let p = vrPoses.find((x) => x.id === espId); if (!p && n) { p = vrPoses[0]; espId = p.id; }
  const sel = $('#espQual'); sel.hidden = n < 2; if (n >= 2) { const l = vrPoses.map((x) => x.id).join(); if (sel.dataset.l !== l) { sel.dataset.l = l; sel.innerHTML = vrPoses.map((x, i) => `<option value="${esc(x.id)}">Óculos ${i + 1}</option>`).join(''); } sel.value = espId; }
  $('#espBarra').classList.toggle('sem', !p);
  if (!p) { $('#espTxt').textContent = 'o óculos parou de mandar sinal: esperando voltar'; $('#espMascara').hidden = true; return; }
  cena.espelho(p); $('#espTxt').textContent = [p.ponto, p.comando === 'olhar' ? 'comando pelo olhar' : 'comando por este PC', p.andando ? 'andando' : '', p.menu ? 'menu aberto' : '', p.mascara ? 'máscara abaixada' : '', p.modo === 'mono' ? 'sem óculos' : ''].filter(Boolean).join(' · ');
  const m = $('#espMascara'); m.hidden = !p.mascara; m.classList.toggle('arco', !!(R && R.cel.arco));
}
function espLiga(on) { espOn = !!on && (vrPoses.length > 0 || espOn); if (!espOn) { cena.espelho(null); espId = ''; } else { vrAbre(false); camManual(); } espAtualiza(); }
ev.addEventListener('v', (m) => { vrPoses = JSON.parse(m.data); comandoPC.oculos(vrPoses.filter((p) => p.comando === 'pc').length); espAtualiza(); });
$('#btEspelho').onclick = () => espLiga(!espOn); $('#vrEspelho').onclick = () => espLiga(true); $('#espSair').onclick = () => espLiga(false); $('#espQual').onchange = (e) => { espId = e.target.value; espAtualiza(); };
$('#vrFundo').addEventListener('pointerdown', (e) => { if (e.target === $('#vrFundo')) vrAbre(false); });
window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#vrFundo').hidden) vrAbre(false); });

// ---------------------------------------------------------------- pendant: encaixado (divisor arrastável), solto (janela) ou oculto
// A escolha fica guardada neste navegador (some com "Restaurar original" do HUB).
const jan = { modo: 'encaixado', ant: 'encaixado', larg: 31, x: 30, y: 70, w: 470, h: 900 };
try { Object.assign(jan, JSON.parse(localStorage.getItem('gp25Pad') || '{}')); } catch (e) { /* sem armazenamento */ }
function aplicaPad(gravar) {
  const l = $('#lado'), W = window.innerWidth, H = window.innerHeight;
  if (!['encaixado', 'solto', 'oculto'].includes(jan.modo)) jan.modo = 'encaixado';
  jan.larg = Math.max(16, Math.min(70, jan.larg)); jan.w = Math.max(240, Math.min(W - 8, jan.w)); jan.h = Math.max(300, Math.min(H - 8, jan.h)); jan.x = Math.max(4 - jan.w + 120, Math.min(W - 120, jan.x)); jan.y = Math.max(0, Math.min(H - 40, jan.y));
  document.body.classList.toggle('pad-solto', jan.modo === 'solto'); document.body.classList.toggle('pad-oculto', jan.modo === 'oculto');
  document.documentElement.style.setProperty('--pad-larg', jan.larg + '%');
  if (jan.modo === 'solto') { l.style.left = jan.x + 'px'; l.style.top = jan.y + 'px'; l.style.width = jan.w + 'px'; l.style.height = jan.h + 'px'; } else l.style.left = l.style.top = l.style.width = l.style.height = '';
  $('#btPad').textContent = jan.modo === 'oculto' ? 'Mostrar TP' : 'Ocultar TP'; $('#btPad').classList.toggle('destaque', jan.modo === 'oculto');
  $('#btSolto').textContent = jan.modo === 'solto' ? 'Encaixar' : 'Desprender'; $('#padDica').textContent = jan.modo === 'solto' ? 'arraste esta barra; canto laranja muda o tamanho' : '';
  $('#btTela').textContent = pad.ampliada() ? 'Tela no aparelho' : 'Ampliar tela';
  if (gravar) try { localStorage.setItem('gp25Pad', JSON.stringify(jan)); } catch (e) { /* sem armazenamento */ }
  if (ex) ex.atualiza();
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
$('#padBarra').addEventListener('click', (e) => { const b = e.target.closest('[data-pad]'); if (!b) return; if (b.dataset.pad === 'tela') pad.ampliar(!pad.ampliada()); else if (b.dataset.pad === 'oculto') { jan.ant = jan.modo; jan.modo = 'oculto'; } else jan.modo = jan.modo === 'solto' ? 'encaixado' : 'solto'; aplicaPad(true); });
$('#btPad').addEventListener('click', () => { if (jan.modo === 'oculto') jan.modo = jan.ant === 'solto' ? 'solto' : 'encaixado'; else { jan.ant = jan.modo; jan.modo = 'oculto'; } aplicaPad(true); });
$('#padBarra').addEventListener('dblclick', (e) => { if (e.target.closest('button')) return; jan.modo = jan.modo === 'solto' ? 'encaixado' : 'solto'; aplicaPad(true); });
window.addEventListener('resize', () => aplicaPad(false)); aplicaPad(false); setInterval(() => { $('#btTela').textContent = pad.ampliada() ? 'Tela no aparelho' : 'Ampliar tela'; }, 700);

// ---------------------------------------------------------------- Exibir: tudo que fica sobre a cena 3D pode ser ocultado e reexibido (exibir.js)
// O botão Exibir fica no topo, fora da cena, para nunca sumir. Cada janela ou grupo de botões também tem o seu "×". Tecla P: tudo de uma vez.
ex = criarExibir({ botao: $('#btExibir'), chave: 'gp25Exibir', itens: [
  { id: 'vistas', nome: 'Botões da cena (vistas, Demonstração, Realidade virtual)', alvo: '#vistas' },
  { id: 'opcoes', nome: 'Opções da cena', alvo: '.opcoes' },
  { id: 'dicas', nome: 'Dicas do simulador', alvo: '#dicaSim', semX: true },   // o "×" da dica fecha só aquela dica (logo abaixo); desligar as dicas é aqui no Exibir
  { id: 'demo', nome: 'Painel da demonstração', alvo: '#showPainel' },
  { id: 'espelho', nome: 'Faixa do espelho do óculos', alvo: '#espBarra' },
  { id: 'rotulos', nome: 'Rótulos sobre as peças', conta: true, limpar: false, ler: () => $('#opRotulos').checked, por: (v) => { $('#opRotulos').checked = v; cena.opcao('rotulos', v); } },
  { id: 'pad', nome: 'Pendant (TP)', conta: true, limpar: () => jan.modo === 'solto', ler: () => jan.modo !== 'oculto', por: (v) => { if (v !== (jan.modo !== 'oculto')) $('#btPad').click(); } },
  { id: 'lcd', nome: 'Tela ampliada do pendant', limpar: true, ler: () => pad.ampliada(), por: (v) => { pad.ampliar(v); aplicaPad(false); } },
], aoLimpar: () => { if (gaveta) { gaveta = null; desGaveta(true); } }, sobra: () => !!gaveta, teclaLivre: () => !pad.ui.num && !pad.ui.tecl });
$('#opRotulos').addEventListener('change', () => ex.atualiza());
$('#dicaX').onclick = () => { clearTimeout(tDica); $('#dicaSim').hidden = true; };
