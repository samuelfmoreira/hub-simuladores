'use strict';
/* Testes do núcleo da Bancada de Sensores. Rode: node tools/teste.js   (a última linha precisa dizer "0 falha(s)") */
const { Nucleo, PROC } = require('../src/nucleo');
const { SENSORES, POR_ID, PECAS } = require('../src/catalogo');
const { EXEMPLOS } = require('../src/clp');

let falhas = 0, feitos = 0;
function confere(nome, cond, extra = '') { feitos++; if (!cond) { falhas++; console.log(`FALHOU  ${nome} ${extra}`); } else console.log(`ok      ${nome}`); }
const roda = (n, seg) => { for (let t = 0; t < seg - 1e-9; t += 0.002) n.passo(0.002); };
const cmd = (n, c) => n.comando(c);
function bancada() { const n = new Nucleo({}); cmd(n, { cmd: 'fonte', ligada: true }); roda(n, 0.1); return n; }
const E = (n, i) => n.retrato().est[i - 1];

// ---------------------------------------------------------------- catálogo
confere('catálogo: ids únicos', new Set(SENSORES.map((s) => s.id)).size === SENSORES.length);
confere('catálogo: todo sensor tem marrom, azul e preto', SENSORES.every((s) => ['bn', 'bu', 'bk'].every((t) => s.fios.some((f) => f.t === t))));
confere('catálogo: barreiras têm os 2 fios do emissor', SENSORES.filter((s) => s.tipo === 'barreira').every((s) => s.fios.some((f) => f.t === 'ebn') && s.fios.some((f) => f.t === 'ebu')));
confere('catálogo: há PNP, NPN e push-pull', ['PNP', 'NPN', 'PP'].every((t) => SENSORES.some((s) => s.saida === t)));

// ---------------------------------------------------------------- fonte, CLP e botoeiras
{
  const n = new Nucleo({}); roda(n, 0.1);
  confere('fonte desligada: CLP apagado', n.retrato().clp.on === false);
  cmd(n, { cmd: 'fonte', ligada: true }); roda(n, 0.1);
  const r = n.retrato();
  confere('fonte ligada + fios de fábrica: CLP ligado', r.clp.on === true);
  confere('B2 é NF: I0.1 ligada em repouso, I0.0 desligada', r.clp.I[1] === true && r.clp.I[0] === false);
  cmd(n, { cmd: 'botao', b: 'b1', v: true }); roda(n, 0.1);
  confere('selo: B1 liga a esteira (Q0.0)', n.retrato().clp.Q[0] === true);
  cmd(n, { cmd: 'botao', b: 'b1', v: false }); roda(n, 0.5);
  confere('selo: solta B1 e a esteira continua', n.retrato().clp.Q[0] === true && Math.abs(n.retrato().proc.v - PROC.vel) < 1e-6);
  cmd(n, { cmd: 'botao', b: 'b2', v: true }); roda(n, 0.1);
  confere('selo: B2 desliga', n.retrato().clp.Q[0] === false);
  cmd(n, { cmd: 'botao', b: 'b2', v: false }); cmd(n, { cmd: 'botao', b: 'b1', v: true }); roda(n, 0.1); cmd(n, { cmd: 'botao', b: 'b1', v: false });
  cmd(n, { cmd: 'clp', run: false }); roda(n, 0.1);
  confere('CLP em STOP: saídas zeradas', n.retrato().clp.Q.every((q) => !q));
  cmd(n, { cmd: 'limparFios' }); cmd(n, { cmd: 'fio', a: 'ps:+', b: 'ps:-' }); roda(n, 0.05);
  confere('+ ligado no −: curto na fonte', n.retrato().fonte.curto === true && n.retrato().clp.on === false);
}

