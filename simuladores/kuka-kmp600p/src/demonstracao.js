'use strict';
// DEMONSTRAÇÃO DE UM CLIQUE (o "ajuste rápido"): liga o CLP virtual, que já traz o programa pronto (o mesmo do
// docs/PRG_AMR.st), e deixa a fábrica andando sem CODESYS. É só para mostrar o simulador: o treinamento de verdade
// continua sendo programar o CLP e conectar pela aba CLP.
//
// O roteiro usa os MESMOS comandos da tela (stand-by, Iniciar, S1, B1...), na ordem em que o aluno faria à mão,
// e espera o tempo real de cada coisa (a inicialização da KMP leva 6 s). Por isso este arquivo não sabe nada de
// rede nem de relógio: recebe de fora como ligar o CLP virtual e como esperar. O servidor espera com setTimeout;
// os testes "esperam" rodando o núcleo passo a passo.
const PASSOS = [
  'ligando o CLP virtual com o programa pronto',
  'soltando as emergências e tirando as falhas de teste',
  'ligando a KMP 600P em automático',
  'dando a partida no sistema pela botoeira S1',
  'chamando o AMR para a linha pela botoeira B1',
];
const TITULOS = [
  'Liga o CLP virtual, com o programa pronto (PRG_AMR)',
  'Solta as emergências e tira as falhas de teste',
  'Liga a KMP 600P e põe em automático',
  'Dá a partida no sistema (botoeira S1)',
  'Chama o AMR para a linha (botoeira B1)',
];

