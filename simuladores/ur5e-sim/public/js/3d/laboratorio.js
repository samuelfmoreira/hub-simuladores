/*
 * Entorno "laboratório": sala de aula prática de uma escola técnica, limpa e clara.
 * Piso vinílico, paredes brancas, forro com painéis de LED, quadro branco, TV com o placar
 * do exercício, bancadas dos alunos e a bancada do CLP ligada ao robô por cabo de rede.
 * Nada aqui interfere na simulação: é só o cenário.
 */
import { THREE, PI, cx, cil, esfera, tubo, grupo, semAO, semSombra, tela, placa, fundir } from './base.js';
import { MAT, pintura, plastico, luminoso, RAL } from './materiais.js';
import { placaX, placaFrente, etiqueta, Z0 } from './equip.js';

const std = (o) => new THREE.MeshStandardMaterial(o);
const XE = -4.8, XD = 5.0, YF = 3.6, YN = -5.2, ALT = 3.0;
const z = (h) => Z0 + h;
const branco = pintura('#f3f4f2', 0.15), cinza = pintura('#8f979e', 0.2), grafite = pintura(RAL.grafite, 0.2);

const TX_PISO = tela(512, 512, (g, w, h) => {
  g.fillStyle = '#c9d0d4'; g.fillRect(0, 0, w, h);
  for (let k = 0; k < 2600; k++) { const v = 150 + Math.random() * 90; g.fillStyle = `rgba(${v},${v + 4},${v + 8},0.22)`; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2.5, 1 + Math.random() * 2.5); }
  g.strokeStyle = 'rgba(120,130,138,0.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, h);
});
const TX_FORRO = tela(256, 256, (g, w, h) => { g.fillStyle = '#f1f2f0'; g.fillRect(0, 0, w, h); for (let k = 0; k < 500; k++) { g.fillStyle = 'rgba(150,155,158,0.25)'; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); } g.strokeStyle = '#c4c8ca'; g.lineWidth = 5; g.strokeRect(0, 0, w, h); });
const TX_PAREDE = tela(64, 512, (g, w, h) => { g.fillStyle = '#f2f3f1'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f6fb0'; g.fillRect(0, h * 0.62, w, h * 0.035); g.fillStyle = '#e3e6e6'; g.fillRect(0, h * 0.655, w, h * 0.345); g.fillStyle = '#9aa2a8'; g.fillRect(0, h * 0.965, w, h * 0.035); });

function sala(g) {
  const tp = TX_PISO.clone(); tp.needsUpdate = true; tp.repeat.set((XD - XE) / 0.6, (YF - YN) / 0.6);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(XD - XE, YF - YN), std({ map: tp, roughness: 0.34, metalness: 0.0, envMapIntensity: 0.9 })); p.position.set((XE + XD) / 2, (YF + YN) / 2, Z0); p.receiveShadow = true; g.add(p);
  const tf = TX_FORRO.clone(); tf.needsUpdate = true; tf.repeat.set((XD - XE) / 0.625, (YF - YN) / 0.625);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(XD - XE, YF - YN), std({ map: tf, roughness: 0.9, side: THREE.BackSide })); f.position.set((XE + XD) / 2, (YF + YN) / 2, z(ALT)); g.add(f);
  const parede = (larg, pos, rot) => { const t = TX_PAREDE.clone(); t.needsUpdate = true; t.repeat.set(1, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(larg, ALT), std({ map: t, roughness: 0.82 })); m.rotation.set(...rot); m.position.set(...pos); m.receiveShadow = true; g.add(m); };
  parede(XD - XE, [(XE + XD) / 2, YF, z(ALT / 2)], [PI / 2, 0, 0]);
  parede(YF - YN, [XE, (YF + YN) / 2, z(ALT / 2)], [PI / 2, PI / 2, 0]);
  parede(YF - YN, [XD, (YF + YN) / 2, z(ALT / 2)], [PI / 2, -PI / 2, 0]);
  parede(XD - XE, [(XE + XD) / 2, YN, z(ALT / 2)], [PI / 2, PI, 0]);
  // painéis de LED no forro
  const led = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (const x of [-3.4, -1.0, 1.4, 3.8]) for (const y of [2.2, -0.3, -2.8]) { g.add(semAO(semSombra(cx(1.2, 0.3, 0.012, led, [x, y, z(ALT) - 0.0105])))); g.add(semSombra(cx(1.25, 0.35, 0.02, branco, [x, y, z(ALT) - 0.004]))); }
  // janelas na parede esquerda (luz do dia) com persianas
  const ceu = new THREE.MeshBasicMaterial({ color: 0xeaf4fb }), esq = pintura('#d7dadb', 0.3);
  for (const y of [-3.2, -0.6, 2.0]) {
    g.add(semAO(semSombra(cx(0.02, 1.9, 1.3, ceu, [XE + 0.012, y, z(1.75)]))));
    g.add(cx(0.07, 2.0, 0.06, esq, [XE + 0.035, y, z(1.07)])); g.add(cx(0.07, 2.0, 0.06, esq, [XE + 0.035, y, z(2.43)])); g.add(cx(0.12, 2.06, 0.03, esq, [XE + 0.06, y, z(1.03)]));
    for (const dy of [-0.98, 0, 0.98]) g.add(cx(0.07, 0.05, 1.36, esq, [XE + 0.035, y + dy, z(1.75)]));
    for (let k = 0; k < 9; k++) g.add(semSombra(cx(0.035, 1.86, 0.004, std({ color: 0xf4f5f3, roughness: 0.6 }), [XE + 0.06, y, z(2.38 - k * 0.045)])));   // persiana recolhida no alto
  }
  // porta na parede da direita
  g.add(cx(0.05, 0.95, 2.12, pintura('#d9dcdc', 0.3), [XD - 0.02, -3.9, z(1.06)], 0.004)); g.add(cx(0.07, 1.07, 2.2, cinza, [XD - 0.035, -3.9, z(1.1)]));
  g.add(cil(0.012, 0.12, MAT.aco, 'y', [XD - 0.07, -3.52, z(1.05)], 10));
  const sd = placaX(0.36, 0.14, etiqueta('SAÍDA', '#ffffff', '#2e9b4b', 256, 100, 64), true); sd.rotation.set(PI / 2, -PI / 2, 0); sd.position.set(XD - 0.08, -3.9, z(2.34)); g.add(sd);
  // ar-condicionado no alto da parede do fundo
  g.add(cx(0.95, 0.24, 0.3, branco, [3.4, YF - 0.12, z(2.55)], 0.03)); g.add(cx(0.85, 0.02, 0.05, pintura('#dcdfe0', 0.2), [3.4, YF - 0.245, z(2.44)]));
}

