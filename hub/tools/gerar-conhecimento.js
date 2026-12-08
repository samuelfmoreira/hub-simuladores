/**
 * =====================================================================
 *  GERADOR DA BASE DE CONHECIMENTO DO ASSISTENTE (uso do desenvolvedor)
 * =====================================================================
 *  node hub/tools/gerar-conhecimento.js
 *
 *  Lê as tabelas que ficam DENTRO do código dos simuladores (parâmetros,
 *  falhas, alarmes, mapas de E/S, exercícios) e os manuais em PDF, e grava
 *  tudo em Markdown em hub/conhecimento/gerado/<simulador>/.
 *
 *  O que já é texto (GUIA.md, README, docs/*.md, programas .st, tabelas .csv,
 *  páginas de ajuda .html, arquivos EDS) o HUB lê sozinho, na hora, direto da
 *  pasta de cada simulador: não precisa rodar este gerador para isso.
 *
 *  Rode de novo quando chegar versão nova de um simulador. Cada extrator é
 *  independente: se o formato mudar, só aquele arquivo deixa de ser gerado.
 * =====================================================================
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const RAIZ = path.resolve(__dirname, '..', '..');
const SIMS = path.join(RAIZ, 'simuladores');
const SAIDA = path.join(RAIZ, 'hub', 'conhecimento', 'gerado');

const versao = (id) => { try { return JSON.parse(fs.readFileSync(path.join(SIMS, id, 'simulador.json'), 'utf8')).versao || '?'; } catch (_) { return '?'; } };
const num = (v, dec = 0) => (typeof v === 'number' ? v.toFixed(dec).replace('.', ',') : String(v));
const opcoes = (o) => (o && Object.keys(o).length ? Object.entries(o).map(([k, v]) => `${k} = ${v}`).join('; ') : '');
const semHtml = (t) => String(t || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim();

let gerados = 0;
function gravar(id, nome, titulo, corpo, outros = []) {
  const pasta = path.join(SAIDA, id);
  fs.mkdirSync(pasta, { recursive: true });
  const cab = `<!-- simuladores: ${[id, ...outros].join(', ')} -->\n<!-- gerado por hub/tools/gerar-conhecimento.js a partir de ${id} ${versao(id)} -->\n# ${titulo}\n\n`;
  fs.writeFileSync(path.join(pasta, `${nome}.md`), cab + corpo.trim() + '\n');
  gerados++;
  console.log(`  [OK] ${id}/${nome}.md`);
}
function tentar(rotulo, fn) {
  try { fn(); } catch (e) { console.log(`  [!] ${rotulo}: ${e.message}`); }
}
/** carrega um arquivo do navegador (IIFE que pendura em window/global) sem sujar o resto */
function carregarNavegador(arq) {
  const antes = new Set(Object.keys(globalThis));
  globalThis.window = globalThis;
  delete require.cache[require.resolve(arq)];
  const exp = require(arq);
  const novos = {};
  for (const k of Object.keys(globalThis)) if (!antes.has(k)) novos[k] = globalThis[k];
  return { exp, novos };
}
function pdfTexto(arq) {
  return execFileSync('pdftotext', ['-enc', 'UTF-8', arq, '-'], { encoding: 'utf8', maxBuffer: 20 * 1024 * 1024 });
}
/** Texto corrido de PDF -> seções: linhas curtas numeradas ("3.2 Ajustes") viram títulos */
function pdfParaMd(txt) {
  const linhas = txt.replace(/\f/g, '\n').split('\n').map((l) => l.trim());
  const out = [];
  let par = [];
  let ultimo = [0];      // numeração do último título: só vira título o que avança (1. -> 2. -> 2.1), o resto é item de lista
  const depois = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return x > y; } return false; };
  const fecha = () => { if (par.length) { out.push(par.join(' ')); out.push(''); par = []; } };
  for (const l of linhas) {
    if (!l) { fecha(); continue; }
    const m = l.match(/^(\d+(?:\.\d+){0,2})\.?\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][^.]{2,70}$/);
    if (m && l.length < 80) {
      const n = m[1].split('.').map(Number);
      if (depois(n, ultimo)) { ultimo = n; fecha(); out.push(`## ${l}`); out.push(''); continue; }
      fecha(); out.push(`- ${l}`); continue;
    }
    if (/^\d+$/.test(l)) continue;           // número de página
    par.push(l);
  }
  fecha();
  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

