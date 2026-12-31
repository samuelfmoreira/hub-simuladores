/* Laboratório de Comandos Elétricos - módulo 11: CLP e Ladder. O mesmo comando que foi feito com fios passa a ser um programa no S7-1200. */
(function (g) {
  'use strict';
  const SIM = g.SIM, { L, F, A, P, M, H } = SIM.curso, CUR = SIM.CURSOS.comandos, AU = CUR.aulas, m = CUR.modulos.length, MT = SIM.CLP.MONTAGENS, PRG = SIM.CLP.PRG;
  const aula = (id, t, s, min, pecas, pas, o) => AU.push({ m, id, t, s, min, pecas, pas, ...o }), clp = (b) => b.comp('CLP1'), rt = (b) => SIM.clpDe(clp(b));
  /** o programa do aluno passa na prova? (qualquer Ladder que faça o que se pede serve, não precisa ser igual ao pronto) */
  const passa = (prova) => (b) => (clp(b).st.prog || []).length > 0 && !SIM.clpTesta(clp(b).st.prog, prova), grava = (id) => [(b) => { SIM.clpPrograma(b, 'CLP1', PRG(id)); }, 0.3];
  const viva = (b) => H.viva(b) && H.lig(b, 'Q1') && clp(b).st.on, IRED = 'X1:1 Q1:1 0.6', liga = () => A('Energize', 'Ligue a chave geral e o disjuntor Q1. O LED RUN/STOP do CLP fica verde.', IRED, viva);
  const FONTE = 'X1.L1>Q1.1 X1.L2>Q1.3 Q1.2>G1.L Q1.4>G1.N X1.PE>G1.PE', CPU = 'G1.P>CLP1.Lp:vermelho G1.M>CLP1.M:preto X1.PE>CLP1.PE';
  const OK = { 'I0.1': 1, 'I0.2': 1 };

  aula('clp-primeiro', 'O primeiro programa', 'Entrada, programa e saída: o caminho do sinal no CLP', 12, 'X1 Q1:disj2 G1:fonte CLP1:clp | S1:bot.verde H1:sinal.verde |', [
    L('O que muda com o CLP', 'No comando com fios, a lógica está na ligação: mudar a lógica é mudar os fios. No CLP cada botão vai sozinho para uma **entrada** e cada carga sai sozinha de uma **saída**. Quem decide o que liga o quê é o **programa**.', { tab: [['Parte', 'O que faz'], ['L+ e M', 'alimentam a CPU com 24 Vcc'], ['I0.0 a I1.5', '14 entradas: leem 24 Vcc em relação ao comum 1M'], ['Q0.0 a Q1.1', '10 saídas: contatos de relé entre o comum (1L ou 2L) e o borne'], ['Programa', 'lido de cima para baixo, 100 vezes por segundo']] }),
    F('Alimente a fonte e a CPU', 'Duas fases passam pelo disjuntor e entram na fonte. Os 24 Vcc da fonte vão para L+ e M.', `${FONTE} ${CPU}`), A('Energize', 'Chave geral e Q1. O LED RUN/STOP acende.', IRED, viva),
    M('24 V na CPU', 'Em V⎓ (tensão contínua), vermelha em L+ e preta em M.', 'CC', 'CLP1.Lp', 'CLP1.M', [23, 25], { ex: 'A CPU funciona de 20,4 a 28,8 Vcc.' }),
    F('Ligue uma entrada', 'O +24 V passa pelo contato NA do botão e chega em I0.0. Para a entrada enxergar esse 24 V, o comum 1M precisa estar no 0 V.', 'G1.P>S1.13:vermelho S1.14>CLP1.I00:azul G1.M>CLP1.1M:preto'),
    A('Veja o LED da entrada', 'Aperte S1 e olhe a frente do CLP: o LED **.0** da fileira DI a acende. Ainda não há programa: a saída não faz nada.', 'S1+ 0.4 S1- 0.3', (b, q) => { if (rt(b).I[0]) q.a = 1; return !!q.a && !b.comp('S1').st.ap; }),
    F('Ligue uma saída', 'A saída é um contato: o +24 V entra pelo comum 1L e, quando o relé Q0.0 fecha, sai para o sinaleiro.', 'G1.P>CLP1.1L:vermelho CLP1.Q00>H1.X1 H1.X2>G1.M:preto'),
    A('Escreva o programa', 'Abra a tela **CLP · Ladder** e toque em **+ Network**. Toque no **+** da linha, escolha **%I0.0**, e deixe a bobina em **%Q0.0**. Se preferir, escolha "Entrada acende a saída" em **Programas prontos**.', grava('direto'), passa([{ I: { 'I0.0': 0 }, Q: { 'Q0.0': 0 } }, { I: { 'I0.0': 1 }, Q: { 'Q0.0': 1 } }, { I: { 'I0.0': 0 }, Q: { 'Q0.0': 0 } }]), { tela: 'clp', ex: 'Com a CPU em RUN o editor mostra em verde o que está conduzindo.' }),
    A('Teste', 'Segure S1: H1 acende. Solte: apaga. O sinal passou pelo botão, pela entrada, pelo programa e pelo relé.', 'S1+ 0.6 S1- 0.5', (b, q) => { if (H.ac(b, 'H1') && b.comp('S1').st.ap) q.a = 1; return !!q.a && !H.ac(b, 'H1'); }),
    P('O LED da entrada acende, o programa está certo e em RUN, o LED da saída Q0.0 acende, mas H1 não. Onde procurar?', ['No botão S1', 'No comum 1L e nos fios da saída até o sinaleiro', 'No comum 1M'], 1, 'O LED da saída mostra que o relé fechou. Se a carga não liga, falta tensão no comum 1L ou há fio solto entre Q0.0, H1 e o 0 V.'),
  ], { res: ['Entrada lê 24 V em relação ao 1M', 'Saída a relé é um contato entre o comum e o borne', 'O programa liga uma coisa à outra'] });

  aula('clp-selo', 'Partida direta pelo CLP', 'O selo vira um contato do programa', 12, MT['clp-direta'].pecas, [
    L('O mesmo circuito, de outro jeito', 'A força é igual à da partida direta. No comando, S1, S0 e o contato 95-96 do térmico vão cada um para uma entrada. A contatora K1 tem bobina de 24 Vcc e é ligada pela saída Q0.0.'),
    F('Entradas', 'S1 (NA) em I0.0, S0 (NF) em I0.1 e o 95-96 do térmico (NF) em I0.2. O comum 1M vai no 0 V.', 'G1.M>CLP1.1M:preto G1.P>S1.13:vermelho S1.14>CLP1.I00:azul G1.P>S0.21:vermelho S0.22>CLP1.I01:azul G1.P>FT1.95:vermelho FT1.96>CLP1.I02:azul'),
    F('Saídas', '+24 V no comum 1L. Q0.0 na bobina de K1, Q0.1 no sinaleiro verde e Q0.2 no vermelho.', 'G1.P>CLP1.1L:vermelho CLP1.Q00>K1.A1 K1.A2>G1.M:preto CLP1.Q01>H1.X1 H1.X2>G1.M:preto CLP1.Q02>H2.X1 H2.X2>G1.M:preto'), liga(),
    A('Olhe as entradas antes de programar', 'Sem apertar nada, os LEDs **.1** e **.2** já estão acesos: S0 e o térmico são contatos fechados. Isso é de propósito.', 0.3, (b) => rt(b).I[1] && rt(b).I[2] && !rt(b).I[0]),
    A('Programe o selo', 'Em **CLP · Ladder**: network com %I0.0 em paralelo com %Q0.0 (toque no contato e em **+ Ramo em paralelo**), depois %I0.1 e %I0.2 em série, e a bobina %Q0.0. Ou use "Partida direta com selo" em **Programas prontos**.', grava('selo'), passa([{ I: OK }, { I: { 'I0.0': 1 }, Q: { 'Q0.0': 1 } }, { I: { 'I0.0': 0 }, Q: { 'Q0.0': 1 } }, { I: { 'I0.1': 0 }, Q: { 'Q0.0': 0 } }, { I: { 'I0.1': 1 }, Q: { 'Q0.0': 0 } }, { I: { 'I0.0': 1 }, t: 0.2 }, { I: { 'I0.0': 0, 'I0.2': 0 }, Q: { 'Q0.0': 0 } }]), { tela: 'clp', ex: 'S0 e o térmico entram no programa como contatos abertos (NA): eles conduzem enquanto a entrada tem 24 V.' }),
    A('Parta', 'Toque em S1 e solte.', 'S1! 1.6', (b) => H.rpm(b) > 1600 && !b.comp('S1').st.ap), A('Pare', 'Toque em S0.', 'S0! 0.6', (b) => !H.lig(b, 'K1') && !b.comp('S0').st.ap),
    P('S0 é um contato NF ligado na entrada, e no programa ele aparece como contato aberto. Por que não usar um botão NA e um contato fechado no programa?', ['Dá no mesmo', 'Com NF, um fio partido ou solto para o motor; com NA, o botão de parar deixaria de funcionar sem ninguém perceber', 'Porque o CLP não aceita NA'], 1, 'Quem para a máquina tem que falhar para o lado seguro: sem 24 V na entrada, o programa desliga.'),
    L('O diagrama', 'O CLP aparece no diagrama com as entradas de um lado e os contatos das saídas do outro.', { tela: 'diagrama' }),
  ], { base: `${MT['clp-direta'].fios.split(' G1.P>CLP1.1L')[0].replace(' G1.M>CLP1.1M:preto', '')}`, res: ['Selo: contato da própria saída em paralelo com o botão de ligar', 'Botão de parar e térmico: NF no fio, NA no programa'] });

  aula('clp-reversora', 'Reversão com intertravamento', 'Duas saídas que nunca podem fechar juntas', 12, MT['clp-reversora'].pecas, [
    L('Intertravamento em dois lugares', 'Se K1 e K2 fecharem juntas há curto entre duas fases. O programa impede (contato fechado de uma saída na linha da outra), mas programa pode ter erro e contatora pode colar. Por isso os fios também impedem: a bobina de K1 passa pelo contato 21-22 de K2, e a de K2 pelo 21-22 de K1.'),
    liga(),
    A('Programe a reversão', 'Dois networks com selo: %I0.0 liga %Q0.0 e %I0.3 liga %Q0.1. Em cada um, ponha em série o contato **fechado** da outra saída. Ou use "Reversão com intertravamento" em **Programas prontos**.', grava('reversora'), passa([{ I: OK }, { I: { 'I0.0': 1 }, t: 0.2, Q: { 'Q0.0': 1, 'Q0.1': 0 } }, { I: { 'I0.0': 0, 'I0.3': 1 }, t: 0.2, Q: { 'Q0.0': 1, 'Q0.1': 0 } }, { I: { 'I0.3': 0, 'I0.1': 0 }, t: 0.2, Q: { 'Q0.0': 0, 'Q0.1': 0 } }, { I: { 'I0.1': 1 }, t: 2 }, { I: { 'I0.3': 1 }, t: 0.2, Q: { 'Q0.1': 1, 'Q0.0': 0 } }]), { tela: 'clp' }),
    A('Sentido horário', 'Toque em S1.', 'S1! 1.8', (b) => H.rpm(b) > 1600), A('Tente inverter com o motor girando', 'Toque em S2: nada muda. Pare com S0 e espere o motor parar.', 'S2! 0.4 S0! 3.5', (b, q) => { if (H.rpm(b) > 1600 && b.comp('S2').st.ap) q.a = 1; return !!q.a && !H.lig(b, 'K1') && Math.abs(H.rpm(b)) < 60; }),
    A('Sentido anti-horário', 'Agora toque em S2.', 'S2! 1.8', (b) => H.rpm(b) < -1600),
    A('Pare', 'Toque em S0.', 'S0! 0.6', (b) => !H.lig(b, 'K1') && !H.lig(b, 'K2')),
    P('O programa já tem o intertravamento. Para que servem os contatos 21-22 das contatoras nos fios?', ['Para nada, é repetição', 'Protegem se o programa estiver errado ou se uma contatora ficar colada', 'Para economizar saídas'], 1, 'Intertravamento de segurança é sempre elétrico. O do programa só evita o comando errado.'),
  ], { base: MT['clp-reversora'].fios, res: ['Intertravamento no programa e nos contatos', 'Inverter só com o motor parado'] });

  aula('clp-yd', 'Estrela-triângulo com temporizador', 'O relé de tempo vira um bloco TON', 12, MT['clp-yd'].pecas, [
    L('O tempo dentro do programa', 'Na estrela-triângulo com fios, um relé de tempo troca as contatoras. No CLP o tempo é um bloco **TON**: quando a entrada IN conduz, ele conta; ao chegar em PT, a saída Q liga. Mudar o tempo é mudar um número.', { tab: [['Saída', 'Contatora'], ['Q0.0', 'K1: rede'], ['Q0.1', 'K2: triângulo'], ['Q0.2', 'K3: estrela']] }),
    liga(),
    A('Programe', 'Use "Estrela-triângulo com temporizador" em **Programas prontos** e leia os cinco networks: K1 com selo, o TON da estrela, K3 enquanto o tempo não acaba, a pausa e K2.', grava('yd'), passa([{ I: OK }, { I: { 'I0.0': 1 }, t: 0.2, Q: { 'Q0.0': 1, 'Q0.2': 1, 'Q0.1': 0 } }, { I: { 'I0.0': 0 }, t: 12, Q: { 'Q0.0': 1, 'Q0.1': 1, 'Q0.2': 0 } }, { I: { 'I0.1': 0 }, t: 0.2, Q: { 'Q0.0': 0, 'Q0.1': 0, 'Q0.2': 0 } }]), { tela: 'clp' }),
    A('Parta e acompanhe', 'Toque em S1 e olhe o editor: o ET do temporizador sobe até o PT, K3 solta e K2 entra.', 'S1! 7', (b) => H.rpm(b) > 1700 && H.lig(b, 'K2') && !H.lig(b, 'K3'), { le: (b) => `${Math.round(H.rpm(b))} rpm · ${H.lig(b, 'K3') ? 'estrela' : H.lig(b, 'K2') ? 'triângulo' : 'parado'}` }),
    A('Pare', 'Toque em S0.', 'S0! 0.6', (b) => !H.lig(b, 'K1')),
    P('O motor demora 8 s para acelerar com a carga nova. O que mudar?', ['Trocar o relé de tempo', 'O PT do TON da estrela: toque no bloco e ponha um valor maior', 'Refazer a ligação das contatoras'], 1, 'A troca para o triângulo deve acontecer perto da rotação nominal. No CLP, é só mudar o PT.'),
  ], { base: MT['clp-yd'].fios, res: ['TON: atraso para ligar', 'O tempo é um número do programa'] });

  CUR.modulos.push(['CLP e Ladder', 'S7-1200: entradas, saídas, selo, intertravamento e temporizador']);
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
