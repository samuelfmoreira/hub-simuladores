'use strict';
// Planta piloto de controle PID — os instrumentos que nasceram nesta planta, agora como equipamentos de verdade.
// Cada um tem os elementos de ajuste do aparelho real; o que vem de documento do fabricante e o que é valor de exemplo está em docs/fontes.md.
//   FIT-01  Endress+Hauser Proline Promag W 10 (HART), DN25   parâmetros da "Description of Device Parameters" GP01157D; fábrica DN25: fim de escala 75 dm³/min e corte 1 dm³/min
//   LSH-01  VEGASWING 61 com relé (SWE60R)                    chave de modo A/B e chave de sensibilidade (≥ 0,7 ou ≥ 0,5 g/cm³); lâmpada verde/vermelha
//   LSL-01  VEGASWING 61 com relé (SWE60R)
//   FSL-01  ifm SI5000 (monitor de fluxo calorimétrico)       barra de 10 LEDs, ponto de comutação (fábrica: LED 7), ajuste de vazão alta e baixa, faixa de fábrica 5 a 100 cm/s
//   TSHH-01 Danfoss KP 81 (termostato de bulbo e capilar)     80 a 150 °C, rearme manual na máxima, diferencial fixo
//   TY-01   Eurotherm EPack (controlador de potência a tiristor)  tipo de entrada analógica e modo de disparo
// Cada objeto: cfg (o que o técnico ajusta), FAB (como sai da caixa), PRONTO (projeto desta planta), passo(), descricao() (para a tela) e por(campo, valor) / agir(acao).
const lim = (v, a, b) => Math.max(a, Math.min(b, v));
const AREA_1POL = 5.07;                                              // cm² · seção interna do tubo de 1" (26,6 mm · Schedule 40)
const cmPorS = (lMin) => lMin * 1000 / 60 / AREA_1POL;               // L/min → cm/s na linha de 1"

class Base {
  constructor(tag, modelo, desc, FAB, PRONTO, salvo) { Object.assign(this, { tag, modelo, desc, FAB, PRONTO }); this.cfg = { ...PRONTO, ...(salvo || {}) }; }
  fabrica() { this.cfg = { ...this.FAB }; } pronto() { this.cfg = { ...this.PRONTO }; }
  exportar() { return { ...this.cfg }; }
}