function quadros(g, viva) {
  // quadro branco com a aula do dia
  const tx = tela(1024, 512, (c, w, h) => {
    c.fillStyle = '#fbfcfb'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#1c4f9c'; c.font = 'bold 46px "Comic Sans MS", "Segoe Print", Arial'; c.fillText('Aula prática: Pick & Place com o UR5e', 30, 64);
    c.strokeStyle = '#1c4f9c'; c.lineWidth = 4; c.beginPath(); c.moveTo(30, 82); c.lineTo(820, 82); c.stroke();
    c.fillStyle = '#23282d'; c.font = '32px "Comic Sans MS", "Segoe Print", Arial';
    ['1. MoverJ até Casa', '2. Esperar Sensor_Alimentador (DI0)', '3. MoverL até Pega', '4. Fechar_Garra = True (TDO0)', '5. MoverL até Solta, abrir a garra', '6. Ligar a Esteira (DO3)'].forEach((t, k) => c.fillText(t, 40, 138 + k * 50));
    c.fillStyle = '#c9302a'; c.fillText('Teste em 30% antes de ir a 100%!', 40, 460);
    // esboço do braço e do TCP
    c.strokeStyle = '#23282d'; c.lineWidth = 6; c.beginPath(); c.moveTo(720, 430); c.lineTo(720, 330); c.lineTo(820, 250); c.lineTo(930, 300); c.lineTo(930, 350); c.stroke();
    for (const [x, y] of [[720, 430], [720, 330], [820, 250], [930, 300]]) { c.fillStyle = '#2f6fb0'; c.beginPath(); c.arc(x, y, 12, 0, 7); c.fill(); }
    c.strokeStyle = '#c9302a'; c.lineWidth = 3; c.beginPath(); c.moveTo(930, 362); c.lineTo(980, 362); c.moveTo(930, 362); c.lineTo(930, 412); c.stroke(); c.fillStyle = '#c9302a'; c.font = '26px Arial'; c.fillText('TCP', 940, 440);
    c.fillStyle = '#2e7d32'; c.font = '26px "Comic Sans MS", Arial'; c.fillText('CLP ⇄ robô: Modbus TCP 502 · EtherNet/IP 44818', 40, 415);
  }, false);
  g.add(cx(2.5, 0.03, 1.28, MAT.aluminio, [-1.9, YF - 0.016, z(1.55)], 0.004));
  const qb = placaFrente(2.42, 1.2, tx); qb.material.roughness = 0.25; qb.position.set(-1.9, YF - 0.033, z(1.55)); g.add(qb);
  g.add(cx(2.4, 0.07, 0.02, MAT.aluminio, [-1.9, YF - 0.05, z(0.92)])); for (const [x, c] of [[-2.6, '#1c4f9c'], [-2.5, '#c9302a'], [-2.4, '#23282d']]) g.add(cil(0.009, 0.12, plastico(c), 'x', [x, YF - 0.055, z(0.94)], 8));
  g.add(cx(0.13, 0.045, 0.03, plastico('#3a3f45'), [-1.3, YF - 0.055, z(0.945)], 0.004));
  // TV com o placar do exercício (dados reais da célula)
  const cv = document.createElement('canvas'); cv.width = 960; cv.height = 540;
  const tv = new THREE.CanvasTexture(cv); tv.colorSpace = THREE.SRGBColorSpace; tv.anisotropy = 8;
  g.add(cx(1.28, 0.05, 0.75, plastico('#15171a'), [1.2, YF - 0.05, z(1.75)], 0.01));
  const tl = placaFrente(1.22, 0.686, tv, true); tl.position.set(1.2, YF - 0.0765, z(1.76)); tl.userData.semAO = true; g.add(tl);
  // relógio e regras do laboratório
  const rel = placaFrente(0.3, 0.3, tela(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#fafafa'; c.beginPath(); c.arc(64, 64, 60, 0, 7); c.fill(); c.strokeStyle = '#23282d'; c.lineWidth = 5; c.stroke(); c.lineWidth = 3; for (let k = 0; k < 12; k++) { const a = k * PI / 6; c.beginPath(); c.moveTo(64 + 48 * Math.cos(a), 64 + 48 * Math.sin(a)); c.lineTo(64 + 55 * Math.cos(a), 64 + 55 * Math.sin(a)); c.stroke(); } c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64 + 26, 64 - 18); c.moveTo(64, 64); c.lineTo(64 - 12, 64 - 42); c.stroke(); }, false));
  rel.material.transparent = true; rel.position.set(-0.1, YF - 0.012, z(2.45)); g.add(rel);
  const regras = tela(512, 720, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#e0ae00'; c.fillRect(0, 0, w, 86); c.fillStyle = '#17191b'; c.font = 'bold 40px Arial'; c.fillText('REGRAS DO LABORATÓRIO', 16, 58);
    c.fillStyle = '#23282d'; c.font = '30px Arial';
    ['Óculos de proteção sempre', 'Cabelo preso, sem adornos', 'Só um aluno no pendant', 'Velocidade baixa no 1º teste', 'Mão longe da garra', 'Emergência: aperte o botão', 'Bancada limpa ao sair'].forEach((t, k) => { c.fillStyle = '#2e9b4b'; c.beginPath(); c.arc(40, 150 + k * 78, 16, 0, 7); c.fill(); c.fillStyle = '#23282d'; c.fillText(t, 76, 161 + k * 78); });
  }, false);
  const rg = placaFrente(0.6, 0.84, regras); rg.position.set(3.25, YF - 0.012, z(1.5)); g.add(rg);
  // extintor
  g.add(cil(0.07, 0.42, pintura(RAL.vermelho, 0.6), 'z', [4.4, YF - 0.12, z(0.8)], 20)); g.add(cil(0.024, 0.08, MAT.acoEscuro, 'z', [4.4, YF - 0.12, z(1.05)], 12)); g.add(cx(0.22, 0.01, 0.22, pintura(RAL.vermelho, 0.2), [4.4, YF - 0.008, z(1.6)]));
  const c = cv.getContext('2d'); let chave = '';
  viva.tv = (estado, nome) => {
    const cel = estado.celula || {}, exec = estado.programa.estado === 'executando';
    const k = [nome, JSON.stringify(cel.missao || []), exec, estado.modoRobo, estado.modoSeg].join('|'); if (k === chave) return; chave = k;
    c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, 960, 540); c.fillStyle = '#1f5f9e'; c.fillRect(0, 0, 960, 92);
    c.fillStyle = '#fff'; c.font = 'bold 42px Arial'; c.fillText('Laboratório de Robótica Colaborativa', 28, 60);
    c.fillStyle = '#59626a'; c.font = '28px Arial'; c.fillText('Exercício', 30, 140); c.fillStyle = '#17191b'; c.font = 'bold 44px Arial'; c.fillText(nome || '—', 30, 190);
    const st = estado.modoRobo < 7 ? ['Robô desligado', '#8b959e'] : estado.modoSeg >= 3 ? ['Robô parado (segurança)', '#d8312b'] : exec ? ['Programa em execução', '#27a845'] : ['Robô pronto', '#0a6ebd'];
    c.fillStyle = st[1]; c.beginPath(); c.roundRect(600, 120, 330, 62, 10); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 26px Arial'; c.fillText(st[0], 618, 160);
    c.fillStyle = '#59626a'; c.font = '28px Arial'; c.fillText('Missão', 30, 250);
    (cel.missao || []).slice(0, 5).forEach((m, i) => {
      const y = 300 + i * 46; c.fillStyle = i % 2 ? '#e9edef' : '#ffffff'; c.fillRect(24, y - 32, 912, 44);
      c.fillStyle = m.ruim ? '#d8312b' : m.ok ? '#27a845' : '#9aa3ab'; c.beginPath(); c.arc(50, y - 10, 11, 0, 7); c.fill();
      c.fillStyle = '#23282d'; c.font = '28px Arial'; c.fillText(m.t + (m.meta ? ` (meta: ${m.meta})` : ''), 76, y); c.font = 'bold 30px Arial'; c.textAlign = 'right'; c.fillText(String(m.v), 924, y); c.textAlign = 'left';
    });
    tv.needsUpdate = true;
  };
}