// ---------------------------------------------------------------- PNP × NPN e o comum das entradas
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'omron-e3z-d81' }); roda(n, 0.05);
  confere('sensor recém-instalado: sem alimentação', E(n, 1).energ === false && /Sem alimentação/.test(E(n, 1).dica.txt));
  cmd(n, { cmd: 'fio', a: 's1:bn', b: 'ps:+' }); cmd(n, { cmd: 'fio', a: 's1:bu', b: 'ps:-' }); roda(n, 0.05);
  confere('marrom no + e azul no −: energizado', E(n, 1).energ === true && /Falta levar o fio preto/.test(E(n, 1).dica.txt));
  cmd(n, { cmd: 'fio', a: 's1:bk', b: 'clp:I2' }); cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'branco' }); roda(n, 0.05);
  confere('PNP em I0.2 com 1M no 0 V: entrada liga com a peça', n.retrato().clp.I[2] === true && E(n, 1).dica.nivel === 'ok');
  cmd(n, { cmd: 'tirarPecas' }); roda(n, 0.05);
  confere('PNP: sem peça a entrada desliga', n.retrato().clp.I[2] === false);
  // mesmo sensor PNP no grupo 2 com o comum errado (+24 V)
  cmd(n, { cmd: 'fio', a: 's1:bk', b: 'sm:I4' }); cmd(n, { cmd: 'fio', a: 'sm:2M', b: 'ps:+' }); cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'branco' }); roda(n, 0.05);
  confere('PNP no SM 1221 com o comum 2M no +24 V: entrada NÃO liga e a dica explica', n.retrato().clp.I[12] === false && E(n, 1).dica.nivel === 'erro' && /PNP/.test(E(n, 1).dica.txt));
  confere('fio do cabo vai a um lugar só (mudou de I0.2 para I8.4)', !n.fios.some((f) => f.includes('clp:I2')));
  // NPN no grupo 2 com comum no +24 V
  cmd(n, { cmd: 'instalar', est: 2, id: 'omron-e3z-d61' });
  cmd(n, { cmd: 'fio', a: 's2:bn', b: 'ps:+' }); cmd(n, { cmd: 'fio', a: 's2:bu', b: 'ps:-' }); cmd(n, { cmd: 'fio', a: 's2:bk', b: 'sm:I5' });
  cmd(n, { cmd: 'pecaTeste', est: 2, mat: 'branco' }); roda(n, 0.05);
  confere('NPN em I8.5 com o 2M do SM no +24 V: entrada liga com a peça', n.retrato().clp.I[13] === true && E(n, 2).dica.nivel === 'ok' && E(n, 2).dica.end === 'I8.5');
  confere('NPN desligado deixa o nó em +24 V (a entrada puxa para o comum)', (() => { cmd(n, { cmd: 'tirarPecaDe', est: 2 }); roda(n, 0.05); return n.retrato().niveis['sm:I5'] === 24 && n.retrato().clp.I[13] === false; })());
  // polaridade invertida e curto
  cmd(n, { cmd: 'fio', a: 's2:bn', b: 'ps:-' }); cmd(n, { cmd: 'fio', a: 's2:bu', b: 'ps:+' }); roda(n, 0.05);
  confere('marrom e azul invertidos: protegido, não funciona', E(n, 2).falha === 'invertido' && E(n, 2).energ === false);
  cmd(n, { cmd: 'fio', a: 's1:bk', b: 'ps:-' }); roda(n, 0.05);
  confere('PNP com o preto direto no 0 V e peça na frente: curto na saída', E(n, 1).falha === 'curto');
}

