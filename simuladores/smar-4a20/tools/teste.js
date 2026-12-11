/**
 * TESTES DO NÚCLEO — só Node, sem rede e sem navegador:  node tools/teste.js
 * Confere os números de catálogo/NE43, a física, o ajuste local, a lógica de referência e o determinismo.
 */
'use strict';
const { Planta, DP_MAX, QIN_MAX, densidade } = require('../src/planta');
const { criarInstrumentos } = require('../src/instrumentos');
const { ClpLogica, sinalEmFalha } = require('../src/clp-logica');
const { maParaRegistro, registroParaMa } = require('../src/formatos');

let n = 0, falhas = 0;
function confere(nome, cond, detalhe = '') { n++; if (!cond) { falhas++; console.log(`  FALHOU: ${nome} ${detalhe}`); } }
const perto = (a, b, tol) => Math.abs(a - b) <= tol;
/** avança um instrumento por t segundos com entrada constante */
function rodar(i, x, t, dt = 0.05) { for (let k = 0; k < t / dt; k++) i.step(dt, x, dt); return i; }
const novo = () => { const i = criarInstrumentos(); for (const x of Object.values(i)) if (x.ruido !== undefined) x.ruido = 0; return i; };

// ---------------------------------------------------------------- física
{
  const p = new Planta(); p.h = 1.0; p.T = 25;
  confere('densidade da água a 25 °C ≈ 997 kg/m³', perto(densidade(25), 997.05, 0.3), densidade(25));
  confere('coluna de 1 m a 25 °C ≈ 997 mmH2O', perto(p.pressaoFundo, 997, 0.5), p.pressaoFundo);
  p.step(0.1, { x104: 1, x105: 0, bomba: false, agitador: false });
  confere('vazão máxima = 20 m³/h com a rede a 4 bar', perto(p.qin, QIN_MAX, 1e-6));
  confere('ΔP na placa = 2500 mmH2O na vazão máxima', perto(p.dp, DP_MAX, 1e-6));
  p.step(0.1, { x104: 0.5, x105: 0, bomba: false, agitador: false });
  confere('ΔP ∝ Q²: metade da vazão → 1/4 do ΔP', perto(p.dp, DP_MAX / 4, 1e-6), p.dp);
  const q = new Planta(); q.h = 1.0; const h0 = q.h;
  for (let k = 0; k < 600; k++) q.step(0.1, { x104: 1, x105: 0, bomba: false, agitador: false });     // 60 s a 20 m³/h
  confere('balanço de massa: 60 s a 20 m³/h sobem 0,424 m (Ø 1,0 m)', perto(q.h - h0, 20 / 60 / (Math.PI * 0.25), 0.002), q.h - h0);
  const t = new Planta(); t.h = 2.0; t.T = 25; t.tAmb = 25;
  for (let k = 0; k < 600; k++) t.step(0.1, { x104: 0, x105: 1, bomba: false, agitador: true });        // 60 s a 600 kW
  const esperado = 600 * 60 / (densidade(25) * Math.PI * 0.25 * 2.0 * 4.186);
  confere('balanço de energia: 600 kW por 60 s em 2 m de água', perto(t.T - 25, esperado, 0.25), `${(t.T - 25).toFixed(2)} vs ${esperado.toFixed(2)}`);
  t.h = 0.05; t.step(0.1, { x104: 0, x105: 1, bomba: false, agitador: true });
  confere('serpentina descoberta não transfere calor', t.kw === 0);
  const b = new Planta(); b.h = 0.02; b.step(0.1, { x104: 0, x105: 0, bomba: true, agitador: false });
  confere('bomba não bombeia com o tanque vazio', b.qout === 0);
}