function banqueta(g, x, y) {
  g.add(cil(0.17, 0.045, plastico('#2f6fb0'), 'z', [x, y, z(0.6)], 22)); g.add(cil(0.022, 0.5, MAT.cromado, 'z', [x, y, z(0.33)], 12));
  g.add(cil(0.22, 0.012, MAT.cromado, 'z', [x, y, z(0.26)], 22)); g.add(cil(0.25, 0.03, plastico('#23272b'), 'z', [x, y, z(0.03)], 5));
}
// bancada do aluno: tampo branco, monitor, teclado e banqueta
function bancadaAluno(g, x, y, tx) {
  g.add(cx(1.4, 0.7, 0.03, branco, [x, y, z(0.75)], 0.006)); g.add(cx(1.3, 0.04, 0.08, cinza, [x, y + 0.3, z(0.69)])); g.add(cx(1.3, 0.04, 0.08, cinza, [x, y - 0.3, z(0.69)]));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cx(0.045, 0.045, 0.735, cinza, [x + a * 0.65, y + b * 0.3, z(0.3675)]));
  g.add(cx(0.2, 0.16, 0.012, plastico('#17191b'), [x - 0.2, y + 0.18, z(0.771)], 0.004)); g.add(cx(0.03, 0.03, 0.13, plastico('#17191b'), [x - 0.2, y + 0.2, z(0.84)]));
  g.add(cx(0.54, 0.025, 0.33, plastico('#17191b'), [x - 0.2, y + 0.19, z(1.06)], 0.006));
  const t = placaFrente(0.5, 0.29, tx, true); t.position.set(x - 0.2, y + 0.1765, z(1.06)); t.userData.semAO = true; g.add(t);
  g.add(cx(0.42, 0.14, 0.014, plastico('#2a2e33'), [x - 0.2, y - 0.1, z(0.772)], 0.004)); g.add(cx(0.06, 0.1, 0.022, plastico('#2a2e33'), [x + 0.14, y - 0.1, z(0.776)], 0.01));
  g.add(cx(0.3, 0.21, 0.004, std({ color: 0xe9e4c8, roughness: 0.9 }), [x + 0.42, y - 0.02, z(0.767)])); g.add(cil(0.004, 0.14, plastico('#1c4f9c'), 'x', [x + 0.42, y - 0.14, z(0.771)], 6));   // caderno e caneta
  banqueta(g, x - 0.15, y - 0.62);
}

