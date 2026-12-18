// Robôs de verdade, trazidos dos simuladores de robô do HUB (malhas dos fabricantes, de código aberto, já convertidas):
//   KUKA KR 10 R1100-2  (simulador "kuka-kr-agilus",     kuka_robot_descriptions, Apache-2.0)  -> posto 1 da linha
//   Yaskawa MOTOMAN GP25 (simulador "yaskawa-gp25-solda", motoman_gp25_support,    BSD-3-Clause) -> célula de usinagem
//   Universal Robots UR5e (simulador "ur5e-sim",          ur_description,          BSD-3-Clause) -> posto 2 da linha (colaborativo)
// Licenças e origem em public/modelos/. As cotas de cada cinemática são as dos simuladores de origem (as do URDF de cada robô).
// Aqui os robôs não têm programa próprio: seguem as fases calculadas pelo núcleo; este arquivo resolve a cinemática inversa
// para a ferramenta apontada para baixo e posiciona os eixos.
import * as THREE from 'three';
import { COR, mat, novo, luz, metal, pintado, plastico, som, caixa, caixaR, cil, cilX, cilZ, cone, tubo, placa, parafusos, fundir } from './util3d.js';

// ---- leitor do formato compacto dos modelos do HUB: [uint32 n][cabeçalho JSON][posições int16 | normais int8 | índices]
const cacheModelo = new Map();
function carregar(url) {
  if (!cacheModelo.has(url)) cacheModelo.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url + ': ' + r.status); return r.arrayBuffer(); }).then((buf) => {
    const n = new DataView(buf).getUint32(0, true), cab = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), ini = 4 + n, elos = {};
    for (const e of cab.elos) elos[e.nome] = e.grupos.map((g) => {
      const q = new Int16Array(buf, ini + g.oPos, g.nv * 3), nq = new Int8Array(buf, ini + g.oNor, g.nv * 3), pos = new Float32Array(g.nv * 3), nor = new Float32Array(g.nv * 3);
      for (let i = 0; i < pos.length; i++) { pos[i] = (q[i] + 32768) / 65535 * g.tam[i % 3] + g.min[i % 3]; nor[i] = nq[i] / 127; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
      geo.setIndex(new THREE.BufferAttribute(g.idx === 'u16' ? new Uint16Array(buf, ini + g.oIdx, g.ni) : new Uint32Array(buf, ini + g.oIdx, g.ni), 1));
      return { geo, cor: g.cor, mat: g.mat };
    });
    return elos;
  }));
  return cacheModelo.get(url);
}
const fis = (o) => new THREE.MeshPhysicalMaterial(o);
// pinturas (as mesmas dos simuladores de origem)
const pinturaKuka = (() => { const c = {}; return (cor) => { const k = cor.join(','); if (c[k]) return c[k]; const lum = (cor[0] + cor[1] + cor[2]) / 3, cinza = Math.abs(cor[0] - cor[1]) < 0.02 && Math.abs(cor[1] - cor[2]) < 0.02;
  return (c[k] = cinza && lum > 0.8 && lum < 0.99 ? fis({ color: 0xf0640f, roughness: 0.34, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.16, envMapIntensity: 0.85 })
    : !cinza ? fis({ color: 0x0c0d0e, roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, envMapIntensity: 0.6 }) : lum >= 0.99 ? new THREE.MeshStandardMaterial({ color: 0xd9dcde, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.6 })
    : fis({ color: lum > 0.1 ? 0x2a2d30 : 0x111214, roughness: lum > 0.1 ? 0.5 : 0.42, metalness: lum > 0.1 ? 0.15 : 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4, envMapIntensity: 0.7 })); }; })();
const pinturaGP = (() => { const c = {}; return (cor) => { const k = cor.join(','); if (c[k]) return c[k];
  return (c[k] = cor[2] > 0.3 && cor[0] < 0.1 ? fis({ color: 0x0f5fb4, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.09, envMapIntensity: 1 })
    : cor[0] > 0.6 ? new THREE.MeshStandardMaterial({ color: 0xcfd3d6, roughness: 0.35, metalness: 0.75, envMapIntensity: 0.8 }) : cor[0] > 0.1 ? new THREE.MeshStandardMaterial({ color: 0x9aa1a6, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.9 })
    : fis({ color: 0x15171a, roughness: 0.5, metalness: 0.25, clearcoat: 0.35, clearcoatRoughness: 0.35, envMapIntensity: 0.9 })); }; })();