// ---------------------------------------------------------------- LD301
{
  const i = novo(), L = i['LIT-101'], F = i['FIT-102'];
  rodar(L, 1250, 30);
  confere('LD301 linear: 50 % da faixa → 12,00 mA', perto(L.mA, 12, 0.01), L.mA);
  rodar(F, 625, 30);
  confere('LD301 SQR: 25 % do ΔP → 50 % → 12,00 mA', perto(F.mA, 12, 0.01), F.mA);
  rodar(F, 2500 * 0.0009, 30);
  confere('LD301 SQR: corte de baixa vazão (abaixo de 6 % a saída zera)', perto(F.mA, 4, 0.001), F.mA);
  rodar(L, 4000, 30);
  confere('NE43: saturação superior em 20,5 mA', perto(L.mA, 20.5, 1e-9) && L.sat);
  rodar(L, -500, 30);
  confere('NE43: saturação inferior em 3,8 mA', perto(L.mA, 3.8, 1e-9));
  L.falha = 'sensor'; rodar(L, 1250, 1);
  confere('NE43: falha do sensor em 3,6 mA (alarme baixo)', perto(L.mA, 3.6, 1e-9) && sinalEmFalha(L.mA));
  L.falhaAlta = true; rodar(L, 1250, 1);
  confere('NE43: falha do sensor em 21,0 mA (alarme alto)', perto(L.mA, 21, 1e-9) && sinalEmFalha(L.mA));
  L.falha = 'fio'; rodar(L, 1250, 1);
  confere('fio rompido: 0 mA e display apagado', L.mA === 0 && L.tela().apagado);
  L.falha = null; L.falhaAlta = false; L.simul = 8; rodar(L, 1250, 1);
  confere('SIMUL: corrente fixa de 8 mA', L.mA === 8 && L.tela().fix);
  L.simul = null;
  const D = novo()['LIT-101']; D.damp = 5; rodar(D, 0, 60); rodar(D, 2500, 5.1);
  confere('amortecimento: 63 % do degrau em DAMP + 0,1 s', perto(D.pct, 63.2, 1.0), D.pct);
  confere('faixa: span menor que o mínimo é recusado', L.setUrv(L.lrv + 50) === 'SPAN');
  confere('faixa: URV acima do limite do sensor é recusado', L.setUrv(6000) === 'LIMIT');
  const Z = novo()['LIT-101']; Z.falha = 'deriva'; rodar(Z, 0, 30); const erro = Z.pv;
  Z.ztrim(); rodar(Z, 0, 30);
  confere('deriva de zero (+1,2 % do URL) some depois do ZTRIM', perto(erro, 5099 * 0.012, 1) && perto(Z.pv, 0, 0.5), `${erro.toFixed(1)} → ${Z.pv.toFixed(2)}`);
}

// ---------------------------------------------------------------- TT301
{
  const T = novo()['TIT-103'];
  rodar(T, 50, 30);
  confere('TT301 0…100 °C: 50 °C → 12,00 mA', perto(T.mA, 12, 0.01), T.mA);
  T.fios = 2; rodar(T, 50, 30);
  confere('Pt100 a 2 fios: a resistência do cabo soma ≈ 3,1 °C', perto(T.pv, 53.1, 0.05), T.pv);
  T.fios = 3; T.falha = 'sensor'; rodar(T, 50, 1);
  confere('burnout alto: 21,0 mA com o Pt100 aberto', perto(T.mA, 21, 1e-9));
  T.falhaAlta = false; rodar(T, 50, 1);
  confere('burnout baixo: 3,6 mA', perto(T.mA, 3.6, 1e-9));
  T.falha = null;
  confere('span mínimo de 10 °C', T.setUrv(T.lrv + 5) === 'SPAN');
}