// ---------------------------------------------------------------------------- FIT-01 · Promag W 10
const FAIXAS_I = { '4...20 mA NE': [3.8, 20.5], '4...20 mA US': [3.9, 20.8], '4...20 mA': [4, 20.5] };
class Promag10 extends Base {
  constructor(salvo) { super('FIT-01', 'Proline Promag W 10 · DN25 · HART', 'Vazão de recalque (medidor eletromagnético)',
    { urv: 75, lrv: 0, amortVazao: 0, amortSaida: 1, corte: 1, corteDesl: 50, epd: 'Off', faixa: '4...20 mA NE', falha: 'Max.', sentido: 'Forward flow', fixa: '' },
    { urv: 25, lrv: 0, amortVazao: 0.5, amortSaida: 0, corte: 0.3, corteDesl: 50, epd: 'Off', faixa: '4...20 mA NE', falha: 'Max.', sentido: 'Forward flow', fixa: '' }, salvo);
    this.q = 0; this.qs = 0; this.cortado = true; this.mA = 4; }
  passo(dt, qReal, ruido) {
    const c = this.cfg; let v = (c.sentido === 'Reverse flow' ? -1 : 1) * qReal + ruido;
    this.q += (v - this.q) * dt / (Math.max(0.05, c.amortVazao) + dt);
    if (c.corte > 0) { if (Math.abs(this.q) < c.corte) this.cortado = true; else if (Math.abs(this.q) > c.corte * (1 + c.corteDesl / 100)) this.cortado = false; } else this.cortado = false;
    const med = this.cortado ? 0 : this.q;
    this.qs += (med - this.qs) * dt / (Math.max(0, c.amortSaida) + dt);
    const [a, b] = FAIXAS_I[c.faixa] || FAIXAS_I['4...20 mA NE'];
    if (this.sem) { this.mA = 0; return; }
    this.mA = c.fixa !== '' && c.fixa != null ? lim(Number(c.fixa), 3.59, 22.5) : lim(4 + 16 * (this.qs - c.lrv) / Math.max(0.01, c.urv - c.lrv), a, b);
  }
  por(k, v) { const c = this.cfg, n = Number(v);
    if (k === 'urv') { if (!(n >= 9 && n <= 300)) return 'Para DN25 o fim de escala vai de 9 a 300 dm³/min.'; if (n - c.lrv < 1) return 'Faixa muito pequena.'; c.urv = n; return null; }
    if (k === 'lrv') { if (!(n >= 0 && n < c.urv - 1)) return 'O início da faixa tem de ficar abaixo do fim.'; c.lrv = n; return null; }
    if (k === 'amortVazao' || k === 'amortSaida') { if (!(n >= 0 && n <= 999.9)) return 'Use de 0 a 999,9 s.'; c[k] = n; return null; }
    if (k === 'corte') { if (!(n >= 0 && n <= 50)) return 'Valor inválido.'; c.corte = n; return null; }
    if (k === 'corteDesl') { if (!(n >= 0 && n <= 100)) return 'Use de 0 a 100 %.'; c.corteDesl = n; return null; }
    if (k === 'epd') { if (!['Off', 'On'].includes(v)) return 'Opção inválida.'; c.epd = v; return null; }
    if (k === 'faixa') { if (!FAIXAS_I[v]) return 'Opção inválida.'; c.faixa = v; return null; }
    if (k === 'falha') { if (!['Min.', 'Max.'].includes(v)) return 'Opção inválida.'; c.falha = v; return null; }
    if (k === 'sentido') { if (!['Forward flow', 'Reverse flow'].includes(v)) return 'Opção inválida.'; c.sentido = v; return null; }
    if (k === 'fixa') { if (v === '' || v == null) { c.fixa = ''; return null; } if (!(n >= 3.59 && n <= 22.5)) return 'Use de 3,59 a 22,5 mA.'; c.fixa = n; return null; }
    return 'Parâmetro desconhecido.'; }
  pend() { const c = this.cfg, P = [];
    if (Math.abs(c.urv - 25) > 0.3 || Math.abs(c.lrv) > 0.1) P.push('Upper range value output: 25 dm³/min (20 mA). De fábrica o DN25 vem com 75 dm³/min.');
    if (c.corte > 0.6) P.push('On value low flow cutoff: de fábrica é 1 dm³/min; nesta planta, que trabalha com vazões baixas, use 0,3 dm³/min.');
    if (c.sentido !== 'Forward flow') P.push('Installation direction: Forward flow (a seta do medidor aponta no sentido do fluxo).');
    if (c.fixa !== '') P.push('Fixed current ligada: a saída está presa. Apague o valor.');
    if (c.amortVazao + c.amortSaida > 3) P.push('Amortecimento alto demais para a malha de vazão (some no máximo 3 s).');
    return P; }
  descricao() { const c = this.cfg; return { tag: this.tag, modelo: this.modelo, desc: this.desc,
    texto: 'Medidor eletromagnético entre flanges na linha de 1". A configuração é a do menu do transmissor (nomes em inglês, como no aparelho). Vazão em dm³/min, que é o mesmo que L/min.',
    campos: [['urv', 'Upper range value output (20 mA)', 'num', c.urv, 'dm³/min'], ['lrv', 'Lower range value output (4 mA)', 'num', c.lrv, 'dm³/min'], ['amortVazao', 'Flow damping', 'num', c.amortVazao, 's'], ['amortSaida', 'Damping current output', 'num', c.amortSaida, 's'],
      ['corte', 'On value low flow cutoff', 'num', c.corte, 'dm³/min'], ['corteDesl', 'Off value low flow cutoff', 'num', c.corteDesl, '%'], ['sentido', 'Installation direction', ['Forward flow', 'Reverse flow'], c.sentido], ['faixa', 'Current range output', Object.keys(FAIXAS_I), c.faixa],
      ['falha', 'Failure behavior current output', ['Min.', 'Max.'], c.falha], ['epd', 'Empty pipe detection', ['Off', 'On'], c.epd], ['fixa', 'Fixed current (teste de malha)', 'num', c.fixa, 'mA']],
    v: { q: this.cortado ? 0 : this.q, mA: this.mA, ok: !this.pend().length },
    leit: [['Vazão medida', (this.cortado ? '0,00 (corte de vazão baixa)' : this.q.toFixed(2).replace('.', ',')) + ' dm³/min'], ['Saída', this.mA.toFixed(2).replace('.', ',') + ' mA']] }; }
}

