// [KUKA KR AGILUS] A MESA DE COMANDOS do óculos: o smartPAD e a célula dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js). As teclas de segurar (jog, START, habilitação) apontam para as
// teclas de verdade do smartPAD desta tela: o que a pessoa aperta de óculos é apertado aqui. O resto manda o mesmo comando que a
// tela já manda (cmd). Nada novo no servidor: as regras do robô (modo, habilitação, proteção) continuam valendo.
import { ligarMesa } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked), simNao = (s, a, b) => () => (marcada(s)() ? a : b);
const n1 = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');
const DEMOS = [['caixas', 'Paletização de caixas', 'ventosa · 12 caixas'], ['paletizacao', 'Paletização com garra', '12 peças'], ['pickplace', 'Pick & place', 'esteira → 4 ninhos'], ['maquina', 'Alimentação de máquina', 'porta e morsa'], ['treinamento', 'Contorno com cola', 'LIN e CIRC']];
const MODOS = [['T1', 'T1', 'manual 250 mm/s'], ['T2', 'T2', 'manual, velocidade cheia'], ['AUT', 'AUT', 'automático'], ['EXT', 'AUT EXT', 'o CLP comanda']];
const SC = [['eixos', 'Axes'], ['world', 'World'], ['base', 'Base'], ['tool', 'Tool']], INC = [[0, 'contínuo'], [100, '100 mm / 10°'], [10, '10 mm / 3°'], [1, '1 mm / 1°'], [0.1, '0,1 mm']];
const RUN = [['GO', 'Go'], ['MSTEP', 'Motion Step']], ESTADO = { nenhum: 'sem programa', pronto: 'pronto', rodando: 'rodando', parado: 'parado', fim: 'fim do programa' };
// teclas de estado de cada célula (as mesmas do smartPAD): saída, nome
const TECLAS = { treinamento: [[3, 'Aplicador de cola']], pickplace: [[1, 'Garra'], [2, 'Esteira']], paletizacao: [[1, 'Garra'], [2, 'Esteira']], caixas: [[9, 'Vácuo das ventosas'], [2, 'Esteira de roletes']], maquina: [[1, 'Garra'], [4, 'Porta da máquina'], [5, 'Morsa']] };