// ---------------------------------------------------------------- FY301
{
  const Y = novo()['FY-104'];
  rodar(Y, 12, 20);
  confere('FY301: 12 mA → 50 % de abertura', perto(Y.pos, 50, 0.3) && perto(Y.fb, 12, 0.05), Y.pos);
  rodar(Y, 3.7, 20);
  confere('FY301: abaixo de 3,8 mA desliga e a válvula ar-abre FECHA', !Y.ligado && perto(Y.pos, 0, 0.3) && Y.tela().apagado);
  Y.arAbre = false; rodar(Y, 0, 20);
  confere('FY301: válvula ar-fecha ABRE na falta de sinal', perto(Y.pos, 100, 0.3));
  Y.arAbre = true; Y.char = 'EP50'; rodar(Y, 12, 20);
  confere('caracterização EP50: 50 % do sinal → 12,4 % de abertura', perto(Y.pos, (Math.sqrt(50) - 1) / 49 * 100, 0.3), Y.pos);
  Y.char = 'Lin'; Y.falha = 'ar'; rodar(Y, 20, 20);
  confere('falta de ar: vai para a posição de falha mesmo com 20 mA', perto(Y.pos, 0, 0.3));
  Y.falha = 'emperrada'; rodar(Y, 20, 20);
  confere('haste emperrada: a posição não acompanha (desvio alto)', perto(Y.pos, 0, 0.3) && Y.desvio > 90);
  const N = novo()['FY-105']; N.fabrica(); rodar(N, 20, 20);
  confere('sem auto setup o curso não chega a 100 %', perto(N.pos, 86, 0.5), N.pos);
  N.configurar('setup', 1); rodar(N, 20, 30);
  confere('auto setup conclui (~24 s) e calibra o curso', N.setupFeito && perto(N.pos, 100, 0.5), N.pos);
  const R = novo()['FY-104']; R.time = 10; rodar(R, 4, 5); rodar(R, 20, 5);
  confere('TIME = 10 s: em 5 s o setpoint andou 50 %', perto(R.sp, 50, 1), R.sp);
}

// ---------------------------------------------------------------- ajuste local (chave magnética)
{
  const F = novo()['FIT-102']; rodar(F, 1000, 5);
  F.colocarChave('Z');
  confere('chave em Z entra na árvore em SIMUL', F.tela().alfa === 'SIMUL');
  rodar(F, 1000, 1.5);
  confere('com a chave parada em Z as opções passam sozinhas (CONF)', F.tela().alfa === 'CONF', F.tela().alfa);
  F.colocarChave(null); rodar(F, 1000, 5);
  confere('sem a chave o menu fica parado', F.tela().alfa === 'CONF');
  F.colocarChave('S'); F.colocarChave(null);                       // entra em CONF → LCD_1
  for (const alvo of ['LCD_2', 'RANGE']) { F.colocarChave('Z'); F.colocarChave(null); confere(`percorre até ${alvo}`, F.tela().alfa === alvo, F.tela().alfa); }
  F.colocarChave('S'); F.colocarChave(null);                       // RANGE → UNIT
  for (let k = 0; k < 4; k++) { F.colocarChave('Z'); F.colocarChave(null); }   // ZERO, SPAN, LRV, URV
  confere('RANGE: chega em URV mostrando 2500', F.tela().alfa === 'URV' && F.tela().num === '2500', JSON.stringify(F.tela()));
  F.colocarChave('S'); F.colocarChave(null);                       // edição: ▲
  F.colocarChave('Z'); F.colocarChave(null);                       // ▼
  F.colocarChave('S'); rodar(F, 1000, 3); F.colocarChave(null);    // S mantido: decrementa acelerando
  const tmp = Number(F.tela().num);
  confere('S mantido em ▼ decrementa cada vez mais rápido', tmp < 2480 && tmp > 1500, tmp);
  F.colocarChave('Z'); F.colocarChave(null); F.colocarChave('S'); F.colocarChave(null);   // SAVE
  confere('SAVE grava o novo URV', perto(F.urv, tmp, 0.5), F.urv);
  rodar(F, 1000, 100);
  confere('90 s sem a chave: volta à monitoração', !F.menu.ativo);

  const S = novo()['LIT-101']; S.fabrica(); rodar(S, 300, 20);
  confere('de fábrica o jumper está em ajuste SIMPLES', S.modoLocal() === 'simples' && S.urv === 5099);
  S.colocarChave('Z'); rodar(S, 300, 1); confere('ajuste simples: menos de 2 s não faz nada', perto(S.lrv, 0, 1e-9));
  rodar(S, 300, 1.5); S.colocarChave(null);
  confere('ajuste simples: Z por 2 s = zero com referência (span mantido)', perto(S.lrv, 300, 1) && perto(S.urv - S.lrv, 5099 - 300, 320), `${S.lrv.toFixed(0)}…${S.urv.toFixed(0)}`);
  rodar(S, 2800, 20); S.colocarChave('S'); rodar(S, 2800, 2.5); S.colocarChave(null);
  confere('ajuste simples: S por 2 s = span com referência', perto(S.urv, 2800, 2), S.urv);
  S.configurarSeguro('protecaoEscrita', true);
  confere('proteção de escrita recusa alteração pelo configurador', S.configurarSeguro('urv', 2500) === 'PROT');
  S.colocarChave('S'); rodar(S, 100, 3); S.colocarChave(null);
  confere('proteção de escrita bloqueia o ajuste local', perto(S.urv, 2800, 2));
  S.configurarSeguro('protecaoEscrita', false); S.configurarSeguro('ajusteLocal', 'completo');
  confere('jumper em COMPLETO libera a árvore', (S.colocarChave('Z'), S.tela().alfa) === 'SIMUL');
}

