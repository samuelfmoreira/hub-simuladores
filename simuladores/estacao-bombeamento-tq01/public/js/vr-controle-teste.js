// Tela "Testar o controle" da realidade virtual: mostra ao vivo o que o controle manda e ensina os botões. Igual para qualquer simulador do HUB.
import { LICOES } from './vr-controle.js';
const $ = (s) => document.querySelector(s);
const NOME = { ponto: ['A', 'próximo ponto'], painel: ['B', 'painel'], agir: ['C', 'aciona a mira'], recentrar: ['D', 'recentrar'], correr: ['Gatilho de cima', 'anda mais rápido'], pontoAnt: ['Gatilho de baixo', 'ponto anterior'] };
const NOME_PC = { ponto: 'Próximo ponto', painel: 'Painel', agir: 'Clicar', recentrar: 'Recentrar', correr: 'Mais rápido', pontoAnt: 'Ponto anterior' }, SUB_PC = { agir: 'no que está na mira', correr: 'segurando' };
const AJUDA = {
  pc: '<b>Nenhum sinal do computador ainda. Confira no PC:</b><ol><li>O simulador está aberto e a janela dele está na frente.</li><li>Na janela <b>Realidade virtual</b>, escolha <b>Pelo computador</b> e clique em <b>Comandar por este computador</b>.</li><li>A barra roxa <b>Comandando o óculos por este PC</b> aparece embaixo do 3D. Se ela pedir, clique nela.</li></ol>',
  ios: '<b>Nenhum sinal ainda. Confira no iPhone:</b><ol><li>Chave lateral do controle em <b>IOS</b> (troque com ele desligado e ligue de novo).</li><li>Em <b>Ajustes → Bluetooth</b>, o controle aparece como <b>Conectado</b>.</li><li>Segure <b>@</b> e aperte <b>B</b> (modo jogo).</li><li>Toque no campo abaixo e empurre o joystick para a frente.</li></ol>Se só o volume mexer, o controle está em outro modo: repita o passo 3. Alguns lotes não têm modo jogo no iPhone; nesse caso, use <b>Pelo olhar</b>.',
  android: '<b>Nenhum sinal ainda. Confira no Android:</b><ol><li>Chave lateral do controle em <b>ANDROID</b> (troque com ele desligado e ligue de novo).</li><li>Em <b>Configurações → Bluetooth</b>, o controle aparece como <b>Conectado</b>.</li><li>Aperte um botão: o Chrome só enxerga o controle depois do primeiro aperto.</li><li>Se só o volume ou a música mexer, segure <b>@</b> e aperte <b>B</b> uma vez.</li></ol>',
};
export function criarTesteDoControle(controle, comando) {
  let aberto = false, licao = -1, novo = {}, log = [], tAbriu = 0, tSinal = 0, espera = 0;
  $('#tsBot').innerHTML = Object.entries(NOME).map(([a, [b, t]]) => `<li data-a="${a}"><b>${b}</b><span>${t}</span></li>`).join('');
  const pedido = (t, ok) => { const p = $('#tsPedido'); p.textContent = t; p.classList.toggle('ok', !!ok); };
  const sinal = (t) => { if (!aberto) return; tSinal = performance.now(); log.push(t.replace(/ do ".*"$/, '')); log = log.slice(-8); $('#tsLog').textContent = log.join(' · '); };
  function botoes() { $('#tsEnsinar').hidden = comando() === 'pc'; if (comando() === 'pc') { $('#tsPular').hidden = $('#tsPadrao').hidden = true; return; } $('#tsPular').hidden = licao < 0; $('#tsPadrao').hidden = licao >= 0 || !controle.ensinado(); $('#tsEnsinar').textContent = licao >= 0 ? 'Cancelar' : controle.ensinado() ? 'Ensinar de novo' : 'Algo saiu trocado? Ensinar os botões'; }
  function pede() {
    if (licao >= LICOES.length) { const n = Object.keys(novo).length; licao = -1; controle.calar(); if (n) controle.ensinar(novo); botoes(); pedido(n ? 'Pronto: ' + n + ' comandos guardados. Mexa o controle para conferir.' : 'Nada foi ensinado: vale o padrão.', n > 0); return; }
    const [acao] = LICOES[licao], texto = LICOES[licao][1]; pedido(`${licao + 1} de ${LICOES.length}: ${texto}`);
    controle.ouvir((id) => { const dono = Object.keys(novo).find((k) => novo[k] === id); if (dono) { pedido(`Esse sinal já é de "${LICOES.find((l) => l[0] === dono)[1]}". ${texto}, ou toque em Pular.`); espera = performance.now(); licaoVolta = true; return; } novo[acao] = id; licao++; espera = performance.now(); });
  }
  let licaoVolta = false;
  function desenha() {
    if (!aberto) return; requestAnimationFrame(desenha); const l = controle.ligadas(), x = l.includes('dir') - l.includes('esq'), y = l.includes('tras') - l.includes('frente');
    $('#tsPonto').style.transform = `translate(${x * 34}px, ${y * 34}px)`; $('#tsPonto').classList.toggle('on', !!(x || y)); for (const li of $('#tsBot').children) li.classList.toggle('on', l.includes(li.dataset.a) || (li.dataset.a === 'ponto' && controle.clicou()));
    if (espera && (controle.parado() || performance.now() - espera > 1500) && performance.now() - espera > 350) { espera = 0; if (licaoVolta) { licaoVolta = false; const p = $('#tsPedido').textContent; pede(); pedido(p); } else pede(); }     // só pede o próximo depois que soltou
    const mudo = !tSinal && performance.now() - tAbriu > 7000; if ($('#tsAjuda').hidden === mudo) { $('#tsAjuda').hidden = !mudo; if (mudo) $('#tsAjuda').innerHTML = AJUDA[comando()] || ''; }
  }
  const para = () => { licao = -1; espera = 0; licaoVolta = false; controle.calar(); };
  $('#btTeste').onclick = () => { aberto = true; para(); log = []; tSinal = 0; tAbriu = performance.now(); $('#tsLog').textContent = 'nenhum ainda'; $('#teste').hidden = false; $('#tsModo').textContent = { ios: 'no iPhone', android: 'no Android', pc: 'pelo computador' }[comando()]; for (const li of $('#tsBot').children) { const a = li.dataset.a, p = comando() === 'pc'; li.firstChild.textContent = p ? NOME_PC[a] : NOME[a][0]; li.lastChild.textContent = p ? SUB_PC[a] || '' : NOME[a][1]; } $('#campoTeclado').classList.remove('fora'); $('#tsCampo').append($('#campoTeclado')); $('#tsCampo').hidden = comando() !== 'ios'; controle.limpar(); botoes(); controle.pedirFrente(true, true); pedido(comando() === 'pc' ? 'Aperte as teclas ou os botões do mouse no PC. Para trocar as teclas: Configurar, no PC.' : 'Empurre o joystick para a FRENTE.'); desenha(); };
  $('#tsFechar').onclick = () => { aberto = false; para(); controle.limpar(); $('#teste').hidden = true; };
  $('#tsEnsinar').onclick = () => { if (licao >= 0) { para(); botoes(); pedido('Cancelado: nada mudou.'); return; } novo = {}; licao = 0; controle.limpar(); botoes(); pede(); };
  $('#tsPular').onclick = () => { espera = 0; licao++; pede(); botoes(); };
  $('#tsPadrao').onclick = () => { controle.esquecer(); botoes(); pedido('Voltou ao padrão de fábrica. Empurre o joystick para a FRENTE.'); controle.pedirFrente(true, true); };
  /** o primeiro empurrão disse qual é a frente */
  const frente = () => { if (aberto && licao < 0 && !controle.ensinado()) pedido('Pronto, reconheci o controle. Confira os outros lados e os botões.', true); };
  return { sinal, frente, modo() { const c = comando(); $('#linhaTeste').hidden = c === 'olhar'; $('#btTeste').textContent = c === 'pc' ? 'Testar o comando do computador' : 'Testar o controle'; for (const d of document.querySelectorAll('[data-so-bloco]')) d.hidden = d.dataset.soBloco !== c; } };
}
