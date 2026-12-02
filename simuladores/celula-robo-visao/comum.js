/**
 * =====================================================================
 *  CÉLULA ROBÓTICA GUIADA POR VISÃO — DADOS COMUNS (servidor e tela)
 * =====================================================================
 *  Sinais do mapa Modbus, geometria da célula (mm) e produtos.
 *  Sistema de coordenadas da célula:
 *    X = sentido da esteira (a peça anda para +X)
 *    Y = atravessado na esteira, positivo para o lado do operador
 *    Z = para cima (0 = topo da correia)
 *  A imagem da câmera tem o mesmo sentido: X da imagem = X da célula,
 *  Y da imagem = Y da célula, 0,25 mm por pixel, centro em (320, 240).
 * =====================================================================
 */
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module === "object" && module.exports) module.exports = m;
  else raiz.COMUM = m;
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  // ------------------------------------------------------------------
  // Sinais. A ordem na lista é o deslocamento a partir do endereço inicial.
  // ------------------------------------------------------------------
  /** Máquina -> CLP (bits). A célula ESCREVE estes coils no CLP (FC15). */
  const BITS_MAQUINA = [
    { nome: "BT_LIGA", rotulo: "Botão LIGA (pulso)", grupo: "Operador" },
    { nome: "BT_DESLIGA", rotulo: "Botão DESLIGA (pulso)", grupo: "Operador" },
    { nome: "BT_RESET", rotulo: "Botão RESET de falhas (pulso)", grupo: "Operador" },
    { nome: "EMERGENCIA_OK", rotulo: "Emergência: 1 = circuito fechado (normal)", grupo: "Segurança" },
    { nome: "PORTA_FECHADA", rotulo: "Porta da célula: 1 = fechada", grupo: "Segurança" },
    { nome: "S1_ENTRADA", rotulo: "S1 · peça entrando na esteira", grupo: "Esteira" },
    { nome: "S2_INSPECAO", rotulo: "S2 · peça na estação da câmera", grupo: "Esteira" },
    { nome: "S3_REFUGO", rotulo: "S3 · peça no fim da esteira (indo ao refugo)", grupo: "Esteira" },
    { nome: "ROBO_PRONTO", rotulo: "Robô em repouso, pronto para iniciar", grupo: "Robô" },
    { nome: "ROBO_EM_CICLO", rotulo: "Robô executando o ciclo", grupo: "Robô" },
    { nome: "ROBO_FIM_CICLO", rotulo: "Robô terminou (fica em 1 até ROBO_INICIAR cair)", grupo: "Robô" },
    { nome: "ROBO_FALHA", rotulo: "Robô em falha (veja ROBO_ETAPA)", grupo: "Robô" },
    { nome: "ROBO_VACUO_OK", rotulo: "Vacuostato: peça presa na ventosa", grupo: "Robô" },
    { nome: "ROBO_ZONA_LIVRE", rotulo: "Robô fora da área da esteira/câmera", grupo: "Robô" },
    { nome: "BANDEJA_PRONTA", rotulo: "Bandeja vazia ou parcial na posição de carga", grupo: "Bandeja" },
  ];

  /** CLP -> Máquina (bits). A célula LÊ estes pontos do CLP (FC2 ou FC1). */
  const BITS_CLP = [
    { nome: "ESTEIRA_LIGA", rotulo: "Motor da esteira", grupo: "Esteira" },
    { nome: "ALIMENTADOR", rotulo: "Libera peças na entrada", grupo: "Esteira" },
    { nome: "ILUMINACAO", rotulo: "Iluminação da câmera", grupo: "Visão" },
    { nome: "ROBO_HABILITA", rotulo: "Habilita o robô (cai = pausa)", grupo: "Robô" },
    { nome: "ROBO_INICIAR", rotulo: "Inicia o ciclo do robô (borda de subida)", grupo: "Robô" },
    { nome: "ROBO_RESET", rotulo: "Reset de falha do robô (pulso)", grupo: "Robô" },
    { nome: "BANDEJA_TROCAR", rotulo: "Troca a bandeja (borda de subida)", grupo: "Bandeja" },
    { nome: "LAMP_VERDE", rotulo: "Sinaleiro verde", grupo: "Sinalização" },
    { nome: "LAMP_AMARELA", rotulo: "Sinaleiro amarelo", grupo: "Sinalização" },
    { nome: "LAMP_VERMELHA", rotulo: "Sinaleiro vermelho", grupo: "Sinalização" },
    { nome: "SIRENE", rotulo: "Sirene", grupo: "Sinalização" },
  ];

  /** Máquina -> CLP (palavras de 16 bits). A célula ESCREVE (FC16). */
  const REGS_MAQUINA = [
    { nome: "ROBO_ETAPA", rotulo: "Etapa do robô (0 repouso, 1 a 9 ciclo, 101 a 104 falha)", unidade: "" },
    { nome: "PECAS_NA_BANDEJA", rotulo: "Berços ocupados na bandeja em carga", unidade: "" },
    { nome: "VELOC_ESTEIRA", rotulo: "Velocidade real da esteira", unidade: "mm/s" },
  ];

  /** CLP -> Máquina (palavras de 16 bits com sinal). A célula LÊ (FC4 ou FC3). */
  const REGS_CLP = [
    { nome: "ROBO_POSICAO", rotulo: "Berço de destino na bandeja (1 a 6)", unidade: "" },
    { nome: "ROBO_CORR_X", rotulo: "Correção da pega em X", unidade: "0,1 mm" },
    { nome: "ROBO_CORR_Y", rotulo: "Correção da pega em Y", unidade: "0,1 mm" },
    { nome: "ROBO_CORR_ANG", rotulo: "Correção do ângulo da pega", unidade: "0,1°" },
  ];

  const ETAPAS_ROBO = {
    0: "Repouso", 1: "Indo até a peça", 2: "Descendo na peça", 3: "Ligando o vácuo", 4: "Subindo com a peça",
    5: "Levando à bandeja", 6: "Descendo no berço", 7: "Soltando", 8: "Subindo", 9: "Voltando ao repouso",
    101: "FALHA: a ventosa não pegou a peça", 102: "FALHA: berço inválido (use 1 a 6)",
    103: "FALHA: sem bandeja na posição", 104: "FALHA: berço já ocupado",
  };

  // ------------------------------------------------------------------
  // Geometria (mm)
  // ------------------------------------------------------------------
  const GEO = {
    mmPorPx: 0.25,
    mesa: { x0: -880, x1: 800, y0: -480, y1: 420, z: -95 },
    esteira: { x0: -820, x1: 300, larg: 220 },
    camera: { x: 0, y: 0, z: 430 },
    s1: -680, s2: 38, s3: 262,
    passoAlim: 290,
    robo: {
      x: 250, y: -385,                 // centro da base
      escalaCad: 353,                  // mm por metro do modelo CAD (robô de bancada, alcance ~640 mm)
      giroBase: Math.PI,               // caixa de conectores voltada para o fundo da célula
      ombro: 300,                      // altura do eixo A2 acima da mesa
      a1: 40,                          // avanço do ombro em relação ao eixo A1
      a3: 34,                          // antebraço acima do eixo A3
      l1: 270, l2: 270, ferramenta: 120,
      home: { x: 330, y: -150, z: 230, a: 0 }, zViagem: 125,
    },
    bandeja: { x: 590, yCarga: -250, yEntrada: -770, ySaida: 310, w: 300, h: 335, zPiso: 8, colX: 70, linY: 105, vel: 260 },
    refugo: { x: 354, y: 0, w: 92, h: 204, zFundo: -84 },
    tolEncaixe: { pos: 2.0, ang: 2.0 },
  };

  /** Centro do berço n (1 a 6) em relação ao centro da bandeja */
  function berco(n) {
    const i = n - 1;
    return { lx: (i % 2 ? 1 : -1) * GEO.bandeja.colX, ly: (Math.floor(i / 2) - 1) * GEO.bandeja.linY };
  }

  // ------------------------------------------------------------------
  // Produtos (uma cena do CV-X para cada um). recorte = parte da imagem
  // 640 x 480 ocupada pela peça, em pixels a partir do centro.
  // ------------------------------------------------------------------
  const PRODUTOS = {
    placa: { nome: "Placa eletrônica (PCB)", w: 110, h: 75, esp: 3, recorte: [-220, -150, 440, 300], programa: "048 CELULA_ROBO ou 044 PLACA_PCB" },
    etiqueta: { nome: "Embalagem com etiqueta", w: 95, h: 60, esp: 26, recorte: [-190, -120, 380, 240], programa: "043 VALIDADE_LOTE" },
    tampas: { nome: "Bandeja de tampas", w: 107.5, h: 80, esp: 12, recorte: [-215, -160, 430, 320], programa: "045 BANDEJA_TAMPAS" },
    blister: { nome: "Blister de comprimidos", w: 120, h: 65, esp: 5, recorte: [-240, -130, 480, 260], programa: "046 BLISTER" },
    flange: { nome: "Flange com furos", w: 80, h: 80, esp: 9, redondo: true, programa: "047 FLANGE_MEDIDAS" },
  };

  const paraInt16 = (v) => { v &= 0xffff; return v > 32767 ? v - 65536 : v; };

  return { BITS_MAQUINA, BITS_CLP, REGS_MAQUINA, REGS_CLP, ETAPAS_ROBO, GEO, PRODUTOS, berco, paraInt16 };
});