// ---------------------------------------------------------------- formato do registro
{
  confere('µA: 12 mA → 12000', maParaRegistro(12, 'uA') === 12000 && registroParaMa(12000, 'uA') === 12);
  confere('0…27648: 4 mA → 0, 20 mA → 27648, 12 mA → 13824', maParaRegistro(4, 'c27648') === 0 && maParaRegistro(20, 'c27648') === 27648 && maParaRegistro(12, 'c27648') === 13824);
  confere('0…27648: 3,6 mA fica negativo (INT)', maParaRegistro(3.6, 'c27648') === (-691 & 0xFFFF) && perto(registroParaMa(-691 & 0xFFFF, 'c27648'), 3.6, 0.001));
  confere('0…4095: ida e volta em 8 mA', perto(registroParaMa(maParaRegistro(8, 'c4095'), 'c4095'), 8, 0.004));
}

// ---------------------------------------------------------------- malha fechada com a lógica de referência
function simular(segundos, evento) {
  const planta = new Planta(), inst = novo(), clp = new ClpLogica();
  const di = { BT_LIGA: true, BT_DESLIGA: false, EMERGENCIA: false, LSHH_101: false, LSLL_101: false };
  let ao = [0, 0], dout = {}; const ai = [4, 4, 4, 4, 4], dt = 0.1;
  for (let k = 0; k < segundos / dt; k++) {
    evento?.(k * dt, { planta, inst, clp, di });
    di.LSHH_101 = planta.lshh; di.LSLL_101 = planta.lsll;
    const s = clp.passo(dt, { di, ai }); ao = s.ao; dout = s.do; di.BT_LIGA = false;
    inst['FY-104'].step(dt, ao[0], dt); inst['FY-105'].step(dt, ao[1], dt);
    planta.step(dt, { x104: inst['FY-104'].pos / 100, x105: inst['FY-105'].pos / 100, bomba: dout.BOMBA_B101, agitador: dout.AGITADOR_M101 });
    inst['LIT-101'].step(dt, planta.pressaoFundo, dt); inst['FIT-102'].step(dt, planta.dp, dt); inst['TIT-103'].step(dt, planta.Tpoco, dt);
    ai[0] = inst['LIT-101'].mA; ai[1] = inst['FIT-102'].mA; ai[2] = inst['TIT-103'].mA;
  }
  return { planta, inst, clp, ao, dout };
}
{
  const r = simular(1800);
  confere('malha de nível: 60 % (1,5 m) em regime', perto(r.planta.h, 1.5, 0.06), r.planta.h);
  confere('malha de temperatura: 55 °C em regime', perto(r.planta.T, 55, 1.5), r.planta.T);
  confere('vazão indicada = vazão real (raiz quadrada no transmissor)', perto(r.clp.pv.vazao, r.planta.qin, 0.4), `${r.clp.pv.vazao} vs ${r.planta.qin}`);
  const r2 = simular(1800);
  confere('determinismo: duas simulações iguais dão o mesmo resultado', r.planta.h === r2.planta.h && r.planta.T === r2.planta.T);
  const f = simular(900, (t, c) => { if (t > 600) c.inst['LIT-101'].falha = 'sensor'; });
  confere('falha do LIT-101 (3,6 mA): o CLP fecha a LV-104 e alarma', perto(f.ao[0], 4, 1e-9) && f.dout.LAMP_ALARME && f.dout.SIRENE && !f.dout.BOMBA_B101, JSON.stringify(f.ao));
  const e = simular(900, (t, c) => { if (t > 600) c.di.EMERGENCIA = true; });
  confere('emergência: válvulas em 4 mA e motores desligados', perto(e.ao[0], 4, 1e-9) && perto(e.ao[1], 4, 1e-9) && !e.dout.BOMBA_B101 && !e.dout.AGITADOR_M101);
  const s = new Planta(), y = novo();
  for (let k = 0; k < 300; k++) { y['FY-104'].step(0.1, 0, 0.1); y['FY-105'].step(0.1, 0, 0.1); s.step(0.1, { x104: y['FY-104'].pos / 100, x105: y['FY-105'].pos / 100, bomba: false, agitador: false }); }
  confere('estado inicial seguro: sem CLP (0 mA) as válvulas ficam fechadas', s.qin === 0 && s.kw === 0);
}