// bancada do CLP: rack didático com fonte, CPU e cartões, ligado ao robô por cabo de rede
function bancadaClp(g, x, y) {
  g.add(cx(1.2, 0.65, 0.03, branco, [x, y, z(0.78)], 0.006));
  for (const a of [-1, 1]) for (const b of [-1, 1]) g.add(cx(0.045, 0.045, 0.765, cinza, [x + a * 0.55, y + b * 0.28, z(0.3825)]));
  g.add(cx(1.1, 0.04, 0.08, cinza, [x, y + 0.28, z(0.72)])); g.add(cx(1.1, 0.04, 0.08, cinza, [x, y - 0.28, z(0.72)]));
  // rack inclinado (face voltada para a frente da sala)
  const r = new THREE.Group(); r.position.set(x + 0.1, y + 0.12, z(0.8)); r.rotation.x = -0.26; g.add(r);
  r.add(cx(0.86, 0.02, 0.6, MAT.aluminio, [0, 0, 0.3], 0.004)); for (const s of [-1, 1]) r.add(cx(0.03, 0.03, 0.62, MAT.perfil, [s * 0.445, 0.005, 0.31], 0.002));
  r.add(cx(0.92, 0.03, 0.03, MAT.perfil, [0, 0.005, 0.615], 0.002)); r.add(cx(0.92, 0.2, 0.02, MAT.perfil, [0, 0.1, 0.01], 0.002));
  for (const h of [0.45, 0.22]) r.add(cx(0.8, 0.008, 0.035, MAT.aco, [0, -0.014, h]));                 // trilhos DIN
  const mod = (xx, h, w, alt, cor, leds, prof = 0.07) => {
    r.add(cx(w, prof, alt, pintura(cor, 0.25), [xx, -0.018 - prof / 2, h], 0.004));
    for (let k = 0; k < leds; k++) r.add(semSombra(esfera(0.0035, std({ color: 0x0b3014, emissive: k % 3 === 1 ? 0xffa000 : 0x2cff7a, emissiveIntensity: (k * 7 + Math.round(xx * 40)) % 4 ? 1.6 : 0 }), [xx - w / 2 + 0.012 + (k % 2) * 0.016, -0.018 - prof - 0.001, h + alt / 2 - 0.02 - Math.floor(k / 2) * 0.014], 6)));
  };
  mod(-0.33, 0.45, 0.07, 0.13, '#9aa2a8', 2); mod(-0.235, 0.45, 0.1, 0.13, '#2b3036', 6, 0.08);          // fonte e CPU
  for (let k = 0; k < 4; k++) mod(-0.14 + k * 0.05, 0.45, 0.044, 0.13, '#d9dcdd', 12);                     // cartões de E/S
  mod(0.14, 0.45, 0.09, 0.11, '#1f5f9e', 8, 0.06);                                                         // switch de rede
  for (let k = 0; k < 22; k++) r.add(cx(0.012, 0.045, 0.05, plastico(k % 7 === 6 ? '#2e9b4b' : k % 5 === 4 ? '#1f5f9e' : '#9aa2a8'), [-0.34 + k * 0.0135, -0.04, 0.22], 0.002));   // bornes
  mod(0.12, 0.22, 0.11, 0.09, '#d9dcdd', 4); mod(0.26, 0.22, 0.07, 0.09, '#2b3036', 2);                    // disjuntores e relé de segurança
  [['#2e9b4b', -0.3], ['#c9302a', -0.22], ['#e0ae00', -0.14], ['#2a6fd0', -0.06]].forEach(([c, xx]) => { r.add(cil(0.017, 0.006, MAT.aco, 'y', [xx, -0.012, 0.085], 14)); const m = luminoso(c, 0.5); m.userData.liga(xx < -0.25 ? 0.9 : 0.05); r.add(semSombra(cil(0.013, 0.014, m, 'y', [xx, -0.02, 0.085], 14))); });
  for (const xx of [0.08, 0.18, 0.28]) { r.add(cil(0.014, 0.004, MAT.aco, 'y', [xx, -0.012, 0.085], 12)); r.add(cx(0.008, 0.02, 0.026, MAT.plasticoPreto, [xx, -0.022, 0.085], 0.002)); }   // chaves
  const pl = placaFrente(0.3, 0.04, etiqueta('BANCADA DO CLP', '#ffffff', '#1f5f9e', 420, 60, 34)); pl.position.set(0, -0.0105, 0.57); r.add(pl);
  // notebook com o programa em Ladder
  const nb = new THREE.Group(); nb.position.set(x - 0.38, y - 0.12, z(0.795)); nb.rotation.z = 0.25; g.add(nb);
  nb.add(cx(0.34, 0.235, 0.016, plastico('#3a3f45'), [0, 0, 0.008], 0.004)); nb.add(cx(0.3, 0.11, 0.002, plastico('#17191b'), [0, 0.03, 0.017]));
  const tampa = new THREE.Group(); tampa.position.set(0, 0.1175, 0.016); tampa.rotation.x = -0.3; nb.add(tampa);
  tampa.add(cx(0.34, 0.01, 0.225, plastico('#3a3f45'), [0, 0, 0.1125], 0.004));
  const lad = tela(512, 320, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3036'; c.fillRect(0, 0, w, 26); c.fillStyle = '#fff'; c.font = '15px Arial'; c.fillText('PLC_PRG [Ladder] — Célula UR5e', 8, 18);
    c.strokeStyle = '#23282d'; c.lineWidth = 2; c.font = '13px Arial'; c.fillStyle = '#23282d';
    ['Robo_Pronto', 'Marcha', 'Peca_OK'].forEach((t, k) => { const y = 78 + k * 80; c.beginPath(); c.moveTo(18, y); c.lineTo(90, y); c.moveTo(112, y); c.lineTo(230, y); c.moveTo(252, y); c.lineTo(400, y); c.stroke(); c.strokeRect(90, y - 13, 0.1, 26); c.strokeRect(112, y - 13, 0.1, 26); c.strokeRect(230, y - 13, 0.1, 26); c.strokeRect(252, y - 13, 0.1, 26); c.beginPath(); c.arc(416, y, 15, 0, 7); c.stroke(); c.beginPath(); c.moveTo(431, y); c.lineTo(494, y); c.stroke(); c.fillText(t, 70, y - 22); c.fillText(['Libera_Ciclo', 'CLP_Iniciar', 'Contador'][k], 380, y - 22); if (k < 2) { c.fillStyle = '#27a845'; c.fillRect(93, y - 11, 17, 22); c.fillStyle = '#23282d'; } });
    c.beginPath(); c.moveTo(18, 40); c.lineTo(18, 300); c.moveTo(494, 40); c.lineTo(494, 300); c.stroke();
  }, false);
  const tl = placaFrente(0.31, 0.195, lad, true); tl.position.set(0, -0.0056, 0.115); tl.userData.semAO = true; tampa.add(tl);
  banqueta(g, x - 0.3, y - 0.72);
  // cabo de rede (amarelo) do switch até o Control Box do robô, pelo piso
  const am = std({ color: 0xe9c400, roughness: 0.6 });
  g.add(tubo([[x + 0.24, y + 0.02, z(1.18)], [x + 0.34, y + 0.12, z(0.95)], [x + 0.56, y + 0.26, z(0.78)], [x + 0.6, y + 0.3, z(0.3)], [x + 0.66, y + 0.2, z(0.012)], [-1.4, 0.75, z(0.008)], [-0.7, 0.72, z(0.008)], [-0.1, 0.5, z(0.008)], [0.05, 0.42, z(0.02)], [0.02, 0.4, z(0.09)]], 0.004, am, 90));
}

