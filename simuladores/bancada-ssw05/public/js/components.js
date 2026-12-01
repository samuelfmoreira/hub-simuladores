/* =====================================================================
   COMPONENTS.JS — Ficha de cada componente do kit (foto real + explicação)
   Usada pelo botão direito no painel 2D, no 3D e no diagrama.
   ===================================================================== */
(function (global) {
  'use strict';
  const IMG = '/img/componentes/';
  const imgSrc = f => (global.SSW_IMG && global.SSW_IMG[f]) || IMG + f; // no HTML offline as fotos vêm embutidas

  const C = {};

  C.SSW = {
    nome: 'Soft-Starter WEG SSW-05 Plus (3 A)',
    fabricante: 'WEG · módulo Labtronix', fotos: [['ssw05-frente-detalhe.jpg', 'Frente com a porta aberta: dip-switches, reset, trimpots e LEDs'], ['ssw05-modulo.jpg', 'Módulo do kit com a SSW-05 e os bornes'], ['ssw05-angulo.jpg', 'Base azul parafusada no painel; cabos entram por cima'], ['ssw05-lateral-porta.jpg', 'Porta fechada: WEG SSW 05 Soft-Starter Plus'], ['ssw05-bornes.jpg', 'Bornes do módulo']],
    oque: 'Chave de partida estática para motores de indução trifásicos. Em vez de aplicar a tensão plena de uma vez (partida direta), ela aumenta a tensão gradualmente por tiristores (rampa de aceleração) e, ao chegar a 100 %, fecha relés internos de by-pass que passam a conduzir a corrente — os tiristores descansam. O modelo do kit é a <b>SSW050003T2246TPZ</b>: 3 A, entrada 220–460 Vca, firmware V2.32.',
    bornes: [
      ['1/L1, 3/L2, 5/L3', 'Entrada de potência (R, S, T). 220–460 Vca trifásica. Exige sequência de fase direta se a proteção Phase Seq estiver habilitada.'],
      ['2/T1, 4/T2, 6/T3', 'Saída para o motor (U, V, W). Trocar duas fases aqui inverte o sentido de rotação sem gerar falha.'],
      ['A1, A2', 'Alimentação da eletrônica: 90 a 250 Vca (fase + neutro na rede 380 V). Duas fases (380 V) queimam a eletrônica.'],
      ['D1 (DI1)', 'Aciona / Desaciona — comando por nível, 90–250 Vca referidos a A2. Use a mesma fase de A1.'],
      ['D2 (DI2)', 'Reset — pulso ≥ 0,5 s, 90–250 Vca referidos a A2.'],
      ['13 – 14/23', 'Relé "Operação" (contato NA seco, 1 A 250 Vca): fecha ao receber o comando de aciona; abre no fim da desaceleração ou no desaciona.'],
      ['14/23 – 24', 'Relé "Tensão plena" (NA seco): fecha quando o motor está com 100 % da tensão (by-pass).']
    ],
    ajustes: [
      ['Pedestal Voltage', '30–80 % da tensão: tensão inicial da rampa. Ajuste para o motor começar a girar logo no comando.'],
      ['Accel Time', '1–20 s: duração da rampa de aceleração. A chave suporta 3 × In por 10 s.'],
      ['Decel Time', 'OFF–20 s: rampa de desaceleração (só para bombas, contra golpe de aríete).'],
      ['Motor Current', '30–100 %: I<sub>motor</sub> / I<sub>SSW</sub>. Define todas as proteções do motor. Kit: 1,55 A / 3 A = 52 %.'],
      ['Dip 1–5', 'Habilitam Overcurrent, Phase Loss, Phase Seq, Stall e Overload (fábrica: todas ON).'],
      ['Dip 6', 'MAN: reset pelo botão/D2. AUTO: reset automático (15 min; sobrecarga: após resfriar; Phase Seq: nunca).']
    ],
    leds: [
      ['READY', 'Aceso: pronta ou em tensão plena. Piscando: em rampa.'], ['RUN', 'Motor com tensão plena (by-pass fechado).'],
      ['FAULT', 'Falha. Aceso fixo com um LED de proteção; piscando N vezes = falha interna (1 frequência, 2 subtensão, 3 by-pass aberto, 4 sobrecorrente antes do by-pass, 5 sobrecorrente no by-pass, 6 sobrecarga nos tiristores).'],
      ['OVERCURRENT', 'I > 3 × ajustada por > 1 s em regime.'], ['PHASE LOSS', 'Falta de fase na entrada ou saída, ou I < 30 % da ajustada, por 1 s.'],
      ['PHASE SEQ', 'Sequência R-S-T incorreta. Sem reset automático.'], ['STALL', 'Rotor bloqueado: I ≥ 2 × ajustada na transição para o by-pass.'], ['OVERLOAD', 'Imagem térmica classe 10 excedida.']
    ],
    dicas: ['Ajuste Motor Current antes de qualquer teste: com 100 % o motor de 1,55 A fica desprotegido.', 'Reset só após falha: com o motor em regime o reset abre os relés de by-pass sob carga.', 'A SSW-05 não é dispositivo de parada de emergência (EN 60204).', 'Carga leve (bombas, ventiladores): para cargas pesadas consulte a WEG.'],
    manual: 'Itens 4, 5, 11 a 16 do manual.'
  };

  C.MOTOR = {
    nome: 'Motor de indução trifásico Eberle URL71B4 — 3/4 cv',
    fabricante: 'Eberle · módulo Labtronix', fotos: [['motor.jpg', 'Motor com disco de inércia na caixa de acrílico'], ['motor-placa.jpg', 'Placa de identificação'], ['motor-bornes.jpg', 'Placa de bornes do módulo (1U1…6W2 + PE)']],
    oque: 'Motor assíncrono de 4 polos (1800 rpm síncrona, 1675 rpm nominal), 0,55 kW, 60 Hz, dupla tensão <b>220 V Δ / 380 V Y</b>, 2,70 / 1,55 A, Ip/In = 5,0, rendimento 79 %, cos φ 0,68, FS 1,25, isolação F, IP55. Os seis terminais das três bobinas vêm para a placa de bornes, o que permite montar o fechamento em estrela ou triângulo.',
    bornes: [
      ['1/U1 – 4/U2', 'Bobina U (fase 1).'], ['2/V1 – 5/V2', 'Bobina V (fase 2).'], ['3/W1 – 6/W2', 'Bobina W (fase 3).'],
      ['PE (verde)', 'Aterramento da carcaça — obrigatório antes de energizar.'],
      ['Estrela (380 V)', 'U2-V2-W2 unidos entre si; U1, V1, W1 nas saídas T1, T2, T3. Cada bobina recebe 380/√3 = 220 V.'],
      ['Triângulo (220 V)', 'U1-W2, V1-U2, W1-V2 em pares; cada par numa fase. Só para rede 220 V entre fases.']
    ],
    dicas: ['Na bancada 380 V o motor em triângulo recebe 380 V por bobina: corrente altíssima, OVERLOAD/OVERCURRENT e, sem proteção, motor queimado.', 'Sentido de rotação: sequência L1-L2-L3 em U1-V1-W1 = horário. Troque duas fases na saída da SSW para inverter.', 'No kit o eixo gira em vazio (só o disco): a corrente fica em ~65–70 % da nominal (corrente de magnetização).'],
    manual: 'Tabela do item 6 (potências) — SSW-05.3 para 0,75 cv em 220 V ou 1,5 cv em 380 V.'
  };

  C.FONTE = {
    nome: 'Alimentação da bancada',
    fabricante: 'Auttom', fotos: [['fonte.jpg', 'Bornes de alimentação CA e CC']],
    oque: 'Painel de distribuição da bancada. À esquerda a rede trifásica <b>L1, L2, L3, N e PE</b> (bornes duplos para facilitar derivações); à direita a fonte CC <b>24 Vcc, 10 Vcc e 0 Vcc</b> para comando e sinalização. A bancada simulada é 380 V entre fases / 220 V fase-neutro (configurável no servidor).',
    bornes: [['L1, L2, L3 (brancos)', 'Fases. Entre duas fases: 380 V. Fase-neutro: 220 V.'], ['N (azul)', 'Neutro. Com uma fase fornece os 220 Vca de A1-A2 e das entradas D1/D2.'], ['PE (verde)', 'Terra de proteção. Fase ou neutro no PE desarma o DR.'], ['24 Vcc (vermelho)', 'Positivo da fonte de comando: lâmpadas, bobinas KA.'], ['10 Vcc', 'Fonte auxiliar de 10 V (as lâmpadas só brilham fraco).'], ['0 Vcc (preto)', 'Negativo/retorno da fonte CC.']],
    dicas: ['Curto entre fases, fase-neutro ou rede CA na fonte CC desarma o disjuntor da bancada — clique nele para rearmar depois de corrigir.', 'Convenção de cores dos cabos: PE verde, neutro azul, fases pretas/brancas, 24 Vcc vermelho, 0 V preto.'],
    manual: 'Item 11: o transformador T1 só é necessário se a rede não tiver 90–250 Vca disponível; para 380 V, use neutro e uma fase.'
  };

  C.BANCADA = {
    nome: 'Comando da bancada: chave geral, disjuntor, DR e emergência',
    fabricante: 'Schneider · Auttom / Labtronix', fotos: [['bancada.jpg', 'Régua superior da bancada'], ['modulo-cassete.jpg', 'Cada módulo é um "cassete": placa de alumínio na frente, laterais de plástico verde-limão e guias de alumínio em cima e embaixo'], ['quadro-encaixe.jpg', 'Os cassetes deslizam entre os perfis horizontais do quadro; o vão escuro é o lugar de um módulo retirado']],
    oque: 'A bancada é um quadro de perfis de alumínio onde os módulos ("cassetes") são encaixados lado a lado e podem ser trocados conforme a prática. Protege e energiza a bancada. A <b>chave geral</b> liga L1/L2/L3/N e a fonte CC. O <b>disjuntor tripolar C10</b> desarma em curto-circuito; o <b>DR 30 mA</b> desarma com fuga para o PE; a <b>emergência da bancada</b> corta tudo.',
    bornes: [['Chave geral', 'Clique para ligar/desligar. O LED "bancada" indica energizada.'], ['Disjuntor / DR', 'Quando desarmado, aparece o aviso; clique para rearmar após corrigir o curto.'], ['Emergência', 'Trava a bancada desligada.']],
    dicas: ['Ligue a chave geral só depois de conferir a montagem — como na bancada real.'],
    manual: 'Item 18.2.2: a instalação deve prever seccionamento próximo e visível da soft-starter.'
  };

  C.KA = {
    nome: 'Contatores auxiliares KA1 a KA6 — Schneider CA3KN22BD (2NA + 2NF, bobina 24 Vcc)',
    fabricante: 'Schneider Electric · Auttom / Labtronix', fotos: [['contator-detalhe.jpg', 'CA3KN22BD: 13NO 21NC 31NC 43NO +A1 em cima; 14NO 22NC 32NC 44NO −A2 embaixo; indicador azul no centro'], ['contator-painel.jpg', 'Jumpers vermelhos ligam os bornes do relé ao bloco de pinos do painel'], ['contator-angulo.jpg', 'Fixação em suporte de trilho DIN'], ['ka-banco.jpg', 'Banco de 6 relés auxiliares'], ['ka-detalhe.jpg', 'Detalhe do CA3KN22BD']],
    oque: 'Relé/contator auxiliar de comando. Quando a bobina (A1-A2) recebe 24 Vcc, os contatos NA (13-14, 43-44) fecham e os NF (21-22, 31-32) abrem. Os contatos são secos e suportam até 230 Vca — por isso servem de <b>interface</b> entre o comando em 24 Vcc e as entradas 220 Vca da SSW-05, e permitem lógica (selo, intertravamento, inversão de sinal).',
    bornes: [['A1(+) / A2(−)', 'Bobina 24 Vcc. Em 220 Vca queima.'], ['13-14 e 43-44', 'Contatos NA (abertos em repouso).'], ['21-22 e 31-32', 'Contatos NF (fechados em repouso).']],
    dicas: ['Selo: contato NA do próprio relé em paralelo com o botão liga.', 'Nunca ligue um contato NF do relé em série com a própria bobina: ele oscila.', 'O indicador azul no relé fica verde no simulador quando a bobina está energizada.'],
    manual: 'Item 11.2 do manual usa um contator K1 para o comando.'
  };

  C.KC = {
    nome: 'Contator de potência KM1 — Schneider LC1D09BD (bobina 24 Vcc) · módulo "Contator 3P 9A"',
    fabricante: 'Schneider Electric · módulo Labtronix', fotos: [['contator-3p-9a.jpg', 'Módulo "Contator 3P 9A": contator à esquerda, bornes de comando (13, 21, A1 / 14, 22, A2) e de potência (1, 3, 5 / 2, 4, 6) à direita'], ['contator-3p-9a-lateral.jpg', 'LC1D09BD com tampa transparente; cabos ligam os bornes do contator ao painel']],
    oque: 'Contator tripolar de potência TeSys LC1D09BD: 9 A em AC-3 (≈ 4 kW em 380 V), bobina 24 Vcc e contatos auxiliares 1 NA + 1 NF incorporados. Quando a bobina (A1-A2) recebe 24 Vcc, os <b>três contatos principais</b> (1-2, 3-4, 5-6 — bornes brancos) fecham e ligam a rede direto ao motor: é o componente da <b>partida direta</b>, em que o motor recebe 100 % da tensão de uma vez e a corrente de partida chega a Ip/In = 5 × a nominal. A janela da tampa transparente mostra o indicador mecânico (no simulador, verde = bobina energizada).',
    bornes: [['1-2, 3-4, 5-6 (brancos)', 'Contatos principais NA de potência. Entrada 1/3/5 na rede (L1, L2, L3), saída 2/4/6 no motor.'], ['13-14', 'Auxiliar NA — selo do comando.'], ['21-22', 'Auxiliar NF — intertravamento.'], ['A1(+) / A2(−)', 'Bobina 24 Vcc. Em 220 Vca queima.']],
    dicas: ['Partida direta: L1/L2/L3 → 1/3/5; 2/4/6 → U1/V1/W1; comando S0 (NF) + S1 (NA) com selo 13-14 em paralelo com S1.', 'Para comparar com a soft-starter: depois da partida direta clique em "Fixar curva" no gráfico e faça a partida com a SSW-05.', 'Nunca ligue a saída da SSW-05 e o contator de partida direta no mesmo motor sem intertravamento.', 'Na bancada real a partida direta deve ter relé térmico ou disjuntor-motor; no kit a proteção é o disjuntor da bancada.'],
    manual: 'Item 11.2 do manual da SSW-05 usa um contator K1 (CWM09 para o modelo de 3 A).'
  };

  C.BOT = {
    nome: 'Botões sem retenção S1 (verde NA), S0 (vermelho NF) e S2 (preto NA+NF)',
    fabricante: 'Labtronix', fotos: [['botoes.jpg', 'Módulo de botões']],
    oque: 'Botoeiras pulsantes (retorno automático por mola). <b>S1</b> tem um contato NA (13-14): fecha enquanto pressionado. <b>S0</b> tem um contato NF (11-12): abre enquanto pressionado. <b>S2</b> tem um NA (13-14) e um NF (21-22). Os contatos suportam 230 Vca — podem ficar tanto no circuito 24 Vcc quanto no 220 Vca da SSW-05.',
    bornes: [['S1 13-14', 'NA — botão "liga".'], ['S0 11-12', 'NF — botão "desliga" (em série no selo).'], ['S2 13-14 / 21-22', 'NA + NF — usado como reset em D2 nos exercícios.']],
    dicas: ['Como D1 da SSW-05 é por nível, botoeiras precisam de selo (KA ou relé de operação da própria chave).', 'No simulador: pressione e segure com o mouse.'],
    manual: 'Itens 11.2 e 11.3.'
  };

  C.SA = {
    nome: 'Módulo Sinalização / Acionamento — S3, S4, H4, H5',
    fabricante: 'Auttom', fotos: [['sinalizacao-acionamento.jpg', 'Dois botões (NA + NF cada) e duas lâmpadas 24 Vcc']],
    oque: 'Dois botões pulsantes (verde S3 e vermelho S4), cada um com um contato NA (13-14) e um NF (21-22), e duas lâmpadas piloto 24 Vcc (H4 verde, H5 vermelha).',
    bornes: [['S3/S4 13-14', 'Contato NA.'], ['S3/S4 21-22', 'Contato NF.'], ['H4/H5 X1-X2', 'Lâmpada LED 24 Vcc (X1 +, X2 −).']],
    dicas: ['Lâmpadas em 220 Vca queimam no simulador (e na bancada real).'],
    manual: ''
  };

  C.SC = {
    nome: 'Módulo Sinalização / Comutação 2P — SEL1, SEL2, H6, H7',
    fabricante: 'Auttom', fotos: [['sinalizacao-comutacao.jpg', 'Duas lâmpadas amarelas e duas seletoras 0/1']],
    oque: 'Duas chaves seletoras de duas posições com retenção (0 / 1), cada uma com um contato NA (13-14, fecha na posição 1) e um NF (21-22, abre na posição 1), e duas lâmpadas amarelas 24 Vcc.',
    bornes: [['SEL 13-14', 'NA — fecha na posição 1. Usado para acionar D1 no item 11.1 do manual.'], ['SEL 21-22', 'NF — abre na posição 1.'], ['H6/H7 X1-X2', 'Lâmpada 24 Vcc.']],
    dicas: ['Seletora com retenção dispensa selo: é o comando por nível ideal para D1.'],
    manual: 'Item 11.1 — Partida e parada simplificada.'
  };

  C.SIN24 = {
    nome: 'Sinalização 24 Vcc — H1 verde, H2 vermelha, H3 amarela',
    fabricante: 'Labtronix', fotos: [['sinalizacao24.jpg', 'Três lâmpadas piloto 24 Vcc']],
    oque: 'Três lâmpadas piloto LED de 24 Vcc. X1 é o positivo (vermelho) e X2 o negativo (preto). Com 10 Vcc brilham fraco; com 220 Vca queimam.',
    bornes: [['X1', '+24 Vcc (ou contato que leva +24).'], ['X2', '0 Vcc.']],
    dicas: ['Padrão de sinalização: verde = em marcha, vermelho = parado/falha, amarelo = atenção/transição.'],
    manual: ''
  };

  C.EMG = {
    nome: 'Botão de emergência (cogumelo, 2 contatos NF)',
    fabricante: 'Labtronix', fotos: [['emergencia.jpg', 'Cogumelo com retenção — gire para destravar']],
    oque: 'Botão cogumelo com retenção mecânica: ao ser pressionado trava e abre seus dois contatos NF (11-12 e 21-22); gira-se para destravar. Entra em série no circuito de comando para derrubar o selo e impedir nova partida.',
    bornes: [['11-12', 'Contato NF 1.'], ['21-22', 'Contato NF 2 (pode ir para um segundo circuito ou para um relé de segurança).']],
    dicas: ['A soft-starter não substitui a parada de emergência: a emergência deve cortar o comando (D1) e, em instalação real, a potência por contator/seccionamento (EN 60204).'],
    manual: 'Item 18.2 — PERIGO: a soft-starter não deve ser usada como mecanismo de parada de emergência.'
  };

  C.LAMP = (id, cor) => ({ ref: id === 'H1' || id === 'H2' || id === 'H3' ? 'SIN24' : id === 'H4' || id === 'H5' ? 'SA' : 'SC', borne: id });

  /* mapeia qualquer id (módulo, atuador, lâmpada, borne, símbolo) para a ficha */
  function resolve(id) {
    if (!id) return null;
    const m = String(id).split('.')[0].split('@')[0];
    if (C[m]) return { key: m, foco: id.includes('.') ? id.split('.')[1] : null };
    if (/^KA\d/.test(m)) return { key: 'KA', foco: m };
    if (/^KM\d/.test(m)) return { key: 'KC', foco: null };
    if (/^S[1-2]$|^S0$/.test(m)) return { key: 'BOT', foco: m };
    if (/^S[3-4]$|^H[45]$/.test(m)) return { key: 'SA', foco: m };
    if (/^SEL\d|^H[67]$/.test(m)) return { key: 'SC', foco: m };
    if (/^H[1-3]$/.test(m)) return { key: 'SIN24', foco: m };
    if (/^EMG/.test(m)) return { key: 'EMG', foco: null };
    if (/^MOTOR/.test(m)) return { key: 'MOTOR', foco: null };
    if (/^SSW/.test(m)) return { key: 'SSW', foco: null };
    if (/^FONTE/.test(m)) return { key: 'FONTE', foco: null };
    if (/^BANCADA/.test(m)) return { key: 'BANCADA', foco: null };
    return null;
  }

  function renderHTML(key, foco) {
    const c = C[key]; if (!c) return '<p>Sem ficha.</p>';
    const esc = s => String(s);
    let h = `<div class="comp"><h1>${esc(c.nome)}</h1><p class="comp-fab">${esc(c.fabricante)}</p>`;
    h += `<div class="comp-fotos">${(c.fotos || []).map(([f, cap]) => `<figure><img src="${imgSrc(f)}" alt="${esc(cap)}" loading="lazy"><figcaption>${esc(cap)}</figcaption></figure>`).join('')}</div>`;
    h += `<h2>O que é</h2><p>${c.oque}</p>`;
    if (c.bornes) h += `<h2>Bornes e ligações</h2><table class="comp-tab">${c.bornes.map(([b, d]) => `<tr class="${foco && b.includes(foco) ? 'foco' : ''}"><th>${esc(b)}</th><td>${d}</td></tr>`).join('')}</table>`;
    if (c.ajustes) h += `<h2>Ajustes</h2><table class="comp-tab">${c.ajustes.map(([b, d]) => `<tr><th>${esc(b)}</th><td>${d}</td></tr>`).join('')}</table>`;
    if (c.leds) h += `<h2>LEDs</h2><table class="comp-tab">${c.leds.map(([b, d]) => `<tr><th>${esc(b)}</th><td>${d}</td></tr>`).join('')}</table>`;
    if (c.dicas && c.dicas.length) h += `<h2>Dicas e cuidados</h2><ul>${c.dicas.map(d => `<li>${d}</li>`).join('')}</ul>`;
    if (c.manual) h += `<p class="comp-manual">Manual WEG: ${esc(c.manual)}</p>`;
    h += '</div>';
    return h;
  }

  global.COMPONENTES = { db: C, resolve, renderHTML, IMG, imgSrc };
})(typeof window !== 'undefined' ? window : globalThis);
