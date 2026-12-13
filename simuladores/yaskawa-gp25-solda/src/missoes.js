'use strict';
/**
 * Missões por trilha. Cada uma tem um check objetivo, tirado da memória de uso do núcleo (mem), da avaliação da célula (av)
 * e do próprio núcleo (n). O texto diz o que fazer; a dica diz o porquê técnico.
 */
const MISSOES = [
  // ---------------------------------------------------------------- 1. ligar e mover
  { id: 'servo', trilha: '1 · Ligar e mover (TEACH)', titulo: 'Ligar o servo', texto: 'Com a chave em TEACH, aperte [SERVO ON READY] (a lâmpada SERVO ON pisca) e segure o enable switch no meio (faixa abaixo do pendant): a lâmpada fica acesa.',
    dica: 'Em TEACH a potência dos servos só existe enquanto o enable switch de 3 posições está no meio. Solto ou apertado até o fim (pânico), o servo cai e os freios seguram o braço.', check: ({ mem }) => !!mem.servo },
  { id: 'joint', trilha: '1 · Ligar e mover (TEACH)', titulo: 'Mover os seis eixos em JOINT', texto: 'Com [COORD] em JOINT, mova cada eixo S, L, U, R, B e T pelo menos 5°. Mude a velocidade com [FAST] e [SLOW].',
    dica: 'S gira a base, L é o braço inferior (lower arm), U o superior (upper arm), R gira o antebraço, B dobra o punho e T gira a flange. Em JOINT cada tecla move um motor só.', check: ({ mem }) => mem.eixos.every((v) => v >= 5) },
  { id: 'xyz', trilha: '1 · Ligar e mover (TEACH)', titulo: 'Mover em coordenadas cartesianas', texto: 'Aperte [COORD] até o ícone XYZ e desloque a tocha pelo menos 50 mm em X, em Y e em Z.',
    dica: 'Nas coordenadas do robô, X aponta para a frente, Y para a esquerda e Z para cima, com origem no centro da base giratória, na altura do eixo L. Todos os motores trabalham juntos para a ponta andar em linha reta.', check: ({ mem }) => mem.xyz.every((v) => v >= 50) },
  { id: 'tool', trilha: '1 · Ligar e mover (TEACH)', titulo: 'Mover no sistema da ferramenta', texto: 'Com [COORD] em TOOL, avance e recue a tocha pelo eixo Z da ferramenta (a direção do arame) e gire em torno da ponta.',
    dica: 'Em TOOL o Z é o próprio arame: Z+ encosta a ponta na chapa mantendo o ângulo da tocha. É o sistema certo para aproximar de uma junta inclinada.', check: ({ mem }) => mem.tool >= 120 },
  { id: 'emerg', trilha: '1 · Ligar e mover (TEACH)', titulo: 'Emergência e religar', texto: 'Aperte o botão de emergência do pendant, destrave e ligue o servo de novo.',
    dica: 'A emergência corta a potência na hora e apaga o SERVO ON READY. Depois de destravar é preciso apertar [SERVO ON READY] outra vez: nada religa sozinho.', check: ({ mem }) => mem.emergCiclo === 3 },
  // ---------------------------------------------------------------- 2. conferir e rodar
  { id: 'fwd', trilha: '2 · Conferir e rodar', titulo: 'Conferir um job passo a passo', texto: 'Em JOB ▸ SELECT JOB escolha CORDAO-SOLEIRA. Em TEACH, com o servo ligado, segure [FWD] até o robô chegar a cada passo (pelo menos 4 passos). Experimente voltar com [BWD].',
    dica: '[FWD] só executa os passos de movimento, na velocidade manual, e para em cada um. Com [INTERLOCK]+[FWD] ele executa também DOUT, WAIT e as outras instruções.', check: ({ mem }) => (mem.fwd || 0) >= 4 },
  { id: 'play', trilha: '2 · Conferir e rodar', titulo: 'Primeiro cordão em PLAY', texto: 'Peça uma carroceria (gaveta Célula) e feche os grampos (saída OT#(1) forçada na tela de E/S, em TEACH). Depois: chave em PLAY, porta fechada, RESET PROTEÇÃO, [SERVO ON READY] e [START] com o job CORDAO-SOLEIRA. O cordão C4 precisa sair conforme.',
    dica: 'Em PLAY o job roda na velocidade programada e a instrução ARCON abre o arco de verdade. Sem os grampos fechados a carroceria está solta e o cordão é reprovado.', check: ({ mem, av }) => !!(mem.fins && mem.fins['CORDAO-SOLEIRA@PLAY']) && av.cordoes && av.cordoes[3].ok },
  { id: 'hold', trilha: '2 · Conferir e rodar', titulo: 'HOLD e continuar', texto: 'Com um job rodando em PLAY, aperte [HOLD] e depois [START] para continuar.',
    dica: 'O HOLD para o robô com o servo ligado e, se houver arco aberto, apaga o arco. No START o controlador reabre o arco no ponto onde parou e segue o cordão.', check: ({ mem }) => !!mem.hold && mem.partida === 'play' },
  // ---------------------------------------------------------------- 3. programar
  { id: 'job', trilha: '3 · Programar em INFORM', titulo: 'Criar um job e ensinar passos', texto: 'JOB ▸ CREATE NEW JOB, dê um nome. Leve o robô a três posições diferentes e grave cada uma com [ENTER] ([INSERT] + [ENTER] se o cursor não estiver na última linha).',
    dica: 'Cada passo guarda a posição dos seis eixos em pulsos, o tipo de movimento ([MOTION TYPE]: MOVJ, MOVL, MOVC) e a velocidade de play que estava na linha de edição.', check: ({ mem }) => !!mem.jobNovo && (mem.ensinou || 0) >= 3 },
  { id: 'es', trilha: '3 · Programar em INFORM', titulo: 'Instruções de E/S', texto: 'Com [INFORM LIST], insira no seu job um DOUT (grupo IN/OUT) e um WAIT.',
    dica: 'DOUT OT#(1) ON fecha os grampos; WAIT IN#(2)=ON segura o job até o sensor confirmar. Nunca troque o WAIT por um TIMER: o sensor é que diz que o grampo fechou.', check: ({ mem }) => !!(mem.inseriu && mem.inseriu.DOUT && mem.inseriu.WAIT) },
  { id: 'soldar', trilha: '3 · Programar em INFORM', titulo: 'Soldar um cordão com o seu job', texto: 'Ensine o cordão C5 da soleira no seu job: aproximação (MOVJ), início (MOVL), ARCON, fim do cordão (MOVL com V=60), ARCOF e saída. Rode em PLAY até o C5 sair conforme.',
    dica: 'A ponta do arame tem de ficar sobre a junta (até 1,5 mm de desvio), a tocha quase perpendicular à chapa (até 22°) e a velocidade tem de casar com a corrente: com AC=110 A, entre 40 e 90 cm/min.', check: ({ mem, av }) => !!mem.arcoProprio && av.cordoes && av.cordoes[4].ok },
  { id: 'movc', trilha: '3 · Programar em INFORM', titulo: 'Cordão em arco com MOVC', texto: 'Solde o cordão C2 da caixa de roda com o seu job: três passos MOVC seguidos (início, meio e fim do arco), com ARCON depois do primeiro.',
    dica: 'O controlador calcula o círculo que passa pelos três pontos. O primeiro MOVC é alcançado em linha reta; instruções como ARCON entre eles não quebram a série.', check: ({ mem, av }) => !!mem.arcoProprio && av.cordoes && av.cordoes[1].ok },
  { id: 'caltool', trilha: '3 · Programar em INFORM', titulo: 'Calibrar a ferramenta', texto: 'Em ROBOT ▸ TOOL abra a TOOL 01 e use UTILITY ▸ CALIBRATION: encoste a ponta do arame no pino de referência em cinco posturas diferentes (TC1 a TC5) e complete. O resultado deve ficar a menos de 3 mm do real.',
    dica: 'Com a ponta parada no mesmo ponto e a flange em cinco orientações, o controlador calcula onde está o TCP em relação à flange. É assim que se recupera o TCP depois de trocar o pescoço da tocha.', check: ({ mem }) => !!mem.calTool && mem.calTool.desvio < 3 },
  // ---------------------------------------------------------------- 4. processo completo
  { id: 'aprovada', trilha: '4 · Processo completo', titulo: 'Uma carroceria aprovada', texto: 'Rode o job SOLDA-CARROCERIA em PLAY, ciclo 1 CYCLE: a carroceria entra, é grampeada, recebe os 5 cordões, a tocha é limpa e a carroceria sai aprovada.',
    dica: 'O job espera a linha parar e a carroceria chegar (IN#(9) e IN#(1)) com o robô parado: enquanto a carroceria atravessa a cortina de luz em muting, qualquer movimento do robô derruba a proteção.', check: ({ av }) => (av.aprovadas || 0) >= 1 },
  { id: 'tres', trilha: '4 · Processo completo', titulo: 'Três carrocerias em ciclo AUTO', texto: 'Com o ciclo em AUTO (JOB ▸ CYCLE), produza três carrocerias aprovadas seguidas, sem retrabalho e sem colisão.',
    dica: 'A limpeza da tocha a cada carroceria não é opcional: o respingo acumula no bocal, atrapalha o gás e o cordão sai poroso.', check: ({ av, n }) => (av.aprovadas || 0) >= 3 && !av.retrabalho && n.nCol === 0 },
  { id: 'falha', trilha: '4 · Processo completo', titulo: 'Recuperar de uma falha de arco', texto: 'Durante um cordão, simule a falta de gás (gaveta Célula). O robô entra em HOLD. Restabeleça o gás, dê RESET e parta de novo.',
    dica: 'Sem gás o arco é cortado e o controlador segura o robô no ponto da falha. Depois do RESET, o START reabre o arco ali mesmo: o cordão continua sem emenda fora do lugar.', check: ({ mem }) => !!mem.falhaArco && !!mem.recuperou },
  // ---------------------------------------------------------------- 5. rede e CLP
  { id: 'remote', trilha: '5 · Robô em rede com o CLP', titulo: 'Job mestre em REMOTE', texto: 'Chave em REMOTE. Pelo CLP (ou pelo CLP virtual da gaveta Rede): ligue o servo, chame o job mestre, escreva o número do job e dê a partida. O job mestre tem de chegar ao END.',
    dica: 'Em REMOTE o pendant não parte nada: o CLP manda Ext_Servo_On, Call_Master_Job e Ext_Start, e acompanha Servo_On, Top_Master_Job e Running. O número do job chega pelo grupo IG#(3) e o job mestre decide com DIN e CALL.', check: ({ mem }) => !!(mem.fins && mem.fins['MASTER@REMOTE']) },
  { id: 'clp', trilha: '5 · Robô em rede com o CLP', titulo: 'Carroceria aprovada pelo CLP', texto: 'Com o CLP no comando (REMOTE, Num_Job = 1), produza uma carroceria aprovada.',
    dica: 'O CLP supervisiona o processo sem depender do job: Carroceria_Na_Estacao, Grampos_Fechados, Arc_On, Gas_Shortage e o Contador_Carrocerias chegam prontos no telegrama.', check: ({ mem }) => !!mem.aprovRemote },
];

module.exports = { MISSOES };
