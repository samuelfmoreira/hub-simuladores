/* =====================================================================
   KIT.JS — Definição física do kit didático (módulos, bornes, dispositivos)
   Coordenadas da cena em "unidades" (≈ mm). Origem no canto superior esquerdo.
   Cada borne tem id único "MODULO.BORNE".
   ===================================================================== */
(function (global) {
  'use strict';

  const J = (id, label, x, y, color, lb) => ({ id, label, x, y, color, lb: !!lb }); // lb = rótulo abaixo do borne

  const modules = [];

  /* ---------------- Régua de comando da bancada ---------------- */
  modules.push({
    id: 'BANCADA', kind: 'bancada', brand: 'Auttom',
    title: 'Comando da bancada', x: 20, y: 20, w: 720, h: 130,
    jacks: [], links: [], devices: []
  });

  /* ---------------- Fonte da bancada ---------------- */
  (function () {
    const m = {
      id: 'FONTE', kind: 'fonte', brand: 'Auttom',
      title: 'Alimentação', x: 760, y: 20, w: 920, h: 130, jacks: [], links: [], devices: []
    };
    const ac = [['L1', 'w'], ['L2', 'w'], ['L3', 'w'], ['N', 'b'], ['PE', 'g']];
    ac.forEach(([n, c], i) => {
      const x = 870 + i * 60;
      m.jacks.push(J(`FONTE.${n}a`, n, x, 62, c));
      m.jacks.push(J(`FONTE.${n}b`, '', x, 112, c));
      m.links.push([`FONTE.${n}a`, `FONTE.${n}b`]);
    });
    const dc = [['24V', '24Vcc', 'r'], ['10V', '10Vcc', 'r'], ['0V', '0Vcc', 'k'], ['PE2', 'PE', 'g']];
    dc.forEach(([n, lab, c], i) => {
      const x = 1220 + i * 62;
      m.jacks.push(J(`FONTE.${n}a`, lab, x, 62, c));
      m.jacks.push(J(`FONTE.${n}b`, '', x, 112, c));
      m.links.push([`FONTE.${n}a`, `FONTE.${n}b`]);
    });
    m.links.push(['FONTE.PEa', 'FONTE.PE2a']);
    // Fontes (potenciais) atribuídas a cada borne
    m.sources = {
      'FONTE.L1a': 'L1', 'FONTE.L2a': 'L2', 'FONTE.L3a': 'L3', 'FONTE.Na': 'N',
      'FONTE.PEa': 'PE', 'FONTE.24Va': '+24', 'FONTE.10Va': '+10', 'FONTE.0Va': '0V'
    };
    modules.push(m);
  })();

  /* ---------------- Módulo Soft-Starter SSW-05 ---------------- */
  modules.push({
    id: 'SSW', kind: 'ssw', brand: 'Labtronix',
    title: 'SOFT-STARTER WEG', x: 20, y: 170, w: 420, h: 540,
    jacks: [
      J('SSW.A1', 'A1', 325, 240, 'w'), J('SSW.A2', 'A2', 385, 240, 'b'),
      J('SSW.D1', 'D1', 325, 314, 'w'), J('SSW.D2', 'D2', 385, 314, 'w'),
      J('SSW.13', '13', 305, 390, 'r'), J('SSW.1423', '14/23', 355, 390, 'r'), J('SSW.24', '24', 405, 390, 'r'),
      J('SSW.1L1', '1/L1', 305, 460, 'w'), J('SSW.3L2', '3/L2', 355, 460, 'w'), J('SSW.5L3', '5/L3', 405, 460, 'w'),
      J('SSW.2T1', '2/T1', 305, 530, 'w', 1), J('SSW.4T2', '4/T2', 355, 530, 'w', 1), J('SSW.6T3', '6/T3', 405, 530, 'w', 1)
    ],
    links: [],
    devices: [{ type: 'ssw', id: 'SSW' }]
  });

  /* ---------------- Motor de indução trifásico ---------------- */
  modules.push({
    id: 'MOTOR', kind: 'motor', brand: 'Labtronix',
    title: 'Motor trifásico 4 polos 220/380V', x: 460, y: 170, w: 280, h: 540,
    jacks: [
      J('MOTOR.PE', '⏚', 660, 212, 'g'),
      J('MOTOR.U1', '1/U1', 622, 262, 'w'), J('MOTOR.U2', '4/U2', 698, 262, 'w'),
      J('MOTOR.V1', '2/V1', 622, 322, 'w'), J('MOTOR.V2', '5/V2', 698, 322, 'w'),
      J('MOTOR.W1', '3/W1', 622, 382, 'w'), J('MOTOR.W2', '6/W2', 698, 382, 'w')
    ],
    links: [],
    devices: [{ type: 'motor', id: 'M1' }]
  });

  /* ---------------- Banco de relés auxiliares KA1..KA6 ---------------- */
  (function () {
    const m = {
      id: 'KA', kind: 'kabank', brand: 'Auttom',
      title: 'Contatores auxiliares 2NA+2NF 24Vcc', x: 760, y: 170, w: 640, h: 540,
      jacks: [], links: [], devices: [], blocks: []
    };
    for (let i = 0; i < 6; i++) {
      const id = `KA${i + 1}`;
      const row = Math.floor(i / 2), col = i % 2;
      const bx = 922 + col * 240, by = 200 + row * 165;
      m.blocks.push({ id, x: bx, y: by, w: 232, h: 150, relay: { x: 778 + col * 70, y: by + 40 } });
      const cols = ['13', '21', '31', '43', 'A1'];
      const cols2 = ['14', '22', '32', '44', 'A2'];
      cols.forEach((t, k) => m.jacks.push(J(`${id}.${t}`, t === 'A1' ? 'A1(+)' : t, bx + 24 + k * 46, by + 48, 'r')));
      cols2.forEach((t, k) => m.jacks.push(J(`${id}.${t}`, t === 'A2' ? 'A2(-)' : t, bx + 24 + k * 46, by + 118, t === 'A2' ? 'k' : 'r')));
      m.devices.push(
        { type: 'coil', id: `${id}.bob`, a: `${id}.A1`, b: `${id}.A2`, act: id, v: 24 },
        { type: 'contact', id: `${id}.c1`, a: `${id}.13`, b: `${id}.14`, kind: 'NA', act: id },
        { type: 'contact', id: `${id}.c2`, a: `${id}.21`, b: `${id}.22`, kind: 'NF', act: id },
        { type: 'contact', id: `${id}.c3`, a: `${id}.31`, b: `${id}.32`, kind: 'NF', act: id },
        { type: 'contact', id: `${id}.c4`, a: `${id}.43`, b: `${id}.44`, kind: 'NA', act: id }
      );
    }
    modules.push(m);
  })();

  /* ---------------- Botão de emergência ---------------- */
  modules.push({
    id: 'EMG', kind: 'emergencia', brand: 'Labtronix',
    title: 'Botão de emergência', x: 1420, y: 170, w: 260, h: 260,
    jacks: [
      J('EMG.11', '11', 1500, 342, 'r'), J('EMG.12', '12', 1600, 342, 'r'),
      J('EMG.21', '21', 1500, 386, 'r'), J('EMG.22', '22', 1600, 386, 'r')
    ],
    links: [],
    devices: [
      { type: 'contact', id: 'EMG.c1', a: 'EMG.11', b: 'EMG.12', kind: 'NF', act: 'EMG' },
      { type: 'contact', id: 'EMG.c2', a: 'EMG.21', b: 'EMG.22', kind: 'NF', act: 'EMG' }
    ],
    actuators: [{ id: 'EMG', type: 'estop', label: 'Emergência', x: 1550, y: 246, r: 50 }]
  });

  /* ---------------- Sinalização 24Vcc (3 lâmpadas) ---------------- */
  (function () {
    const m = {
      id: 'SIN24', kind: 'sin24', brand: 'Labtronix',
      title: 'Sinalização 24Vcc', x: 1420, y: 450, w: 260, h: 260, jacks: [], links: [], devices: [], lamps: []
    };
    const rows = [['H1', 'verde', '#19b56a'], ['H2', 'vermelha', '#e03a2e'], ['H3', 'amarela', '#f3c412']];
    rows.forEach(([id, nome, color], i) => {
      const y = 492 + i * 76;
      m.jacks.push(J(`${id}.X2`, 'X2', 1470, y, 'k'), J(`${id}.X1`, 'X1', 1535, y, 'r'));
      m.lamps.push({ id, x: 1622, y, color, r: 24, nome });
      m.devices.push({ type: 'lamp', id, a: `${id}.X1`, b: `${id}.X2`, v: 24 });
    });
    modules.push(m);
  })();

  /* ---------------- Botões sem retenção ---------------- */
  modules.push({
    id: 'BOT', kind: 'botoes', brand: 'Labtronix',
    title: 'Botões sem retenção', x: 20, y: 740, w: 320, h: 320,
    jacks: [
      J('S1.13', '13', 80, 890, 'r'), J('S1.14', '14', 80, 950, 'r', 1),
      J('S0.11', '11', 180, 890, 'r'), J('S0.12', '12', 180, 950, 'r', 1),
      J('S2.13', '13', 255, 890, 'r'), J('S2.21', '21', 305, 890, 'r'),
      J('S2.14', '14', 255, 950, 'r', 1), J('S2.22', '22', 305, 950, 'r', 1)
    ],
    links: [],
    devices: [
      { type: 'contact', id: 'S1.c', a: 'S1.13', b: 'S1.14', kind: 'NA', act: 'S1' },
      { type: 'contact', id: 'S0.c', a: 'S0.11', b: 'S0.12', kind: 'NF', act: 'S0' },
      { type: 'contact', id: 'S2.c1', a: 'S2.13', b: 'S2.14', kind: 'NA', act: 'S2' },
      { type: 'contact', id: 'S2.c2', a: 'S2.21', b: 'S2.22', kind: 'NF', act: 'S2' }
    ],
    actuators: [
      { id: 'S1', type: 'pb', color: '#2e9e4f', label: 'S1', x: 80, y: 810 },
      { id: 'S0', type: 'pb', color: '#c23b31', label: 'S0', x: 180, y: 810 },
      { id: 'S2', type: 'pb', color: '#2b2b2b', label: 'S2', x: 280, y: 810 }
    ]
  });

  /* ---------------- Sinalização / Acionamento ---------------- */
  (function () {
    const m = {
      id: 'SA', kind: 'sinacion', brand: 'Auttom',
      title: 'Sinalização / Acionamento', x: 360, y: 740, w: 320, h: 320,
      jacks: [], links: [], devices: [], lamps: [], actuators: []
    };
    const pbs = [['S3', '#2e9e4f', 440], ['S4', '#c23b31', 600]];
    pbs.forEach(([id, color, cx]) => {
      m.actuators.push({ id, type: 'pb', color, label: id, x: cx, y: 806 });
      m.jacks.push(J(`${id}.14`, '14', cx - 40, 866, 'r'), J(`${id}.13`, '13', cx + 40, 866, 'r'));
      m.jacks.push(J(`${id}.22`, '22', cx - 40, 908, 'r'), J(`${id}.21`, '21', cx + 40, 908, 'r'));
      m.devices.push(
        { type: 'contact', id: `${id}.c1`, a: `${id}.13`, b: `${id}.14`, kind: 'NA', act: id },
        { type: 'contact', id: `${id}.c2`, a: `${id}.21`, b: `${id}.22`, kind: 'NF', act: id }
      );
    });
    const lamps = [['H4', 'verde', '#19b56a', 440], ['H5', 'vermelha', '#e03a2e', 600]];
    lamps.forEach(([id, nome, color, cx]) => {
      m.lamps.push({ id, x: cx, y: 958, color, r: 23, nome });
      m.jacks.push(J(`${id}.X2`, 'X2', cx - 40, 1003, 'k'), J(`${id}.X1`, 'X1', cx + 40, 1003, 'r'));
      m.devices.push({ type: 'lamp', id, a: `${id}.X1`, b: `${id}.X2`, v: 24 });
    });
    modules.push(m);
  })();

  /* ---------------- Sinalização / Comutação 2P ---------------- */
  (function () {
    const m = {
      id: 'SC', kind: 'sincomut', brand: 'Auttom',
      title: 'Sinalização / Comutação 2P', x: 700, y: 740, w: 320, h: 320,
      jacks: [], links: [], devices: [], lamps: [], actuators: []
    };
    const cols = [['H6', 'SEL1', 780], ['H7', 'SEL2', 940]];
    cols.forEach(([lamp, sel, cx]) => {
      m.jacks.push(J(`${lamp}.X1`, 'X1', cx - 40, 786, 'r'), J(`${lamp}.X2`, 'X2', cx + 40, 786, 'k'));
      m.lamps.push({ id: lamp, x: cx, y: 836, color: '#f3c412', r: 24, nome: 'amarela' });
      m.devices.push({ type: 'lamp', id: lamp, a: `${lamp}.X1`, b: `${lamp}.X2`, v: 24 });
      m.jacks.push(J(`${sel}.21`, '21', cx - 40, 912, 'r'), J(`${sel}.22`, '22', cx + 40, 912, 'r'));
      m.jacks.push(J(`${sel}.13`, '13', cx - 40, 954, 'r'), J(`${sel}.14`, '14', cx + 40, 954, 'r'));
      m.devices.push(
        { type: 'contact', id: `${sel}.c1`, a: `${sel}.21`, b: `${sel}.22`, kind: 'NF', act: sel },
        { type: 'contact', id: `${sel}.c2`, a: `${sel}.13`, b: `${sel}.14`, kind: 'NA', act: sel }
      );
      m.actuators.push({ id: sel, type: 'selector', label: sel, x: cx, y: 999, r: 28 });
    });
    modules.push(m);
  })();

  /* ---------------- Contator de potência KM1 — módulo "CONTATOR 3P 9A" (Schneider LC1D09BD) ----------------
     Contator à esquerda; à direita os bornes: 13/21/A1 e 14/22/A2 (vermelhos/preto) e potência 1/3/5 e 2/4/6 (brancos). */
  (function () {
    const m = {
      id: 'KC', kind: 'kmbank', brand: 'Labtronix',
      title: 'CONTATOR 3P 9A', x: 1040, y: 740, w: 320, h: 320,
      jacks: [], links: [], devices: [], blocks: []
    };
    const id = 'KM1', x0 = m.x, y0 = m.y;
    m.blocks.push({ id, relay: { x: x0 + 24, y: y0 + 36, w: 104, h: 196 } });
    [['13', '14'], ['21', '22']].forEach(([t, b], k) => { m.jacks.push(J(`${id}.${t}`, t, x0 + 172 + k * 56, y0 + 52, 'r'), J(`${id}.${b}`, b, x0 + 172 + k * 56, y0 + 112, 'r', 1)); });
    m.jacks.push(J(`${id}.A1`, 'A1(+)', x0 + 284, y0 + 52, 'r'), J(`${id}.A2`, 'A2(-)', x0 + 284, y0 + 112, 'k', 1));
    [['1', '2'], ['3', '4'], ['5', '6']].forEach(([t, b], k) => { m.jacks.push(J(`${id}.${t}`, t, x0 + 172 + k * 56, y0 + 196, 'w'), J(`${id}.${b}`, b, x0 + 172 + k * 56, y0 + 252, 'w', 1)); });
    m.devices.push(
      { type: 'coil', id: `${id}.bob`, a: `${id}.A1`, b: `${id}.A2`, act: id, v: 24 },
      { type: 'contact', id: `${id}.p1`, a: `${id}.1`, b: `${id}.2`, kind: 'NA', act: id, power: true },
      { type: 'contact', id: `${id}.p2`, a: `${id}.3`, b: `${id}.4`, kind: 'NA', act: id, power: true },
      { type: 'contact', id: `${id}.p3`, a: `${id}.5`, b: `${id}.6`, kind: 'NA', act: id, power: true },
      { type: 'contact', id: `${id}.c1`, a: `${id}.13`, b: `${id}.14`, kind: 'NA', act: id },
      { type: 'contact', id: `${id}.c2`, a: `${id}.21`, b: `${id}.22`, kind: 'NF', act: id }
    );
    modules.push(m);
  })();

  /* Índices auxiliares */
  const jacks = {};
  const devices = [];
  const links = [];
  const actuators = {};
  const sources = {};
  modules.forEach(m => {
    m.jacks.forEach(j => { jacks[j.id] = Object.assign({ module: m.id }, j); });
    m.links.forEach(l => links.push(l));
    m.devices.forEach(d => devices.push(d));
    (m.actuators || []).forEach(a => { actuators[a.id] = Object.assign({ module: m.id }, a); });
    Object.assign(sources, m.sources || {});
  });
  // KA relés como atuadores (acionados por bobina)
  for (let i = 1; i <= 6; i++) actuators[`KA${i}`] = { id: `KA${i}`, type: 'relay', module: 'KA' };
  actuators.KM1 = { id: 'KM1', type: 'relay', module: 'KC' };

  const jackColorHex = { w: '#f3f1ec', r: '#d8322a', k: '#1d1d1d', b: '#2a68d6', g: '#1e8d47' };

  /* Nomes "humanos" para mensagens */
  const nomes = {
    FONTE: 'Fonte', SSW: 'SSW-05', KC: 'Contator KM1', KM1: 'KM1', MOTOR: 'Motor', KA: 'Relés KA', EMG: 'Emergência', SIN24: 'Sinalização 24Vcc',
    BOT: 'Botões', SA: 'Sinal./Acionamento', SC: 'Sinal./Comutação',
    S0: 'S0 (vermelho NF)', S1: 'S1 (verde NA)', S2: 'S2 (preto NA+NF)', S3: 'S3 (verde)', S4: 'S4 (vermelho)',
    SEL1: 'Seletora SEL1', SEL2: 'Seletora SEL2', H1: 'H1 (verde)', H2: 'H2 (vermelha)', H3: 'H3 (amarela)',
    H4: 'H4 (verde)', H5: 'H5 (vermelha)', H6: 'H6 (amarela)', H7: 'H7 (amarela)', EMG_: 'Emergência'
  };
  function nomeBorne(id) {
    const j = jacks[id]; if (!j) return id;
    const [mod, t] = id.split('.');
    const base = nomes[mod] || mod;
    if (mod === 'FONTE') return `Fonte ${t.replace(/[ab]$/, '').replace('PE2', 'PE')}`;
    if (mod === 'SSW') return `SSW-05 ${j.label}`;
    if (mod === 'MOTOR') return `Motor ${j.label === '⏚' ? 'PE' : j.label}`;
    if (/^K[AM]\d/.test(mod)) return `${mod}:${t}`;
    return `${base.split(' ')[0]}:${t}`;
  }

  global.KIT = { scene: { w: 1700, h: 1080 }, modules, jacks, devices, links, actuators, sources, jackColorHex, nomeBorne, nomes };
})(typeof window !== 'undefined' ? window : globalThis);
