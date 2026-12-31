/* Laboratório de Acionamentos - relés de interface de trilho, 6,2 mm de largura (versão 1.13): a mesma base recebe o relé de encaixe mecânico
 * ou o de estado sólido, e a trava plástica solta o relé. Dados do catálogo Finder série 38 (38.51 e 38.81), em docs/fontes.md:
 *   mecânico 34.51: bobina 24 Vcc 10,4 mA, funciona de 19,2 a 28,8 V, solta em 2,4 V, fecha em 5 ms e abre em 6 ms, contato reversível de 6 A 250 Vca;
 *   sólido CC 34.81...9024: entrada 16,8 a 30 V (solta em 10 V), 10,5 mA; saída 6 A 24 Vcc (bloqueia até 33 V), fuga 0,001 mA, queda 0,4 V, 0,2/0,6 ms;
 *   sólido CA 34.81...8240: saída 2 A 240 Vca, liga na passagem por zero, fuga 1,5 mA, queda 1,6 V, corrente mínima 35 mA, 12/12 ms.
 * Interpretação nossa, dita no guia: contato que solda com curto, saída sólida que queima em curto e diodo inverso na saída de corrente contínua. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}; if (typeof require !== 'undefined' && !SIM.TIPOS) require('./componentes.js');
  const { TIPOS, PALETA } = SIM, T = (id, nome, x, y, cor, desc) => ({ id, nome, x, y, cor: cor || 'preto', desc: desc || '' });
  const ENC = SIM.ENCAIXES = {
    emr: { tipo: 'ri', nome: 'Mecânico', ref: '34.51.7.024.0010', imax: 6, pico: 30, carga: '6 A 250 V~' },
    dc: { tipo: 'rie', nome: 'Estado sólido CC', ref: '34.81.7.024.9024', imax: 6, pico: 50, carga: '6 A 24 V⎓' },
    ac: { tipo: 'rie', nome: 'Estado sólido CA', ref: '34.81.7.024.8240', imax: 2, pico: 80, carga: '2 A 240 V~' },
  };
  const evento = (c, B, m, alto) => { B.evento(`${c.id}: ${m}`); if (alto) B.avisa(`${c.id}: ${m}`); };
  const st0 = (enc) => () => ({ enc, fechado: false, led: 0, inv: false, fora: false, corte: false, solda: false, n: 0 });

  function mont(c, X) {
    const s = c.st, p = c.id + '.', el = (a, b, r) => X.el({ k: 'Z', a: p + a, b: p + b, r }); c.e = null; c.vazio = false;
    // entrada: LED e proteção ficam na base; a bobina ou o LED do acoplador ficam no relé de encaixe. Com a polaridade trocada não passa corrente
    el('A1', 'A2', s.inv ? 2e6 : s.fora || X.B.defeito('bob', c.id) ? 8000 : s.enc === 'emr' ? 2308 : 2286);
    if (s.fora) return; const presa = s.solda || X.B.defeito('solda', c.id);
    if (s.enc === 'emr') { if (s.fechado || presa) c.e = el('11', '14', 0.02); else if (!s.voo) c.e = el('11', '12', 0.02); return; }
    c.e = el('11', '14', presa ? 0.02 : s.enc === 'dc' ? (s.fechado ? 0.067 : s.rev ? 0.12 : 2.4e7) : s.fechado ? c.ron || 1.6 : 1.6e5);
  }
  function pos(c, B, dt) {
    const s = c.st, p = c.id + '.', u = B.vcc2(p + 'A1', p + 'A2'), v = B.vcc2(p + '11', p + '14'), va = B.vca(p + '11', p + '14'), i = c.i = SIM.Iel(c.e), icc = c.e && c.e.I && Array.isArray(c.e.I.cc) ? Math.abs(c.e.I.cc[0]) : 0, sol = s.enc !== 'emr', K = ENC[s.enc];
    const inv = s.inv ? u < -1 : u < -3; if (inv !== !!s.inv) { s.inv = inv; B.sujo = true; if (inv) evento(c, B, 'polaridade trocada em A1 e A2: o + vai em A1.', true); }
    s.led = Math.max(0, Math.min(1, (u - 6) / 14));
    const vivo = !s.fora && !B.defeito('bob', c.id), quer = vivo && (sol ? (s.fechado ? u > 10 : u >= 16.8) : s.fechado ? u > 2.4 : u >= 19);
    // tempo: o mecânico leva 5 ms para fechar e 6 ms para abrir, com os dois contatos abertos no meio do caminho; o sólido CA espera a senoide passar pelo zero
    if (quer !== s.fechado) {
      const alvo = s.enc === 'emr' ? (quer ? 0.005 : 0.006) : s.enc === 'dc' ? 0 : quer ? 0.008 : 0.008; c.tm = (c.tm || 0) + (dt || 0.002);
      if (!quer && s.enc === 'ac' && icc > 0.03 && !s.fora) { if (!s.preso) { s.preso = true; evento(c, B, 'a saída é para corrente alternada e a carga é de corrente contínua: sem passagem por zero, ela liga e não desliga mais.', true); } }
      else { if (s.enc === 'emr' && c.tm >= 0.003 && !s.voo) s.voo = true; if (c.tm >= alvo) { c.tm = 0; s.voo = false; s.preso = false; s.fechado = quer; if (quer) s.n++; evento(c, B, sol ? (quer ? 'saída conduzindo.' : 'saída bloqueada.') : quer ? 'atracou (11-14 fechado).' : 'soltou (11-12 fechado).'); } B.sujo = true; }
    } else { c.tm = 0; if (s.voo) { s.voo = false; B.sujo = true; } if (s.preso) s.preso = false; }
    if (s.enc === 'ac' && s.fechado) { const r = Math.max(0.7, Math.min(45, 1 / Math.max(i, 1e-3) + 0.3)); if (Math.abs(r / (c.ron || 1.6) - 1) > 0.05) { c.ron = r; B.sujo = true; } }      // o triac cai perto de 1 V em corrente baixa e 1,6 V em 2 A
    if (s.fora || !c.e) { s.rev = false; return; }
    // saída CC com a polaridade trocada: o diodo do próprio transistor conduz sempre
    if (s.enc === 'dc' && !s.fechado) { const r = s.rev ? icc > 5e-4 : v < -2; if (r !== !!s.rev) { s.rev = r; B.sujo = true; if (r) evento(c, B, 'a saída CC está invertida: o + vai em 11 (13+). A carga fica ligada direto pelo diodo interno.', true); } } else if (s.rev) { s.rev = false; B.sujo = true; }
    // o que passa do limite do fabricante
    const queima = (m) => { if (s.solda) return; s.solda = true; B.sujo = true; evento(c, B, m, true); };
    if (s.enc === 'dc' && !s.solda && (va > 26 || Math.abs(v) > 34 || (s.fechado && i - icc > 0.02 && i > 0.02))) return queima('esta saída é de 24 Vcc (bloqueia até 33 V) e recebeu a rede: queimou em curto. Troque o relé de encaixe.');
    if (i > K.pico) return queima(sol ? 'curto na carga: a saída sólida queimou em curto e não desliga mais. Troque o relé de encaixe.' : 'curto na carga: o contato 11-14 soldou e não abre mais. Troque o relé de encaixe.');
    c.quente = Math.max(0, (c.quente || 0) + (i > K.imax * 1.25 ? (i / K.imax) ** 2 * (dt || 0.002) : -(dt || 0.002))); if (c.quente > 12) { c.quente = 0; queima(sol ? `ficou acima de ${K.imax} A: a saída sólida queimou em curto. Troque o relé de encaixe.` : `ficou acima de ${K.imax} A: o contato esquentou e soldou. Troque o relé de encaixe.`); }
  }
  const BASE = (enc, nome, tm) => ({ nome, pre: 'KI', w: 156, h: 244, plano: 'painel', st0: st0(enc), term: tm, mont, pos });
  const AA = [T('A1', 'A1 +', -56, -94, 'vermelho', 'Entrada: +24 Vcc'), T('A2', 'A2 −', -29, -94, 'preto', 'Entrada: 0 V')];
  TIPOS.ri = BASE('emr', 'Relé de interface mecânico 24 Vcc, 6 A (Finder 38.51)', [...AA, T('12', '12', 8, -94, 'vermelho', 'Contato NF'), T('11', '11', 34, -94, 'cinza', 'Comum'), T('14', '14', 60, -94, 'azul', 'Contato NA')]);
  TIPOS.rie = BASE('ac', 'Relé de interface de estado sólido 24 Vcc (Finder 38.81)', [...AA, T('12', '12', 8, -94, 'cinza', 'Sem uso no relé de estado sólido'), T('11', '11 (13+)', 34, -94, 'vermelho', 'Saída: entrada da carga. Em corrente contínua, o +'), T('14', '14', 60, -94, 'azul', 'Saída: vai para a carga')]);

  /** troca o relé de encaixe na mesma base: os fios ficam onde estão e o relé novo vem bom, sem uso */
  SIM.trocaEncaixe = (b, id, enc) => { const c = b.comp(id), K = ENC[enc]; if (!c || !K || !ENC[c.st.enc]) return false; c.tipo = K.tipo; c.tm = c.quente = 0; Object.assign(c.st, { enc, fechado: false, voo: false, rev: false, preso: false, solda: false, fora: false, n: 0 }); b.defeitos = b.defeitos.filter((d) => d.id !== id || !/^(bob|solda)$/.test(d.t)); b.sujo = true; b.evento(`${id}: relé de encaixe trocado, ${K.nome.toLowerCase()} ${K.ref}.`); b.aoGravar(); return true; };

  // ---------------------------------------------------------------- paleta: os dois ficam juntos, no lugar do relé genérico
  const k = PALETA.findIndex((p) => p[0] === 'ri'), novos = [
    ['ri', '', 'Relé de interface mecânico', 'clp', 'Bobina de 24 Vcc e contato reversível de 6 A. Serve para CA e CC.', 'A1(+) e A2 · comum 11, NF 12, NA 14.'],
    ['rie', '', 'Relé de interface de estado sólido', 'clp', 'Mesma base, sem contato: não faz barulho e não gasta. Saída CA de 2 A ou CC de 6 A.', 'A1(+) e A2 · carga por 11 e 14.']];
  if (k >= 0) PALETA.splice(k, 1, ...novos); else PALETA.push(...novos);
  const p25 = PALETA.find((p) => p[0] === 'ssr'); if (p25) { p25[2] = 'Relé de estado sólido 25 A'; p25[4] = 'De potência, com dissipador. Liga resistência e aquecedor.'; }

  const INFO = {
    ri: 'Relé de interface Finder 38.51, de 6,2 mm. Fica entre a saída do CLP e a carga: isola os dois lados e aguenta mais corrente. A bobina de 24 Vcc (10,4 mA) puxa a armadura, que muda o contato 11 do 12 para o 14 em 5 ms. O contato liga qualquer carga de até 6 A, em CA ou CC, mas gasta: cerca de 60 mil manobras na corrente máxima. O LED fica na base: ele acende com a tensão em A1-A2, mesmo com o relé de encaixe fora ou com a bobina aberta. Puxe a trava preta para tirar o relé.',
    rie: 'Relé de interface de estado sólido Finder 38.81, na mesma base do mecânico. A entrada acende um LED interno e a luz atravessa o isolamento e liga a saída, sem contato e sem barulho. A saída CA é de 2 A em 240 Vca, liga na passagem por zero e pede pelo menos 35 mA. A saída CC é de 6 A em 24 Vcc, com o + em 11 (13+). Cuidados: não tem NF, deixa passar até 1,5 mA desligado (CA), cai de 0,4 a 1,6 V ligado e, quando queima, costuma ficar em curto.',
  };
  Object.assign(SIM.INFO_SEG || (SIM.INFO_SEG = {}), INFO); if (SIM.INFO_COMP) Object.assign(SIM.INFO_COMP, INFO);

  // ---------------------------------------------------------------- defeitos para diagnóstico: entrada aberta e saída que não abre
  if (SIM.defeitosPossiveis) {
    const pos0 = SIM.defeitosPossiveis, tx0 = SIM.textoDefeito, E = (c) => c && ENC[c.st.enc];
    SIM.defeitosPossiveis = (b) => { const L = pos0(b); for (const c of b.comps) if (/^rie?$/.test(c.tipo) && b.fios.some((f) => f.a.startsWith(c.id + '.') || f.b.startsWith(c.id + '.'))) L.push({ t: 'bob', id: c.id }, { t: 'solda', id: c.id }); return L; };
    SIM.textoDefeito = (b) => b.defeitos.map((d) => { const c = b.comp(d.id), k2 = /^(bob|solda)$/.test(d.t) && c && /^rie?$/.test(c.tipo) && E(c); if (!k2) return tx0(Object.create(b, { defeitos: { value: [d] } })); const m = c.st.enc === 'emr'; return d.t === 'bob' ? (m ? `Bobina do relé de encaixe de ${d.id} aberta: o LED da base acende, mas o contato não muda.` : `LED interno do relé sólido de ${d.id} aberto: o LED da base acende, mas a saída não conduz.`) : m ? `Contato 11-14 de ${d.id} soldado: não abre.` : `Saída sólida de ${d.id} em curto: a carga não desliga.`; }).join(' ');
  }
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