console.log('Gerando a base de conhecimento do assistente...');
fs.rmSync(SAIDA, { recursive: true, force: true });

// ------------------------------------------------------------------ bancada didática CFW500
tentar('bancada-cfw500', () => {
  const { exp } = carregarNavegador(path.join(SIMS, 'bancada-cfw500/public/core/params.js'));
  const P = (exp.params || globalThis.SIM.params);
  const grupos = {};
  for (const p of P.LISTA) {
    const g = p.ro ? 'Leitura (somente leitura)' : (p.grupos && p.grupos[0]) || 'Outros';
    (grupos[g] ||= []).push(p);
  }
  let md = `Lista completa dos ${P.LISTA.length} parâmetros da bancada didática CFW500 (firmware V3.9X, inversor 4,3 A / 220 V). Na HMI: tecla P/menu PARAM, setas para escolher, P para editar, setas para mudar o valor e P para gravar. Para alterar, P0000 precisa estar liberado (senha 5).\n\n`;
  for (const p of P.LISTA) {
    const nome = P.nomeP(p.n);
    md += `## ${nome} – ${p.nome}\n\n`;
    md += `- Faixa: ${num(p.min, p.dec)} a ${num(p.max, p.dec)}${p.un ? ` ${p.un}` : ''}\n- Padrão de fábrica: ${num(p.def, p.dec)}${p.un ? ` ${p.un}` : ''}\n`;
    if (p.grupos && p.grupos.length) md += `- Grupos da HMI: ${p.grupos.join(', ')}\n`;
    const props = [p.ro && 'somente leitura', p.cfg && 'só altera com o motor parado (cfg)', p.guardado && 'guardado, sem efeito na bancada', p.hex && 'mostrado em hexadecimal'].filter(Boolean);
    if (props.length) md += `- Observação: ${props.join('; ')}\n`;
    if (p.opc) md += `- Opções: ${opcoes(p.opc)}\n`;
    md += '\n';
  }
  gravar('bancada-cfw500', 'parametros', 'Parâmetros do CFW500 da bancada didática', md);

  let f = 'Falhas (Fxxxx) bloqueiam o inversor e exigem reset (tecla, DIx ou rede). Alarmes (Axxxx) só avisam e somem quando a causa acaba.\n\n';
  for (const [c, [nome, causa]] of Object.entries(P.FALHAS)) f += `## F${String(c).padStart(4, '0')} – ${nome}\n\nFalha. Causa provável: ${causa}\n\n`;
  for (const [c, [nome, causa]] of Object.entries(P.ALARMES)) f += `## A${String(c).padStart(4, '0')} – ${nome}\n\nAlarme. Causa provável: ${causa}\n\n`;
  f += '## Config: configuração incompatível de parâmetros\n\nO inversor mostra "Config" e o número da situação (lido em P0047) quando dois parâmetros se contradizem. Corrija a programação e o aviso some.\n\n';
  for (const [c, txt] of Object.entries(P.CONFIG)) f += `- Config ${c}: ${txt}\n`;
  gravar('bancada-cfw500', 'falhas-alarmes', 'Falhas, alarmes e Config do CFW500 da bancada didática', f);

  const { novos } = carregarNavegador(path.join(SIMS, 'bancada-cfw500/public/core/missoes.js'));
  const M = (novos.SIM || globalThis.SIM).MISSOES || [];
  let m = 'Trilha de missões da bancada: cada missão tem o objetivo e os passos de montagem e parametrização. A bancada confere sozinha quando a missão está completa.\n\n';
  M.forEach((x, i) => {
    m += `## Missão ${i + 1}: ${x.titulo}\n\n${x.texto || ''}\n\n`;
    if (x.passos && x.passos.length) m += x.passos.map((p, k) => `${k + 1}. ${p}`).join('\n') + '\n\n';
    if (x.params && x.params.length) m += `Parâmetros da missão: ${x.params.map(([n, v]) => `P${String(n).padStart(4, '0')} = ${num(v, Number.isInteger(v) ? 0 : 1)}`).join('; ')}\n\n`;
  });
  gravar('bancada-cfw500', 'missoes', 'Missões (exercícios) da bancada didática CFW500', m);
});