function mobiliario(g) {
  // armários de aço e estante de componentes na parede da direita
  for (const y of [1.0, 2.0]) {
    g.add(cx(0.45, 0.95, 1.95, pintura('#c9ced2', 0.25), [XD - 0.235, y, z(0.975)], 0.006));
    for (const s of [-1, 1]) { g.add(cx(0.008, 0.45, 1.85, pintura('#d6dadd', 0.3), [XD - 0.464, y + s * 0.235, z(0.975)], 0.003)); g.add(cx(0.02, 0.016, 0.12, MAT.acoEscuro, [XD - 0.474, y + s * 0.03, z(1.05)])); }
  }
  for (const h of [0.35, 0.85, 1.35, 1.85]) {
    g.add(cx(0.4, 1.6, 0.025, branco, [XD - 0.21, -0.6, z(h)]));
    for (let k = 0; k < 6; k++) if ((k + Math.round(h * 4)) % 5) g.add(cx(0.3, 0.2, 0.14, plastico(['#2f6fb0', '#c9302a', '#e0ae00', '#2e9b4b'][(k + Math.round(h * 2)) % 4]), [XD - 0.22, -1.25 + k * 0.26, z(h + 0.083)], 0.01));
  }
  for (const y of [-1.4, 0.2]) g.add(cx(0.4, 0.03, 1.95, cinza, [XD - 0.21, y, z(0.975)]));
  // lixeira e cavalete de EPIs
  g.add(cil(0.15, 0.4, plastico('#3a3f45'), 'z', [XE + 0.4, 3.1, z(0.2)], 18, 0.17));
  g.add(cx(0.6, 0.04, 0.45, branco, [XE + 0.03, 3.0, z(1.5)], 0.004)); for (let k = 0; k < 4; k++) { g.add(cil(0.012, 0.06, MAT.aco, 'x', [XE + 0.08, 2.78 + k * 0.15, z(1.55)], 8)); g.add(cx(0.04, 0.13, 0.05, plastico('#e0ae00'), [XE + 0.11, 2.78 + k * 0.15, z(1.5)], 0.01)); }
  // fita de demarcação em volta da célula
  const fita = std({ color: 0xe9c400, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const f = (x0, y0, x1, y1) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(Math.abs(x1 - x0), Math.abs(y1 - y0)), fita); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, Z0 + 0.002); m.receiveShadow = true; g.add(m); };
  const a = [-1.85, -1.3, 2.0, 1.25], L = 0.05;
  f(a[0], a[1], a[2], a[1] + L); f(a[0], a[3] - L, a[2], a[3]); f(a[0], a[1], a[0] + L, a[3]); f(a[2] - L, a[1], a[2], a[3]);
}

