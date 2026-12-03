/*
 * Mapa dos dados do EtherNet/IP do UR (documento "eip-iomessage" da Universal Robots).
 * UMA lista só serve para tudo: a tela de diagnóstico, o EDS com nomes, a estrutura para
 * o CODESYS e a UDT para o Studio 5000. Funciona no navegador e no Node (UMD).
 *
 *   T2O = Assembly 100 (0x64), 480 bytes, robô -> CLP   (ENTRADA do CLP)
 *   O2T = Assembly 112 (0x70), 224 bytes, CLP -> robô   (SAÍDA do CLP)
 *
 * Cada campo: { o: byte inicial, t: tipo, n: nome (sem acento, vira nome de variável),
 *               d: descrição, u: unidade, bits: [nome de cada bit] }
 * Tipos: USINT/BYTE 1 byte · UINT 2 · UDINT/DWORD/DINT/REAL 4 · PAD = bytes reservados.
 * Tudo em little-endian (padrão CIP).
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.EipCampos = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TAM = { USINT: 1, BYTE: 1, UINT: 2, UDINT: 4, DWORD: 4, DINT: 4, REAL: 4 };
  const c = (o, t, n, d, x = {}) => Object.assign({ o, t, n, d }, x);
  const pad = (o, tam) => ({ o, t: 'PAD', tam, n: 'Reservado_' + o, d: 'Reservado' });
  const serie = (o, t, n, nomes, d, u) => nomes.map((s, i) => c(o + i * TAM[t], t, n.replace('#', s), d.replace('#', s), u ? { u } : {}));
  const J = ['1', '2', '3', '4', '5', '6'], EIXOS = ['X', 'Y', 'Z', 'RX', 'RY', 'RZ'], N24 = Array.from({ length: 24 }, (_, i) => String(i));
  const B8 = (p) => Array.from({ length: 8 }, (_, i) => p + i), B32 = (p, de) => Array.from({ length: 32 }, (_, i) => p + '[' + (de + i) + ']');

  const T2O = [
    c(0, 'USINT', 'Versao_Maior', 'Versão do controlador (maior)'), c(1, 'USINT', 'Versao_Menor', 'Versão do controlador (menor)'), pad(2, 2),
    c(4, 'USINT', 'Modo_Robo', 'Modo do robô: 3 desligado · 4 ligado · 5 inativo (freios) · 6 liberando freios · 7 executando'),
    c(5, 'USINT', 'Tempo_Segundos', 'Tempo de máquina: segundos'), c(6, 'UINT', 'Tempo_Milissegundos', 'Tempo de máquina: milissegundos'),
    c(8, 'USINT', 'Tempo_Minutos', 'Tempo de máquina: minutos'), c(9, 'USINT', 'Tempo_Horas', 'Tempo de máquina: horas'), c(10, 'UINT', 'Tempo_Dias', 'Tempo de máquina: dias'),
    c(12, 'REAL', 'Corrente_Robo', 'Corrente total do robô', { u: 'A' }),
    c(16, 'DWORD', 'Status_Robo', 'Bits de estado do robô', { bits: ['Robo_Ligado', 'Programa_Rodando', 'Botao_Teach', 'Botao_Power'] }),
    c(20, 'REAL', 'Fracao_Velocidade', 'Fração de velocidade em uso (controle deslizante × limite de segurança)', { u: '0..1' }),
    c(24, 'USINT', 'Modo_Seguranca', 'Modo de segurança: 1 normal · 2 reduzido · 3 parada protetiva · 4 recuperação · 5 salvaguarda · 6 emerg. do sistema · 7 emerg. do robô · 8 violação · 9 falha'), pad(25, 3),
    c(28, 'DWORD', 'Status_Seguranca', 'Bits de segurança', { bits: ['Normal', 'Reduzido', 'Parada_Protetiva', 'Recuperacao', 'Salvaguarda', 'Emergencia_Sistema', 'Emergencia_Robo', 'Emergencia', 'Violacao', 'Falha', 'Parado_por_Seguranca'] }),
    c(32, 'BYTE', 'Entradas_Digitais', 'Entradas digitais padrão DI0–DI7', { bits: B8('DI') }), c(33, 'BYTE', 'Entradas_Configuraveis', 'Entradas configuráveis CI0–CI7', { bits: B8('CI') }),
    c(34, 'BYTE', 'Saidas_Digitais', 'Saídas digitais padrão DO0–DO7 (estado atual)', { bits: B8('DO') }), c(35, 'BYTE', 'Saidas_Configuraveis', 'Saídas configuráveis CO0–CO7 (estado atual)', { bits: B8('CO') }),
    c(36, 'DWORD', 'Tipos_Analogicos', 'Domínio das analógicas: 0 = corrente, 1 = tensão', { bits: ['AI0_Tensao', 'AI1_Tensao', 'AO0_Tensao', 'AO1_Tensao'] }),
    c(40, 'REAL', 'Entrada_Analogica_0', 'Entrada analógica 0', { u: 'A ou V' }), c(44, 'REAL', 'Entrada_Analogica_1', 'Entrada analógica 1', { u: 'A ou V' }),
    c(48, 'REAL', 'Saida_Analogica_0', 'Saída analógica 0 (valor atual)', { u: 'A ou V' }), c(52, 'REAL', 'Saida_Analogica_1', 'Saída analógica 1 (valor atual)', { u: 'A ou V' }),
    c(56, 'REAL', 'Corrente_ES', 'Corrente das E/S do Control Box', { u: 'A' }),
    c(60, 'DWORD', 'Euromap_Entradas', 'Euromap 67: entradas (0 se não instalado)'), c(64, 'DWORD', 'Euromap_Saidas', 'Euromap 67: saídas (0 se não instalado)'),
    c(68, 'REAL', 'Euromap_Tensao_24V', 'Euromap 67: tensão de 24 V', { u: 'V' }), c(72, 'REAL', 'Euromap_Corrente_24V', 'Euromap 67: corrente de 24 V', { u: 'A' }),
    c(76, 'USINT', 'Modo_Ferramenta', 'Modo da ferramenta (253 = executando)'), pad(77, 3),
    c(80, 'BYTE', 'Ferramenta_Entradas', 'Entradas digitais da ferramenta TDI0–TDI1', { bits: ['TDI0', 'TDI1'] }), c(81, 'BYTE', 'Ferramenta_Saidas', 'Saídas digitais da ferramenta TDO0–TDO1 (estado atual)', { bits: ['TDO0', 'TDO1'] }),
    c(82, 'BYTE', 'Ferramenta_Tipos_Analogicos', 'Domínio das analógicas da ferramenta: 0 = corrente, 1 = tensão', { bits: ['TAI0_Tensao', 'TAI1_Tensao'] }), pad(83, 1),
    c(84, 'REAL', 'Ferramenta_Entrada_Analogica_0', 'Entrada analógica 0 da ferramenta', { u: 'A ou V' }), c(88, 'REAL', 'Ferramenta_Entrada_Analogica_1', 'Entrada analógica 1 da ferramenta', { u: 'A ou V' }),
    c(92, 'REAL', 'Ferramenta_Tensao', 'Tensão de alimentação da ferramenta', { u: 'V' }), c(96, 'REAL', 'Ferramenta_Corrente', 'Corrente da ferramenta', { u: 'A' }),
    ...serie(100, 'REAL', 'Junta#_Posicao', J, 'Posição da junta #', 'rad'), ...serie(124, 'REAL', 'Junta#_Velocidade', J, 'Velocidade da junta #', 'rad/s'),
    ...serie(148, 'REAL', 'Junta#_Corrente', J, 'Corrente da junta #', 'A'), ...serie(172, 'REAL', 'Junta#_Temperatura', J, 'Temperatura da junta #', '°C'),
    ...serie(196, 'USINT', 'Junta#_Modo', J, 'Modo da junta # (253 executando · 255 inativa · 239 desligada)'), pad(202, 2),
    ...serie(204, 'REAL', 'TCP_#', EIXOS, 'Pose do TCP na base: # (m para X/Y/Z, rad para RX/RY/RZ)', 'm · rad'),
    ...serie(228, 'REAL', 'TCP_Velocidade_#', EIXOS, 'Velocidade do TCP: #', 'm/s · rad/s'),
    ...serie(252, 'REAL', 'TCP_Forca_#', EIXOS, 'Força / torque no TCP: #', 'N · Nm'),
    c(276, 'REAL', 'TCP_Forca_Escalar', 'Módulo da força no TCP', { u: 'N' }),
    c(280, 'DWORD', 'output_bit_reg_0_31', 'Registradores booleanos de SAÍDA 0–31 (escritos pelo programa do robô)', { bits: B32('output_bit_reg', 0) }),
    c(284, 'DWORD', 'output_bit_reg_32_63', 'Registradores booleanos de SAÍDA 32–63', { bits: B32('output_bit_reg', 32) }),
    ...serie(288, 'DINT', 'output_int_reg_#', N24, 'Registrador inteiro de SAÍDA # (escrito pelo programa do robô)'),
    ...serie(384, 'REAL', 'output_float_reg_#', N24, 'Registrador real de SAÍDA # (escrito pelo programa do robô)'),
  ];

  const O2T = [
    c(0, 'DWORD', 'Mascara_Velocidade', 'Bit 0 = 1: o CLP comanda o controle deslizante de velocidade', { bits: ['Habilita_Velocidade'] }),
    c(4, 'REAL', 'Velocidade', 'Controle deslizante de velocidade pedido pelo CLP', { u: '0..1' }),
    c(8, 'BYTE', 'Mascara_Saidas_Digitais', 'Máscara: bit em 1 = o CLP comanda a saída digital correspondente', { bits: B8('Mascara_DO') }),
    c(9, 'BYTE', 'Mascara_Saidas_Configuraveis', 'Máscara das saídas configuráveis', { bits: B8('Mascara_CO') }),
    c(10, 'BYTE', 'Saidas_Digitais', 'Valor das saídas digitais DO0–DO7 (vale onde a máscara está em 1)', { bits: B8('DO') }),
    c(11, 'BYTE', 'Saidas_Configuraveis', 'Valor das saídas configuráveis CO0–CO7', { bits: B8('CO') }),
    c(12, 'BYTE', 'Mascara_Saidas_Analogicas', 'Máscara das saídas analógicas AO0–AO1', { bits: ['Mascara_AO0', 'Mascara_AO1'] }),
    c(13, 'BYTE', 'Tipo_Saidas_Analogicas', 'Domínio das saídas analógicas: 0 = corrente (4–20 mA), 1 = tensão (0–10 V)', { bits: ['AO0_Tensao', 'AO1_Tensao'] }),
    c(14, 'BYTE', 'Mascara_Saidas_Ferramenta', 'Máscara das saídas digitais da ferramenta', { bits: ['Mascara_TDO0', 'Mascara_TDO1'] }),
    c(15, 'BYTE', 'Saidas_Ferramenta', 'Valor das saídas digitais da ferramenta TDO0–TDO1', { bits: ['TDO0', 'TDO1'] }),
    c(16, 'REAL', 'Saida_Analogica_0', 'Saída analógica 0', { u: '0..1' }), c(20, 'REAL', 'Saida_Analogica_1', 'Saída analógica 1', { u: '0..1' }),
    c(24, 'DWORD', 'input_bit_reg_0_31', 'Registradores booleanos de ENTRADA 0–31 (lidos pelo programa do robô). No simulador: bit 0 = CLP_Iniciar, bit 1 = CLP_Libera_Ciclo', { bits: B32('input_bit_reg', 0) }),
    c(28, 'DWORD', 'input_bit_reg_32_63', 'Registradores booleanos de ENTRADA 32–63', { bits: B32('input_bit_reg', 32) }),
    ...serie(32, 'DINT', 'input_int_reg_#', N24, 'Registrador inteiro de ENTRADA # (lido pelo programa do robô)'),
    ...serie(128, 'REAL', 'input_float_reg_#', N24, 'Registrador real de ENTRADA # (lido pelo programa do robô)'),
  ];

  const tam = (f) => (f.t === 'PAD' ? f.tam : TAM[f.t]);
  // confere que a lista cobre o assembly inteiro, sem buracos nem sobreposição
  function conferir(lista, total) {
    let o = 0;
    for (const f of lista) { if (f.o !== o) throw new Error(`Mapa EtherNet/IP: campo ${f.n} começa em ${f.o}, esperado ${o}`); o += tam(f); }
    if (o !== total) throw new Error(`Mapa EtherNet/IP: soma ${o} bytes, esperado ${total}`);
    return true;
  }
  conferir(T2O, 480); conferir(O2T, 224);

  // lê um campo de um vetor de bytes (Array, Uint8Array ou Buffer)
  function ler(b, f) {
    const v = new DataView(new ArrayBuffer(4));
    for (let i = 0; i < 4; i++) v.setUint8(i, b[f.o + i] || 0);
    switch (f.t) {
      case 'USINT': case 'BYTE': return v.getUint8(0);
      case 'UINT': return v.getUint16(0, true);
      case 'UDINT': case 'DWORD': return v.getUint32(0, true);
      case 'DINT': return v.getInt32(0, true);
      case 'REAL': return v.getFloat32(0, true);
      default: return null;
    }
  }
  return { T2O, O2T, TAM, tam, ler, conferir, TAM_T2O: 480, TAM_O2T: 224 };
});