// ------------------------------------------------------------------ CFW500 em rede (também usado na estação TQ-01)
tentar('cfw500', () => {
  const { LIST } = require(path.join(SIMS, 'cfw500/src/drive/params.js'));
  const { FALHAS, ALARMES } = require(path.join(SIMS, 'cfw500/src/drive/faults.js'));
  let md = `Parâmetros do CFW500 com módulo Ethernet (firmware V1.8X, modelo CFW500A04P3T4, 380-480 V / 4,3 A). Todo parâmetro trafega na rede como inteiro de 16 bits SEM casas decimais: P0100 = 10,0 s é lido/escrito como 100 (Modbus TCP, EtherNet/IP explícito classe A2h atributo 5 e palavras de I/O).\n\n`;
  for (const p of LIST) {
    md += `## P${String(p.n).padStart(4, '0')} – ${p.nome}\n\n`;
    md += `- Faixa: ${num(p.min / 10 ** p.dec, p.dec)} a ${num(p.max / 10 ** p.dec, p.dec)}${p.un ? ` ${p.un}` : ''} (bruto na rede: ${p.min} a ${p.max})\n- Padrão: ${num(p.def / 10 ** p.dec, p.dec)}${p.un ? ` ${p.un}` : ''}\n`;
    if (p.g && p.g.length) md += `- Grupos: ${p.g.join(', ')}\n`;
    const props = [p.ro && 'somente leitura', p.cfg && 'só altera com o motor parado', p.net && 'só pode ser escrito pela rede', p.hex && 'palavra de bits (hexadecimal)'].filter(Boolean);
    if (props.length) md += `- Observação: ${props.join('; ')}\n`;
    if (p.op) md += `- Opções: ${opcoes(p.op)}\n`;
    md += '\n';
  }
  gravar('cfw500', 'parametros', 'Parâmetros do CFW500 em rede EtherNet/IP e Modbus TCP', md, ['estacao-bombeamento-tq01']);
  let f = 'Falha bloqueia os IGBTs (motor para por inércia) e exige reset. Alarme só avisa.\n\n';
  for (const [c, x] of Object.entries(FALHAS)) f += `## F${String(c).padStart(4, '0')} – ${x.nome}\n\nFalha. Causa provável: ${x.causa}\n\n`;
  for (const [c, x] of Object.entries(ALARMES)) f += `## A${String(c).padStart(4, '0')} – ${x.nome}\n\nAlarme. Causa provável: ${x.causa || ''}\n\n`;
  gravar('cfw500', 'falhas-alarmes', 'Falhas e alarmes do CFW500 em rede', f, ['estacao-bombeamento-tq01']);
});

// ------------------------------------------------------------------ servo SCA06
tentar('sca06', () => {
  const S = require(path.join(SIMS, 'sca06/public/core/sca06-core.js'));
  const pn = (n) => 'P' + String(n).padStart(5, '0');
  let md = `Parâmetros do servoconversor WEG SCA06 + ECO5 (firmware V2.1X). Na rede o valor vai inteiro, sem casas decimais. [SIM] = valor escolhido pelo simulador: confira no manual.\n\n`;
  for (const d of S.DEFS) {
    md += `## ${pn(d.n)} – ${d.name}\n\n`;
    md += `- Faixa: ${num(d.min / 10 ** d.dec, d.dec)} a ${num(d.max / 10 ** d.dec, d.dec)}${d.unit ? ` ${d.unit}` : ''}\n- Padrão: ${num(d.def / 10 ** d.dec, d.dec)}${d.unit ? ` ${d.unit}` : ''}\n`;
    const props = [d.ro && 'somente leitura', d.pp && 'pressione P para validar', d.dd && 'só altera com o drive desabilitado (senão A00124)'].filter(Boolean);
    if (props.length) md += `- Observação: ${props.join('; ')}\n`;
    if (d.opts) md += `- Opções: ${opcoes(d.opts)}\n`;
    if (d.note) md += `- Nota: ${d.note}\n`;
    if (d.src) md += `- Fonte: ${d.src}\n`;
    md += '\n';
  }
  md += `## Funções das entradas digitais (P00300 a P00302)\n\n${opcoes(S.DI_FUNCS)}\n`;
  gravar('sca06', 'parametros', 'Parâmetros do servo WEG SCA06', md);
  let f = 'Códigos de alarme (A) e falha (F) do SCA06 usados no simulador. O número aparece na HMI como A00xxx ou F00xxx.\n\n';
  for (const [c, t] of Object.entries(S.CODES)) f += `## Código ${String(c).padStart(5, '0')} – ${t}\n\nAparece como A${String(c).padStart(5, '0')} (alarme) ou F${String(c).padStart(5, '0')} (falha).\n\n`;
  gravar('sca06', 'falhas-alarmes', 'Falhas e alarmes do servo SCA06', f);
});

