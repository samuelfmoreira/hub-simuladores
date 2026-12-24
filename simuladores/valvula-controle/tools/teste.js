'use strict';
// Testes do simulador: só Node. Termina em "N verificações, 0 falha(s)".
const net = require('net');
const { criarNucleo, FALHAS, PONTOS } = require('../src/nucleo');
const { CAT } = require('../src/catalogo');
const { ESCRITA, LEITURA } = require('../src/mapa');
const { criarServidor, criarPonte } = require('../src/modbus');
const { criarClpDemo } = require('../src/clp-demo');

let n = 0, falhas = 0;
const ok = (cond, nome, extra) => { n++; if (!cond) { falhas++; console.log('  FALHOU: ' + nome + (extra != null ? '  → ' + extra : '')); } };
const perto = (v, alvo, tol, nome) => ok(Math.abs(v - alvo) <= tol, nome, `${v.toFixed(3)} (esperado ${alvo} ±${tol})`);
const roda = (nu, s) => { for (let i = 0, N = Math.round(s / nu.DT); i < N; i++) nu.passo(); };
const amp = (nu, s) => { let a = 1e9, b = -1e9; for (let i = 0, N = Math.round(s / nu.DT); i < N; i++) { nu.passo(); const p = nu.retrato().pos; a = Math.min(a, p); b = Math.max(b, p); } return b - a; };
const pronto = () => { const nu = criarNucleo(); nu.comando({ t: 'rede', v: true }); roda(nu, 2); return nu; };
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log('1. Estado inicial seguro');
  let nu = criarNucleo(), r = nu.retrato();
  ok(r.pos === 0 && r.fechada, 'válvula fechada sem ar (falha fecha)'); ok(!r.redeAberta && r.pSup === 0, 'rede de ar fechada'); ok(!r.bomba, 'bomba parada'); ok(r.chave === 'LOCAL' && r.mA === 4, 'chave em Local com 4 mA');
  ok(r.circuito.el === 'ok' && r.circuito.atu === 'pos' && r.circuito.supPos, 'ligações do gabarito');

  console.log('2. Dados de catálogo e física');
  nu = pronto(); r = nu.retrato();
  perto(r.pSup, 1.4, 0.01, 'suprimento em 1,4 kgf/cm²'); perto(r.consumo, CAT.posicionador.consumo, 0.05, 'consumo em repouso = 2,5 NL/min (manual)');
  perto(r.vBornes, 4 * 250 / 1000, 0.001, 'tensão nos bornes com 4 mA = 1,00 V (250 Ω do manual)');
  nu.comando({ t: 'mA', v: 20 }); roda(nu, 4); r = nu.retrato(); perto(r.vBornes, 5.0, 0.001, 'tensão nos bornes com 20 mA = 5,00 V');
  perto(r.cursoMm, 19.05, 0.1, 'curso de 3/4" = 19,05 mm a 100 %'); perto(r.pAtu, 1.0, 0.02, 'fim da faixa da mola: 1,0 kgf/cm² a 100 %'); perto(r.forcaAr, 200, 4, 'F = p·A = 1,0 × 200 = 200 kgf');
  nu.comando({ t: 'mA', v: 12 }); roda(nu, 4); r = nu.retrato(); perto(r.pAtu, 0.6, 0.02, '50 % de curso com 0,6 kgf/cm²'); perto(r.forcaMola, 120, 2, 'força da mola a 50 % = 120 kgf');
  for (const [m, p] of [[4, 0], [8, 25], [12, 50], [16, 75], [20, 100]]) { nu.comando({ t: 'mA', v: m }); roda(nu, 4); perto(nu.retrato().pos, p, CAT.posicionador.linearidade, `subida: ${m} mA → ${p} %`); }
  for (const [m, p] of [[16, 75], [12, 50], [8, 25], [4, 0]]) { nu.comando({ t: 'mA', v: m }); roda(nu, 4); perto(nu.retrato().pos, p, CAT.posicionador.linearidade, `descida: ${m} mA → ${p} %`); }
  nu.comando({ t: 'mA', v: 4 }); roda(nu, 3); nu.comando({ t: 'mA', v: 20 }); let t = 0; while (nu.retrato().pos < 95 && t < 10) { nu.passo(); t += nu.DT; } ok(t > 0.2 && t < 3, 'tempo de abertura plausível (0,2 a 3 s)', t.toFixed(2) + ' s');
  roda(nu, 3); ok(amp(nu, 2) < 0.1, 'sem oscilação em regime');
  nu.comando({ t: 'bomba', v: true }); roda(nu, 6); r = nu.retrato(); perto(r.q, 6.0, 0.1, 'vazão com válvula toda aberta = 6 m³/h');
  perto(r.q, r.kvAtual * Math.sqrt(r.dp), 0.05, 'Q = Kv·√ΔP'); perto(r.kvAtual, CAT.valvula.cv * 0.865, 0.06, 'Kv a 100 % = 0,865·Cv');
  nu.comando({ t: 'mA', v: 4 }); roda(nu, 6); r = nu.retrato(); perto(r.q, 0, 0.01, 'válvula fechada: vazão zero'); perto(r.p1, CAT.processo.bombaP0, 0.02, 'bomba a vazão zero: 3,0 bar a montante');
  nu.comando({ t: 'trim', v: 'linear' }); nu.comando({ t: 'mA', v: 12 }); roda(nu, 6); const qLin = nu.retrato().q; nu.comando({ t: 'trim', v: 'igual' }); roda(nu, 4); ok(qLin > nu.retrato().q * 1.5, 'obturador linear passa mais que igual porcentagem a 50 %');

  console.log('3. Erros de operação e de ligação');
  nu = pronto(); ok(!nu.comando({ t: 'zero', d: 1 }).ok, 'zero só com a tampa aberta'); nu.comando({ t: 'tampa', v: true }); ok(!nu.comando({ t: 'span', d: 0.01 }).ok, 'span só com a trava solta');
  nu.comando({ t: 'reg', v: 0.7 }); nu.comando({ t: 'mA', v: 20 }); roda(nu, 5); perto(nu.retrato().pos, 62.5, 2, 'suprimento de 0,7 limita a abertura em ~62 %'); nu.comando({ t: 'reg', v: 1.4 });
  nu.comando({ t: 'am', v: 'M' }); nu.comando({ t: 'mA', v: 4 }); roda(nu, 4); ok(nu.retrato().pos > 99, 'chave A/M em M: abre tudo, ignora o sinal'); nu.comando({ t: 'am', v: 'A' }); roda(nu, 4); ok(nu.retrato().pos < 1, 'de volta a A: obedece o sinal');
  nu.comando({ t: 'pino', v: 40 }); nu.comando({ t: 'mA', v: 12 }); roda(nu, 4); ok(nu.retrato().pos > 99, 'pino na marca de 40 mm: 12 mA já dá 100 %'); nu.comando({ t: 'pino', v: 20 });
  nu.comando({ t: 'desmontar' }); ok(nu.retrato().lig.length === 0, 'desmontar solta tudo');
  ok(!nu.comando({ t: 'ligar', a: 'REDE', b: 'ATU' }).ok, 'rede direto no atuador é recusado'); ok(!nu.comando({ t: 'ligar', a: 'FR_OUT', b: 'POS_P' }).ok, 'mangueira em borne é recusado'); ok(!nu.comando({ t: 'ligar', a: 'CAL_P', b: 'CAL_N' }).ok, 'curto no calibrador é recusado');
  nu.comando({ t: 'ligar', a: 'REDE', b: 'FR_IN' }); nu.comando({ t: 'rede', v: true }); roda(nu, 1); ok(nu.retrato().vazando.length > 0, 'saída do regulador aberta: ar escapando');
  nu.comando({ t: 'ligar', a: 'FR_OUT', b: 'ATU' }); roda(nu, 4); ok(nu.retrato().pos > 99, 'regulador direto no atuador: carga manual abre a válvula');
  nu.comando({ t: 'desligar', a: 'FR_OUT', b: 'ATU' }); nu.comando({ t: 'ligar', a: 'FR_OUT', b: 'POS_OUT1' }); nu.comando({ t: 'ligar', a: 'POS_SUP', b: 'ATU' }); nu.comando({ t: 'ligar', a: 'CAL_P', b: 'POS_P' }); nu.comando({ t: 'ligar', a: 'CAL_N', b: 'POS_N' }); nu.comando({ t: 'mA', v: 20 }); roda(nu, 4);
  ok(nu.retrato().pos < 1 && nu.retrato().avisos.join(' ').includes('trocados'), 'SUP e OUT1 trocados: não abre e avisa');
  nu.comando({ t: 'gabarito' }); roda(nu, 4); ok(nu.retrato().pos > 99, 'gabarito monta sem erro e a válvula responde');

  console.log('4. Falhas');
  for (const id of Object.keys(FALHAS)) {
    nu = pronto(); nu.comando({ t: 'tampa', v: true }); nu.comando({ t: 'mA', v: 12 }); roda(nu, 4);
    ok(nu.comando({ t: 'falha', id, v: true }).ok && nu.retrato().falhas[id], `falha ${id}: aplica`); roda(nu, 6); r = nu.retrato();
    const a = amp(nu, 3);
    const sint = { supBaixo: () => { nu.comando({ t: 'mA', v: 20 }); roda(nu, 5); return nu.retrato().pos < 70; }, diafragma: () => { nu.comando({ t: 'mA', v: 20 }); roda(nu, 8); const q = nu.retrato(); return q.pos < 90 && q.consumo > 30; }, gaxeta: () => { nu.comando({ t: 'mA', v: 10 }); roda(nu, 5); return amp(nu, 3) > 1.5; },
      bico: () => r.pos < 1, fioSolto: () => r.iLoop === 0 && r.pos < 1, polaridade: () => r.iLoop === 12 && r.pos < 1, alavanca: () => r.pos > 99, mangueira: () => r.pos < 1 && r.vazando.length > 0,
      descal: () => { nu.comando({ t: 'mA', v: 4 }); roda(nu, 4); return nu.retrato().pos > 3; }, chaveM: () => r.pos > 99, hunting: () => a > 1.5 }[id]();
    ok(sint, `falha ${id}: sintoma aparece`, `pos ${r.pos.toFixed(1)} amp ${a.toFixed(2)}`);
    if (id === 'hunting') { nu.comando({ t: 'orificio', v: true }); roda(nu, 6); ok(amp(nu, 3) < 0.3 && !nu.retrato().falhas.hunting, 'orifício acaba com a oscilação'); }
    else { nu.comando({ t: 'falha', id, v: false }); nu.comando({ t: 'mA', v: 12 }); roda(nu, 8); perto(nu.retrato().pos, 50, 1, `falha ${id}: corrigida, volta a 50 %`); }
  }
  nu = pronto(); const vistos = new Set();
  for (let i = 0; i < 11; i++) { nu.comando({ t: 'surpresa' }); r = nu.retrato(); ok(r.falhas === null && r.surpresa.id === null, 'falha surpresa fica escondida'); for (const id of Object.keys(FALHAS)) if (nu.comando({ t: 'diagnostico', id }).ok) { vistos.add(id); break; } }
  ok(vistos.size === 11, 'as 11 falhas saem na surpresa', vistos.size);

  console.log('5. Missões');
  nu = criarNucleo(); roda(nu, 1); ok(Object.keys(nu.retrato().feitas).length === 0, 'nenhuma missão feita ao abrir');
  nu.comando({ t: 'rede', v: true }); roda(nu, 2); ok(nu.retrato().feitas.preparar, 'missão 1: bancada pronta');
  nu = pronto(); nu.comando({ t: 'tampa', v: true }); nu.comando({ t: 'descalibrar' }); roda(nu, 1); const f0 = nu.retrato().feitas; nu.comando({ t: 'zerarMissoes' }); roda(nu, 0.1); ok(!nu.retrato().feitas.zero && !nu.retrato().feitas.span, 'descalibrado: zero e span não contam');
  // o aluno ajusta: zero em 4 mA, span em 20 mA, repetindo
  for (let k = 0; k < 6; k++) {
    nu.comando({ t: 'mA', v: 4 }); roda(nu, 3); for (let j = 0; j < 300; j++) { const e = nu.refDe(0); if (e > 0.2) nu.comando({ t: 'zero', d: -0.1 }); else if (e < -0.8) nu.comando({ t: 'zero', d: 0.1 }); else break; }
    nu.comando({ t: 'trava', v: false }); nu.comando({ t: 'mA', v: 20 }); roda(nu, 3); for (let j = 0; j < 400; j++) { const e = nu.refDe(100) - 100; if (e > 0.3) nu.comando({ t: 'span', d: -0.001 }); else if (e < -0.3) nu.comando({ t: 'span', d: 0.001 }); else break; }
  }
  roda(nu, 1); ok(nu.retrato().feitas.zero, 'missão 2: zero acertado'); ok(!nu.retrato().feitas.span, 'missão 3 só vale com a trava apertada'); nu.comando({ t: 'trava', v: true }); roda(nu, 0.5); ok(nu.retrato().feitas.span, 'missão 3: span acertado e travado');
  nu.comando({ t: 'limparTabela' }); nu.comando({ t: 'mA', v: 6 }); roda(nu, 4); ok(!nu.comando({ t: 'registrar' }).ok, 'só anota nos 5 pontos da tabela');
  for (const m of [4, 8, 12, 16, 20, 16, 12, 8, 4]) { nu.comando({ t: 'mA', v: m }); ok(!nu.comando({ t: 'registrar' }).ok, 'não anota com a haste andando'); roda(nu, 5); ok(nu.comando({ t: 'registrar' }).ok, `anota ${m} mA`); }
  r = nu.retrato(); ok(r.resultado.completa && r.resultado.aprovada && r.feitas.tabela, 'missão 4: tabela de 5 pontos aprovada', JSON.stringify(r.resultado));
  nu.comando({ t: 'surpresa' }); for (const id of Object.keys(FALHAS)) if (nu.comando({ t: 'diagnostico', id }).ok) { nu.comando({ t: 'falha', id, v: false }); break; } roda(nu, 1); ok(nu.retrato().feitas.diagnostico, 'missão 5: falha achada e corrigida');
  const g = nu.guardar(); const nu2 = criarNucleo(JSON.parse(JSON.stringify(g))); ok(nu2.retrato().feitas.tabela && nu2.retrato().resultado.aprovada, 'o que o aluno fez volta ao reabrir'); ok(!nu2.retrato().redeAberta && nu2.retrato().pos === 0, 'ao reabrir, a bancada volta despressurizada (seguro)');

  console.log('6. Modbus TCP: CLP de demonstração, endereços opcionais e missão do processo');
  const msgs = []; const demo = criarClpDemo((m) => msgs.push(m)); const onde = await demo.ligar();
  nu = pronto(); nu.comando({ t: 'chave', v: 'REMOTO' });
  let ponte = criarPonte({ escrita: ESCRITA, leitura: LEITURA, log: (m) => msgs.push(m) }); ponte.configurar({ host: onde.host, porta: onde.porta, unidade: 1 });
  const ciclo = async (pt) => { const q = nu.retrato(), v = {}; for (const it of ESCRITA) v[it.nome] = Math.max(0, Math.min(65535, Math.round(it.de(q) * it.escala))); await pt.ciclo(v, (l) => { const c = { t: 'clp', online: true }; if (l.FY_101 != null) c.mv = l.FY_101 / 100; if (l.CMD_BOMBA != null) c.bomba = l.CMD_BOMBA !== 0; nu.comando(c); }); };
  for (let i = 0; i < 250; i++) { await ciclo(ponte); roda(nu, 0.1); await dormir(100); }               // 25 s de malha fechada em tempo real
  r = nu.retrato(); ok(ponte.situacao().estado === 'conectado' && ponte.situacao().erros === 0, 'ponte conectada ao CLP de demonstração');
  perto(r.q, 3.0, 0.15, 'PI de vazão leva a 3,0 m³/h'); ok(r.feitas.processo, 'missão 6: vazão no alvo por 10 s pelo CLP');
  demo.definir({ sp: 5.0 }); for (let i = 0; i < 150; i++) { await ciclo(ponte); roda(nu, 0.1); await dormir(100); } perto(nu.retrato().q, 5.0, 0.15, 'set point 5,0 m³/h alcançado'); ok(amp(nu, 2) < 1, 'malha estável em 5,0 m³/h');
  ponte.configurar(null); await demo.desligar();
  // CLP com MENOS endereços que o simulador usa: responde exceção 2 e o simulador segue
  const pequeno = criarServidor({ holding: 3, input: 1 }); const end = await pequeno.escutar(0, '127.0.0.1'); pequeno.ir[0] = 4000;
  const avisos = []; ponte = criarPonte({ escrita: ESCRITA, leitura: LEITURA, log: (m) => avisos.push(m) }); ponte.configurar({ host: '127.0.0.1', porta: end.port, unidade: 1 });
  nu = pronto(); nu.comando({ t: 'chave', v: 'REMOTO' }); for (let i = 0; i < 4; i++) { await ciclo(ponte); roda(nu, 1.5); }
  const st = ponte.situacao(); ok(st.estado === 'conectado', 'CLP pequeno: continua conectado'); ok(st.faltaEscrita.length === ESCRITA.length - 3 && st.faltaLeitura.length === 1, 'CLP pequeno: marca os endereços que faltam', JSON.stringify([st.faltaEscrita, st.faltaLeitura]));
  ok(avisos.filter((m) => m.startsWith('aviso')).length === ESCRITA.length - 3 + 1, 'um aviso por endereço que falta'); ok(pequeno.hr[0] === Math.round(nu.retrato().pos * 100) || Math.abs(pequeno.hr[0] - nu.retrato().pos * 100) < 60, 'CLP pequeno recebe ZT_101');
  perto(nu.retrato().pos, 40, 1.2, 'CLP pequeno: FY_101 = 40,00 % move a válvula'); ponte.configurar(null); await pequeno.fechar();
  // sem CLP: não trava
  ponte = criarPonte({ escrita: ESCRITA, leitura: LEITURA, log: () => {} }); const livre = await new Promise((res) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => res(p)); }); });
  ponte.configurar({ host: '127.0.0.1', porta: livre, unidade: 1 }); await ciclo(ponte); ok(ponte.situacao().estado === 'sem conexão', 'sem CLP na rede: informa e segue tentando');

  console.log(`\n${n} verificações, ${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(1); });
