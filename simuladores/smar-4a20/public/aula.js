/**
 * AULA GUIADA — cada passo prepara a cena (câmera, instrumento, comando) e faz uma pergunta.
 * ctx: { emit, selecionar, vista, raioX, aba }
 */
export const PASSOS = [
  {
    titulo: '1 · A malha de 4 a 20 mA',
    texto: 'Cada transmissor está em série com a fonte de 24 Vcc e com a entrada do CLP. A corrente é o sinal: 4 mA é 0 % e 20 mA é 100 % da faixa. Veja os valores em mA nos rótulos.',
    preparar: c => { c.emit('ajuste_rapido'); c.vista('geral'); c.aba('aula'); },
    pergunta: 'Por que o zero da medição é 4 mA e não 0 mA?',
    opcoes: ['Porque 0 mA gastaria mais energia', 'Para o CLP distinguir 0 % de medição de um fio rompido', 'Porque o cartão analógico não lê abaixo de 4 mA'],
    certa: 1, porque: 'É o "zero vivo": com 0 mA o CLP sabe que a malha abriu. Além disso, os 4 mA alimentam o próprio transmissor a 2 fios.',
  },
  {
    titulo: '2 · Nível por pressão hidrostática (LIT-101)',
    texto: 'O LD301 flangeado mede o peso da coluna de água no fundo do tanque. A faixa calibrada é 0 a 2500 mmH2O. Ligue o Raio-X e veja o diafragma sensor dentro da célula.',
    preparar: c => { c.selecionar('LIT-101'); c.raioX(true); c.aba('aula'); },
    pergunta: 'Com 1250 mmH2O no fundo e a faixa de 0 a 2500 mmH2O, qual é a corrente?',
    opcoes: ['10 mA', '12 mA', '12,5 mA'], certa: 1, porque: '50 % da faixa: 4 + 0,5 × 16 = 12 mA. O erro comum é fazer 0,5 × 20 = 10 mA e esquecer o zero vivo.',
  },
  {
    titulo: '3 · Vazão por placa de orifício (FIT-102)',
    texto: 'A placa de orifício cria um ΔP que cresce com o QUADRADO da vazão. Por isso o LD301 usa a função SQR (raiz quadrada): a saída fica proporcional à vazão.',
    preparar: c => { c.raioX(false); c.selecionar('FIT-102'); c.aba('aula'); },
    pergunta: 'Se a vazão cair para a metade, o ΔP na placa cai para quanto?',
    opcoes: ['Metade (50 %)', 'Um quarto (25 %)', 'Raiz de 2 (71 %)'], certa: 1, porque: 'ΔP ∝ Q². Metade da vazão dá (0,5)² = 25 % do ΔP. Sem a raiz, o CLP leria 25 % em vez de 50 %.',
  },
  {
    titulo: '4 · Temperatura com Pt100 (TIT-103)',
    texto: 'O TT301 mede a resistência do Pt100 dentro do poço. Na aba Instrumentos, no Configurador, troque o sensor para 2 fios e veja a leitura subir cerca de 3 °C. Volte para 3 fios e retorne à aba Aula.',
    preparar: c => { c.selecionar('TIT-103'); c.aba('aula'); },
    pergunta: 'Para que serve o terceiro fio do Pt100?',
    opcoes: ['Para alimentar o sensor', 'Para compensar a resistência dos cabos', 'Para aterrar a blindagem'], certa: 1, porque: 'A 2 fios a resistência do cabo soma na medição. Com 3 fios o transmissor mede o cabo e desconta.',
  },
  {
    titulo: '5 · Posicionador de válvula (FY-104)',
    texto: 'Aqui o sentido se inverte: o CLP MANDA 4 a 20 mA e o FY301 posiciona a haste. Ele é alimentado pela própria malha. Com o Raio-X, veja o obturador subir e descer.',
    preparar: c => { c.raioX(true); c.selecionar('FY-104'); c.aba('aula'); },
    pergunta: 'O que acontece se a corrente cair abaixo de 3,8 mA?',
    opcoes: ['A válvula fica onde estava', 'O posicionador desliga e a mola leva a válvula à posição de falha', 'A válvula abre 100 %'], certa: 1, porque: 'Sem os 3,8 mA mínimos o FY301 desliga e a saída de ar vai a zero. Numa válvula "ar abre", a mola fecha.',
  },
  {
    titulo: '6 · Falha de malha (NAMUR NE43)',
    texto: 'Foi injetada uma falha de sensor no LIT-101. A corrente foi para 3,6 mA: fora da faixa de medição, de propósito. O CLP fechou a válvula e ligou o alarme.',
    preparar: c => { c.raioX(false); c.selecionar('LIT-101'); c.emit('falha', { tag: 'LIT-101', tipo: 'sensor' }); c.aba('aula'); },
    pergunta: 'Como o programa do CLP deve tratar 3,6 mA?',
    opcoes: ['Como nível zero', 'Como falha do instrumento: alarmar e levar a malha para o estado seguro', 'Como ruído: ignorar'], certa: 1, porque: 'Pela NE43, ≤ 3,6 mA ou ≥ 21 mA é falha. Tratar como "nível zero" faria o PID abrir a válvula toda e transbordar o tanque.',
    sair: c => c.emit('falha', { tag: 'LIT-101', tipo: null }),
  },
  {
    titulo: '7 · Ajuste local com a chave magnética',
    texto: 'No instrumento 3D (ou no frontal da aba Instrumentos): clique na plaqueta para girá-la, clique em Z para colocar a chave e veja as opções passarem. Tire a chave na opção desejada e use S para atuar.',
    preparar: c => { c.selecionar('FIT-102'); c.aba('aula'); },
    pergunta: 'Qual é o papel de cada orifício?',
    opcoes: ['Z atua e S percorre', 'Z percorre as opções e S atua na opção mostrada', 'Os dois fazem a mesma coisa'], certa: 1, porque: 'Z (zero) navega e S (span) atua. No ajuste simples de fábrica, Z faz o zero e S faz o span com a pressão aplicada.',
  },
  {
    titulo: '8 · O motor por dentro',
    texto: 'A bomba e o agitador usam um motor de indução trifásico com rotor de gaiola de esquilo. Arraste "Vista explodida" e passe o mouse na legenda para achar cada peça.',
    preparar: c => { c.vista('motor'); c.aba('aula'); },
    pergunta: 'Qual conjunto gira quando o motor é ligado?',
    opcoes: ['Carcaça e estator', 'Eixo, rotor com a gaiola e ventilador', 'Só o ventilador'], certa: 1, porque: 'O estator (núcleo e enrolamento) fica parado e cria o campo girante. O rotor de gaiola, preso ao eixo, é arrastado por ele.',
  },
];
