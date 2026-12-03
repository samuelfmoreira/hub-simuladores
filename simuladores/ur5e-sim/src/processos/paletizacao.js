/*
 * PROCESSO 2 — PALETIZAÇÃO
 * Caixas chegam pela esteira de entrada (batente + sensor DI0) e são empilhadas em
 * um pallet 3 x 2 com 2 camadas. Pallet cheio: pulso em DO4 para trocar o pallet.
 */
'use strict';
const { cx, rot, CORES, PEGA_ENTRADA, esteiraEntrada, passoEntrada, cenaEntrada } = require('./comum.js');

const CANTO = [-0.58, 0.20];        // centro da 1ª caixa (coluna 0, linha 0)
const PX = 0.08, PY = 0.07, H = 0.05, TOPO = 0.04;   // passos da grade, altura da caixa, topo do pallet
const NC = 3, NL = 2, NK = 2;

module.exports = {
  id: 'paletizacao',
  nome: '2 · Paletização',
  resumo: 'Empilhar caixas em um pallet 3 × 2 com 2 camadas, usando laços e cálculo de posição.',
  ferramenta: 'garra',
  nomes: { di0: 'Caixa_na_Posicao', di1: 'Pallet_Presente', do3: 'Esteira', do4: 'Trocar_Pallet' },

  iniciar(c) {
    c.e = { pallet: 0, estado: 'presente', antDO4: false, completos: 0, incompletos: 0, paletizadas: 0 };
    esteiraEntrada(c, () => ({ cor: '#b98a52', tipo: 'caixa' }));
    c.apoios = [{ nome: 'pallet', onde: 'pallet', x0: -0.66, x1: -0.34, y0: 0.13, y1: 0.34, z: TOPO, tolQueda: 0.012 }];
  },
  cena() {
    const L = [...cenaEntrada(), rot('Esteira de entrada', [-0.85, -0.34, 0.2]), rot('Pallet', [-0.50, 0.42, 0.14])];
    // roletes fixos + pallet (grupo que se desloca na troca)
    L.push(cx([0.36, 0.02, 0.016], [-0.50, 0.14, 0.008], '#4a5057'), cx([0.36, 0.02, 0.016], [-0.50, 0.33, 0.008], '#4a5057'));
    for (const y of [0.155, 0.235, 0.315]) L.push(cx([0.30, 0.03, 0.022], [-0.50, y, 0.011 + 0.006], '#a9793f', { g: 'pallet' }));
    for (const x of [-0.63, -0.565, -0.50, -0.435, -0.37]) L.push(cx([0.055, 0.20, 0.012], [x, 0.235, TOPO - 0.006], '#c69a5b', { g: 'pallet' }));
    return L;
  },
  passo(c, dt) {
    const e = c.e, io = c.robo.io;
    const naPega = passoEntrada(c, dt);
    c.setDI(0, !!naPega);
    c.din.ledE = { on: io.di[0] };
    // troca de pallet: borda de subida em DO4
    if (io.do[4] && !e.antDO4 && e.estado === 'presente') {
      const n = c.pecas.filter(p => p.onde === 'pallet').length;
      const certas = c.pecas.filter(p => p.onde === 'pallet' && this._naGrade(p)).length;
      if (certas === NC * NL * NK && n === certas) { e.completos++; c.produziu(); c.evento('Pallet completo retirado (12 caixas no lugar).'); }
      else { e.incompletos++; c.evento(`Pallet retirado INCOMPLETO ou desalinhado: ${certas} de 12 caixas na posição.`, 'aviso'); }
      e.estado = 'saindo';
    }
    e.antDO4 = io.do[4];
    if (e.estado === 'saindo') {
      const d = dt * 0.35; e.pallet += d;
      for (const p of c.pecas) if (p.onde === 'pallet') p.pose[1] += d;
      if (e.pallet >= 0.55) { c.pecas = c.pecas.filter(p => p.onde !== 'pallet'); e.estado = 'voltando'; }
    } else if (e.estado === 'voltando') {
      e.pallet -= dt * 0.35;
      if (e.pallet <= 0) { e.pallet = 0; e.estado = 'presente'; }
    }
    c.din.pallet = { dp: [0, e.pallet, 0] };
    c.apoios[0].z = e.estado === 'presente' ? TOPO : -5;   // sem pallet não há onde apoiar
    c.setDI(1, e.estado === 'presente');
  },
  _naGrade(p) {
    const col = Math.round((p.pose[0] - CANTO[0]) / PX), lin = Math.round((p.pose[1] - CANTO[1]) / PY), cam = Math.round((p.pose[2] - TOPO - H / 2) / H);
    if (col < 0 || col >= NC || lin < 0 || lin >= NL || cam < 0 || cam >= NK) return false;
    return Math.hypot(p.pose[0] - (CANTO[0] + col * PX), p.pose[1] - (CANTO[1] + lin * PY)) < 0.008;
  },
  aoPousar(c, p, m) { if (m.onde === 'pallet') { c.e.paletizadas++; if (!this._naGrade(p)) c.evento('Caixa fora da grade do pallet (mais de 8 mm de erro).', 'aviso'); } },
  missao(c) {
    const e = c.e, n = c.pecas.filter(p => p.onde === 'pallet').length, ok = c.pecas.filter(p => p.onde === 'pallet' && this._naGrade(p)).length;
    return [
      { t: 'Caixas no pallet atual', v: `${n} / 12` + (ok < n ? ` (${n - ok} desalinhadas)` : ''), ok: n === 12 && ok === 12, ruim: ok < n },
      { t: 'Pallets completos', v: e.completos, meta: 1, ok: e.completos >= 1 },
      { t: 'Pallets retirados incompletos', v: e.incompletos, ok: e.incompletos === 0, ruim: e.incompletos > 0 },
      { t: 'Quedas', v: c.cont.quedas, ok: c.cont.quedas === 0, ruim: c.cont.quedas > 0 },
    ];
  },

  roteiro: {
    objetivo: 'Programar a paletização de 12 caixas (3 colunas × 2 linhas × 2 camadas) usando UM ponto ensinado e posições calculadas dentro de laços — do jeito que se faz na indústria, sem ensinar 12 pontos.',
    celula: 'Esteira de entrada com batente e sensor, pallet sobre roletes com troca automática (o pallet sai e volta vazio).',
    sinais: [
      ['DI0', 'Caixa_na_Posicao', 'Caixa parada no batente, pronta para pegar'],
      ['DI1', 'Pallet_Presente', 'Pallet vazio na posição (0 durante a troca)'],
      ['DO3', 'Esteira', 'Liga o motor da esteira de entrada'],
      ['DO4', 'Trocar_Pallet', 'Pulso: retira o pallet e traz um vazio'],
    ],
    pontos: [
      ['Pega', -420, -340, 100, 'Centro da caixa no batente'],
      ['Aprox_Pega', -420, -340, 240, 'Acima da pega'],
      ['Canto_Pallet', -580, 200, 65, '1ª caixa: coluna 0, linha 0, camada 0'],
      ['Casa', -300, -100, 380, 'Posição de espera'],
    ],
    passos: [
      'Passo da grade: 80 mm em X (colunas), 70 mm em Y (linhas) e 50 mm em Z (camadas).',
      'Ensine o ponto Canto_Pallet dentro de uma pasta suprimida. Todo ponto ensinado vira a variável <nome>_p (pose) no programa.',
      'Monte três Laços aninhados com contadores: camada (2 vezes), linha (2) e coluna (3).',
      'Dentro: ligue a Esteira, espere Caixa_na_Posicao e pegue a caixa (MoverJ, MoverL, garra).',
      'Atribuição: alvo ≔ pose_add(Canto_Pallet_p, p[coluna*0.08, linha*0.07, camada*0.05, 0, 0, 0]).',
      'Atribuição: acima ≔ pose_add(alvo, p[0, 0, 0.10, 0, 0, 0]).',
      'Use pontos do tipo "Variável": MoverJ até acima, MoverL até alvo, abra a garra, MoverL até acima.',
      'Depois dos laços: pulso em Trocar_Pallet, espere "not Pallet_Presente" e depois Pallet_Presente.',
    ],
    desafios: [
      'Solte a caixa 2 mm acima da de baixo e veja a diferença no aviso de "peça solta de altura".',
      'Informe ao CLP a camada atual (output_int_reg[1]) e o número de pallets (output_int_reg[2]).',
      'Troque para 3 camadas alterando só um número (confira o alcance e a altura de aproximação).',
      'Faça a segunda camada girada/defasada (amarração), usando um Se dentro do laço.',
    ],
    clp: [
      'O CLP pode liberar cada caixa (CLP_Libera_Ciclo) e pedir a troca do pallet por um registrador.',
      'Ou coloque o CLP para comandar a esteira: ligue um sinal do CLP no lugar da DO3 no programa do robô.',
    ],
  },

  solucao(c, Hh) {
    const { P, wp, wpVar, mJ, mL, def, esp, com, atr, laco, pasta } = Hh;
    const casa = P(-0.30, -0.10, 0.38), ap = P(PEGA_ENTRADA[0], PEGA_ENTRADA[1], 0.24), pg = P(PEGA_ENTRADA[0], PEGA_ENTRADA[1], 0.102);
    const canto = P(CANTO[0], CANTO[1], TOPO + H / 2 + 0.002);
    return {
      loopSempre: true, variaveisIniciais: [{ nome: 'total', expr: '0' }],
      filhos: [
        com('Paletização 3 x 2 x 2 com um ponto ensinado (Canto_Pallet) e posições calculadas.'),
        pasta('Pontos de referência (suprimida)', [mJ([wp('Canto_Pallet', canto)])], true),
        def('do0', 'True'), def('tdo0', 'False'), def('do3', 'True'),
        mJ([wp('Casa', casa)], 60, 80),
        esp('Pallet_Presente'),
        laco(NK, 'camada', [laco(NL, 'linha', [laco(NC, 'coluna', [
          esp('Caixa_na_Posicao and CLP_Libera_Ciclo'),
          mJ([wp('Aprox_Pega', ap)]), mL([wp('Pega', pg)]),
          def('tdo0', 'True'), esp(0.3),
          mL([wp('Sobe_Pega', ap)]),
          atr('alvo', 'pose_add(Canto_Pallet_p, p[coluna*0.08, linha*0.07, camada*0.05, 0, 0, 0])'),
          atr('acima', 'pose_add(alvo, p[0, 0, 0.10, 0, 0, 0])'),
          mJ([wpVar('Acima_Alvo', 'acima')]), mL([wpVar('Alvo', 'alvo')], 200),
          def('tdo0', 'False'), esp(0.3),
          mL([wpVar('Sobe_Alvo', 'acima')]),
          atr('total', 'total + 1'), def('iout0', 'total'),
        ])])]),
        mJ([wp('Casa_2', casa)]),
        def('do4', 'True', 0.5),
        esp('not Pallet_Presente'), esp('Pallet_Presente'),
        def('bout0', 'True', 0.5),
      ],
    };
  },
};