// ------------------------------------------------------------------ soft-starter SSW-05 (bancada e incêndio)
tentar('bancada-ssw05', () => {
  const { novos } = carregarNavegador(path.join(SIMS, 'bancada-ssw05/public/js/engine.js'));
  const E = novos.SimEngine || globalThis.SimEngine;
  let f = 'Proteções da soft-starter WEG SSW-05 Plus. A falha aparece nos LEDs do frontal; algumas falhas internas piscam o LED Fault um número de vezes.\n\n';
  const nomes = { OVERCURRENT: 'Sobrecorrente', PHASE_LOSS: 'Falta de fase', PHASE_SEQ: 'Sequência de fase', STALL: 'Rotor bloqueado', OVERLOAD: 'Sobrecarga do motor' };
  for (const [k, x] of Object.entries(E.FAULTS)) f += `## ${nomes[k] || `Falha interna ${x.blink || ''}`.trim()} (LED ${x.led}${x.blink ? `, ${x.blink} piscada${x.blink > 1 ? 's' : ''}` : ''})\n\n${x.msg}\n\n`;
  f += `## Dados da bancada\n\n- Soft-starter: ${E.SSW.modelo}, ${num(E.SSW.In, 1)} A\n- Motor: Eberle URL71B4, ${E.MOTOR.Pn} W, ${E.MOTOR.Vw} V por bobina (220 V triângulo / 380 V estrela), ${num(E.MOTOR.InW, 2)} A em 220 V, ${E.MOTOR.nn} rpm\n- Redes: ${Object.values(E.REDES).map((r) => r.nome).join('; ')}\n`;
  gravar('bancada-ssw05', 'falhas', 'Falhas e proteções da soft-starter SSW-05 Plus', f, ['sp02-incendio']);

  const { novos: n2 } = carregarNavegador(path.join(SIMS, 'bancada-ssw05/public/js/exercises.js'));
  const EX = n2.EXERCICIOS || globalThis.EXERCICIOS;
  // os textos têm marcadores ({FECH}, {MC}...) que a bancada troca conforme a rede escolhida: aqui vão os dois valores
  const TK = ((n2.EX_UTIL || globalThis.EX_UTIL || {}).TOKENS) || {};
  const r380 = TK['380/220'] || {}, r220 = TK['220/127'] || {};
  const troca = (t) => semHtml(String(t || '').replace(/\{([A-Z0-9_]+)\}/g, (x, k) => {
    const a = r380[k], b = r220[k];
    if (a === undefined && b === undefined) return '(conforme a rede da bancada)';
    return a === b ? a : `${a} (rede 380/220 V) ou ${b} (rede 220/127 V)`;
  }).replace(/<sub>(.*?)<\/sub>/g, '_$1'));
  let m = 'Exercícios da bancada SSW-05: cada um tem objetivo, teoria, passos de montagem, testes automáticos e perguntas.\n\n';
  for (const x of EX) {
    m += `## ${x.id.toUpperCase()} (${x.nivel}): ${troca(x.titulo)}\n\n${troca(x.objetivo || x.resumo)}\n\n`;
    if (x.teoria) m += `### Teoria: ${troca(x.titulo)}\n\n${troca(x.teoria)}\n\n`;
    if (x.passos && x.passos.length) m += `### Passos: ${troca(x.titulo)}\n\n${x.passos.map((p, k) => `${k + 1}. ${troca(p)}`).join('\n')}\n\n`;
    if (x.perguntas && x.perguntas.length) {
      m += `### Perguntas: ${troca(x.titulo)}\n\n`;
      for (const q of x.perguntas) {
        const certa = q.certa ?? q.correta ?? q.resposta;
        m += `- ${troca(q.q)}${q.opcoes && typeof certa === 'number' ? ` Resposta: ${troca(q.opcoes[certa])}.` : ''}${q.explica || q.exp ? ` ${troca(q.explica || q.exp)}` : ''}\n`;
      }
      m += '\n';
    }
  }
  gravar('bancada-ssw05', 'exercicios', 'Exercícios da bancada SSW-05', m);

  const manual = path.join(SIMS, 'bancada-ssw05/public/docs/manual-ssw05.pdf');
  if (fs.existsSync(manual)) gravar('bancada-ssw05', 'manual-ssw05', 'Manual de instalação e operação da SSW-05 Plus (texto do PDF)', pdfParaMd(pdfTexto(manual)), ['sp02-incendio']);
});