export function ligarMesaVR({ estado, cmd, dica }) {
  const R = () => estado().R, L = () => estado().L, tem = () => !!(R() && L());
  /** manda o comando e mostra na tela do PC (e no visor da mesa) o motivo quando o robô recusa */
  let aviso = '', tAviso = 0; const diz = (t) => { aviso = t; tAviso = Date.now(); if (dica) dica(t); };
  const manda = (c) => cmd(c).then((r) => { if (r && r.ok === false && r.erro) diz(r.erro); return r; });
  const avisoVivo = () => (aviso && Date.now() - tAviso < 9000 ? aviso : '');
  const ultMsg = () => { const m = tem() ? L().msgs : []; return m.length ? m[m.length - 1].texto : ''; };
  const ultDica = () => { const d = tem() ? L().dicas : []; const u = d[d.length - 1]; return u && R().t - u.t < 9 ? u.txt || u.texto || '' : ''; };
  const manual = () => tem() && (R().modo === 'T1' || R().modo === 'T2'), demo = () => tem() && !!L().demonst, rodando = () => tem() && R().R === 'rodando';
  // trocar o modo de operação = girar a chave, escolher e voltar a chave (como no smartPAD)
  const modo = async (m) => { const a = await manda({ tipo: 'chave', on: true }); if (a && a.ok === false) return; await manda({ tipo: 'modo', m }); await manda({ tipo: 'chave', on: false }); };
  const tecla = (s) => '#smartpad ' + s, jog = (i, d) => tecla(`[data-jog="${i}"][data-dir="${d}"]`);
  const eixos = () => (tem() && L().jog.sc !== 'eixos' ? ['X', 'Y', 'Z', 'A', 'B', 'C'] : ['A1', 'A2', 'A3', 'A4', 'A5', 'A6']);
  const cicla = (lista, atual, d = 1) => lista[(Math.max(0, lista.findIndex((x) => x[0] === atual)) + d + lista.length) % lista.length][0];
  const linhaAviso = () => avisoVivo() || ultDica() || ultMsg();
  const habil = { id: 'hab', clique: tecla('[data-hab="1"]'), txt: () => (tem() && R().habil === 1 ? 'Habilitação: MEIO' : 'Habilitação: solto'), val: 'botão de 3 posições', on: () => tem() && R().habil === 1, cor: 'amarelo', w: 2 };

  const pgDemo = { nome: 'Demonstração', col: 4,
    visor: () => { const d = tem() && L().demonst; return [d && d.motivo ? d.motivo : d ? `${(DEMOS.find((x) => x[0] === d.cen) || ['', ''])[1]} · ${d.trocando ? 'trocando o palete' : 'ciclos: ' + d.ciclos} · CLP virtual (AUT EXT)` : 'Escolha um processo: um CLP virtual roda sozinho, sem programar.', linhaAviso()]; },
    itens: [
      ...DEMOS.map(([id, t, d]) => ({ id: 'd_' + id, txt: t, val: d, cor: 'verde', w: 2, on: () => demo() && L().demonst.cen === id, clique: () => manda({ tipo: 'demonstracao', on: true, cen: id }) })),
      { id: 'd_fim', txt: 'Encerrar demonstração', cor: 'vermelho', w: 2, hab: demo, clique: () => manda({ tipo: 'demonstracao', on: false }) },
      { id: 'd_pov', txt: 'Velocidade (POV)', num: { ler: () => (tem() ? R().pov : 100), por: (v) => cmd({ tipo: 'pov', v }), min: 10, max: 100 }, passo: 10, fmt: (v) => v + ' %', w: 2 },
      { id: 'd_allok', txt: 'Confirmar mensagens', val: 'All OK', clique: () => manda({ tipo: 'msgTodas' }), w: 2 },
    ] };

  const passo = () => { if (!tem()) return ''; const r = R();
    if (r.emerg || r.emergCel) return 'Emergência acionada: solte o botão e confirme as mensagens (All OK).';
    if (r.modo === 'EXT') return 'AUT EXT: quem liga os acionamentos e dá a partida é o CLP.';
    if (!L().sel) return 'Escolha um programa na página Programa.';
    if (r.R === 'rodando') return 'Programa rodando.' + (manual() ? ' Soltou o START, ele para.' : '');
    if (manual()) return r.habil === 1 ? 'Segure START para rodar (o primeiro movimento é o BCO).' : 'Ponha a habilitação no MEIO e segure START.';
    if (!r.protOk) return 'Feche a porta e dê RESET PROTEÇÃO (página Célula).';
    return r.drives ? 'Toque em START para rodar o programa.' : 'Ligue os acionamentos (I) e toque em START.'; };
  const tras = { id: 'tras', segura: tecla('[data-seg="startTras"]'), txt: '◀ START', val: 'um movimento para trás', hab: manual, w: 2 };
  const exec = { id: 'run', txt: 'Modo de execução', val: () => (tem() ? (RUN.find((x) => x[0] === L().runMode) || ['', 'Single Step'])[1] : ''), clique: () => manda({ tipo: 'runMode', m: cicla(RUN, L().runMode) }), w: 2 };
  const resumo = () => { if (!tem()) return ''; const r = R(), l = L(); return `${r.modo === 'EXT' ? 'AUT EXT' : r.modo} · acionamentos ${r.drives ? 'I' : 'O'} · ${l.sel ? l.sel.nome + ' ' + (ESTADO[r.R] || r.R) : 'sem programa'} · POV ${r.pov} %${r.emerg || r.emergCel ? ' · EMERGÊNCIA' : ''}`; };
  const pgPad = { nome: 'smartPAD', col: 4, visor: () => [resumo(), linhaAviso() || passo()],
    itens: [
      ...MODOS.map(([m, t, d]) => ({ id: 'm_' + m, txt: t, val: d, on: () => tem() && R().modo === m, hab: () => tem() && !rodando(), clique: () => modo(m) })),
      habil, { id: 'emerg', clique: tecla('[data-hw="emerg"]'), txt: 'EMERGÊNCIA', val: () => (tem() && R().emerg ? 'travada: aperte para soltar' : 'aperte para travar'), on: () => tem() && R().emerg, cor: 'vermelho', w: 2 },
      { id: 'drvI', txt: 'Acionamentos I', val: 'liga (AUT)', on: () => tem() && R().drives, hab: () => tem() && !manual(), cor: 'verde', clique: () => manda({ tipo: 'drives', on: true }), w: 2 }, { id: 'drvO', txt: 'Acionamentos O', val: 'desliga', hab: () => tem() && !manual(), clique: () => manda({ tipo: 'drives', on: false }), w: 2 },
      { id: 'start', segura: tecla('[data-seg="start"]'), txt: 'START ▶', val: () => (manual() ? 'segure' : 'toque'), cor: 'verde', w: 2 }, { id: 'stop', clique: tecla('[data-hw="stop"]'), txt: 'STOP ■', cor: 'vermelho', w: 2 },
      { id: 'pov', txt: 'POV (programa)', num: { ler: () => (tem() ? R().pov : 100), por: (v) => cmd({ tipo: 'pov', v }), min: 0, max: 100 }, passo: 10, fmt: (v) => v + ' %', w: 2 },
      { id: 'allok', txt: 'Confirmar mensagens', val: 'All OK', clique: () => manda({ tipo: 'msgTodas' }), w: 2 },
    ] };

  const pgJog = { nome: 'Jog', col: 4,
    visor: () => { if (!tem()) return ['']; const r = R(), p = r.pos; return [L().jog.sc === 'eixos' ? r.q.map((v, i) => `A${i + 1} ${n1(v)}°`).join('  ') : `X ${n1(p.x)}  Y ${n1(p.y)}  Z ${n1(p.z)} mm   A ${n1(p.a)}  B ${n1(p.b)}  C ${n1(p.c)}°`, linhaAviso() || (r.modo === 'T1' || r.modo === 'T2' ? (r.habil === 1 ? 'Segure uma tecla para mover.' : 'Ponha a habilitação no MEIO para mover.') : 'O jog só funciona em T1 ou T2 (página smartPAD).')]; },
    itens: [
      habil, { id: 'sc', txt: 'Sistema de coordenadas', val: () => (tem() ? (SC.find((x) => x[0] === L().jog.sc) || ['', ''])[1] : ''), clique: () => manda({ tipo: 'jogSC', sc: cicla(SC, L().jog.sc) }), cor: 'azul', w: 2 },
      ...[0, 1, 2].flatMap((i) => [i, i + 3].flatMap((k) => [{ id: `j${k}n`, segura: jog(k, -1), txt: () => eixos()[k] + ' −', hab: manual }, { id: `j${k}p`, segura: jog(k, 1), txt: () => eixos()[k] + ' +', hab: manual }])),
      { id: 'hov', txt: 'HOV (velocidade do jog)', num: { ler: () => (tem() ? R().hov : 10), por: (v) => cmd({ tipo: 'hov', v }), min: 1, max: 100 }, passo: 10, fmt: (v) => v + ' %', w: 2 },
      { id: 'inc', txt: 'Passo do jog', val: () => (tem() ? (INC.find((x) => x[0] === L().jog.inc) || ['', ''])[1] : ''), clique: () => manda({ tipo: 'inc', v: cicla(INC, L().jog.inc) }), w: 2 },
    ] };

  const pgProg = () => { const lista = tem() ? L().progs.filter((p) => !p.cenario || p.cenario === L().cenario.id).slice(0, 10) : [];
    return { nome: 'Programa', col: 4,
      visor: () => { if (!tem()) return ['']; const ed = L().ed, pc = R().pc; return [resumo(), ed && pc >= 0 && ed.linhas[pc] ? `linha ${pc + 1}: ${ed.linhas[pc].txt}`.slice(0, 96) : 'Escolha o programa; depois, na página smartPAD, segure START.', linhaAviso()]; },
      itens: [
        ...lista.map((p) => ({ id: 'p_' + p.nome, txt: p.nome, val: p.coment ? p.coment.slice(0, 34) : (p.fabrica ? 'exemplo de fábrica' : 'do aluno'), on: () => tem() && !!L().sel && L().sel.nome === p.nome, hab: () => !rodando() && !demo(), clique: () => manda({ tipo: 'prog.sel', nome: p.nome }), w: 2 })),
        { ...tras, quebra: true }, exec,
        { id: 'pg_reset', txt: 'Reset program', val: 'volta à primeira linha', hab: () => tem() && !!L().sel && !rodando(), clique: () => manda({ tipo: 'prog.reset' }), w: 2 },
        { id: 'pg_canc', txt: 'Cancel program', val: 'tira a seleção', hab: () => tem() && !!L().sel && !rodando(), clique: () => manda({ tipo: 'prog.cancelar' }), cor: 'cinza', w: 2 },
      ] }; };

  const pgCel = () => { const id = tem() ? L().cenario.id : 'treinamento', cen = tem() ? L().cenario.lista : [];
    const trocaCen = (d) => () => { const i = cen.findIndex((c) => c.id === id); if (cen.length) manda({ tipo: 'cenario', id: cen[(i + d + cen.length) % cen.length].id }); };
    return { nome: 'Célula', col: 4,
      visor: () => { if (!tem()) return ['']; const c = R().cel; return [`${L().cenario.nome} · porta ${R().porta ? 'fechada' : 'ABERTA'} · proteção ${R().protOk ? 'confirmada' : 'NÃO confirmada'}${id === 'caixas' ? ' · paletes prontos: ' + c.paletes : ''}`, linhaAviso() || 'As saídas só mudam em T1/T2 com a habilitação no MEIO.']; },
      itens: [
        { id: 'c_ant', txt: '◀ Célula', clique: trocaCen(-1), hab: () => !rodando() }, { id: 'c_nome', txt: () => (tem() ? L().cenario.nome : ''), w: 2 }, { id: 'c_prox', txt: 'Célula ▶', clique: trocaCen(1), hab: () => !rodando() },
        ...(TECLAS[id] || []).map(([n, nome]) => ({ id: 'o_' + id + n, txt: nome, val: () => (tem() && R().OUT[n - 1] ? 'ligado · $OUT[' + n + ']' : 'desligado · $OUT[' + n + ']'), on: () => tem() && !!R().OUT[n - 1], cor: 'azul', w: 2, clique: () => manda({ tipo: 'saida', n, v: !R().OUT[n - 1] }) })),
        habil,
        { id: 'c_porta', txt: () => (tem() && R().porta ? 'Abrir a porta da célula' : 'Fechar a porta da célula'), on: () => tem() && !R().porta, clique: () => manda({ tipo: 'porta', aberta: R().porta }), quebra: true, w: 2 },
        { id: 'c_prot', txt: 'RESET PROTEÇÃO', val: 'confirma a porta fechada', on: () => tem() && R().protOk, cor: 'azul', clique: () => manda({ tipo: 'protOk' }), w: 2 },
        { id: 'c_emerg', txt: 'Emergência da célula', on: () => tem() && R().emergCel, cor: 'vermelho', clique: () => manda({ tipo: 'emergCel', on: !R().emergCel }), w: 2 },
        { id: 'c_repor', txt: 'Repor as peças', val: 'célula como no início', hab: () => !rodando(), clique: () => manda({ tipo: 'celula', acao: 'repor' }), w: 2 },
        { id: 'c_pal', txt: 'Trocar o palete', se: () => id === 'caixas', clique: () => manda({ tipo: 'celula', acao: 'trocarPalete' }), w: 2 },
        { id: 'env', clique: '#opEnvelope', txt: 'Envelope de trabalho', val: simNao('#opEnvelope', 'à mostra', 'oculto'), on: marcada('#opEnvelope'), w: 2 },
        { id: 'rastro', clique: '#opRastro', txt: 'Rastro do TCP', val: simNao('#opRastro', 'à mostra', 'oculto'), on: marcada('#opRastro') },
        { id: 'pontos', clique: '#opPontos', txt: 'Pontos ensinados', val: simNao('#opPontos', 'à mostra', 'ocultos'), on: marcada('#opPontos') },
      ] }; };

  return ligarMesa({ titulo: 'Robô KUKA KR AGILUS', paginas: () => [pgDemo, pgPad, pgJog, pgProg(), pgCel()] });
}