// ---------------------------------------------------------------- a malha elétrica (o que o multímetro mede)
{
  const L = novo()['LIT-101']; rodar(L, 1250, 30);
  const m = L.resumo().malha;
  confere('malha: 12 mA dão 3,00 V na carga de 250 Ω e 21 V nos bornes', perto(m.vCarga, 3, 0.01) && perto(m.vBornes, 21, 0.01), JSON.stringify(m));
  L.falha = 'fonte'; rodar(L, 2500, 30);
  confere('fonte fraca (14 V): a corrente fica limitada a 8 mA (12 V mínimos nos bornes)', perto(L.mA, 8, 1e-6) && L.resumo().limitado && perto(L.resumo().malha.vBornes, 12, 1e-6), L.mA);
  L.falha = 'invertido'; rodar(L, 1250, 1);
  confere('polaridade invertida: sem corrente e sem dano (protegido)', L.mA === 0 && L.tela().apagado);
  L.falha = null; rodar(L, 1250, 30);
  confere('desfeita a inversão, volta a medir', perto(L.mA, 12, 0.01));
  const Y = novo()['FY-104']; rodar(Y, 20, 10);
  confere('FY301: 550 Ω de impedância → 11 V a 20 mA', perto(Y.resumo().malha.vBornes, 11, 0.01));
}

// ---------------------------------------------------------------- núcleo: comandos, missões e determinismo
const { Nucleo } = require('../src/nucleo');
function nucleoPronto() { const k = new Nucleo(); for (const x of Object.values(k.inst)) if (x.ruido !== undefined) x.ruido = 0; return k; }
{
  const k = nucleoPronto();
  confere('comando desconhecido é recusado', k.comando({ tipo: 'nada' }).ok === false);
  k.comando({ tipo: 'padrao_fabrica' });
  confere('de fábrica nenhuma missão de instrumento está cumprida', k.missoes().slice(0, 4).every(m => !m.ok));
  confere('config recusada devolve o motivo', k.comando({ tipo: 'config', tag: 'LIT-101', campo: 'urv', valor: 99999 }).msg === 'LIMIT');
  k.comando({ tipo: 'config', tag: 'LIT-101', campo: 'urv', valor: 2500 });
  confere('missão do LIT-101 cumpre ao ajustar a faixa', k.missoes()[0].ok);
  k.comando({ tipo: 'ajuste_rapido' }); k.comando({ tipo: 'processo', acel: 20 });
  for (let t = 0; t < 45; t += 0.05) k.avancar(0.05);                                  // 45 s reais a 20× = 15 min de processo
  const r = k.retrato();
  confere('ajuste rápido: as 4 missões de instrumento ficam cumpridas', r.missoes.slice(0, 4).every(m => m.ok));
  confere('ajuste rápido: processo entra em regime (missão 6)', r.missoes[5].ok && perto(r.planta.h, 1.5, 0.08), r.planta.h);
  confere('sem CLP da rede a missão 5 não cumpre', !r.missoes[4].ok);
  const a = nucleoPronto(), b = nucleoPronto();
  for (const x of [a, b]) { x.comando({ tipo: 'ajuste_rapido' }); x.comando({ tipo: 'processo', acel: 10, consumo: 80 }); x.avancar(0.5); for (let t = 0; t < 20; t += 0.037) x.avancar(0.037); }
  confere('núcleo determinístico: mesma sequência, mesmo estado', JSON.stringify(a.retrato().planta) === JSON.stringify(b.retrato().planta));
  const e = nucleoPronto(); e.comando({ tipo: 'clp_virtual', ativo: false }); for (let t = 0; t < 5; t += 0.05) e.avancar(0.05);
  confere('estado seguro: sem CLP nenhum as saídas ficam em zero e as válvulas fechadas', e.aoMa.every(v => v === 0) && e.planta.qin === 0 && !e.dout.BOMBA_B101);
  e.conectouClp(true); e.saidasDoClp({ bits: null, aoMa: null }); e.avancar(1);
  confere('área recusada pelo CLP fica em zero sem derrubar o núcleo', e.aoMa.every(v => v === 0) && Object.values(e.dout).every(v => !v));
  const c = nucleoPronto(); c.comando({ tipo: 'chave', tag: 'FIT-102', chave: 'Z' }); for (let t = 0; t < 1.5; t += 0.05) c.avancar(0.05);
  confere('chave magnética pelo núcleo: Z percorre no tempo real', c.retrato().inst['FIT-102'].lcd.alfa === 'CONF');
}

