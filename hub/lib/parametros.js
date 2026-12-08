/**
 * Ficha completa de um parâmetro, para o assistente do HUB:
 *   para que serve · faixa, padrão e opções · como alterar na HMI daquele equipamento · onde aparece nos guias e exercícios.
 *
 * As peças vêm da base de conhecimento (hub/lib/conhecimento.js):
 *   - a linha da lista de parâmetros (gerada do código do simulador: hub/conhecimento/gerado/<sim>/parametros.md);
 *   - a explicação escrita à mão (hub/conhecimento/curado/*-para-que-serve.md), quando existe;
 *   - a coluna "O que faz / Para que serve" das tabelas dos guias;
 *   - as linhas dos guias, missões e exercícios que citam o parâmetro.
 */
'use strict';
const K = require('./conhecimento');

// equipamentos com parâmetros numerados: quantos dígitos o número tem e como se altera na tela do simulador
const FAMILIAS = {
  'bancada-cfw500': { digitos: 4, equip: 'CFW500 da bancada didática', hmi: 'cfw500', aba: 'pela aba **Parâmetros** do simulador' },
  cfw500: { digitos: 4, equip: 'CFW500 em rede', hmi: 'cfw500', aba: 'pela aba **Parâmetros** do simulador (ou o assistente de comunicação, para os parâmetros de rede)', rede: true },
  'estacao-bombeamento-tq01': { digitos: 4, equip: 'CFW500 da estação de bombeamento', hmi: 'cfw500', aba: null, cartao: 'cfw500' },
  sca06: { digitos: 5, equip: 'servo SCA06', hmi: 'sca06', aba: 'pela aba **Parâmetros** do simulador (o equivalente ao software do fabricante pela USB)', rede: true },
};

const pn = (n, d) => `P${String(n).padStart(d, '0')}`;

function passosHmi(tipo, nome, grupo, prop) {
  if (tipo === 'cfw500') {
    return [
      'Se o parâmetro só muda com o motor parado (**cfg**), pare o motor antes.',
      'Na monitoração, aperte **ENTER/MENU**: acende o grupo **PARAM**' + (grupo ? ` (com ▲▼ você também pode ir direto ao grupo **${grupo}**)` : '') + '.',
      `Aperte **ENTER/MENU** e use **▲ ▼** até aparecer **${nome}** no display.`,
      'Aperte **ENTER/MENU**: o valor vai para o display principal e pisca.',
      'Use **▲ ▼** até o valor desejado (segurando, anda mais rápido).',
      'Aperte **ENTER/MENU** para gravar. **BACK/ESC** volta à monitoração sem gravar.',
      'Se não deixar alterar: com senha ativa (P0200 = 1), coloque a senha em **P0000** (fábrica: **5**). Se aparecer **CONF**, veja o P0047: há dois parâmetros em conflito.',
    ];
  }
  if (tipo === 'sca06') {
    return [
      'Libere a senha: no **P00000**, aperte **P**, **▲** até **00005** e **P** de novo.',
      `Com **▲ ▼**, ande até **${nome}** (o "P" na frente indica que você está escolhendo o parâmetro).`,
      'Aperte **P**: aparece o valor (sem o "P"). Se nenhum dígito piscar, aperte **P** mais uma vez para entrar na edição.',
      'Com o dígito piscando: **▲ ▼** mudam o dígito e **◄** passa para o dígito ao lado.',
      'Aperte **P** para gravar.',
      prop && /desabilitado/.test(prop) ? 'Este parâmetro só muda com o drive **desabilitado**; senão aparece **A00124**.' : 'Se aparecer **A00124**, desabilite o drive antes.',
    ];
  }
  return [];
}

/** linhas de "- Rótulo: valor" da lista de parâmetros, como objeto */
function campos(texto) {
  const o = {};
  for (const l of texto.split('\n')) { const m = l.match(/^- ([^:]+):\s*(.*)$/); if (m) o[m[1].trim()] = m[2].trim(); }
  return o;
}

function achar(titulo, sims, docRegex) {
  const I = K.montar();
  return I.trechos.find((t) => t.sims.some((s) => sims.includes(s)) && titulo.test(t.titulo) && (!docRegex || docRegex.test(t.fonte)));
}

/** Em que simuladores existe o parâmetro n (pelas listas geradas). */
function familiasCom(n) {
  const I = K.montar();
  const out = [];
  for (const [id, f] of Object.entries(FAMILIAS)) {
    if (f.cartao) continue;
    const re = new RegExp(`^P0*${n} – `);
    const t = I.trechos.find((x) => x.sims.includes(id) && re.test(x.titulo) && /^Parâmetros/.test(x.fonte));
    if (t) out.push(id);
  }
  return out;
}