// ---------------------------------------------------------------------------- LSH-01 / LSL-01 · VEGASWING 61 com relé
class Vegaswing61 extends Base {
  constructor(tag, desc, altura, modoProjeto, salvo) { super(tag, 'VEGASWING 61 · relé (DPDT)', desc, { modo: 'A', sens: '0,7' }, { modo: modoProjeto, sens: '0,7' }, salvo); this.altura = altura; this.modoProjeto = modoProjeto; this.coberto = false; this.rele = false; this.t = 0; }
  passo(dt, nivelCm) { const hist = 0.1; if (nivelCm >= this.altura + hist) this.coberto = true; else if (nivelCm <= this.altura - hist) this.coberto = false; if (this.sem) { this.rele = false; this.t = 0; return; }      // histerese de cerca de 2 mm (manual) · sem alimentação o relé cai
    const quer = this.cfg.modo === 'A' ? !this.coberto : this.coberto; if (quer !== this.rele) { this.t += dt; if (this.t >= 0.5) { this.rele = quer; this.t = 0; } } else this.t = 0; }   // atraso de comutação de 0,5 s
  por(k, v) { if (k === 'modo') { if (!['A', 'B'].includes(v)) return 'A chave de modo só tem A e B.'; this.cfg.modo = v; return null; } if (k === 'sens') { if (!['0,7', '0,5'].includes(v)) return 'Opção inválida.'; this.cfg.sens = v; return null; } return 'Elemento de ajuste desconhecido.'; }
  pend() { return this.cfg.modo === this.modoProjeto ? [] : [this.modoProjeto === 'A' ? 'Chave de modo em A (detecção de máximo, proteção contra transbordo): com o garfo coberto o relé desenergiza.' : 'Chave de modo em B (detecção de mínimo, proteção contra funcionamento a seco): com o garfo descoberto o relé desenergiza.']; }
  descricao() { const c = this.cfg; return { tag: this.tag, modelo: this.modelo, desc: this.desc,
    texto: `Chave de nível de garfo vibratório, montada de lado na parede do TQ-02, a ${this.altura} cm do fundo. Os ajustes são duas chaves DIL no módulo eletrônico. Segurança: o relé tem de DESENERGIZAR na condição perigosa (e também quando falta alimentação).`,
    campos: [['modo', 'Chave de modo', [['A', 'A · máximo (transbordo)'], ['B', 'B · mínimo (funcionamento a seco)']], c.modo], ['sens', 'Chave de sensibilidade', [['0,7', '≥ 0,7 g/cm³ (de fábrica)'], ['0,5', '≥ 0,5 g/cm³']], c.sens]],
    v: { rele: this.rele, sem: !!this.sem, modo: c.modo, sens: c.sens }, leds: [[this.sem ? 'apagado' : this.rele ? 'verde' : 'vermelho', this.sem ? 'sem alimentação' : this.rele ? 'relé energizado' : 'relé desenergizado']],
    leit: [['Garfo', this.coberto ? 'coberto pela água' : 'descoberto'], ['Lâmpada de controle', this.rele ? 'verde (relé energizado)' : 'vermelha (relé desenergizado)']] }; }
}