// ---------------------------------------------------------------- gabarito de ligação
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'keyence-pz-g41p' }); cmd(n, { cmd: 'instalar', est: 2, id: 'keyence-pz-g41n' }); cmd(n, { cmd: 'instalar', est: 3, id: 'sick-wtb16p' }); cmd(n, { cmd: 'instalar', est: 4, id: 'omron-e3z-t81' });
  const g1 = cmd(n, { cmd: 'gabarito', est: 1 }), g2 = cmd(n, { cmd: 'gabarito', est: 2 }), g3 = cmd(n, { cmd: 'gabarito', est: 3 }), g4 = cmd(n, { cmd: 'gabarito', est: 4 });
  roda(n, 0.05);
  confere('gabarito: PNP na CPU (I0.2), NPN no SM 1221 (I8.0)', g1.end === 'I0.2' && g2.end === 'I8.0', JSON.stringify([g1, g2]));
  confere('gabarito: push-pull em I0.3 e a 2ª PNP em I0.4', g3.end === 'I0.3' && g4.end === 'I0.4', JSON.stringify([g3, g4]));
  confere('gabarito: os quatro ligados ficam com dica "ok"', [1, 2, 3, 4].every((i) => E(n, i).dica.nivel === 'ok'));
  confere('gabarito: NPN pedido numa entrada da CPU é recusado', cmd(n, { cmd: 'gabarito', est: 2, entrada: 3 }).ok === false);
  confere('gabarito: PNP pedida no grupo do SM que já tem NPN é recusada', cmd(n, { cmd: 'gabarito', est: 1, entrada: 9 }).ok === false);
  confere('gabarito: a mesma PNP no outro grupo do SM (I8.4) é aceita, com o 2M no 0 V', (() => { const r = cmd(n, { cmd: 'gabarito', est: 1, entrada: 12 }); roda(n, 0.05); return r.end === 'I8.4' && n.retrato().niveis['sm:2M'] === 0 && E(n, 1).dica.nivel === 'ok'; })());
}

// ---------------------------------------------------------------- difuso: fundo, cor e trimpot
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'omron-e3z-d82' }); cmd(n, { cmd: 'gabarito', est: 1 }); roda(n, 0.05);
  confere('difuso de 1 m no máximo: enxerga o fundo sem peça', E(n, 1).ativo === true && E(n, 1).fundo === true);
  cmd(n, { cmd: 'ajuste', est: 1, campo: 'trim', valor: 0.55 }); roda(n, 0.05);
  confere('trimpot reduzido: para de ver o fundo', E(n, 1).ativo === false, `sinal ${E(n, 1).sinal}`);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'branco' }); roda(n, 0.05);
  confere('mesmo ajuste: vê o plástico branco com folga', E(n, 1).ativo === true && E(n, 1).estavel === true, `sinal ${E(n, 1).sinal}`);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'preto' }); roda(n, 0.05);
  confere('borracha preta a 150 mm devolve menos luz que o fundo a 410 mm: difuso comum não separa os dois', E(n, 1).ativo === false && E(n, 1).fundo === true, `sinal ${E(n, 1).sinal}`);
  cmd(n, { cmd: 'instalar', est: 2, id: 'omron-e3z-d81' }); cmd(n, { cmd: 'gabarito', est: 2 }); cmd(n, { cmd: 'ajuste', est: 2, campo: 'dist', valor: 100 });
  cmd(n, { cmd: 'pecaTeste', est: 2, mat: 'branco' }); roda(n, 0.05);
  confere('E3Z-D81 a 100 mm do papel branco no máximo: sinal no limiar (≈ 1)', Math.abs(E(n, 2).sinal - (0.93 / 0.9)) < 0.01, `sinal ${E(n, 2).sinal}`);
  cmd(n, { cmd: 'ajuste', est: 2, campo: 'modo', valor: 'D' }); roda(n, 0.05);
  confere('chave em D·ON: saída inverte', E(n, 2).ativo === true && E(n, 2).bk === false);
}

// ---------------------------------------------------------------- supressão de fundo (W16)
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'sick-wtb16p' }); cmd(n, { cmd: 'gabarito', est: 1 }); roda(n, 0.05);
  confere('BGS com corte em 1 m: vê o fundo a 380 mm', E(n, 1).ativo === true && E(n, 1).fundo === true);
  confere('Teach sem peça é recusado', cmd(n, { cmd: 'teach', est: 1 }).ok === false);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'preto' }); const t = cmd(n, { cmd: 'teach', est: 1 }); roda(n, 0.05);
  confere('Teach na peça preta: corte logo atrás da peça', E(n, 1).dset === 138 && E(n, 1).ativo === true, t.msg);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'branco' }); roda(n, 0.05); const b = E(n, 1).ativo;
  cmd(n, { cmd: 'tirarPecas' }); roda(n, 0.05);
  confere('BGS: vê branco e preto, ignora o fundo', b === true && E(n, 1).ativo === false);
  confere('push-pull: Q em 0 V sem objeto e Q̄ em 24 V', n.retrato().niveis['s1:bk'] === 0 && E(n, 1).wh === true);
}

