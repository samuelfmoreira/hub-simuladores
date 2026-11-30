'use strict';
// Valida o PRG_Celula.st ciclo a ciclo (20 ms) contra o núcleo, como o CLP faria pela rede.
// Lê os bits da assembly 100 e as entradas Modbus, escreve as coils. Mesma lógica do arquivo .st.
const SZV = require('../public/core/szv-comum');
const { Nucleo } = require('../src/nucleo');
let falhas = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FALHA ') + m); if (!c) falhas++; };
const nu = new Nucleo({ salvos: { cfg: SZV.configExemplo() } });
nu.comando({ c: 'celulaModo', v: 'clp' });
const P = { xCiclo: false, tPisca: 0, xPisca: false, partidaAnt: false, avisoLivreAnt: true, tBip: 0, conj: 0, tPed: 0, dist: {} };
function cicloCLP() {
  // entradas (rede)
  const w = nu.assembly100(); const ent = nu.entradasCelula();
  const OSSD = w[0] & 1, Inter = (w[0] >> 8) & 1, RR = (w[0] >> 9) & 1, Err = (w[0] >> 15) & 1, AvisoLivre = (w[1] >> 2) & 1;
  P.tPisca += 0.02; if (P.tPisca >= 0.5) { P.tPisca = 0; P.xPisca = !P.xPisca; }
  const borda = ent.S1_Partida && !P.partidaAnt; P.partidaAnt = ent.S1_Partida;
  if (borda && ent.KM_Potencia && ent.S2_Parada_NF && ent.S0_Emergencia_NF) P.xCiclo = true;
  if (!ent.KM_Potencia || !ent.S2_Parada_NF || !ent.S0_Emergencia_NF) P.xCiclo = false;
  const c = { Robo_Habilita: P.xCiclo, Robo_VelReduzida: !AvisoLivre, Torre_Verde: ent.Robo_EmCiclo, Torre_Amarela: !AvisoLivre, Torre_Vermelha: !OSSD || (Err && P.xPisca) };
  if (P.avisoLivreAnt && !AvisoLivre && ent.Robo_EmCiclo) P.tBip = 0.3; P.avisoLivreAnt = AvisoLivre; P.tBip = Math.max(0, P.tBip - 0.02); c.Buzzer = P.tBip > 0;
  c.Lampada_Reset = RR ? P.xPisca : !!Inter;
  nu.COILS_ORDEM.forEach((k, i) => nu.escreverCoil(i, !!c[k])); nu.modbusTelegrama();
  // medição
  P.tPed += 0.02; if (P.tPed >= 0.3) { P.tPed = 0; P.conj = (P.conj + 1) & 0xFFFF || 1; }
  const m = nu.assembly101([P.conj, 476, 26, 926, 301]);
  if ((m[0] & 1) && m[10] === P.conj) P.dist = { frente: m[11], dir: m[12], esq: m[13], d55: m[14] };
}
nu.COILS_ORDEM = require('../src/nucleo').COILS;
const rodar = (s) => { for (let t = 0; t < s; t += 0.02) { for (let k = 0; k < 10; k++) nu.passo(0.002); cicloCLP(); } };
const botao = (id, s = 0.3) => { nu.comando({ c: 'botao', id, v: true }); rodar(s); nu.comando({ c: 'botao', id, v: false }); rodar(0.3); };
rodar(9);
ok(!nu.ossd && nu.celula.coils.Lampada_Reset !== undefined, 'partida: SZ-V em Interlock, CLP pisca a lâmpada do reset');
let pis = new Set(); for (let i = 0; i < 60; i++) { rodar(0.02); pis.add(nu.celula.coils.Lampada_Reset); }
ok(pis.size === 2, 'Lampada_Reset pisca em "Interlock Reset Ready"');
botao('reset'); rodar(0.3);
ok(nu.ossd && nu.maq.k1 && !nu.celula.coils.Torre_Vermelha, 'reset: OSSD ON, K1/K2 fecham, torre vermelha apaga');
botao('partida');
ok(nu.maq.rodando && nu.celula.coils.Torre_Verde, 'PARTIDA: robô em ciclo, torre verde');
nu.comando({ c: 'botao', id: 'partida', v: true }); rodar(1); ok(nu.maq.rodando, 'segurar PARTIDA não atrapalha (borda de subida)'); nu.comando({ c: 'botao', id: 'partida', v: false });
ok(P.dist.frente === 7000 && P.dist.dir === 6000 && P.dist.esq === 6000, `distâncias pelo Measurement data: frente ${P.dist.frente} mm, 0° ${P.dist.dir} mm, 180° ${P.dist.esq} mm, 55° ${P.dist.d55} mm`);
nu.comando({ c: 'mover', id: 'carro', x: 2000, y: 2300 }); rodar(0.8);
ok(nu.maq.reduzida && nu.celula.coils.Torre_Amarela && nu.ossd, 'carrinho na zona de aviso: velocidade reduzida, torre amarela, OSSD segue ON');
nu.comando({ c: 'mover', id: 'carro', x: -3300, y: 2500 }); rodar(0.8);
ok(!nu.maq.reduzida, 'carrinho saiu: velocidade normal');
nu.comando({ c: 'mover', id: 'peca', x: 0, y: 900 }); rodar(0.5);
ok(!nu.ossd && !nu.maq.rodando && !nu.celula.coils.Robo_Habilita && nu.celula.coils.Torre_Vermelha, 'corpo de prova na proteção: OSSD OFF corta K1/K2, CLP desfaz o ciclo, torre vermelha');
nu.comando({ c: 'mover', id: 'peca', x: 2200, y: 3800 }); rodar(1);
ok(!nu.maq.rodando, 'objeto saiu: robô NÃO volta sozinho (interlock + memória de ciclo)');
botao('reset'); rodar(0.3); ok(nu.ossd && !nu.maq.rodando, 'reset: OSSD ON, robô ainda parado');
botao('partida'); ok(nu.maq.rodando, 'PARTIDA: volta ao ciclo');
nu.comando({ c: 'botao', id: 'emerg', v: true }); rodar(0.3);
ok(!nu.maq.rodando && !nu.celula.coils.Robo_Habilita, 'emergência: robô para e a memória cai');
console.log(`\n${falhas} falha(s)`); process.exit(falhas ? 1 : 0);