export function criarLaboratorio() {
  const g = new THREE.Group(), viva = {};
  sala(g); quadros(g, viva); mobiliario(g);
  const cod = tela(512, 300, (c, w, h) => {
    c.fillStyle = '#1e2227'; c.fillRect(0, 0, w, h); c.fillStyle = '#2b3036'; c.fillRect(0, 0, w, 24); c.fillStyle = '#cfd6dc'; c.font = '14px Consolas, monospace'; c.fillText('PolyScope — programa do aluno', 8, 17);
    ['MoverJ', '  Casa', 'Esperar Sensor_Alimentador', 'MoverJ', '  Aprox_Pega', 'MoverL', '  Pega', 'Definir Fechar_Garra=Lig', 'Esperar 0.4', 'MoverL', '  Aprox_Pega'].forEach((t, k) => { c.fillStyle = t.startsWith('  ') ? '#9fd0ff' : k === 2 || k > 6 && k < 9 ? '#ffd76a' : '#7ee79a'; c.fillText(t, 20, 48 + k * 22); });
    c.fillStyle = '#2f6fb0'; c.fillRect(300, 40, 190, 240); c.fillStyle = '#fff'; c.font = '13px Arial'; c.fillText('Vista 3D', 310, 58);
  }, false);
  for (const [x, y] of [[3.5, -2.3], [3.5, -4.0], [3.2, 2.5]]) bancadaAluno(g, x, y, cod);
  bancadaClp(g, -2.6, 1.15);
  fundir(g);
  return { grupo: g, atualizar: (estado, nome) => viva.tv(estado, nome) };
}