// ------------------------------------------------------------------ sistema de incêndio SP-02
tentar('sp02-incendio', () => {
  const S = require(path.join(SIMS, 'sp02-incendio/src/process-sim.js'));
  const linhas = (l) => l.map((x) => `| ${x.tag} | ${x.addr} | ${x.xp || ''} | ${x.desc} |`).join('\n');
  const todos = [...S.COILS, ...S.DISCRETE_INPUTS];
  const ent = todos.filter((x) => /^I/.test(x.addr)), sai = todos.filter((x) => /^Q/.test(x.addr));
  let md = 'Tabela de variáveis do CLP do sistema de incêndio (situação-problema 02).\n\n';
  md += `## Entradas do CLP\n\n| Tag | Endereço | Borne | Descrição |\n|---|---|---|---|\n${linhas(ent)}\n\n`;
  md += `## Saídas do CLP\n\n| Tag | Endereço | Borne | Descrição |\n|---|---|---|---|\n${linhas(sai)}\n`;
  gravar('sp02-incendio', 'tabela-variaveis', 'Tabela de variáveis (E/S) do sistema de incêndio', md);
  const ficha = path.join(SIMS, 'sp02-incendio/public/enunciado/sp02-ficha-tecnica-pressostato.pdf');
  if (fs.existsSync(ficha)) gravar('sp02-incendio', 'pressostato-kp', 'Ficha técnica do pressostato KP (texto do PDF)', pdfParaMd(pdfTexto(ficha)));
});

// ------------------------------------------------------------------ sensor ultrassônico VEGA
tentar('sensor-nivel-ultrassonico', () => {
  const N = require(path.join(SIMS, 'sensor-nivel-ultrassonico/src/nucleo.js'));
  let md = `Menu de configuração do VEGASON 61 simulado (faixa ${N.SENSOR.faixa} m, zona morta ${num(N.SENSOR.zonaMorta, 2)} m, feixe ${N.SENSOR.feixe}°, ${N.SENSOR.frequencia / 1000} kHz). O número do menu é o caminho no display do aparelho.\n\n`;
  for (const p of N.PARAMETROS) {
    md += `## Menu ${p.menu} – ${p.nome}\n\n${p.faz || ''}\n\n`;
    if (p.min !== undefined) md += `- Faixa: ${num(p.min, p.dec || 0)} a ${num(p.max, p.dec || 0)}${p.un ? ` ${p.un}` : ''}\n`;
    if (p.padrao !== undefined) md += `- Valor no simulador: ${typeof p.padrao === 'number' ? num(p.padrao, p.dec || 0) : p.padrao}${p.un ? ` ${p.un}` : ''}\n`;
    if (p.reset !== undefined) md += `- Depois do reset de fábrica: ${typeof p.reset === 'number' ? num(p.reset, p.dec || 0) : p.reset}${p.un ? ` ${p.un}` : ''}\n`;
    if (p.opcoes) md += `- Opções: ${Array.isArray(p.opcoes) ? p.opcoes.join('; ') : opcoes(p.opcoes)}\n`;
    md += '\n';
  }
  md += `## Modo de falha da saída 4-20 mA\n\nO que a corrente faz quando o sensor perde o eco: ${N.MODOS_FALHA.map((m) => m.txt + (m.mA ? ` (${num(m.mA, 2)} mA)` : '')).join('; ')}.\n`;
  gravar('sensor-nivel-ultrassonico', 'parametros', 'Menu e parâmetros do sensor ultrassônico VEGA', md);
});