// ---------------------------------------------------------------------------- FSL-01 · ifm SI5000
class SI5000 extends Base {
  constructor(salvo) { super('FSL-01', 'ifm SI5000 · monitor de fluxo', 'Vazão mínima pelo aquecedor', { vHi: 100, vLo: 5, sp: 7, saida: 'NO', travado: false, alta: false }, { vHi: 26, vLo: 5, sp: 1, saida: 'NO', travado: false, alta: true }, salvo); this.v = 0; this.nivel = 0; this.fechado = false; }
  passo(dt, qLMin) { const c = this.cfg; this.vReal = cmPorS(qLMin); this.v += (this.vReal - this.v) * dt / (3 + dt);                          // princípio calorimétrico: resposta de alguns segundos
    this.nivel = lim(9 * (this.v - c.vLo) / Math.max(1, c.vHi - c.vLo), -1, 10);
    const tem = this.tem ? this.nivel >= c.sp - 0.35 : this.nivel >= c.sp; this.tem = tem; this.fechado = this.sem ? false : c.saida === 'NO' ? tem : !tem; }
  /** velocidade (cm/s) em que a saída comuta com o ajuste atual */
  vComuta() { const c = this.cfg; return c.vLo + c.sp / 9 * (c.vHi - c.vLo); }
  por(k, v) { const c = this.cfg; if (k === 'saida') { if (!['NO', 'NC'].includes(v)) return 'Opção inválida.'; if (c.travado) return 'Aparelho travado: destrave antes.'; c.saida = v; return null; } return 'Ajuste desconhecido.'; }
  agir(a) { const c = this.cfg;
    if (a === 'trava') { c.travado = !c.travado; return null; }
    if (c.travado) return 'Aparelho travado (os dois botões por 10 s destravam).';
    if (a === 'spMais') { c.sp = lim(c.sp + 1, 0, 9); return null; } if (a === 'spMenos') { c.sp = lim(c.sp - 1, 0, 9); return null; }
    if (a === 'alta') { if (this.v < c.vLo + 3) return 'Sem vazão normal na linha: ligue a bomba e deixe a vazão de trabalho passar pelo aquecedor antes do ajuste.'; const vS = this.vComuta(); c.vHi = Math.round(this.v * 10) / 10; c.alta = true; c.sp = lim(Math.round(9 * (vS - c.vLo) / (c.vHi - c.vLo)), 0, 7); return null; }   // o ponto de comutação sobe na proporção, no máximo até o LED 7
    if (a === 'baixa') { if (!c.alta) return 'Sequência errada: primeiro o ajuste de vazão alta, depois o de vazão baixa.'; if (this.v > c.vHi * 0.6) return 'O ajuste de vazão baixa é feito com a vazão mínima (ou parada), não com a vazão de trabalho.'; c.vLo = Math.max(0, Math.round(this.v * 10) / 10); return null; }
    if (a === 'reset') { this.fabrica(); return null; }
    return 'Ação desconhecida.'; }
  pend() { const vS = this.vComuta(), qS = vS * AREA_1POL * 60 / 1000, P = [];
    if (this.cfg.saida !== 'NO') P.push('Saída normalmente aberta (NO): o contato fecha quando HÁ vazão. Assim, fio partido também corta o aquecedor.');
    if (qS > 4.5) P.push(`O ponto de comutação está alto demais (cerca de ${qS.toFixed(1).replace('.', ',')} L/min): faça o ajuste de vazão alta com a vazão de trabalho e deixe a comutação entre 1,5 e 4 L/min.`);
    if (qS < 1.5) P.push('O ponto de comutação está baixo demais: o aquecedor precisa de pelo menos 1,5 L/min.');
    return P; }
  descricao() { const c = this.cfg, n = Math.round(lim(this.nivel, -1, 10)), leds = [];
    for (let i = 0; i <= 9; i++) leds.push([this.sem ? 'apagado' : i === c.sp ? (this.fechado === (c.saida === 'NO') ? 'laranja' : 'vermelho') : i <= n ? 'verde' : 'apagado', String(i)]);
    return { tag: this.tag, modelo: this.modelo, desc: this.desc,
      texto: 'Monitor de fluxo calorimétrico na saída do TQ-02, antes do aquecedor. No aparelho só existem a barra de 10 LEDs e dois botões. Os LEDs verdes mostram a vazão; o LED do ponto de comutação fica laranja (saída fechada) ou vermelho (saída aberta).',
      barra: leds, campos: [['saida', 'Saída', [['NO', 'normalmente aberta (fecha com vazão)'], ['NC', 'normalmente fechada']], c.saida]],
      acoes: [['spMenos', '◀ ponto de comutação'], ['spMais', 'ponto de comutação ▶'], ['alta', 'Ajuste de vazão alta (▶ por 5 s)'], ['baixa', 'Ajuste de vazão baixa (◀ por 5 s)'], ['reset', 'Ajuste de fábrica'], ['trava', c.travado ? 'Destravar' : 'Travar']],
      leit: [['Velocidade na linha', (this.v).toFixed(1).replace('.', ',') + ' cm/s'], ['Faixa mostrada nos LEDs', `${String(c.vLo).replace('.', ',')} a ${String(c.vHi).replace('.', ',')} cm/s`], ['Comuta em cerca de', (this.vComuta() * AREA_1POL * 60 / 1000).toFixed(1).replace('.', ',') + ' L/min'], ['Saída', this.fechado ? 'fechada' : 'aberta']] }; }
}