// ---------------------------------------------------------------- retrorreflexivo e barreira
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'omron-e3z-r81' }); cmd(n, { cmd: 'gabarito', est: 1 }); roda(n, 0.05);
  confere('retro: feixe livre = luz; D·ON = saída desligada', E(n, 1).ativo === true && E(n, 1).bk === false && Math.abs(E(n, 1).sinal - 100) < 1e-6);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'papelao' }); roda(n, 0.05);
  confere('retro: peça opaca corta o feixe e a saída liga', E(n, 1).ativo === false && n.retrato().clp.I[2] === true);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'inox' }); roda(n, 0.05);
  confere('retro polarizado: inox polido não engana', E(n, 1).ativo === false);
  cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'pet-vazio' }); roda(n, 0.05);
  confere('retro no máximo: garrafa transparente NÃO é vista', E(n, 1).ativo === true, `sinal ${E(n, 1).sinal}`);
  cmd(n, { cmd: 'tirarPecas' }); cmd(n, { cmd: 'ajuste', est: 1, campo: 'trim', valor: 0.02 }); roda(n, 0.05);
  const livre = E(n, 1).sinal; cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'pet-vazio' }); roda(n, 0.05);
  confere('retro com o trimpot baixado: garrafa transparente é vista', livre >= 1 && E(n, 1).ativo === false, `livre ${livre} garrafa ${E(n, 1).sinal}`);
  const rr = require('../src/fisica').avaliar(POR_ID['omron-e3z-r81'], { dist: 60, alinh: 0, trim: 1 }, null, null);
  confere('E3Z-R: refletor a menos de 100 mm = sem luz (regra da folha de dados)', rr.ativo === false && /mínima/.test(rr.motivo));

  cmd(n, { cmd: 'instalar', est: 2, id: 'keyence-pz-g51p' });
  cmd(n, { cmd: 'fio', a: 's2:bn', b: 'ps:+' }); cmd(n, { cmd: 'fio', a: 's2:bu', b: 'ps:-' }); cmd(n, { cmd: 'fio', a: 's2:bk', b: 'clp:I3' }); roda(n, 0.05);
  confere('barreira: receptor ligado e emissor não = sem luz', E(n, 2).energ && !E(n, 2).emissor && E(n, 2).ativo === false && /Emissor/.test(E(n, 2).dica.txt));
  cmd(n, { cmd: 'fio', a: 's2:ebn', b: 'ps:+' }); cmd(n, { cmd: 'fio', a: 's2:ebu', b: 'ps:-' }); roda(n, 0.05);
  confere('barreira: emissor ligado = luz, LED vermelho do receptor aceso', E(n, 2).ativo === true && E(n, 2).leds.rx === true);
  cmd(n, { cmd: 'pecaTeste', est: 2, mat: 'pet-vazio' }); roda(n, 0.05);
  confere('barreira a 0,4 m: reserva de sinal enorme, garrafa transparente passa', E(n, 2).ativo === true && E(n, 2).sinal > 1000);
  cmd(n, { cmd: 'pecaTeste', est: 2, mat: 'preto' }); roda(n, 0.05);
  confere('barreira: peça opaca corta', E(n, 2).ativo === false && n.retrato().clp.I[3] === true);
  cmd(n, { cmd: 'tirarPecas' }); cmd(n, { cmd: 'ajuste', est: 2, campo: 'alinh', valor: 10 }); cmd(n, { cmd: 'ajuste', est: 2, campo: 'dist', valor: 2000 }); roda(n, 0.05);
  confere('barreira desalinhada 10°: sinal cai mais de 500 vezes', E(n, 2).sinal < 100 * 0.002 * 1.01, `sinal ${E(n, 2).sinal}`);
}

