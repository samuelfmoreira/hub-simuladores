// Realidade virtual: pontos de observação de cada processo e até onde dá para andar em cada ambiente.
// Unidade e eixos do simulador: metros, no sistema do robô (a base do UR5e fica em 0,0; X negativo é o lado das máquinas da linha;
// Y negativo é a frente da mesa, onde fica o operador; Y positivo é o fundo).
//   pos  = onde a pessoa fica (x, y)         olha = para onde ela nasce olhando (x, y)
//   alt  = altura dos olhos em metros, quando não é a do chão ("do alto")      baixo = inclinação inicial do olhar, em radianos
//   segue: true = "carona": a pessoa acompanha a ponta da ferramenta do robô
// Foram escolhidos pela planta e conferidos por foto, um a um (tools/fotos-vr.js). Mudou um ponto? Rode as fotos de novo.
const CARONA = { nome: 'Carona na garra', segue: true };

export const PONTOS = {
  pickplace: [
    { nome: 'Frente da célula, visão geral', pos: [-0.45, -3.3], olha: [-0.45, 0] },
    { nome: 'Painel do operador', pos: [1.25, -0.75], olha: [1.25, 0.42] },
    { nome: 'Ao lado do robô', pos: [1.2, -0.35], olha: [-0.3, 0], baixo: -0.22 },
    { nome: 'Alimentador de peças', pos: [-1.75, -1.6], olha: [-0.45, -0.3] },
    { nome: 'Esteira de saída e caixa', pos: [-2.2, 1.5], olha: [-1.0, 0.3] },
    { nome: 'Do alto', pos: [1.9, -2.6], olha: [-0.45, 0], alt: 2.5, baixo: -0.5 },
    CARONA,
  ],
  paletizacao: [
    { nome: 'Corredor, visão geral', pos: [-0.7, -2.75], olha: [-0.7, 0] },
    { nome: 'Painel do operador', pos: [1.25, -0.75], olha: [1.25, 0.42] },
    { nome: 'Ao lado do robô', pos: [1.2, -0.35], olha: [-0.3, 0], baixo: -0.22 },
    { nome: 'Entrada: encaixotadora', pos: [-1.5, -2.1], olha: [-1.5, -0.34] },
    { nome: 'Saída: envolvedora de pallets', pos: [-2.6, 2.5], olha: [-0.6, 1.0] },
    { nome: 'Do alto', pos: [1.9, -2.6], olha: [-0.7, 0.2], alt: 3.8, baixo: -0.55 },
    CARONA,
  ],
  maquina: [
    { nome: 'Corredor, visão geral', pos: [-0.7, -2.75], olha: [-0.7, 0] },
    { nome: 'Painel do operador', pos: [1.25, -0.75], olha: [1.25, 0.42] },
    { nome: 'Ao lado do robô', pos: [1.2, -0.35], olha: [-0.3, 0], baixo: -0.22 },
    { nome: 'Entrada: serra de blanks', pos: [-1.5, -2.1], olha: [-1.5, -0.37] },
    { nome: 'Saída: lavadora', pos: [-1.5, 2.2], olha: [-1.5, 0.42] },
    { nome: 'Do alto', pos: [1.9, -2.6], olha: [-0.7, 0], alt: 3.8, baixo: -0.55 },
    CARONA,
  ],
  visao: [
    { nome: 'Corredor, visão geral', pos: [-0.7, -2.75], olha: [-0.7, 0] },
    { nome: 'Painel do operador', pos: [1.25, -0.75], olha: [1.25, 0.42] },
    { nome: 'Ao lado do robô', pos: [1.2, -0.35], olha: [-0.3, 0], baixo: -0.22 },
    { nome: 'Entrada: Sistema de Visão', pos: [-1.2, -2.0], olha: [-0.6, -0.34] },
    { nome: 'Saída: Linhas A e B', pos: [-1.5, 2.2], olha: [-1.3, 0.26] },
    { nome: 'Do alto', pos: [1.9, -2.6], olha: [-0.7, 0], alt: 3.8, baixo: -0.55 },
    CARONA,
  ],
  cola: [
    { nome: 'Corredor, visão geral', pos: [-0.7, -2.75], olha: [-0.7, 0] },
    { nome: 'Painel do operador', pos: [1.25, -0.75], olha: [1.25, 0.42] },
    { nome: 'Ao lado do robô', pos: [1.2, -0.35], olha: [-0.3, 0], baixo: -0.22 },
    { nome: 'Entrada: injetora', pos: [-1.5, -2.1], olha: [-1.5, -0.3] },
    { nome: 'Saída: estufa de cura', pos: [-1.5, 2.2], olha: [-1.5, 0.3] },
    { nome: 'Do alto', pos: [1.9, -2.6], olha: [-0.7, 0], alt: 3.8, baixo: -0.55 },
    CARONA,
  ],
};
export const pontosDe = (processo) => PONTOS[processo] || PONTOS.pickplace;

// De onde a carona olha a ponta da ferramenta: x, y (altura) e z em metros, no "mundo" da realidade virtual (Y para cima; +Z é a frente da mesa).
// O padrão fica do lado das máquinas da linha (X negativo), olhando de volta para o robô: o braço nunca passa entre a pessoa e a garra.
// No CNC desse lado fica a coluna da máquina, e na cola fica a estação de transferência: nesses dois a carona vem pela frente da mesa.
const CARONAS = { maquina: [0, 0.3, 0.7], cola: [0.1, 0.24, 0.6] };
export const caronaDe = (processo) => CARONAS[processo] || [-0.62, 0.26, 0.12];

// Até onde dá para andar: o piso de cada ambiente, com folga das paredes (metros, no sistema do robô).
export const PISO = {
  laboratorio: { x0: -4.3, x1: 4.5, y0: -4.7, y1: 3.1 },
  fabrica: { x0: -5.3, x1: 8.1, y0: -4.1, y1: 3.9 },      // na frente (Y negativo) o limite é a linha de máquinas vizinha, depois do corredor
};

// Campo de proteção do scanner de segurança (o mesmo desenhado no piso, em js/3d/ambiente.js): meio círculo na frente da mesa.
export const CAMPO_SCANNER = { x: -0.35, y: -0.6725, r: 1.1 };
// Centro de interesse da célula (para o "Recentrar" de quem saiu andando): o meio da mesa.
export const CENTRO = [-0.35, 0];