/** "Para que serve": explicação escrita à mão > coluna dos guias > nota da lista > nome */
function paraQueServe(n, sim) {
  const I = K.montar();
  const re = new RegExp(`^P0*${n} – `);
  const cur = I.trechos.find((t) => t.sims.includes(sim) && re.test(t.titulo) && /Para que serve cada parâmetro/.test(t.doc));
  if (cur) return { texto: cur.texto.replace(/^Para que serve:\s*/i, ''), fonte: cur };
  // coluna de descrição numa tabela dos guias do mesmo simulador
  const reCel = new RegExp(`^P0*${n}$`);
  for (const t of I.trechos) {
    if (!t.sims.includes(sim) || /^(Parâmetros|Falhas)/.test(t.fonte)) continue;
    const L = t.texto.split('\n');
    for (let i = 0; i < L.length; i++) {
      if (!/^\s*\|/.test(L[i])) continue;
      const cel = L[i].split('|').map((c) => c.replace(/[*`]/g, '').trim()).filter((c, j, a) => j > 0 && j < a.length - 1 || c);
      const k = cel.findIndex((c) => reCel.test(c));
      if (k < 0) continue;
      // cabeçalho da tabela: procura a coluna "O que faz" / "Para que serve" / "Por quê"
      let cab = null;
      for (let j = i - 1; j >= 0 && /^\s*\|/.test(L[j]); j--) if (!/^\s*\|?\s*:?-{2,}/.test(L[j])) cab = L[j];
      if (!cab) continue;
      const nomes = cab.split('|').map((c) => c.replace(/[*`]/g, '').trim().toLowerCase()).filter((c, j, a) => j > 0 && j < a.length - 1 || c);
      const d = nomes.findIndex((c) => /o que faz|para que serve|por qu|fun[cç][aã]o|descri/.test(c));
      if (d >= 0 && cel[d] && cel[d].length > 8) return { texto: cel[d].charAt(0).toUpperCase() + cel[d].slice(1), fonte: t };
    }
  }
  return null;
}

/** onde o parâmetro aparece nos guias, missões e exercícios (com o valor usado) */
function usos(n, sims, max = 6) {
  const I = K.montar();
  const re = new RegExp(`\\bP0*${n}\\b`);
  const out = [];
  const vistos = new Set();
  for (const t of I.trechos) {
    if (!t.sims.some((s) => sims.includes(s)) || /^(Parâmetros|Falhas)/.test(t.fonte) || /Para que serve cada parâmetro/.test(t.doc) || /^Ficha/.test(t.fonte)) continue;
    if (!t.tf.has(`p${n}`)) continue;
    const linha = t.texto.split('\n').find((l) => re.test(l));
    if (!linha) continue;
    let txt = linha.replace(/^\s*[-*\d.)]+\s*/, '').trim();
    if (/^\|/.test(txt)) txt = txt.split('|').map((c) => c.trim()).filter(Boolean).join(' · ');
    txt = txt.replace(/!\[[^\]]*\]\([^)]*\)/g, '').slice(0, 170);
    const ch = `${t.titulo}|${txt}`;
    if (vistos.has(ch)) continue;
    vistos.add(ch);
    out.push({ id: t.id, titulo: t.titulo, fonte: t.fonte, linha: txt });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Monta a ficha. sims: simuladores citados na pergunta; contexto: simulador selecionado na tela.
 * Devolve { md, fontes } ou null se o número não for parâmetro de nenhum simulador.
 */
