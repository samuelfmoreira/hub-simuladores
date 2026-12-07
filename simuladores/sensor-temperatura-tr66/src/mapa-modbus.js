// ============================================================================
//  mapa-modbus.js — O que o simulador troca com o CLP
// ----------------------------------------------------------------------------
//  Os endereços abaixo são DESLOCAMENTOS a partir da base configurada na tela.
//  Com a base em 0 (padrão), no CODESYS (Modbus TCP Slave Device) fica:
//     simulador ESCREVE holding 0..9  ->  %IW0..%IW9   (entradas do CLP)
//     simulador LÊ      input   0..3  ->  %QW0..%QW3   (saídas do CLP)
// ============================================================================

// ---- Simulador -> CLP (FC 16, holding registers) ----------------------------
const MAPA_ENTRADAS_CLP = [
  { d: 0, nome: 'TT101_uA', desc: 'Corrente do laço do TT-101 (TR66)', un: 'µA', escala: '4000 = 4 mA … 20000 = 20 mA. Falha: 3600 ou 21600. Laço aberto: 0' },
  { d: 1, nome: 'TT101_PV', desc: 'PV digital do transmissor (HART), na unidade configurada nele', un: 'PV ×10', escala: 'INT com sinal. −32768 = sensor em falha' },
  { d: 2, nome: 'FT101', desc: 'Vazão de carga', un: 'm³/h ×10', escala: '800 = 80,0 m³/h' },
  { d: 3, nome: 'ZT101', desc: 'Posição real da válvula de gás TV-101', un: '% ×10', escala: '1000 = 100 %' },
  { d: 4, nome: 'STATUS', desc: 'Palavra de estado (bits)', un: 'bits', escala: 'ver bits abaixo' },
  { d: 5, nome: 'TT100', desc: 'Temperatura de entrada da carga', un: '°C ×10', escala: '1200 = 120,0 °C' },
  { d: 6, nome: 'BMS_ESTADO', desc: 'Estado do queimador', un: '—', escala: '0 parado · 1 purga · 2 ignição · 3 chama · 4 trip' },
  { d: 7, nome: 'TRIP_CAUSA', desc: 'Causa do último trip', un: '—', escala: '0 nenhuma · 1 FSL · 2 TSHH · 3 chama · 4 gás' },
  { d: 8, nome: 'TT101_CABECOTE', desc: 'Temperatura no cabeçote do TR66', un: '°C ×10', escala: 'limite do transmissor: 850' },
  { d: 9, nome: 'BATIMENTO', desc: 'Contador que muda a cada ciclo', un: '—', escala: 'se parar de mudar, a comunicação caiu' },
];

const BITS_STATUS = [
  { b: 0, nome: 'P101_LIGADA', desc: 'Bomba de carga rodando' },
  { b: 1, nome: 'BE101_CHAMA', desc: 'Chama detectada' },
  { b: 2, nome: 'TRIP', desc: 'Forno desarmado (precisa de reset)' },
  { b: 3, nome: 'TT101_FALHA', desc: 'Corrente do TT-101 fora de 3,8…20,5 mA' },
  { b: 4, nome: 'FSL101', desc: 'Vazão baixa na serpentina' },
  { b: 5, nome: 'TSHH101', desc: 'Temperatura muito alta (termostato)' },
  { b: 6, nome: 'PRONTO', desc: 'Permissivos de partida satisfeitos' },
  { b: 7, nome: 'XV101_ABERTA', desc: 'Válvula de bloqueio do gás aberta' },
];

// ---- CLP -> simulador (FC 04 input registers, ou FC 03) --------------------
const MAPA_SAIDAS_CLP = [
  { d: 0, nome: 'COMANDO', desc: 'Palavra de comando (bits)', un: 'bits', escala: 'ver bits abaixo' },
  { d: 1, nome: 'TV101_SP', desc: 'Abertura pedida para a válvula de gás TV-101', un: '% ×10', escala: '0…1000' },
  { d: 2, nome: 'TIC101_SP', desc: 'Setpoint de temperatura (só para o gráfico)', un: '°C ×10', escala: '3400 = 340,0 °C' },
  { d: 3, nome: 'RESERVA', desc: 'Livre', un: '—', escala: '' },
];

const BITS_COMANDO = [
  { b: 0, nome: 'LIGA_P101', desc: 'Liga a bomba de carga' },
  { b: 1, nome: 'LIGA_QUEIMADOR', desc: 'Pede o queimador (o BMS faz purga e ignição)' },
  { b: 2, nome: 'RESET_TRIP', desc: 'Rearma o forno na borda de subida' },
  { b: 3, nome: 'SIRENE', desc: 'Liga o alarme sonoro/visual do campo' },
];

MAPA_ENTRADAS_CLP[4].bits = BITS_STATUS;
MAPA_SAIDAS_CLP[0].bits = BITS_COMANDO;

const u16 = (v) => Math.round(v) & 0xffff;

/** Monta os 10 registros que vão para o CLP */
function montarRegistros(p, tr, batimento) {
  const status =
    (p.bombaLigada ? 1 : 0) | (p.chama ? 2 : 0) | (p.bms === 4 ? 4 : 0) | (tr.falhaSinal ? 8 : 0) |
    (p.fsl ? 16 : 0) | (p.tshh ? 32 : 0) | (p.pronto ? 64 : 0) | (p.xvAberta ? 128 : 0);
  return [
    u16(tr.mA * 1000),
    tr.pv == null ? 0x8000 : u16(Math.max(-32767, Math.min(32767, tr.pv * 10))),
    u16(p.vazao * 10),
    u16(p.valvPos * 10),
    status,
    u16(p.campo.tEntrada * 10),
    p.bms,
    p.trip,
    u16(tr.tCabecote * 10),
    batimento & 0xffff,
  ];
}

/** Interpreta os 4 registros lidos do CLP */
function lerComandos(r) {
  const c = r[0] || 0;
  return {
    bomba: !!(c & 1), queimador: !!(c & 2), reset: !!(c & 4), sirene: !!(c & 8),
    valvula: Math.min(100, (r[1] || 0) / 10),
    sp: (r[2] || 0) / 10,
  };
}

module.exports = { MAPA_ENTRADAS_CLP, MAPA_SAIDAS_CLP, BITS_STATUS, BITS_COMANDO, montarRegistros, lerComandos };