const MAT_UR = { JointGrey: fis({ color: 0xb4b9be, roughness: 0.5, metalness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 1.2 }), LinkGrey: new THREE.MeshStandardMaterial({ color: 0xe1e4e7, roughness: 0.3, metalness: 0.88, envMapIntensity: 1.5 }),
  URBlue: fis({ color: 0x74aad2, roughness: 0.38, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.3, envMapIntensity: 1.2 }), Black: new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.78, metalness: 0.05 }) };
const grupo = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); if (pai) pai.add(g); return g; };
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

// pedestal de aço chumbado (sapata, coluna com nervuras, mesa de fixação), em metros, com o topo em y = h
function pedestal(g, h, lado, nome) {
  const pe = mat(0x2d3236, { roughness: 0.42, metalness: 0.35 }), f = new THREE.Group(), A = metal(0x9aa1a6, 0.35); g.add(f);
  f.add(caixa(lado, 0.03, lado, pe, 0, 0.015, 0)); f.add(caixaR(lado * 0.58, h - 0.06, lado * 0.58, pe, 0, h / 2, 0, 0.012)); f.add(caixa(lado * 0.8, 0.03, lado * 0.8, pe, 0, h - 0.015, 0));
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, n = caixa(lado * 0.3, Math.min(0.3, h * 0.6), 0.014, pe, Math.cos(a) * lado * 0.38, 0.03 + Math.min(0.3, h * 0.6) / 2, Math.sin(a) * lado * 0.38); n.rotation.y = -a; f.add(n); }
  const ch = []; for (const s of [-1, 1]) for (const t of [-1, 1]) ch.push([s * lado * 0.43, 0.036, t * lado * 0.43], [s * lado * 0.33, h + 0.006, t * lado * 0.33]); f.add(parafusos(ch, 0.013, A, 'y', 0.014));
  if (nome) for (const s of [-1, 1]) { const e = placa(nome, lado * 0.42, lado * 0.16, '#111', '#f2c200'); e.position.set(0, h * 0.62, s * (lado * 0.29 + 0.001)); e.rotation.y = s < 0 ? Math.PI : 0; f.add(e); }
  fundir(f);
}