function ficha(n, { sims = [], contexto = null } = {}) {
  const existe = familiasCom(n);
  if (!existe.length) return null;
  // qual equipamento: o citado > o da tela > a bancada CFW500 (mais didática) > o primeiro
  const pedidos = sims.map((s) => (FAMILIAS[s] && FAMILIAS[s].cartao) || s).filter((s) => existe.includes(s));
  const daTela = contexto && ((FAMILIAS[contexto] && FAMILIAS[contexto].cartao) || contexto);
  let alvo = pedidos[0] || (existe.includes(daTela) ? daTela : null) || (existe.includes('bancada-cfw500') ? 'bancada-cfw500' : existe[0]);
  const simDaPergunta = sims.find((s) => FAMILIAS[s] && ((FAMILIAS[s].cartao || s) === alvo)) || (contexto && FAMILIAS[contexto] && (FAMILIAS[contexto].cartao || contexto) === alvo ? contexto : alvo);
  const fam = FAMILIAS[simDaPergunta] || FAMILIAS[alvo];
  const nome = pn(n, FAMILIAS[alvo].digitos);
  const cartao = achar(new RegExp(`^P0*${n} – `), [alvo], /^Parâmetros/);
  if (!cartao) return null;
  const c = campos(cartao.texto);
  const nomeParam = cartao.titulo.replace(/^P\d+ – /, '');
  const pqs = paraQueServe(n, alvo) || paraQueServe(n, simDaPergunta);
  const grupo = (c['Grupos da HMI'] || c.Grupos || '').split(',')[0].trim();
  const fontes = [{ id: cartao.id, titulo: cartao.titulo, fonte: cartao.fonte }];

  let md = `### ${nome} – ${nomeParam}\n*${fam.equip}*\n\n`;
  md += `**Para que serve:** ${pqs ? pqs.texto : `${nomeParam}${c.Nota ? `. ${c.Nota}` : ''}. A base do HUB não traz uma explicação mais detalhada deste parâmetro: confira no manual de programação do equipamento.`}\n\n`;
  if (pqs && pqs.fonte && pqs.fonte.id !== cartao.id) fontes.push({ id: pqs.fonte.id, titulo: pqs.fonte.titulo, fonte: pqs.fonte.fonte });

  const val = [];
  if (c.Faixa) val.push(`- **Faixa:** ${c.Faixa}`);
  const padrao = c['Padrão de fábrica'] || c['Padrão'];
  if (padrao) val.push(`- **Padrão de fábrica:** ${padrao}`);
  if (grupo) val.push(`- **Grupo na HMI:** ${grupo}`);
  if (c['Observação']) val.push(`- **Atenção:** ${c['Observação']}`);
  if (c.Nota && pqs) val.push(`- **Nota:** ${c.Nota}`);
  if (val.length) md += `**Valores**\n\n${val.join('\n')}\n\n`;
  if (c['Opções']) {
    const ops = c['Opções'].split(/;\s*/).map((o) => o.match(/^(-?\d+)\s*=\s*(.*)$/)).filter(Boolean);
    if (ops.length) md += `| Valor | Significado |\n|---|---|\n${ops.map((o) => `| ${o[1]} | ${o[2]} |`).join('\n')}\n\n`;
  }
  if (fam.rede && c.Faixa && /\d,\d/.test(c.Faixa.split('(')[0])) md += `**Pela rede (Modbus/EtherNet/IP):** o valor vai inteiro, sem a vírgula (${(c.Faixa.match(/bruto na rede: ([^)]*)/) || [])[1] ? `bruto: ${(c.Faixa.match(/bruto na rede: ([^)]*)/) || [])[1]}` : 'ex.: 10,0 vira 100'}).\n\n`;

  const passos = passosHmi(FAMILIAS[alvo].hmi, nome, grupo, c['Observação'] || '');
  if (passos.length) md += `**Como parametrizar na HMI do ${FAMILIAS[alvo].hmi === 'sca06' ? 'SCA06' : 'CFW500'}**\n\n${passos.map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\n`;
  if (fam.aba) md += `Também dá para alterar ${fam.aba}: busque **${n}**, digite o valor e grave.\n\n`;

  const u = usos(n, [alvo, simDaPergunta]);
  if (u.length) {
    md += `**Onde aparece nos guias e exercícios do HUB**\n\n${u.map((x) => `- *${x.titulo}*: ${x.linha}`).join('\n')}\n`;
    for (const x of u.slice(0, 3)) fontes.push({ id: x.id, titulo: x.titulo, fonte: x.fonte });
  }
  const outros = existe.filter((s) => s !== alvo);
  if (outros.length) md += `\n*Este número também existe em: ${outros.map((s) => FAMILIAS[s].equip).join(', ')}. Pergunte citando o equipamento.*`;
  return { md, fontes, sim: simDaPergunta };
}