// ---------------------------------------------------------------------------- TSHH-01 · Danfoss KP 81
class KP81 extends Base {
  constructor(salvo) { super('TSHH-01', 'Danfoss KP 81 · rearme na máxima (060L115566)', 'Segurança contra superaquecimento do aquecedor', { ajuste: 150 }, { ajuste: 85 }, salvo); this.atuado = false; this.DIF = 8; this.tBulbo = 25; }
  passo(dt, tAgua) { this.tBulbo += (tAgua - this.tBulbo) * dt / (4 + dt); if (!this.atuado && this.tBulbo >= this.cfg.ajuste) this.atuado = true; return this.atuado; }
  por(k, v) { const n = Number(v); if (k !== 'ajuste') return 'Ajuste desconhecido.'; if (!(n >= 80 && n <= 150)) return 'A escala do KP 81 vai de 80 a 150 °C.'; this.cfg.ajuste = Math.round(n); return null; }
  agir(a) { if (a !== 'rearme') return 'Ação desconhecida.'; if (!this.atuado) return 'O termostato não está atuado.'; if (this.tBulbo > this.cfg.ajuste - this.DIF) return `Ainda quente: o botão só rearma depois que o bulbo esfria ${this.DIF} °C abaixo do ajuste (${this.cfg.ajuste - this.DIF} °C). Agora: ${this.tBulbo.toFixed(0)} °C.`; this.atuado = false; return null; }
  pend() { return Math.abs(this.cfg.ajuste - 85) <= 1 ? [] : ['Ajuste da escala: 85 °C. Acima disso a água pode ferver dentro do aquecedor antes de o termostato abrir.']; }
  descricao() { return { tag: this.tag, modelo: this.modelo, desc: this.desc,
    texto: 'Termostato de bulbo e capilar, com o bulbo num poço do corpo do aquecedor. Não depende de CLP nem de transmissor: o contato dele está em série com a bobina do contator K2. Depois de atuar, só volta pelo botão de rearme.',
    v: { ajuste: this.cfg.ajuste, atuado: this.atuado }, campos: [['ajuste', 'Ajuste da escala', 'num', this.cfg.ajuste, '°C (80 a 150)']], acoes: [['rearme', 'Botão de rearme']], leds: [[this.atuado ? 'vermelho' : 'verde', this.atuado ? 'atuado: contato aberto' : 'contato fechado']],
    leit: [['Temperatura no bulbo', this.tBulbo.toFixed(1).replace('.', ',') + ' °C'], ['Diferencial (fixo)', this.DIF + ' °C'], ['Estado', this.atuado ? 'ATUADO: aquecedor desligado' : 'normal']] }; }
}