// ---------------------------------------------------------------- indutivo e capacitivo
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'sick-ime18-08bps' }); cmd(n, { cmd: 'gabarito', est: 1 }); roda(n, 0.05);
  const ve = (mat) => { cmd(n, { cmd: 'pecaTeste', est: 1, mat }); roda(n, 0.05); return E(n, 1).ativo; };
  confere('IME18 (Sn 8 mm) com folga de 4 mm: vê aço e inox', ve('aco') && ve('inox'));
  confere('IME18 com folga de 4 mm: alumínio fica fora (8 × 0,45 = 3,6 mm)', ve('aluminio') === false);
  confere('IME18: não vê papelão, plástico nem garrafa', !ve('papelao') && !ve('branco') && !ve('pet-cheio'));
  cmd(n, { cmd: 'ajuste', est: 1, campo: 'dist', valor: 3 });
  confere('IME18 com folga de 3 mm: agora vê o alumínio', ve('aluminio') === true);

  cmd(n, { cmd: 'instalar', est: 2, id: 'omron-e2k-c25mf1' }); cmd(n, { cmd: 'gabarito', est: 2 }); roda(n, 0.05);
  confere('E2K-C no máximo (25 mm): detecta a estrutura da esteira sem peça', E(n, 2).ativo === true && E(n, 2).fundo === true);
  cmd(n, { cmd: 'ajuste', est: 2, campo: 'cap', valor: 0.4 }); roda(n, 0.05);
  const vc = (mat) => { cmd(n, { cmd: 'pecaTeste', est: 2, mat }); roda(n, 0.05); return E(n, 2).ativo; };
  confere('E2K-C ajustado (11,8 mm): sem peça desliga', (() => { cmd(n, { cmd: 'tirarPecas' }); roda(n, 0.05); return E(n, 2).ativo === false && E(n, 2).capMm === 11.8; })());
  confere('E2K-C ajustado: vê garrafa com água e metal, não vê garrafa vazia', vc('pet-cheio') && vc('aco') && !vc('pet-vazio'));
  cmd(n, { cmd: 'instalar', est: 3, id: 'sick-cm18-08bpp' }); cmd(n, { cmd: 'gabarito', est: 3 }); cmd(n, { cmd: 'pecaTeste', est: 3, mat: 'aco' }); roda(n, 0.05);
  confere('CM18 complementar: preto (NA) ligado e branco (NF) desligado com a peça', E(n, 3).bk === true && E(n, 3).wh === false);
}

// ---------------------------------------------------------------- fibra óptica (E3X-HD)
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 1, id: 'omron-e3x-hd41-t' }); cmd(n, { cmd: 'gabarito', est: 1 }); roda(n, 0.05);
  confere('fibra em barreira a 300 mm: nível 3000 no display', E(n, 1).fib.nivel === 3000);
  const t1 = cmd(n, { cmd: 'tecla', est: 1, tecla: 'TUNE' }); cmd(n, { cmd: 'pecaTeste', est: 1, mat: 'pet-vazio' }); roda(n, 0.05);
  const t2 = cmd(n, { cmd: 'tecla', est: 1, tecla: 'TUNE' }); roda(n, 0.05);
  confere('Smart Tuning de 2 pontos com a garrafa: limiar no meio (2775)', E(n, 1).fib.thr === 2775 && t2.ok !== false, `${t1.msg} | ${t2.msg}`);
  confere('fibra ajustada: enxerga a garrafa transparente (D·ON liga a saída)', E(n, 1).ativo === false && E(n, 1).bk === true);
  cmd(n, { cmd: 'tecla', est: 1, tecla: 'TUNE' }); const t3 = cmd(n, { cmd: 'tecla', est: 1, tecla: 'TUNE' });
  confere('Smart Tuning sem mudar nada entre os pontos: recusado', t3.ok === false);
  cmd(n, { cmd: 'tecla', est: 1, tecla: 'UP' }); confere('tecla UP sobe o limiar 2 %', n.est[0].fib.thr === 2775 + 56);
}