// ---- braço de 6 eixos com punho esférico (KR 10 e GP25). Sistema do robô: mm, Z para cima, X para a frente.
// cfg: malhas (arquivo, nomes dos elos, pintura), posição das juntas, e a geometria para a inversa.
function braco6(pai, { x, y, z, rumo = 0 }, cfg) {
  const g = grupo(pai, x, 0, z); g.rotation.y = rumo; if (cfg.ped) pedestal(g, y, cfg.ped, cfg.nome);
  const raiz = grupo(g, 0, y, 0); raiz.rotation.x = -Math.PI / 2; raiz.scale.setScalar(0.001);
  const J = []; let p = raiz; for (const o of cfg.juntas) { p = grupo(p, o[0], 0, o[1]); J.push(p); }
  const flange = grupo(J[5], cfg.dF, 0, 0), ferr = grupo(flange); ferr.rotation.z = Math.PI / 2; ferr.scale.setScalar(1000);     // ferramenta em metros: +x = barra da garra, -y = para fora da flange
  carregar(cfg.url).then((elos) => { const pais = [raiz, ...J]; cfg.elos.forEach((nome, i) => { for (const e of elos[nome] || []) { const m = som(new THREE.Mesh(e.geo, cfg.pintura(e.cor))); pais[i].add(m); } }); }).catch((e) => console.error('modelo do robô não carregou', e));
  g.updateMatrixWorld(true);
  const L2 = Math.hypot(...cfg.v2), L3 = Math.hypot(...cfg.v3), e2 = Math.atan2(cfg.v2[1], cfg.v2[0]), e3 = Math.atan2(cfg.v3[1], cfg.v3[0]), pl = new THREE.Vector3(), dl = new THREE.Vector3(), inv = new THREE.Matrix4();
  // alvo: ponto da ferramenta (mundo, m); comp: distância da flange ao ponto (m); dir: rumo da barra da garra no piso (vetor do mundo) ou null
  function mover(alvo, comp, dir) {
    inv.copy(raiz.matrixWorld).invert(); pl.copy(alvo).applyMatrix4(inv);
    const alfa = Math.atan2(pl.y, pl.x), r = Math.hypot(pl.x, pl.y); let wr = r - cfg.a1, wz = pl.z + cfg.dF + comp * 1000 - cfg.d1, D = Math.hypot(wr, wz);
    const Dn = lim(D, Math.abs(L2 - L3) + 30, L2 + L3 - 4); wr *= Dn / D; wz *= Dn / D; D = Dn;
    const f2 = Math.atan2(wz, wr) + Math.acos(lim((L2 * L2 + D * D - L3 * L3) / (2 * L2 * D), -1, 1)), f3 = Math.atan2(wz - L2 * Math.sin(f2), wr - L2 * Math.cos(f2));
    const t1 = -(f2 - e2), t2 = -(f3 - e3) - t1; let psi = 0;
    if (dir) { dl.copy(dir).transformDirection(inv); psi = alfa + Math.PI / 2 - Math.atan2(dl.y, dl.x); }
    J[0].rotation.z = alfa; J[1].rotation.y = t1; J[2].rotation.y = t2; J[3].rotation.x = 0; J[4].rotation.y = Math.PI / 2 - t1 - t2; J[5].rotation.x = psi;
  }
  return { grupo: g, raiz, J, ferr, mover };
}
export function criarKR10(pai, pose) {
  return braco6(pai, pose, { url: 'modelos/kr10_r1100_2.bin', elos: ['base', 'a1', 'a2', 'a3', 'a4', 'a5', 'a6'], pintura: pinturaKuka, nome: pose.nome,
    juntas: [[0, 0], [25, 400], [560, 0], [0, 25], [515, 0], [0, 0]], dF: 90, a1: 25, d1: 400, v2: [560, 0], v3: [515, 25], ped: pose.ped });
}
export function criarGP25(pai, pose) {
  return braco6(pai, pose, { url: 'modelos/gp25.bin', elos: ['base', 's', 'l', 'u', 'r', 'b', 't'], pintura: pinturaGP, nome: pose.nome,
    juntas: [[0, 505], [150, 0], [0, 760], [795, 200], [0, 0], [0, 0]], dF: 100, a1: 150, d1: 505, v2: [0, 760], v3: [795, 200], ped: pose.ped ?? 0.62 });
}

// ---- UR5e: punho com deslocamentos (não é esférico), então a inversa é numérica (mínimos quadrados amortecidos), partindo sempre
// da pose anterior. Cadeia e origens das malhas iguais às do simulador UR5e do HUB (URDF ur_description).
const PI = Math.PI;
function rpyM(x, y, z, r, p, w) { const cr = Math.cos(r), sr = Math.sin(r), cp = Math.cos(p), sp = Math.sin(p), cy = Math.cos(w), sy = Math.sin(w);
  return new THREE.Matrix4().set(cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr, x, sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr, y, -sp, cp * sr, cp * cr, z, 0, 0, 0, 1); }