// ---------------------------------------------------------------- Modbus TCP de verdade: cliente ⇄ CLP de teste interno
const { ClienteModbus } = require('../src/modbus/cliente');
const { ServidorModbus } = require('../src/modbus/servidor');
const { ClpDeTeste } = require('../src/clp-teste');
const espera = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const clpT = new ClpDeTeste(), onde = await clpT.iniciar('uA', [['127.0.0.1', 5791]]);
  const c = new ClienteModbus(); await c.conectar(onde.host, onde.porta);
  await c.escreverRegistros(0, [10000, 4000, 8000, 4000, 4000]);         // nível 37,5 %, temperatura 25 °C
  await c.escreverCoils(0, [true, false, false, false, false]);          // BT_LIGA
  await espera(350);
  const ao = await c.lerRegistros(4, 0, 2), bits = await c.lerBits(2, 10, 5);
  confere('CLP de teste: com nível abaixo do SP a LV-104 abre (corrente acima de 4 mA)', ao[0] > 4500 && ao[0] <= 20000, ao[0]);
  confere('CLP de teste: bomba, agitador e lâmpada de operação ligam', bits[0] && bits[1] && bits[2] && !bits[3], bits.join());
  await c.escreverRegistros(0, [3600, 4000, 8000, 4000, 4000]); await espera(350);
  const ao2 = await c.lerRegistros(4, 0, 2), bits2 = await c.lerBits(2, 10, 5);
  confere('CLP de teste: 3,6 mA no nível → LV-104 em 4 mA, alarme e sirene', ao2[0] === 4000 && bits2[3] && bits2[4], `${ao2[0]} ${bits2.join()}`);
  c.fechar(); clpT.parar();
  // CLP com menos endereços do que o simulador usa: responde exceção 2 e a conexão continua
  const parcial = new ServidorModbus({ coils: null, entradasBit: null, holding: new Array(8).fill(0), entradasReg: null });
  await parcial.ouvir('127.0.0.1', 5792);
  const d = new ClienteModbus(); await d.conectar('127.0.0.1', 5792);
  let exc = 0; try { await d.escreverCoils(0, [true]); } catch (e) { exc = e.excecao; }
  confere('área ausente responde exceção 2', exc === 2);
  await d.escreverRegistros(0, [12345]);
  confere('depois da exceção a conexão continua servindo as outras áreas', (await d.lerRegistros(3, 0, 1))[0] === 12345);
    d.fechar(); parcial.fechar();
  const semServidor = new ClienteModbus(); let recusou = false; try { await semServidor.conectar('127.0.0.1', 5793); } catch { recusou = true; }
  confere('conexão recusada vira erro tratável', recusou);

  console.log(`${n} verificações, ${falhas} falha(s)`);
  process.exit(falhas ? 1 : 0);
})();