// ------------------------------------------------------------------ sensor ultrassônico VEGA: itens de menu (1.1, 4.3...)
const VEGA = 'sensor-nivel-ultrassonico';
const GRUPOS_VEGA = { 1: 'Ajuste básico', 2: 'Display', 3: 'Diagnóstico', 4: 'Serviço', 5: 'Info' };
function fichaMenuVega(menu) {
  const I = K.montar();
  const esc = menu.replace('.', '\\.');
  const cartoes = I.trechos.filter((t) => t.sims.includes(VEGA) && new RegExp(`^Menu ${esc} – `).test(t.titulo));
  // seção do guia que ensina aquele menu ("Calibrar (menus 1.1 e 1.2)", "Reset (menu 4.5)")
  const secao = I.trechos.find((t) => t.sims.includes(VEGA) && /^Guia/.test(t.fonte) && new RegExp(`menus? [^)]*\\b${esc}\\b`).test(t.titulo));
  if (!cartoes.length && !secao) return null;
  const [g] = menu.split('.');
  const nomes = [...new Set(cartoes.map((t) => t.titulo.replace(/^Menu [^–]+– /, '').replace(/ \(.*\)$/, '')))];
  let md = `### Menu ${menu} – ${nomes.join(' / ') || (secao ? secao.titulo.split(' › ').pop() : '')}\n*Sensor ultrassônico VEGA (VEGASON 61), grupo ${g} – ${GRUPOS_VEGA[g] || ''}*\n\n`;
  const fontes = [];
  for (const c of cartoes) {
    const linhas = c.texto.split('\n');
    const desc = linhas.find((l) => l.trim() && !l.startsWith('-')) || '';
    md += `**${c.titulo.replace(/^Menu [^–]+– /, '')}:** ${desc.trim()}\n${linhas.filter((l) => l.startsWith('-')).join('\n')}\n\n`;
    fontes.push({ id: c.id, titulo: c.titulo, fonte: c.fonte });
  }
  md += `**Como chegar no menu ${menu} e alterar**\n\n${[
    'Na aba **Bancada** do simulador fica o módulo com o visor e as quatro teclas (também dá para usar o visor na tampa do sensor, na cena 3D: **Câmera → Visor**).',
    'Na tela de medição, aperte **[OK]**: abre o menu principal.',
    `Com **[->]** vá até o grupo **${g} ${GRUPOS_VEGA[g] || ''}** e aperte **[OK]** para entrar.`,
    `Com **[->]** vá até o item **${menu}** e aperte **[OK]** para começar a edição.`,
    '**[->]** passa para a próxima casa e **[+]** muda o dígito ou a opção.',
    'Aperte **[OK]** para salvar. **[ESC]** cancela sem salvar e volta um nível. Valor não confirmado com [OK] não é salvo.',
  ].map((p, i) => `${i + 1}. ${p}`).join('\n')}\n\n`;
  if (secao) {
    md += `**No guia: ${secao.titulo.split(' › ').pop()}**\n\n${secao.texto.replace(/!\[[^\]]*\]\([^)]*\)\n?/, '').trim().slice(0, 1400)}\n`;
    fontes.unshift({ id: secao.id, titulo: secao.titulo, fonte: secao.fonte });
  }
  return { md, fontes, sim: VEGA };
}

/** Explicação de uma linha para cada parâmetro citado num trecho (para respostas de "como faço"). */
function resumoDosCitados(texto, sims, max = 8) {
  const nums = [...new Set((texto.match(/\bP0*(\d{2,5})\b/g) || []).map((p) => Number(p.slice(1))))].slice(0, max);
  const linhas = [];
  for (const n of nums) {
    const fam = familiasCom(n).find((s) => sims.includes(s) || sims.some((x) => FAMILIAS[x] && FAMILIAS[x].cartao === s));
    if (!fam) continue;
    const p = paraQueServe(n, fam);
    const cartao = achar(new RegExp(`^P0*${n} – `), [fam], /^Parâmetros/);
    if (!cartao) continue;
    const curto = p ? p.texto.split(/(?<=[.!?])\s/)[0].replace(/\n.*/s, '') : cartao.titulo.replace(/^P\d+ – /, '');
    // o valor que o procedimento usa: "P0265 = 13" ou a última coluna da linha da tabela
    let valor = (texto.match(new RegExp(`\\bP0*${n}\\s*=\\s*([^·|\\n,;]+)`)) || [])[1];
    if (!valor) {
      const linha = texto.split('\n').find((l) => /^\s*\|/.test(l) && new RegExp(`\\|\\s*\\**P0*${n}\\**\\s*\\|`).test(l));
      if (linha) { const cel = linha.split('|').map((c) => c.replace(/[*`]/g, '').trim()).filter(Boolean); valor = cel[cel.length - 1]; }
    }
    if (valor && /^-?\d+$/.test(valor.trim())) {                // número de opção: põe o nome ("13 (Multispeed)")
      const op = (campos(cartao.texto)['Opções'] || '').split(/;\s*/).map((o) => o.match(/^(-?\d+)\s*=\s*(.*)$/)).find((o) => o && o[1] === valor.trim());
      if (op) valor = `${valor.trim()} (${op[2]})`;
    }
    const usado = valor && valor.trim().length < 40 ? ` **Aqui: ${valor.trim().replace(/\.$/, '')}.**` : '';
    linhas.push(`- **${cartao.titulo.split(' – ')[0]}** (${cartao.titulo.split(' – ')[1]}): ${curto}${usado}`);
  }
  return linhas;
}

module.exports = { ficha, fichaMenuVega, resumoDosCitados, familiasCom, FAMILIAS };
