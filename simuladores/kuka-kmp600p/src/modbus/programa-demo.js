'use strict';
// Programa de demonstração ("gabarito do aluno") do CLP, igual ao docs/PRG_AMR.st, ciclo de 20 ms.
// Trabalha só com as variáveis nomeadas da GVL_SIM. O padrão se repete quatro vezes: o Fleet PEDE, o CLP prepara a
// estação e LIBERA; o pedido fica em 1 enquanto o AMR estiver na zona e cai quando ele sai.
function criarProgramaDemo({ le, escreve, demo = {} }) {
  const DEMO = Object.assign({ scanMs: 20 }, demo || {});
  const plc = { sistema: false, chamLinha: false, chamInj: false, chamCel: false, hbFleet: -1, tHb: 0, comFalha: false, hbClp: 0, tHbClp: 0,
    tFecha: 0, tLibLinha: 0, tLibInj: 0, tLibCel: 0, tSirene: 0, mem: {}, pisca: 0 };
  const sobe = (nome, v) => { const r = v && !plc.mem[nome]; plc.mem[nome] = v; return r; };        // R_TRIG
  const ton = (campo, cond, dt, pt) => { plc[campo] = cond ? plc[campo] + dt : 0; return plc[campo] >= pt; };   // TON
  function scan(dt) {
    const emergOk = le('S0_Emerg_NF');
    // ---- sistema ligado (selo) e vigia de comunicação com o Fleet
    plc.sistema = (le('S1_Liga') || plc.sistema) && le('S2_Desliga_NF') && emergOk;
    const hb = le('HB_Fleet'); if (hb !== plc.hbFleet) { plc.hbFleet = hb; plc.tHb = 0; } else plc.tHb += dt;
    plc.comFalha = plc.tHb > 3;
    const S = plc.sistema;
    // ---- 1. porta automática
    const pedePorta = le('AMR_PedePorta');
    const abre = S && pedePorta && !le('PT_FC_Aberta');
    const podeFechar = ton('tFecha', !pedePorta && le('PT_Fotocelula_OK'), dt, 2);
    const fecha = S && podeFechar && !le('PT_FC_Fechada') && !abre;
    escreve('PT_Abre', abre); escreve('PT_Fecha', fecha);
    escreve('Libera_Porta', S && pedePorta && le('PT_FC_Aberta'));
    escreve('PT_Sinal', abre || fecha || pedePorta);
    // ---- 2. linha de montagem
    const pedeLinha = le('AMR_PedeLinha');
    if ((sobe('b1', le('B1_Chama_Linha')) || sobe('nb', le('LM_NivelBaixo'))) && S) plc.chamLinha = true;
    if (sobe('pl', pedeLinha)) plc.chamLinha = false;                 // o AMR chegou: a chamada foi atendida
    const trava = le('LM_RackPresente') && !pedeLinha;
    escreve('LM_Trava', trava);
    escreve('Libera_Linha', ton('tLibLinha', S && pedeLinha && !trava, dt, 1));        // 1 s para a trava abrir
    escreve('LM_EsteiraLiga', S && le('LM_RackPresente') && le('LM_Nivel') > 0 && !pedeLinha);
    escreve('Chama_Linha', plc.chamLinha); escreve('L1_Chamada_Linha', plc.chamLinha);
    // ---- 3. injetora
    const pedeInj = le('AMR_PedeInjetora');
    if ((sobe('b2', le('B2_Chama_Injetora')) || sobe('rc', le('INJ_RackCheio'))) && S) plc.chamInj = true;
    if (sobe('pi', pedeInj)) plc.chamInj = false;
    const habInj = S && le('INJ_RackPresente') && !le('INJ_RackCheio') && !pedeInj;
    escreve('INJ_Habilita', habInj);
    escreve('Libera_Injetora', ton('tLibInj', S && pedeInj && !habInj, dt, 6));        // 6 s: a última peça leva 3 s com o robô de extração e 2 s na esteira de saída
    escreve('Chama_Injetora', plc.chamInj); escreve('L2_Chamada_Injetora', plc.chamInj);
    // ---- 4. célula robotizada (muting da cortina de luz)
    const pedeCel = le('AMR_PedeCelula');
    if ((sobe('b3', le('B3_Chama_Celula')) || sobe('rv', le('CEL_RackVazio'))) && S) plc.chamCel = true;
    if (sobe('pc', pedeCel)) plc.chamCel = false;
    const habRobo = S && le('CEL_RackPresente') && !le('CEL_RackVazio') && !pedeCel && le('CEL_Cortina_OK');
    const muting = S && pedeCel && le('CEL_RoboEmCasa') && !habRobo;
    escreve('CEL_RoboHabilita', habRobo); escreve('CEL_Muting', muting);
    escreve('Libera_Celula', ton('tLibCel', muting, dt, 0.5));
    escreve('Chama_Celula', plc.chamCel); escreve('L3_Chamada_Celula', plc.chamCel);
    // ---- 5. frota e sinalização
    escreve('Frota_Pausa', !!plc.visto && !emergOk);
    plc.pisca = (plc.pisca + dt) % 1;
    plc.visto = plc.visto || le('S2_Desliga_NF');           // o contato NF em 1 mostra que os dados do simulador já chegaram
    const falha = plc.visto && (le('AMR_Falha') || !emergOk || plc.comFalha || !le('CEL_Cortina_OK'));
    const bateriaBaixa = le('AMR_Bateria') < 25;
    escreve('H1_Verde', S);
    escreve('H2_Amarela', plc.chamLinha || plc.chamInj || plc.chamCel || (bateriaBaixa && plc.pisca < 0.5));
    escreve('H3_Vermelha', falha);
    if (sobe('fa', falha)) plc.tSirene = 3;
    plc.tSirene = Math.max(0, plc.tSirene - dt); escreve('H4_Sirene', plc.tSirene > 0);
    plc.tHbClp += dt; if (plc.tHbClp >= 0.5) { plc.tHbClp = 0; plc.hbClp = (plc.hbClp + 1) & 0x7fff; escreve('HB_CLP', plc.hbClp); }
  }
  return { scan, plc, DEMO };
}
module.exports = { criarProgramaDemo };