const UR_J = [[0, 0, 162.5, 0, 0, 0], [0, 0, 0, PI / 2, 0, 0], [-425, 0, 0, 0, 0, 0], [-392.2, 0, 133.3, 0, 0, 0], [0, -99.7, 0, PI / 2, 0, 0], [0, 99.6, 0, PI / 2, PI, PI]].map((j) => rpyM(...j));
export function criarUR5e(pai, { x, y, z, rumo = 0, nome, ped = 0.2 }) {
  const g = grupo(pai, x, 0, z); if (ped) { const f = new THREE.Group(); g.add(f); const pe = pintado(0x3a3f44, 0.45);
    f.add(caixa(0.34, 0.02, 0.34, pe, 0, 0.01, 0)); f.add(cil(0.075, y - 0.04, metal(0xc3c8cc, 0.38), 0, y / 2, 0, 24)); f.add(cil(0.1, 0.02, pe, 0, y - 0.01, 0, 24)); f.add(parafusos([[0.13, 0.024, 0.13], [0.13, 0.024, -0.13], [-0.13, 0.024, 0.13], [-0.13, 0.024, -0.13]], 0.011, metal(0x9aa1a6, 0.35), 'y', 0.01));
    if (nome) { const e = placa(nome, 0.11, 0.045, '#111', '#f2c200'); e.position.set(0, y * 0.6, 0.0765); f.add(e); } fundir(f); }
  const raiz = grupo(g, 0, y, 0); raiz.rotation.x = -PI / 2; raiz.scale.setScalar(0.001);
  const G = [raiz]; for (let i = 0; i < 6; i++) { const e = new THREE.Group(); e.matrixAutoUpdate = false; G[i].add(e); G.push(e); }
  const ferr = grupo(G[6]); ferr.rotation.x = -PI / 2; ferr.scale.setScalar(1000);                                  // ferramenta em metros: -y = para fora da flange
  carregar('modelos/ur5e.bin').then((elos) => { ['base', 'shoulder', 'upperarm', 'forearm', 'wrist1', 'wrist2', 'wrist3'].forEach((n, i) => { for (const e of elos[n] || []) G[i].add(som(new THREE.Mesh(e.geo, MAT_UR[e.mat] || MAT_UR.JointGrey))); }); }).catch((e) => console.error('modelo do robô não carregou', e));
  const q = [0, -PI / 2, -PI / 2, -PI / 2, PI / 2, 0], M = new THREE.Matrix4(), Rz = new THREE.Matrix4(), T = [];
  for (let i = 0; i < 6; i++) T.push(new THREE.Matrix4());
  // direta: ponta da ferramenta (mm) e eixo da ferramenta no sistema do robô
  function direta(qq, comp, out) { M.identity(); for (let i = 0; i < 6; i++) { T[i].copy(UR_J[i]).multiply(Rz.makeRotationZ(qq[i])); M.multiply(T[i]); } const e = M.elements; out[3] = e[8]; out[4] = e[9]; out[5] = e[10]; out[0] = e[12] + e[8] * comp; out[1] = e[13] + e[9] * comp; out[2] = e[14] + e[10] * comp; return out; }
  const aplicar = () => { for (let i = 0; i < 6; i++) { G[i + 1].matrix.copy(UR_J[i]).multiply(Rz.makeRotationZ(q[i])); G[i + 1].matrixWorldNeedsUpdate = true; } };
  // vira a base para a pose de partida já apontar para o lado de trabalho (rumo = direção, no piso, para onde o braço trabalha)
  { const f = direta(q, 0, []), az = Math.atan2(f[1], f[0]); g.rotation.y = rumo - az; } aplicar(); g.updateMatrixWorld(true);
  const pl = new THREE.Vector3(), inv = new THREE.Matrix4(), f0 = [], f1 = [], Jc = [], A = [], e = [0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 6; i++) { Jc.push([0, 0, 0, 0, 0, 0]); A.push([0, 0, 0, 0, 0, 0, 0]); }
  function mover(alvo, comp) {                       // alvo: ponta da ferramenta (mundo, m), ferramenta na vertical apontada para baixo
    inv.copy(raiz.matrixWorld).invert(); pl.copy(alvo).applyMatrix4(inv); const c = comp * 1000;
    for (let it = 0; it < 8; it++) {
      direta(q, c, f0); e[0] = (pl.x - f0[0]) / 1000; e[1] = (pl.y - f0[1]) / 1000; e[2] = (pl.z - f0[2]) / 1000; e[3] = (0 - f0[3]) * 0.3; e[4] = (0 - f0[4]) * 0.3; e[5] = (-1 - f0[5]) * 0.3;
      const en = Math.hypot(...e); if (en < 2e-5) break; if (en > 0.12) for (let k = 0; k < 6; k++) e[k] *= 0.12 / en;           // passo limitado: movimento suave
      for (let j = 0; j < 6; j++) { const a = q[j]; q[j] = a + 1e-4; direta(q, c, f1); q[j] = a; for (let k = 0; k < 3; k++) { Jc[k][j] = (f1[k] - f0[k]) / 1000 / 1e-4; Jc[k + 3][j] = (f1[k + 3] - f0[k + 3]) * 0.3 / 1e-4; } }
      // dq = Jt (J Jt + l2 I)^-1 e
      for (let r = 0; r < 6; r++) { for (let s = 0; s < 6; s++) { let v = 0; for (let k = 0; k < 6; k++) v += Jc[r][k] * Jc[s][k]; A[r][s] = v + (r === s ? 4e-4 : 0); } A[r][6] = e[r]; }
      for (let i = 0; i < 6; i++) { let pv = i; for (let r = i + 1; r < 6; r++) if (Math.abs(A[r][i]) > Math.abs(A[pv][i])) pv = r; const tmp = A[i]; A[i] = A[pv]; A[pv] = tmp; const d = A[i][i] || 1e-12; for (let s = i; s <= 6; s++) A[i][s] /= d;
        for (let r = 0; r < 6; r++) if (r !== i) { const fz = A[r][i]; if (fz) for (let s = i; s <= 6; s++) A[r][s] -= fz * A[i][s]; } }
      for (let j = 0; j < 6; j++) { let v = 0; for (let k = 0; k < 6; k++) v += Jc[k][j] * A[k][6]; q[j] += lim(v, -0.25, 0.25); }
    }
    aplicar();
  }
  return { grupo: g, raiz, ferr, mover, q };
}