// ------------------------------------------------------------------ PT100 TR66 (transmissor TMT182)
tentar('sensor-temperatura-tr66', () => {
  const T = require(path.join(SIMS, 'sensor-temperatura-tr66/src/tmt182.js'));
  let md = 'Tipos de sensor aceitos pelo transmissor TMT182 do TR66 e a configuração de fábrica. A configuração é feita por HART (comunicador) ou pela tela do simulador.\n\n';
  md += '## Tipos de sensor do TMT182\n\n| Código | Sensor | Faixa |\n|---|---|---|\n';
  for (const [k, t] of Object.entries(T.TIPOS)) md += `| ${k} | ${t.nome} | ${t.lim ? `${t.lim[0]} a ${t.lim[1]} °C` : ''} |\n`;
  const nomes = { tipo: 'Tipo de sensor', conexao: 'Ligação (fios)', unidade: 'Unidade', inicio: 'Início da faixa (4 mA)', fim: 'Fim da faixa (20 mA)', comp2f: 'Compensação a 2 fios (Ω)', falha: 'Saída em falha (alto/baixo)', saida: 'Saída', filtro: 'Filtro (s)', offset: 'Offset', tag: 'Tag', descritor: 'Descritor', endereco: 'Endereço HART' };
  md += '\n## Configuração de fábrica do TMT182\n\n' + Object.entries(T.FABRICA).map(([k, v]) => `- ${nomes[k] || k}: ${v === '' ? '(vazio)' : v}`).join('\n');
  md += '\n\n## Configuração pedida para o forno H-101\n\n' + Object.entries(T.PEDIDO).map(([k, v]) => `- ${nomes[k] || k}: ${v === '' ? '(vazio)' : v}`).join('\n') + '\n';
  gravar('sensor-temperatura-tr66', 'transmissor-tmt182', 'Transmissor TMT182 do PT100 TR66: tipos de sensor e configuração', md);
});

// ------------------------------------------------------------------ TBEN-L IO-Link
tentar('tben-l-sim', () => {
  const B = require(path.join(SIMS, 'tben-l-sim/src/core/portmap.js'));
  let md = 'Dispositivos IO-Link, portas e eventos do remoto Turck TBEN-L simulado.\n\n## Dispositivos IO-Link disponíveis\n\n| Família | Produto | Device ID |\n|---|---|---|\n';
  for (const [fam, lista] of Object.entries(B.MODELS)) for (const d of lista) md += `| ${fam} | ${d.product} (${d.pid}) | ${d.did} |\n`;
  if (B.PORTS) {
    md += '\n## Portas do TBEN-L\n\n';
    B.PORTS.forEach((p, i) => { md += `- Porta ${i}${typeof p === 'object' ? `: ${Object.entries(p).filter(([, v]) => typeof v !== 'object').map(([k, v]) => `${k} ${v}`).join(', ')}` : ''}\n`; });
  }
  md += '\n## Eventos IO-Link\n\n| Código | Evento | Tipo | Origem |\n|---|---|---|---|\n';
  for (const [c, e] of Object.entries(B.EVENTS)) md += `| 0x${Number(c).toString(16).toUpperCase().padStart(4, '0')} (${c}) | ${e.t} | ${e.type} | ${e.origin} |\n`;
  md += `\n## Verificação de dispositivo (VDS)\n\n${B.VDS_TXT.map((t, i) => `${i} = ${t}`).join('; ')}\n`;
  gravar('tben-l-sim', 'iolink', 'Dispositivos, portas e eventos IO-Link do TBEN-L', md);
});

// ------------------------------------------------------------------ scanner SZ-V
tentar('keyence-szv', () => {
  const Z = require(path.join(SIMS, 'keyence-szv/src/nucleo.js'));
  const md = `Sinais da célula do scanner de segurança SZ-V (CLP de teste e EtherNet/IP).\n\n## Saídas (bobinas) da célula\n\n${Z.COILS.map((c, i) => `${i}. ${c}`).join('\n')}\n\n## Entradas da célula\n\n${Z.ENTRADAS_CELULA.map((c, i) => `${i}. ${c}`).join('\n')}\n`;
  gravar('keyence-szv', 'sinais-celula', 'Sinais da célula do scanner SZ-V', md.replace(/^(\d+)\./gm, (_, n) => `${Number(n) + 1}.`));
});

// ------------------------------------------------------------------ bancada de sensores
tentar('bancada-sensores', () => {
  const N = require(path.join(SIMS, 'bancada-sensores/src/nucleo.js'));
  const md = `Hardware da bancada de sensores: CLP ${N.CLP_REF ? `${N.CLP_REF.cpu} (${N.CLP_REF.cpuRef}) com ${N.CLP_REF.sm} (${N.CLP_REF.smRef})` : ''}.\n\n## Saídas do CLP da bancada de sensores\n\n${N.SAIDAS.map((s, i) => `- Q0.${i}: ${s}`).join('\n')}\n`;
  gravar('bancada-sensores', 'clp', 'CLP e saídas da bancada de sensores', md);
});

console.log(`Pronto: ${gerados} arquivos em hub/conhecimento/gerado.`);