// ---------------------------------------------------------------------------- TY-01 · Eurotherm EPack
const ENTRADAS = ['4-20 mA', '0-20 mA', '0-10 V', '2-10 V', '0-5 V', '1-5 V'], MODOS = ['Burst variável (16 ciclos)', 'Período fixo (2 s)', 'Lógico (liga/desliga)'];
class EPack extends Base {
  constructor(salvo) { super('TY-01', 'Eurotherm EPack · controlador de potência', 'Potência das resistências do aquecedor (12 kW)', { entrada: '0-10 V', modo: MODOS[0], controle: 'V²' }, { entrada: '4-20 mA', modo: MODOS[0], controle: 'V²' }, salvo); this.pot = 0; this.liga = false; this.ui = { tela: 'resumo', pag: 0, item: 0, ed: null }; }
  fabrica() { super.fabrica(); this.ui = { tela: 'quick', pag: 0, item: 0, ed: null }; }                                       // aparelho novo: ao energizar, abre no QuickCode
  pronto() { super.pronto(); this.ui = { tela: 'resumo', pag: 0, item: 0, ed: null }; }
  /** Itens do QuickCode que esta planta usa (o aparelho tem mais: idioma dos menus, limite de corrente, rede...). [nome, valores, lê, grava] */
  itens() { const c = this.cfg, ent = ENTRADAS.map((e) => [e.replace(/ mA$/, 'mA').replace(/ V$/, 'V'), e]); return [
    ['V Nominal', [['400V', 1]], () => 1, () => {}], ['I Nominal', [['32A', 1]], () => 1, () => {}],
    ['Firing Mode', [['Burst Var', MODOS[0]], ['Burst Fix', MODOS[1]], ['Logic', MODOS[2]]], () => c.modo, (v) => { c.modo = v; }], ['Control', [['V2', 'V²'], ['I2', 'I²'], ['Power', 'Potência']], () => c.controle, (v) => { c.controle = v; }],
    ['AnaIn Fct', [['SP', 1]], () => 1, () => {}], ['AnaIn Type', ent, () => c.entrada, (v) => { c.entrada = v; }], ['Finish', [['No', 0], ['Yes', 1]], () => 0, () => {}]]; }
  /** As quatro teclas: Return, Scroll Down, Scroll Up e Enter. */
  agir(a) { const u = this.ui, k = String(a).slice(2); if (!['ret', 'baixo', 'cima', 'ent'].includes(k) || !String(a).startsWith('t:')) return 'Tecla desconhecida.'; if (this.sem) return 'O EPack está sem a alimentação auxiliar de 24 Vcc.';
    if (u.tela === 'resumo') { if (k === 'ent') { u.tela = 'quick'; u.item = 0; u.ed = null; } else if (k === 'ret') u.pag = (u.pag + 1) % 2; return null; }
    const L = this.itens(), [nome, op, le, grava] = L[u.item], i0 = op.findIndex((o) => o[1] === le());
    if (k === 'cima' || k === 'baixo') { if (op.length > 1) u.ed = ((u.ed == null ? i0 : u.ed) + (k === 'cima' ? 1 : op.length - 1)) % op.length; return null; }
    if (k === 'ret') { if (u.ed != null) u.ed = null; else if (u.item > 0) u.item--; else u.tela = 'resumo'; return null; }                                  // Return: cancela a edição ou volta
    const v = op[u.ed == null ? i0 : u.ed][1]; u.ed = null; if (nome === 'Finish') { if (v) { u.tela = 'resumo'; u.pag = 0; } else u.item = 0; return null; } grava(v); u.item++; return null; }   // Enter: confirma e passa ao próximo
  display() { const u = this.ui; if (this.sem) return { off: true }; if (u.tela === 'resumo') return { tit: 'EPack 1PH', a: ['OP', Math.round((this.demanda || 0) * 100) + ' %'], b: u.pag ? ['Ana_In', (this.mA ?? 4).toFixed(2) + ' mA'] : ['Main PV', Math.round((this.demanda || 0) * 100) + ' %'], pe: 'V3.01' };
    const [nome, op, le] = this.itens()[u.item]; return { tit: 'QuickCode', conf: true, a: [nome, ''], valor: op[u.ed == null ? Math.max(0, op.findIndex((o) => o[1] === le())) : u.ed][0], ed: u.ed != null }; }
  /** @param u saída do controlador, 0 a 100 % (chega como 4 a 20 mA) · devolve a fração de potência entregue, 0 a 1 */
  passo(dt, u) { const c = this.cfg, mA = 4 + 0.16 * lim(u, 0, 100); let d;
    if (c.entrada === '4-20 mA') d = (mA - 4) / 16; else if (c.entrada === '0-20 mA') d = mA / 20; else d = 0;                          // entrada em tensão (140 kΩ) não aceita o laço de corrente: lê quase zero
    d = this.sem ? 0 : lim(d, 0, 1); if (c.modo === MODOS[2]) { if (d > 0.52) this.liga = true; else if (d < 0.48) this.liga = false; d = this.liga ? 1 : 0; }
    this.demanda = d; this.pot = d; this.mA = mA; return d; }
  por(k, v) { if (k === 'entrada') { if (!ENTRADAS.includes(v)) return 'Opção inválida.'; this.cfg.entrada = v; return null; } if (k === 'modo') { if (!MODOS.includes(v)) return 'Opção inválida.'; this.cfg.modo = v; return null; } if (k === 'controle') { if (!['V²', 'I²', 'Potência'].includes(v)) return 'Opção inválida.'; this.cfg.controle = v; return null; } return 'Parâmetro desconhecido.'; }
  pend() { const P = []; if (this.cfg.entrada !== '4-20 mA') P.push('Entrada analógica: 4-20 mA, igual à saída do controlador. Em 0-20 mA sobram 20 % de potência com o controlador em zero; em tensão o aquecedor não responde.'); if (this.cfg.modo === MODOS[2]) P.push('Modo de disparo: burst (trem de ciclos). No modo lógico o aquecedor só liga e desliga, e a malha de temperatura fica oscilando.'); return P; }
  descricao() { const c = this.cfg; return { tag: this.tag, modelo: this.modelo, desc: this.desc,
    texto: 'Controlador de potência a tiristor no painel, entre o contator K2 e as resistências. Recebe os 4 a 20 mA do TIC-01 e entrega a potência em trens de ciclos inteiros (burst), sem cortar a senoide.',
    v: { dem: this.demanda || 0, tela: this.display() }, campos: [['entrada', 'Tipo da entrada analógica', ENTRADAS, c.entrada], ['modo', 'Modo de disparo', MODOS, c.modo], ['controle', 'Modo de controle', ['V²', 'I²', 'Potência'], c.controle]],
    leit: [['Sinal recebido', (this.mA ?? 4).toFixed(2).replace('.', ',') + ' mA'], ['Potência pedida às resistências', Math.round((this.demanda || 0) * 100) + ' %']] }; }
}

function criarCampo(salvo = {}) {
  return { FIT: new Promag10(salvo.FIT), LSH: new Vegaswing61('LSH-01', 'Nível alto do TQ-02', 70, 'A', salvo.LSH), LSL: new Vegaswing61('LSL-01', 'Nível baixo do TQ-02', 8, 'B', salvo.LSL), FSL: new SI5000(salvo.FSL), TSHH: new KP81(salvo.TSHH), TY: new EPack(salvo.TY) };
}
module.exports = { criarCampo, cmPorS, AREA_1POL };