// ---------------------------------------------------------------- CLP: temporizador, contador, avisos
{
  const n = bancada();
  cmd(n, { cmd: 'programa', prog: [
    { itens: [{ t: 'na', e: 'I0.0' }], out: { t: 'ton', e: 'T1', pt: 1 } },
    { itens: [{ t: 'na', e: 'T1' }], out: { t: 'bobina', e: 'Q0.4' } },
    { itens: [{ t: 'p', e: 'I0.0' }], out: { t: 'ctu', e: 'C1', pv: 2 } },
    { itens: [{ t: 'na', e: 'C1' }], out: { t: 'bobina', e: 'Q0.3' } },
    { itens: [{ t: 'nf', e: 'I0.1' }], out: { t: 'rstc', e: 'C1' } },
  ] });
  cmd(n, { cmd: 'botao', b: 'b1', v: true }); roda(n, 0.9);
  confere('TON de 1 s: aos 0,9 s ainda não fechou', n.retrato().clp.Q[4] === false);
  roda(n, 0.2); confere('TON de 1 s: aos 1,1 s fechou', n.retrato().clp.Q[4] === true);
  cmd(n, { cmd: 'botao', b: 'b1', v: false }); roda(n, 0.1); confere('TON: soltou, zerou', n.retrato().clp.Q[4] === false && n.retrato().clp.T[0].et === 0);
  cmd(n, { cmd: 'botao', b: 'b1', v: true }); roda(n, 0.1); cmd(n, { cmd: 'botao', b: 'b1', v: false }); roda(n, 0.1);
  confere('CTU: 2 bordas de B1 = C1 feito', n.retrato().clp.C[0].cv === 2 && n.retrato().clp.Q[3] === true);
  cmd(n, { cmd: 'botao', b: 'b2', v: true }); roda(n, 0.1); confere('B2 zera o contador', n.retrato().clp.C[0].cv === 0 && n.retrato().clp.Q[3] === false);
  confere('programa inválido é recusado sem derrubar o CLP', cmd(n, { cmd: 'programa', prog: [{ itens: [{ t: 'na', e: 'I9.9' }], out: { t: 'bobina', e: 'Q0.0' } }] }).ok === false && n.clp.prog.length === 5);
  cmd(n, { cmd: 'programa', prog: [{ itens: [{ t: 'na', e: 'I0.0' }], out: { t: 'bobina', e: 'Q0.0' } }, { itens: [{ t: 'na', e: 'I0.1' }], out: { t: 'bobina', e: 'Q0.0' } }] });
  confere('bobina repetida gera aviso', n.retrato().clp.avisos.length === 1);
  { const g = new Nucleo({}); g.comando({ cmd: 'instalar', est: 2, id: 'omron-e3z-d61' }); const antes = g.fios.length, r = g.comando({ cmd: 'plano', est: 2 });
    confere('plano da ligação guiada: NPN vai para o SM 1221 com o comum no +24 V e não mexe nos fios', r.ok && r.plano.npn && r.plano.end === 'I8.0' && r.plano.fios.some(([x, y]) => x === 'sm:1M' && y === 'ps:+') && g.fios.length === antes);
    for (const [x, y] of r.plano.fios) g.comando({ cmd: 'fio', a: x, b: y }); g.comando({ cmd: 'fonte', ligada: true }); for (let i = 0; i < 100; i++) g.passo(0.002);
    confere('seguir o plano fio a fio dá ligação correta', g.retrato().est[1].dica.nivel === 'ok'); }
}