// ---- ferramentas (em metros; origem na face da flange, -y = para fora)
// garra dupla pneumática paralela: A leva a peça bruta, B traz a pronta
export function garraDupla(dG = 0.09) {
  const g = new THREE.Group(), f1 = new THREE.Group(), alu = metal(0xc3c8cc, 0.35); g.add(f1);
  f1.add(cil(0.05, 0.014, alu, 0, -0.007, 0, 24)); f1.add(parafusos([[0.036, -0.0145, 0], [-0.036, -0.0145, 0], [0, -0.0145, 0.036], [0, -0.0145, -0.036]], 0.005, metal(0x30343a, 0.4), 'y', 0.004)); f1.add(caixaR(0.3, 0.026, 0.08, alu, 0, -0.028, 0, 0.006));
  const dedos = { A: [], B: [] }, mao = {};
  for (const [k, s] of [['A', 1], ['B', -1]]) {
    f1.add(caixaR(0.075, 0.052, 0.07, mat(0x30343a, { metalness: 0.6, roughness: 0.35 }), s * dG, -0.068, 0, 0.006)); f1.add(cilZ(0.006, 0.016, metal(COR.cobre, 0.3), s * dG + 0.02, -0.062, 0.042, 8)); f1.add(cilZ(0.006, 0.016, metal(COR.cobre, 0.3), s * dG - 0.02, -0.062, 0.042, 8));
    f1.add(tubo([[s * dG + 0.02, -0.062, 0.05], [s * dG * 0.6, -0.03, 0.075], [s * 0.02, -0.004, 0.058]], 0.004, plastico(0x1e7bff, 0.5))); f1.add(tubo([[s * dG - 0.02, -0.062, 0.05], [s * dG * 0.5, -0.035, 0.07], [s * 0.01, -0.004, 0.055]], 0.004, plastico(0x101214, 0.5)));
    const e = placa(k, 0.03, 0.03, '#fff', k === 'A' ? '#1f5fb4' : '#2f9e5b'); e.position.set(s * dG, -0.068, -0.0355); e.rotation.y = Math.PI; f1.add(e);
    for (const t of [-1, 1]) { const d = new THREE.Group(); d.add(caixaR(0.034, 0.07, 0.012, alu, 0, -0.129, 0, 0.003)); d.add(caixa(0.03, 0.03, 0.004, plastico(0x101214, 0.9), 0, -0.142, -t * 0.008)); d.add(caixaR(0.04, 0.016, 0.02, alu, 0, -0.096, -t * 0.004, 0.003)); d.position.x = s * dG; d.userData.t = t; g.add(d); dedos[k].push(d); }
    mao[k] = new THREE.Group(); mao[k].position.set(s * dG, -0.127 - 0.06, 0); g.add(mao[k]);
  }
  fundir(f1);
  const garras = (a, b) => { for (const d of dedos.A) d.position.z = d.userData.t * (0.047 + 0.02 * a); for (const d of dedos.B) d.position.z = d.userData.t * (0.047 + 0.02 * b); }; garras(1, 1);
  return { grupo: g, garras, mao, dG, comp: 0.127 };
}
// ventosa com compensador de mola e gerador de vácuo
export function ventosa() {
  const g = new THREE.Group(), f = new THREE.Group(), alu = metal(0xc3c8cc, 0.35); g.add(f);
  f.add(cil(0.0315, 0.012, alu, 0, -0.006, 0, 20)); f.add(caixaR(0.05, 0.04, 0.05, mat(0x30343a, { metalness: 0.6, roughness: 0.35 }), 0, -0.032, 0, 0.005)); f.add(cilX(0.008, 0.03, metal(COR.cobre, 0.3), 0.036, -0.03, 0, 10));
  f.add(cil(0.008, 0.05, metal(0xdfe3e6, 0.12), 0, -0.075, 0, 10)); for (let i = 0; i < 5; i++) f.add(cil(0.013, 0.003, metal(0x9aa1a6, 0.3), 0, -0.058 - i * 0.008, 0, 12)); f.add(cone(0.016, 0.03, 0.03, plastico(0x1e5fd0, 0.5), 0, -0.113, 0, 20)); f.add(cil(0.031, 0.004, plastico(0x1e5fd0, 0.5), 0, -0.128, 0, 20));
  f.add(tubo([[0.05, -0.03, 0], [0.075, 0.0, 0.01], [0.06, 0.04, 0.03]], 0.004, plastico(0x1e7bff, 0.5))); fundir(f);
  const mao = new THREE.Group(); mao.position.y = -0.13; g.add(mao); return { grupo: g, mao, comp: 0.13 };
}
// parafusadeira elétrica em linha com a flange, com alimentação automática de parafusos (a mangueira chega pela âncora)
export function parafusadeira() {
  const g = new THREE.Group(), f = new THREE.Group(), alu = metal(0xc3c8cc, 0.35); g.add(f);
  f.add(cil(0.0375, 0.012, alu, 0, -0.006, 0, 20)); f.add(cil(0.027, 0.13, pintado(0x2a5d9a, 0.35), 0, -0.08, 0, 20)); for (const y of [-0.03, -0.13]) f.add(cil(0.0285, 0.008, plastico(COR.preto, 0.5), 0, y, 0, 20));
  f.add(caixaR(0.03, 0.045, 0.036, plastico(0x23262a, 0.5), 0.034, -0.05, 0, 0.005)); f.add(cil(0.02, 0.04, mat(0x30343a, { metalness: 0.6, roughness: 0.35 }), 0, -0.165, 0, 16)); f.add(cone(0.008, 0.018, 0.035, metal(0x9aa1a6, 0.3), 0, -0.2025, 0, 14));
  { const b = cil(0.007, 0.05, metal(0x9aa1a6, 0.3), 0.022, -0.176, 0, 8); b.rotation.z = -0.6; f.add(b); const l = cil(0.008, 0.004, luz(0x0a3a14, 0x19e06b, { emissiveIntensity: 1.6 }), 0, -0.08, 0.0275, 10); l.rotation.x = Math.PI / 2; f.add(l); } fundir(f);
  const bit = cil(0.004, 0.04, metal(0xdfe3e6, 0.12), 0, -0.238, 0, 6); g.add(bit);
  const ancora = new THREE.Group(); ancora.position.set(0.04, -0.158, 0); g.add(ancora);
  return { grupo: g, bit, ancora, comp: 0.258 };
}