function criarDemonstracao({ nucleo, ligarClp, desligarClp, clpLigado, espera, log = () => {} }) {
  const est = { pronta: false, preparando: false, etapa: 0, erro: '' };
  let serie = 0;                                   // muda a cada "começar" e a cada "sair": o roteiro antigo percebe e para
  const CANCELADA = {};
  const vivo = (s) => { if (s !== serie) throw CANCELADA; };
  const cmd = (c) => nucleo.comando(c);
  async function dorme(seg, s) { await espera(seg); vivo(s); }
  async function ate(cond, seg, s) { for (let t = 0; !cond(); t += 0.1) { if (t >= seg) return false; await dorme(0.1, s); } return true; }
  async function pulso(k, s) { cmd({ tipo: 'botao', k, v: true }); try { await dorme(0.7, s); } finally { cmd({ tipo: 'botao', k, v: false }); } }

  async function roteiro(s) {
    const a = nucleo.amr, P = nucleo.planta, F = nucleo.fleet;
    const passo = (i) => { vivo(s); est.etapa = i; };

    passo(1);
    await ligarClp(); vivo(s);
    if (!(await ate(() => clpLigado(), 5, s))) throw new Error('O CLP virtual não respondeu. Clique em Demonstração de novo.');

    passo(2);
    const mexidos = [];
    for (const k of ['s0', 's1', 's2', 's3', 'b1', 'b2', 'b3']) if (P.painel[k]) { cmd({ tipo: 'botao', k, v: false }); if (k === 's0') mexidos.push('emergência S0 do painel QC-01'); }
    a.estop.forEach((v, i) => { if (v) { cmd({ tipo: 'estop', i, v: false }); mexidos.push(`emergência ${i + 1} da KMP`); } });
    if (a.estopExterno) { cmd({ tipo: 'falha', k: 'estopExterno', v: false }); mexidos.push('emergência externa'); }
    if (!a.wifi) { cmd({ tipo: 'falha', k: 'wifi', v: false }); mexidos.push('Wi-Fi do AMR'); }
    if (nucleo.falhas.scannerSujo) { cmd({ tipo: 'falha', k: 'scannerSujo', v: false }); mexidos.push('scanner sujo'); }
    if (nucleo.falhas.qrRuim) { cmd({ tipo: 'falha', k: 'qrRuim', v: 0 }); mexidos.push('código QR ruim'); }
    if (P.porta.local) { cmd({ tipo: 'porta', v: 'auto' }); mexidos.push('porta PT1 de volta ao CLP'); }
    if (nucleo.slam.ativo) { cmd({ tipo: 'slam', acao: 'parar' }); mexidos.push('mapeamento parado'); }
    if (mexidos.length) nucleo._ev(`Demonstração: normalizado (${mexidos.join(', ')}).`);
    await dorme(0.3, s);

    passo(3);
    if (a.soc < 35) { cmd({ tipo: 'bateria', v: 80 }); nucleo._ev('Demonstração: bateria ajustada para 80 % (abaixo de 30 % o Fleet não usa o robô).'); }
    if (a.energia === 'off') { const r = cmd({ tipo: 'standby' }); if (!r.ok) throw new Error(r.erro); }
    if (a.energia === 'standby') cmd({ tipo: 'iniciar' });
    if (a.energia === 'boot') await ate(() => a.energia === 'on', 10, s);
    if (a.energia !== 'on') throw new Error('A KMP não terminou a inicialização. Confira a aba AMR.');
    if (a.modo !== 'AUT') {
      cmd({ tipo: 'pend', habilita: 0, jx: 0, jy: 0, sobe: false, desce: false, giraH: false, giraA: false });
      await ate(() => Math.abs(a.v) < 0.01 && !nucleo.liftEmMovimento(), 8, s);
      cmd({ tipo: 'chave', v: 'AUT' });
      const r = cmd({ tipo: 'iniciar' }); if (!r.ok) throw new Error(r.erro);
      await ate(() => a.modo === 'AUT', 2, s);
    }
    if (a.precisaReset) { cmd({ tipo: 'reset', v: true }); try { await ate(() => !a.precisaReset, 4, s); } finally { cmd({ tipo: 'reset', v: false }); } }
    if (a.modo !== 'AUT' || !a.localizado) throw new Error('A KMP está fora de um código QR e não se localizou. Leve-a até um QR pelo controle remoto (aba AMR) ou use Restaurar original no HUB.');

    passo(4);
    if (!nucleo.clp.H1_Verde) { await pulso('s1', s); await ate(() => !!nucleo.clp.H1_Verde, 3, s); }
    if (!nucleo.clp.H1_Verde) throw new Error('O CLP virtual não ligou o sistema. Confira S2 e a emergência S0 no Painel QC-01.');

    passo(5);
    if (!F.atual && !F.fila().some((j) => !j.interno)) { await pulso('b1', s); await ate(() => !!F.atual || F.fila().length > 0, 3, s); }

    est.preparando = false; est.pronta = true; est.etapa = PASSOS.length;
    nucleo._ev('Demonstração rodando: o CLP virtual cuida das chamadas, das liberações, da porta e do muting. Para treinar, saia da demonstração e conecte o seu CLP.');
    log('Demonstração rodando com o CLP virtual.');
  }

  /** Começa (ou refaz) a demonstração. Devolve a promessa do roteiro: o servidor não espera por ela, os testes sim. */
  function comecar() {
    const s = ++serie;
    Object.assign(est, { pronta: false, preparando: true, etapa: 0, erro: '' });
    log('Demonstração: preparando (CLP virtual, KMP em automático, partida S1, chamada B1).');
    return roteiro(s).catch((e) => {
      if (e === CANCELADA) return;
      Object.assign(est, { preparando: false, pronta: false, erro: e && e.message ? e.message : String(e) });
      nucleo._ev(`Demonstração interrompida: ${est.erro}`, 'aviso'); log(`Demonstração interrompida: ${est.erro}`);
    });
  }
  /** Sai da demonstração: desliga o CLP virtual. Sem CLP as saídas vão para o estado seguro; a KMP continua ligada. */
  async function sair() {
    serie++;
    Object.assign(est, { pronta: false, preparando: false, etapa: 0, erro: '' });
    await desligarClp();
    nucleo._ev('Demonstração encerrada: CLP virtual desligado. Conecte o seu CLP pela aba CLP.'); log('Demonstração encerrada.');
  }
  function retrato() {
    const ativa = est.pronta && clpLigado();       // se alguém desligar o CLP virtual pela aba CLP, a demonstração acabou
    return { ativa, preparando: est.preparando, etapa: est.etapa, total: PASSOS.length, txt: est.preparando && est.etapa ? PASSOS[est.etapa - 1] : '', erro: est.erro, passos: TITULOS };
  }
  return { comecar, sair, retrato, PASSOS, TITULOS };
}
module.exports = { criarDemonstracao, PASSOS, TITULOS };