// ---------------------------------------------------------------- processo: separar metal com indutivo + temporizador
{
  const n = bancada();
  cmd(n, { cmd: 'instalar', est: 4, id: 'sick-ime18-08bps' }); const g = cmd(n, { cmd: 'gabarito', est: 4 });
  cmd(n, { cmd: 'exemplo', id: 'separar' }); cmd(n, { cmd: 'auto', ligado: true });
  cmd(n, { cmd: 'botao', b: 'b1', v: true }); roda(n, 0.1); cmd(n, { cmd: 'botao', b: 'b1', v: false });
  roda(n, 120);
  const p = n.retrato().proc, metal = (o) => (o.aco || 0) + (o.inox || 0), resto = (o) => Object.entries(o).filter(([k]) => !['aco', 'inox'].includes(k)).reduce((a, [, v]) => a + v, 0);
  confere('gabarito pôs o indutivo em I0.2', g.entrada === 2);
  confere('separação: todo aço e inox foi para a caixa lateral', metal(p.sep) >= 8 && metal(p.pass) === 0, JSON.stringify(p));
  confere('separação: nenhuma peça não detectada foi expulsa', resto(p.sep) === 0 && resto(p.pass) >= 20, JSON.stringify(p));

  const total = Object.values(p.sep).concat(Object.values(p.pass)).reduce((a, b) => a + b, 0);
  confere('alimentador: uma peça a cada 0,35 m de esteira', Math.abs(total - Math.floor(120 * PROC.vel / PROC.espaco)) <= 5, `total ${total}`);
  // velocidade da esteira: a 24 cm/s o PT de 1,8 s fica longo demais; com 0,9 s volta a separar
  let q; cmd(n, { cmd: 'velocidade', valor: 0.24 }); cmd(n, { cmd: 'tirarPecas' }); cmd(n, { cmd: 'zerar' }); roda(n, 40); q = n.retrato().proc;
  confere('a 24 cm/s a esteira anda mesmo a 24 cm/s', Math.abs(q.v - 0.24) < 0.002, String(q.v));
  confere('a 24 cm/s com PT de 1,8 s o metal passa direto', metal(q.pass) >= 3 && metal(q.sep) === 0, JSON.stringify(q));
  const prog = JSON.parse(JSON.stringify(n.clp.prog)); prog.find((d) => d.out.t === 'ton' && d.out.e === 'T1').out.pt = 0.9;
  cmd(n, { cmd: 'programa', prog }); cmd(n, { cmd: 'tirarPecas' }); cmd(n, { cmd: 'zerar' }); roda(n, 40); q = n.retrato().proc;
  confere('a 24 cm/s com PT de 0,9 s o metal volta a ser separado', metal(q.sep) >= 3 && metal(q.pass) === 0 && resto(q.sep) === 0, JSON.stringify(q));
  confere('a velocidade escolhida é gravada e respeita os limites', n.paraGravar().vel === 0.24 && cmd(n, { cmd: 'velocidade', valor: 9 }) && n.retrato().proc.vref === 0.3);
}

// ---------------------------------------------------------------- gravação e leitura
{
  const n = bancada(); let salvo = null; n.aoGravar = (o) => { salvo = JSON.parse(JSON.stringify(o)); };
  cmd(n, { cmd: 'instalar', est: 3, id: 'omron-e3x-hd11-d' }); cmd(n, { cmd: 'gabarito', est: 3 }); cmd(n, { cmd: 'ajuste', est: 3, campo: 'dist', valor: 55 }); cmd(n, { cmd: 'exemplo', id: 'contar' });
  const m = new Nucleo({ salvos: salvo }); roda(m, 0.05);
  confere('dados gravados voltam iguais', m.est[2].id === 'omron-e3x-hd11-d' && m.est[2].dist === 55 && m.fios.length === n.fios.length && m.clp.prog.length === EXEMPLOS.find((e) => e.id === 'contar').prog.length && m.retrato().est[2].dica.nivel === 'ok');
  confere('todo exemplo de programa é válido', EXEMPLOS.every((e) => cmd(n, { cmd: 'programa', prog: e.prog }).ok));
  confere('todo sensor do catálogo instala, liga pelo gabarito e fica "ok"', SENSORES.every((s) => { const b = bancada(); cmd(b, { cmd: 'instalar', est: 1, id: s.id }); const r = cmd(b, { cmd: 'gabarito', est: 1 }); roda(b, 0.05); return r.ok && E(b, 1).energ && E(b, 1).dica.nivel === 'ok'; }));
  confere('peças do catálogo: 8', PECAS.length === 8 && !!POR_ID['sick-wla16p']);
}

console.log(`\n${feitos} teste(s), ${falhas} falha(s)`);
process.exit(falhas ? 1 : 0);
