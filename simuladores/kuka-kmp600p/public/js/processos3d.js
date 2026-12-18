// Os três processos em volta do AMR, em escala real e animados pelo estado do núcleo:
//   linha de montagem (KR 10 + UR5e colaborativo + visão), injetora (molde + robô de extração) e célula (GP25 + centro de usinagem).
// As posições no piso batem com os corpos fixos do núcleo (src/nucleo.js, _corposFixos).
import * as THREE from 'three';
import { COR, mat, novo, luz, metal, pintado, plastico, vidro, som, caixa, caixaR, cil, cilX, cilZ, cone, tubo, torno, textura, telaViva, placa, parafusos, fundir, texTela, texZebra, suave, faixa, geoTampa } from './util3d.js';
import { criarCartesiano } from './robos3d.js';
import { criarKR10, criarGP25, criarUR5e, garraDupla, ventosa, parafusadeira } from './robos-hub3d.js';
import { pecaBruta, pecaUsinada } from './kmp3d.js';

const alu = () => metal(0xc3c8cc, 0.38), aco = () => mat(COR.acoEsc, { metalness: 0.55, roughness: 0.5 }), maq = () => pintado(COR.cinzaMaq, 0.4), maqV = () => pintado(COR.verdeMaq, 0.4), cromo = () => metal(0xdfe3e6, 0.12);
// torre de sinalização: devolve os materiais das lâmpadas na ordem pedida (de cima para baixo)
export function torreSinal(g, x, y, z, cores) {
  const tab = { r: [0x4a0d0a, 0xff2a20], a: [0x4a3600, 0xffb000], v: [0x0d3a1c, 0x19e06b], b: [0x1b2d4a, 0x3a8bff] }, o = {};
  g.add(cil(0.012, 0.22, cromo(), x, y + 0.11, z, 10)); g.add(cil(0.04, 0.03, plastico(COR.preto), x, y + 0.235, z, 16));
  cores.forEach((k, i) => { const m = luz(tab[k][0], tab[k][1], { transparent: true, opacity: 0.93 }); g.add(cil(0.035, 0.065, m, x, y + 0.285 + (cores.length - 1 - i) * 0.068, z, 18)); o[k] = m; });
  g.add(cil(0.036, 0.02, plastico(COR.preto), x, y + 0.26 + cores.length * 0.068, z, 16)); return o;
}
// tampa plástica (produto da injetora e componente do kit da linha)
export const tampa = (m) => som(new THREE.Mesh(geoTampa, m));
const pes = (g, lista, h = 0.03) => { for (const [x, z] of lista) { g.add(cil(0.035, 0.012, aco(), x, 0.006, z, 14)); g.add(cil(0.01, h, cromo(), x, 0.012 + h / 2, z, 8)); } };

// ====================================================================================================== linha de montagem
export function criarLinha(ctx) {
  const g = new THREE.Group(); ctx.cena.add(g); const fx = new THREE.Group(); g.add(fx); const Z = 1.7, Y = 0.86, ESC_T = new THREE.Vector3(1.264, 0.858, 1.264);   // tampa do kit no tamanho da carcaça
  // transportador de correia: perfis de alumínio, pés reguláveis, guias laterais, calha de cabos e motorredutor
  for (const x of [10.45, 11.25, 12.1, 13.0, 13.75]) { for (const dz of [-0.31, 0.31]) fx.add(caixaR(0.06, Y - 0.12, 0.06, alu(), x, (Y - 0.12) / 2 + 0.03, Z + dz, 0.006, 1)); fx.add(caixa(0.04, 0.04, 0.56, alu(), x, 0.28, Z)); pes(fx, [[x, Z - 0.31], [x, Z + 0.31]]); }
  for (const dz of [-0.355, 0.355]) { fx.add(caixaR(4.2, 0.1, 0.045, alu(), 12.1, Y - 0.035, Z + dz, 0.006, 1)); fx.add(caixa(4.1, 0.012, 0.012, cromo(), 12.1, Y + 0.05, Z + dz * 0.93)); for (let x = 10.3; x < 14.1; x += 0.6) fx.add(caixa(0.02, 0.07, 0.012, alu(), x, Y + 0.02, Z + dz * 0.95)); }
  fx.add(caixa(4.16, 0.03, 0.66, aco(), 12.1, Y - 0.02, Z)); fx.add(caixaR(4.0, 0.07, 0.07, pintado(0x8f979c, 0.5), 12.1, Y - 0.16, Z - 0.4, 0.006, 1));
  fx.add(caixaR(0.2, 0.2, 0.16, pintado(0x2a5d9a, 0.4), 10.5, Y - 0.2, Z + 0.47, 0.02)); fx.add(cilZ(0.075, 0.26, pintado(0x2a5d9a, 0.4), 10.5, Y - 0.2, Z + 0.68, 20)); fx.add(cilZ(0.08, 0.03, plastico(COR.preto), 10.5, Y - 0.2, Z + 0.82, 20)); fx.add(caixaR(0.24, 0.3, 0.04, pintado(COR.amarelo, 0.5), 10.4, Y - 0.14, Z + 0.385, 0.01));
  const rolos = [10.03, 14.17].map((x) => { const r = cilZ(0.043, 0.66, mat(0x3a3f44, { metalness: 0.6, roughness: 0.4 }), x, Y - 0.044, Z, 20); r.userData.vivo = true; g.add(r); return r; });
  const texEst = textura(64, 64, (c) => { c.fillStyle = '#25292d'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#31363b'; c.fillRect(0, 0, 5, 64); c.fillRect(32, 0, 5, 64); c.fillStyle = '#1d2023'; c.fillRect(0, 30, 64, 4); }, [14, 1]);
  const est = new THREE.Mesh(new THREE.PlaneGeometry(4.16, 0.64), new THREE.MeshStandardMaterial({ map: texEst, roughness: 0.85 })); est.rotation.x = -Math.PI / 2; est.position.set(12.1, Y + 0.001, Z); est.receiveShadow = true; g.add(est);
  for (const x of [13.2, 11.95, 11.15]) { fx.add(caixaR(0.03, 0.04, 0.05, plastico(0xf0a000, 0.5), x, Y + 0.05, Z - 0.39, 0.004)); fx.add(caixa(0.03, 0.04, 0.008, plastico(0xd8dde0, 0.2), x, Y + 0.05, Z + 0.37)); }             // sensores fotoelétricos e refletores
  // máquinas das pontas: alimentador de bases (entrada, leste) e embaladora (saída, oeste)
  const ponta = (x, lado, nome) => {
    fx.add(caixaR(0.5, 1.75, 1.2, maq(), x, 0.905, Z, 0.02)); fx.add(caixa(0.52, 0.06, 1.22, aco(), x, 0.03, Z)); fx.add(caixaR(0.51, 0.22, 1.21, maqV(), x, 1.62, Z, 0.02));
    fx.add(caixa(0.02, 0.36, 0.7, mat(0x0c0d0e, { roughness: 0.9 }), x + lado * 0.245, Y + 0.18, Z)); for (let i = 0; i < 7; i++) fx.add(caixa(0.006, 0.2, 0.085, plastico(0x23262a, 0.8), x + lado * 0.258, Y + 0.27, Z - 0.3 + i * 0.1));      // cortina de tiras na boca
    fx.add(caixaR(0.02, 0.5, 0.6, vidro(0x9fc4d8, 0.35), x, 1.18, Z + 0.602, 0.004)); const e = placa(nome, 0.9, 0.12, '#fff', '#2c8c86'); e.position.set(x, 1.62, Z + 0.608); e.rotation.y = 0; fx.add(e);
    const e2 = e.clone(); e2.rotation.y = lado > 0 ? Math.PI / 2 : -Math.PI / 2; e2.position.set(x + lado * 0.257, 1.62, Z); e2.scale.setScalar(0.5); fx.add(e2);
  };
  ponta(14.22, -1, 'ALIMENTADOR DE BASES'); ponta(9.98, 1, 'EMBALADORA');
  const tela = telaViva(0.2, 0.125, 256, 160); tela.malha.position.set(9.98, 1.3, Z + 0.612); g.add(tela.malha); fx.add(caixaR(0.24, 0.165, 0.02, plastico(0x1b1d1f, 0.3), 9.98, 1.3, Z + 0.602, 0.008));
  const sinE = torreSinal(g, 14.22, 1.78, Z + 0.45, ['r', 'v']), sinO = torreSinal(g, 9.98, 1.78, Z + 0.45, ['r', 'v']);
  // ---- posto 1: célula do robô KR 10 (enclausurada em policarbonato, com alimentador vibratório de tampas abastecido por fora)
  const P1 = { x0: 12.02, x1: 13.18, z0: 1.24, z1: 2.78 }, pc = vidro(0xbfd6e2, 0.16), mesaY = 0.915;
  for (const x of [P1.x0, P1.x1]) for (const z of [P1.z0, P1.z1]) { fx.add(caixaR(0.045, 2.1, 0.045, alu(), x, 1.05, z, 0.005, 1)); pes(fx, [[x, z]], 0.01); }
  for (const y of [2.08, 0.92]) { for (const z of [P1.z0, P1.z1]) fx.add(caixa(P1.x1 - P1.x0, 0.045, 0.045, alu(), (P1.x0 + P1.x1) / 2, y, z)); for (const x of [P1.x0, P1.x1]) fx.add(caixa(0.045, 0.045, P1.z1 - P1.z0, alu(), x, y, (P1.z0 + P1.z1) / 2)); }
  const pan = (w, h, d, x, y, z) => { const p = caixa(w, h, d, pc, x, y, z); p.castShadow = false; p.renderOrder = 2; fx.add(p); };
  pan(1.11, 1.1, 0.006, 12.6, 1.5, P1.z0); pan(1.11, 1.1, 0.006, 12.6, 1.5, P1.z1);
  for (const x of [P1.x0, P1.x1]) { pan(0.006, 0.78, 1.49, x, 1.66, 2.01); pan(0.006, 0.3, 0.72, x, 1.1, 2.4); fx.add(caixa(0.03, 0.03, 0.7, alu(), x, 1.27, Z)); }
  fx.add(caixaR(1.14, 0.03, 0.7, metal(0xb9bfc3, 0.45), 12.6, mesaY - 0.015, 2.43, 0.004)); for (const [w, d, x, z] of [[1.11, 0.02, 12.6, P1.z1], [0.02, 0.62, P1.x0, 2.46], [0.02, 0.62, P1.x1, 2.46]]) fx.add(caixa(w, 0.78, d, maq(), x, 0.5, z));
  fx.add(caixa(0.012, 0.5, 0.012, plastico(COR.preto), 12.6, 0.5, P1.z1 + 0.012)); fx.add(caixaR(0.03, 0.14, 0.03, plastico(COR.preto), 12.9, 1.5, P1.z1 + 0.02, 0.008)); fx.add(caixaR(0.05, 0.09, 0.04, pintado(COR.amarelo, 0.5), 13.1, 1.95, P1.z1 + 0.02, 0.006));   // puxador e chave de intertravamento da porta
  { const e = placa('POSTO 1 · MONTAGEM DA TAMPA', 0.8, 0.09, '#fff', '#17191b'); e.position.set(12.6, 2.08, P1.z1 + 0.024); fx.add(e); const w = placa('PORTA INTERTRAVADA', 0.34, 0.07, '#17191b', '#f0c400', { icone: 'aviso' }); w.position.set(12.4, 1.75, P1.z1 + 0.005); fx.add(w); }
  const sinP1 = torreSinal(g, 12.1, 2.1, 2.7, ['r', 'a', 'v']);
  // alimentador vibratório (cuba com espiral), trilho até o ponto de pega e funil de abastecimento do lado de fora
  const cuba = torno([[0, 0.0], [0.05, 0.0], [0.15, 0.07], [0.16, 0.13], [0.15, 0.13], [0.14, 0.075], [0.05, 0.012], [0, 0.012]], metal(0xcdd2d6, 0.3), 30); cuba.position.set(13.0, mesaY + 0.07, 2.5); fx.add(cuba);
  fx.add(cil(0.1, 0.07, plastico(0x2b2e30, 0.6), 13.0, mesaY + 0.035, 2.5, 20)); fx.add(caixaR(0.2, 0.012, 0.165, metal(0xcdd2d6, 0.3), 12.88, mesaY + 0.064, 2.42, 0.003)); for (const dz of [-0.081, 0.081]) fx.add(caixa(0.2, 0.02, 0.004, metal(0xcdd2d6, 0.3), 12.88, mesaY + 0.078, 2.42 + dz)); fx.add(caixa(0.004, 0.02, 0.165, metal(0xcdd2d6, 0.3), 12.782, mesaY + 0.078, 2.42)); fx.add(caixa(0.03, 0.06, 0.05, alu(), 12.86, mesaY + 0.03, 2.42));
  fx.add(caixaR(0.26, 0.2, 0.22, metal(0xcdd2d6, 0.35), 13.0, 1.33, 2.93, 0.01)); fx.add(caixa(0.2, 0.012, 0.32, metal(0xcdd2d6, 0.35), 13.0, 1.16, 2.72)).children.at(-1).rotation.x = -0.5; for (const x of [12.9, 13.1]) { const mf = caixa(0.02, 0.02, 0.22, alu(), x, 1.2, 2.88); mf.rotation.x = 0.6; fx.add(mf); }   // funil preso na estrutura do posto (nada no piso, no caminho do AMR)
  { const e = placa('ABASTECER TAMPAS', 0.24, 0.05, '#17191b', '#f0c400'); e.position.set(13.0, 1.33, 3.042); fx.add(e); }
  const mBranca = plastico(0xf3f4f5, 0.4), naCuba = new THREE.Group(); g.add(naCuba); for (const [dx, dz, r] of [[0.05, 0.04, 0.3], [-0.06, 0.0, 1], [0.0, -0.06, 2]]) { const t = tampa(mBranca); t.scale.copy(ESC_T); t.position.set(13.0 + dx, mesaY + 0.105 + Math.abs(dx) * 0.6, 2.5 + dz); t.rotation.set(0.3 * Math.sin(r * 3), r, 0.35 * Math.cos(r * 2)); naCuba.add(t); }
  const noTrilho = tampa(mBranca); noTrilho.scale.copy(ESC_T); noTrilho.position.set(12.86, mesaY + 0.083, 2.42); g.add(noTrilho);
  // robô R-02: KUKA KR 10 R1100-2 (modelo do simulador KUKA do HUB) sobre a mesa do posto, com ventosa
  const kr = criarKR10(g, { x: 12.55, y: mesaY, z: 2.47, rumo: Math.PI / 2 }), vent = ventosa(); kr.ferr.add(vent.grupo); const tScara = tampa(mBranca); tScara.scale.copy(ESC_T); tScara.position.y = -0.013; vent.mao.add(tScara);
  fx.add(caixaR(0.26, 0.012, 0.26, aco(), 12.55, mesaY + 0.006, 2.47, 0.004)); for (const dz of [-0.04, 0.04]) fx.add(tubo([[12.55 + dz, mesaY + 0.06, 2.6], [12.55 + dz, mesaY + 0.03, 2.68], [12.55 + dz, mesaY + 0.012, 2.76]], 0.012, plastico(0x101214, 0.7)));
  { const e = placa('R-02 · KR 10 R1100-2', 0.34, 0.05, '#fff', '#f26a1b'); e.position.set(12.25, 2.0, P1.z1 + 0.005); fx.add(e); }
  const tmpK = new THREE.Vector3(), moveKr = (x, y, z) => kr.mover(tmpK.set(x, y, z), vent.comp, null);
  // ---- posto 2: parafusadeira automática de 4 fusos (máquina dedicada, em capela de policarbonato) que acompanha o produto
  for (const x of [11.33, 11.97]) for (const dz of [-0.4, 0.4]) fx.add(caixaR(0.04, 0.95, 0.04, alu(), x, Y + 0.475, Z + dz, 0.004, 1));
  for (const dz of [-0.4, 0.4]) fx.add(caixa(0.68, 0.04, 0.04, alu(), 11.65, Y + 0.93, Z + dz)); for (const x of [11.33, 11.97]) fx.add(caixa(0.04, 0.04, 0.8, alu(), x, Y + 0.93, Z));
  pan(0.6, 0.62, 0.006, 11.65, Y + 0.6, Z + 0.4); pan(0.6, 0.62, 0.006, 11.65, Y + 0.6, Z - 0.4); for (const x of [11.33, 11.97]) pan(0.006, 0.5, 0.76, x, Y + 0.66, Z);
  fx.add(caixaR(0.64, 0.07, 0.08, alu(), 11.65, Y + 0.8, Z - 0.28, 0.006)); fx.add(caixa(0.6, 0.012, 0.012, cromo(), 11.65, Y + 0.8, Z - 0.235)); fx.add(caixaR(0.14, 0.12, 0.12, pintado(0x2a5d9a, 0.4), 11.8, Y + 1.01, Z + 0.2, 0.01)); fx.add(tubo([[11.8, Y + 0.95, Z + 0.14], [11.78, Y + 0.9, Z - 0.1], [11.7, Y + 0.86, Z - 0.26]], 0.008, plastico(0x101214, 0.6)));
  { const e = placa('POSTO 2 · APARAFUSAR', 0.5, 0.07, '#fff', '#17191b'); e.position.set(11.65, Y + 0.93, Z + 0.424); fx.add(e); }
  const paraf = new THREE.Group(); paraf.position.x = 11.9; g.add(paraf); paraf.add(caixaR(0.1, 0.12, 0.05, aco(), 0, Y + 0.8, Z - 0.21, 0.006)); paraf.add(caixaR(0.07, 0.05, 0.3, alu(), 0, Y + 0.8, Z - 0.06, 0.006));
  const cabP = new THREE.Group(); cabP.position.set(0, Y + 0.6, Z); paraf.add(cabP); cabP.add(caixaR(0.16, 0.03, 0.16, alu(), 0, 0.02, 0, 0.004)); cabP.add(cil(0.012, 0.2, cromo(), 0, 0.12, 0, 8));
  const EP = 0.78, SEQ = [[0.048, 0.048], [-0.048, -0.048], [0.048, -0.048], [-0.048, 0.048]];      // ordem em cruz, como no aperto de uma tampa
  // ---- posto 3: inspeção por câmera (capela escura, anel de luz que dispara e resultado no sinaleiro)
  const mEscuro = plastico(0x26292c, 0.7);
  for (const dz of [-0.4, 0.4]) fx.add(caixaR(0.5, 0.62, 0.012, mEscuro, 10.78, Y + 0.6, Z + dz, 0.004)); fx.add(caixaR(0.5, 0.012, 0.82, mEscuro, 10.78, Y + 0.915, Z, 0.004)); for (const x of [10.53, 11.03]) { fx.add(caixa(0.012, 0.5, 0.82, mEscuro, x, Y + 0.66, Z)); for (const dz of [-0.4, 0.4]) fx.add(caixaR(0.03, 0.95, 0.03, alu(), x, Y + 0.475, Z + dz, 0.004, 1)); }
  fx.add(caixaR(0.26, 0.2, 0.01, vidro(0xff9a3a, 0.45), 10.78, Y + 0.55, Z + 0.408, 0.003)); fx.add(caixaR(0.07, 0.11, 0.07, plastico(0x1e5fd0, 0.4), 10.78, Y + 0.84, Z, 0.008)); fx.add(cil(0.022, 0.05, plastico(COR.preto, 0.3), 10.78, Y + 0.76, Z, 16));
  const mAnel = luz(0x777b7e, 0xffffff); const anel = som(new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.014, 8, 28), mAnel)); anel.rotation.x = Math.PI / 2; anel.position.set(10.78, Y + 0.66, Z); g.add(anel);
  const flash = new THREE.PointLight(0xffffff, 0, 2.2, 2); flash.position.set(10.78, Y + 0.6, Z); g.add(flash);
  { const e = placa('POSTO 3 · VISÃO', 0.4, 0.07, '#fff', '#17191b'); e.position.set(10.78, Y + 0.87, Z + 0.412); fx.add(e); }
  const sinP3 = torreSinal(g, 10.6, Y + 0.92, Z + 0.3, ['r', 'v']);
  fundir(fx);
  // ---- produtos: porta-peça com etiqueta de estado, carcaça da bomba, tampa (kit) e parafusos
  const pool = [], mPal = metal(0x5c6f8a, 0.45), mCarc = mat(0x8f969b, { metalness: 0.7, roughness: 0.45 }), mBoca = mat(0x15171a, { roughness: 0.8 }), mPar = cromo();
  // carcaça de bomba centrífuga em alumínio fundido: corpo em voluta, flange de montagem com rebaixo, bocal de recalque flangeado,
  // pés com furos, nervuras e plaqueta; vai sobre um porta-peça de alumínio com pinos de centragem e etiqueta RFID
  let tplProd = null;
  function novoProduto() {
    if (!tplProd) { const f = new THREE.Group(), mFer = mat(0x7d858a, { metalness: 0.75, roughness: 0.38 });
      f.add(caixaR(0.3, 0.02, 0.28, mPal, 0, 0.01, 0, 0.004)); for (const [x, z] of [[0.12, 0.11], [-0.12, -0.11]]) f.add(cil(0.008, 0.016, mPar, x, 0.028, z, 10)); for (const s of [-1, 1]) f.add(caixaR(0.3, 0.008, 0.02, mat(0x3c4a5e, { metalness: 0.6, roughness: 0.5 }), 0, 0.004, s * 0.13, 0.002));
      const corpo = torno([[0, 0.022], [0.082, 0.022], [0.088, 0.028], [0.09, 0.05], [0.086, 0.09], [0.08, 0.1], [0.08, 0.106], [0.097, 0.106], [0.099, 0.109], [0.099, 0.122], [0.097, 0.124], [0.074, 0.124], [0.072, 0.121], [0.072, 0.07], [0, 0.07]], mCarc, 40); f.add(corpo);
      f.add(cil(0.07, 0.003, mBoca, 0, 0.0715, 0, 28)); f.add(cil(0.012, 0.03, mFer, 0, 0.086, 0, 14)); f.add(cil(0.03, 0.006, mFer, 0, 0.075, 0, 20));                                   // fundo da câmara com a ponta do eixo
      f.add(cilX(0.03, 0.075, mCarc, 0.105, 0.066, 0, 20)); f.add(cilX(0.045, 0.012, mCarc, 0.146, 0.066, 0, 24)); f.add(cilX(0.022, 0.004, mBoca, 0.1525, 0.066, 0, 18)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4; f.add(cilX(0.004, 0.003, mBoca, 0.1525, 0.066 + 0.035 * Math.sin(a), 0.035 * Math.cos(a), 8)); }
      for (const s of [-1, 1]) { f.add(caixaR(0.07, 0.016, 0.04, mCarc, -0.01, 0.03, s * 0.095, 0.004)); f.add(cil(0.006, 0.003, mBoca, -0.01, 0.0385, s * 0.102, 8)); f.add(caixaR(0.012, 0.05, 0.03, mCarc, -0.01, 0.05, s * 0.082, 0.003)); }
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.5, n = caixaR(0.006, 0.07, 0.012, mCarc, 0.089 * Math.cos(a), 0.066, 0.089 * Math.sin(a), 0.002); n.rotation.y = -a + Math.PI / 2; f.add(n); }
      for (const [dx, dz] of SEQ) f.add(cil(0.0045, 0.002, mBoca, dx / EP, 0.1245, dz / EP, 8));                                                                                   // furos roscados da tampa
      { const e = placa('B-200', 0.05, 0.02, '#17191b', '#c9cdd0'); e.position.set(-0.062, 0.06, 0.0665); e.rotation.y = -0.75; f.add(e); }
      fundir(f); f.scale.setScalar(EP); tplProd = f; }
    const p = new THREE.Group(); p.add(tplProd.clone());
    const tag = luz(0x8d9296, 0x000000); p.add(caixaR(0.04, 0.01, 0.024, tag, -0.086, 0.021, 0.086, 0.003)); const cap = tampa(mBranca); cap.scale.copy(ESC_T); cap.position.y = 0.124 * EP + 0.0129; p.add(cap);
    const par = parafusos(SEQ.map(([dx, dz]) => [dx, 0.1235, dz]), 0.006, mPar, 'y', 0.006); p.add(par); g.add(p); return { p, tag, cap, par };
  }
  const lbl = ctx.rotulo(12.6, 2.75, 2.2); let desl = 0, ultimoOk = null, tFlash = 9; const antX = [];
  const fusos = SEQ.map(([dx, dz]) => { const f = new THREE.Group(); f.position.set(dx, 0, dz); f.add(cil(0.014, 0.1, pintado(0x2a5d9a, 0.35), 0, -0.04, 0, 12)); f.add(cil(0.004, 0.06, cromo(), 0, -0.115, 0, 6)); cabP.add(f); return f; });
  ctx.novoProduto = () => novoProduto();          // a bancada colaborativa usa a mesma carcaça
  const REP = new THREE.Vector3(12.62, 1.32, 2.02), PEGA = new THREE.Vector3(12.86, mesaY + 0.1, 2.42), tmp = new THREE.Vector3();
  function atualizar(E, dt, t) {
    const L = E.planta.linha, rk = E.planta.racks.find((r) => r.no === 25 && !r.erguido), kit = !!rk && rk.nivel > 0.001;
    if (L.ligada) { desl += 0.15 * dt; texEst.offset.x = (desl / 4.16 * 14) % 1; for (const r of rolos) r.rotation.y = desl / 0.043; }
    while (pool.length < L.produtos.length) pool.push(novoProduto());
    let alvo = null, saindo = null, apar = null, flashAgora = false, nPar = 0, parDe = null;
    pool.forEach((o, i) => {
      const p = L.produtos[i]; o.p.visible = !!p; if (!p) return; o.p.position.set(p.x, Y + 0.002, Z); o.cap.visible = p.ok === true; o.par.visible = p.ok === true && p.x < 11.95; o.par.count = p.x <= 11.35 ? 4 : 0; o.prod = p;
      o.tag.emissive.setHex(p.ok === true ? 0x19e06b : p.ok === false ? 0xff2a20 : 0x000000); o.tag.emissiveIntensity = p.ok == null ? 0 : 1.8;
      if (p.ok === null && p.x > 12.4 && p.x <= 13.1) alvo = p; if (p.ok === true && p.x > 12.2 && p.x <= 12.4) saindo = p; if (p.ok === true && p.x < 11.95 && p.x > 11.35) apar = p;
      if (antX[i] > 10.78 && p.x <= 10.78) { flashAgora = true; ultimoOk = p.ok; } antX[i] = p.x;
    });
    // KR 10: pega a tampa no trilho e coloca sobre a carcaça em movimento (o núcleo marca o produto ao passar por x = 12,4 m)
    let seg = false;
    if (alvo && kit) { const w = (13.1 - alvo.x) / 0.7, sobre = tmp.set(Math.max(12.36, Math.min(12.76, alvo.x)), 1.2, Z); seg = w >= 0.27;
      if (w < 0.2) moveKr(...REP.clone().lerp(PEGA.clone().setY(1.2), suave(w / 0.2)).toArray()); else if (w < 0.3) moveKr(PEGA.x, 1.2 - (1.2 - PEGA.y) * suave((w - 0.2) / 0.07), PEGA.z);
      else if (w < 0.4) moveKr(PEGA.x, PEGA.y + (1.2 - PEGA.y) * suave((w - 0.3) / 0.1), PEGA.z); else if (w < 0.75) { const k = suave((w - 0.4) / 0.35); moveKr(PEGA.x + (sobre.x - PEGA.x) * k, 1.2, PEGA.z + (Z - PEGA.z) * k); }
      else moveKr(sobre.x, 1.2 - (1.2 - 0.985) * suave((w - 0.75) / 0.25), Z);
    } else if (saindo) { const v = (12.4 - saindo.x) / 0.2, k = suave(v); moveKr(saindo.x + (REP.x - saindo.x) * k, 0.985 + (REP.y - 0.985) * Math.min(1, v * 3), Z + (REP.z - Z) * k); }
    else moveKr(REP.x, REP.y, REP.z);
    tScara.visible = seg; naCuba.visible = kit; noTrilho.visible = kit && !(alvo && (13.1 - alvo.x) / 0.7 >= 0.27 && (13.1 - alvo.x) / 0.7 < 0.6);
    // parafusadeira: acompanha o produto e desce o fuso girando
    if (apar) { const v = (11.95 - apar.x) / 0.6, d = v < 0.2 ? v / 0.2 : v > 0.8 ? (1 - v) / 0.2 : 1; paraf.position.x = apar.x; cabP.position.y = Y + 0.6 - 0.27 * suave(d); if (d >= 1) for (const f of fusos) f.rotation.y += dt * 45; nPar = v >= 0.5 ? 4 : 0; parDe = apar; }
    else { paraf.position.x += (11.9 - paraf.position.x) * Math.min(1, dt * 4); cabP.position.y += (Y + 0.6 - cabP.position.y) * Math.min(1, dt * 6); }
    if (parDe) for (const o of pool) if (o.prod === parDe) o.par.count = nPar;
    // câmera: dispara o anel de luz quando o produto está no centro e mostra o resultado
    tFlash = flashAgora ? 0 : tFlash + dt; const f = tFlash < 0.12 ? 1 : 0; mAnel.emissiveIntensity = 0.25 + 5 * f; flash.intensity = 6 * f;
    sinP3.v.emissiveIntensity = ultimoOk === true ? 2.2 : 0; sinP3.r.emissiveIntensity = ultimoOk === false ? 2.4 : 0;
    const on = L.ligada; for (const s of [sinE, sinO]) { s.v.emissiveIntensity = on ? 2 : 0; s.r.emissiveIntensity = on ? 0 : 1.6; }
    sinP1.v.emissiveIntensity = on && kit ? 2 : 0; sinP1.a.emissiveIntensity = !kit ? ((t % 1) < 0.5 ? 2.2 : 0.1) : rk.nivel < 0.2 ? 2 : 0; sinP1.r.emissiveIntensity = on ? 0 : 1.6;
  }
  function pintar(E) {
    const L = E.planta.linha, c = tela.g; c.fillStyle = '#0d1418'; c.fillRect(0, 0, 256, 160); c.fillStyle = '#2c8c86'; c.fillRect(0, 0, 256, 28); c.fillStyle = '#fff'; c.font = '700 15px Arial'; c.fillText('LINHA DE MONTAGEM', 10, 19);
    c.font = '600 13px Arial'; c.fillStyle = '#8fa0ab'; c.fillText('Produzidos', 12, 56); c.fillText('Sem tampa', 12, 100); c.fillText('Parada', 140, 100); c.fillStyle = '#4be08a'; c.font = '700 30px Arial'; c.fillText(String(L.montados), 12, 86);
    c.fillStyle = L.semKit ? '#ff5a4a' : '#e9edf0'; c.font = '700 22px Arial'; c.fillText(String(L.semKit), 12, 126); c.fillStyle = '#e9edf0'; c.fillText(`${L.tParada} s`, 140, 126); c.fillStyle = L.ligada ? '#19e06b' : '#ffb000'; c.fillRect(140, 44, 104, 30); c.fillStyle = '#0d1418'; c.font = '700 14px Arial'; c.fillText(L.ligada ? 'EM CICLO' : 'PARADA', 152, 64); tela.pronto();
    const pct = (v) => `${Math.round(v * 100)} %`, rl = E.planta.racks.find((r) => r.no === 25 && !r.erguido);
    lbl.set(`<b>LM1 · Linha de montagem</b>${rl ? 'kits ' + pct(rl.nivel) : 'sem rack'} · esteira ${L.ligada ? 'ligada' : 'parada'}${L.travado ? ' · rack travado' : ''} · ${L.montados} prontos`);
  }
  return { atualizar, pintar };
}

// ====================================================================================================== injetora + robô de extração
export function criarInjetora(ctx) {
  const g = new THREE.Group(); ctx.cena.add(g); const fx = new THREE.Group(); g.add(fx); const ZC = 12.85, PF = 9.35, PT = 10.8, FECH = 9.88, ABER = 10.33;
  // base (tanque de óleo, portas de serviço, pés) e unidade hidráulica
  fx.add(caixaR(4.1, 0.68, 1.46, maqV(), 8.95, 0.42, ZC, 0.025)); fx.add(caixa(4.12, 0.08, 1.48, aco(), 8.95, 0.04, ZC)); pes(fx, [[7.1, 12.2], [7.1, 13.5], [8.95, 12.2], [8.95, 13.5], [10.8, 12.2], [10.8, 13.5]], 0.02);
  for (const x of [7.5, 8.4, 9.3, 10.2]) for (const z of [ZC - 0.732, ZC + 0.732]) { fx.add(caixaR(0.72, 0.46, 0.006, pintado(0x257a75, 0.45), x, 0.42, z, 0.003)); fx.add(caixaR(0.03, 0.1, 0.014, plastico(COR.preto), x + 0.3, 0.42, z + Math.sign(z - ZC) * 0.008, 0.004)); }
  for (let i = 0; i < 7; i++) fx.add(caixa(0.4, 0.012, 0.004, plastico(0x16181a), 7.5, 0.3 + i * 0.035, ZC - 0.737));
  fx.add(cilZ(0.035, 0.012, vidro(0xffd27a, 0.7), 8.4, 0.5, ZC - 0.738, 16)); fx.add(cilZ(0.042, 0.008, cromo(), 8.4, 0.5, ZC - 0.735, 16));
  // unidade de fechamento: placa fixa, placa traseira, 4 colunas cromadas, molde e cilindro de fechamento
  const mPlaca = mat(0x4f575d, { metalness: 0.6, roughness: 0.42 }), mMolde = metal(0x9da4a9, 0.28);
  fx.add(caixaR(0.14, 0.98, 1.02, mPlaca, PF, 1.3, ZC, 0.012)); fx.add(caixaR(0.14, 0.98, 1.02, mPlaca, PT, 1.3, ZC, 0.012)); fx.add(caixaR(0.2, 0.08, 1.02, mPlaca, PF, 0.8, ZC, 0.01)); fx.add(caixaR(0.2, 0.08, 1.02, mPlaca, PT, 0.8, ZC, 0.01));
  const porcas = []; for (const y of [0.97, 1.63]) for (const dz of [-0.4, 0.4]) { fx.add(cilX(0.034, PT - PF + 0.3, cromo(), (PF + PT) / 2, y, ZC + dz, 20)); porcas.push([PF - 0.1, y, ZC + dz], [PT + 0.1, y, ZC + dz]); } fx.add(parafusos(porcas, 0.055, aco(), 'x', 0.06));
  for (const dz of [-0.3, 0.3]) fx.add(caixa(PT - PF, 0.03, 0.06, cromo(), (PF + PT) / 2, 0.775, ZC + dz));                                                   // guias da placa móvel
  fx.add(caixaR(0.2, 0.52, 0.52, mMolde, PF + 0.17, 1.3, ZC, 0.006)); fx.add(caixaR(0.03, 0.56, 0.56, mPlaca, PF + 0.085, 1.3, ZC, 0.004)); for (const y of [1.12, 1.48]) for (const dz of [-0.2, 0.2]) fx.add(cilX(0.014, 0.09, cromo(), PF + 0.31, y, ZC + dz, 10));
  for (const [y, cor] of [[1.42, 0x1e5fd0], [1.2, 0xc8201c]]) { fx.add(cilZ(0.012, 0.03, metal(COR.cobre, 0.3), PF + 0.17, y, ZC + 0.272, 8)); fx.add(tubo([[PF + 0.17, y, ZC + 0.29], [PF + 0.2, y - 0.2, ZC + 0.42], [PF + 0.22, 0.86, ZC + 0.62], [PF + 0.3, 0.8, ZC + 0.76], [PF + 0.4, 0.3, ZC + 0.95], [9.8 + (cor === 0x1e5fd0 ? -0.1 : 0.1), 0.42, 14.02]], 0.011, plastico(cor, 0.5), true, 40)); }
  fx.add(cilX(0.17, 0.2, pintado(0x257a75, 0.45), PT + 0.14, 1.3, ZC, 26)); fx.add(cilX(0.12, 0.05, aco(), PT + 0.25, 1.3, ZC, 20));
  // proteções: portas de correr com visor dos dois lados, teto aberto para o robô, chave de segurança
  const mQ = maq(), vis = vidro(0x9fc4d8, 0.26);
  for (const s of [-1, 1]) { const z = ZC + s * 0.775;
    for (const x of [PF - 0.14, PT + 0.2]) fx.add(caixaR(0.06, 1.14, 0.05, mQ, x, 1.35, z, 0.008)); for (const y of [0.81, 1.9]) fx.add(caixaR(PT - PF + 0.4, 0.06, 0.05, mQ, (PF + PT) / 2 + 0.03, y, z, 0.008));
    fx.add(caixaR(0.84, 1.0, 0.03, mQ, 10.52, 1.35, z + s * 0.02, 0.01)); const v1 = caixa(0.62, 0.62, 0.012, vis, 10.52, 1.42, z + s * 0.03); v1.castShadow = false; v1.renderOrder = 2; fx.add(v1);
    const v2 = caixa(0.76, 1.0, 0.012, vis, 9.7, 1.35, z); v2.castShadow = false; v2.renderOrder = 2; fx.add(v2); fx.add(caixaR(0.03, 0.2, 0.03, plastico(COR.preto), 10.14, 1.35, z + s * 0.045, 0.008));
    fx.add(caixaR(0.05, 0.1, 0.04, pintado(COR.amarelo, 0.5), 10.98, 1.84, z + s * 0.03, 0.006)); const e = placa('MOLDE EM MOVIMENTO', 0.34, 0.07, '#17191b', '#f0c400', { icone: 'aviso' }); e.position.set(10.52, 1.0, z + s * 0.037); e.rotation.y = s < 0 ? Math.PI : 0; fx.add(e);
    const n = placa('INJETORA 01 · 180 t', 1.3, 0.16, '#fff', '#2c8c86'); n.position.set(8.2, 0.62, ZC + s * 0.736); n.rotation.y = s < 0 ? Math.PI : 0; fx.add(n); }
  // unidade de injeção: bico, cilindro com resistências, funil com carregador a vácuo, acionamento da rosca sobre guias
  const cano = metal(0x7c8489, 0.3); fx.add(cilX(0.075, 1.06, cano, 8.68, 1.3, ZC, 22)); { const b = cone(0.03, 0.075, 0.1, cano, 9.26, 1.3, ZC, 18); b.rotation.z = -Math.PI / 2; fx.add(b); }
  for (let i = 0; i < 5; i++) { fx.add(cilX(0.09, 0.13, mat(0x8a6a3a, { metalness: 0.75, roughness: 0.35 }), 8.3 + i * 0.18, 1.3, ZC, 22)); fx.add(caixaR(0.03, 0.03, 0.03, plastico(COR.preto), 8.3 + i * 0.18, 1.39, ZC + 0.03, 0.004)); }
  fx.add(tubo([[8.3, 1.4, ZC + 0.03], [8.66, 1.44, ZC + 0.06], [9.02, 1.4, ZC + 0.03]], 0.008, plastico(0x101214, 0.6))); fx.add(caixaR(0.34, 0.3, 0.3, mPlaca, 8.05, 1.3, ZC, 0.02));
  { const fu = torno([[0.05, 0], [0.26, 0.38], [0.26, 0.48], [0.24, 0.48], [0.24, 0.39], [0.04, 0.01]], metal(0xcdd2d6, 0.3), 26); fu.position.set(8.05, 1.45, ZC); fx.add(fu); fx.add(cil(0.27, 0.015, metal(0xcdd2d6, 0.3), 8.05, 1.94, ZC, 26));
    fx.add(cil(0.09, 0.2, vidro(0xd6e6ee, 0.35), 8.05, 2.05, ZC, 20)); fx.add(cil(0.1, 0.1, pintado(0x2a5d9a, 0.4), 8.05, 2.2, ZC, 20)); fx.add(cone(0.06, 0.1, 0.05, pintado(0x2a5d9a, 0.4), 8.05, 2.275, ZC, 20)); }
  fx.add(caixaR(0.78, 0.56, 0.62, mQ, 7.5, 1.12, ZC, 0.03)); fx.add(caixaR(0.8, 0.06, 0.64, maqV(), 7.5, 1.42, ZC, 0.02)); fx.add(cilX(0.13, 0.3, pintado(0x2a2d30, 0.4), 6.98, 1.14, ZC, 22)); for (const dz of [-0.24, 0.24]) fx.add(cilX(0.022, 2.1, cromo(), 8.1, 0.84, ZC + dz, 12));
  fx.add(caixaR(0.36, 0.34, 0.012, vis, 9.05, 1.34, ZC - 0.2, 0.004)); fx.add(caixaR(0.4, 0.04, 0.42, mQ, 9.05, 1.53, ZC, 0.01));
  // periféricos ligados à máquina: secador de granulado com mangueira até o carregador e termorregulador do molde
  { const sx = 7.35, sz = 14.35; fx.add(caixaR(0.6, 0.5, 0.6, pintado(0x2a5d9a, 0.45), sx, 0.31, sz, 0.02)); pes(fx, [[sx - 0.25, sz - 0.25], [sx + 0.25, sz - 0.25], [sx - 0.25, sz + 0.25], [sx + 0.25, sz + 0.25]], 0.04); const h = torno([[0.03, 0], [0.24, 0.3], [0.24, 0.95], [0.2, 1.02], [0, 1.02]], metal(0xcdd2d6, 0.32), 26); h.position.set(sx, 0.58, sz); fx.add(h);
    fx.add(caixaR(0.22, 0.3, 0.1, mQ, sx, 0.95, sz - 0.28, 0.01)); const e = placa('SECADOR · PP', 0.3, 0.06, '#fff', '#2a5d9a'); e.position.set(sx, 0.4, sz - 0.302); e.rotation.y = Math.PI; fx.add(e);
    fx.add(tubo([[sx, 1.6, sz], [sx + 0.1, 2.3, sz - 0.3], [7.8, 2.75, 13.4], [8.05, 2.55, ZC + 0.05], [8.05, 2.3, ZC]], 0.028, plastico(0xd9dde0, 0.4), true, 48));
    const tx = 9.8, tz = 14.25; fx.add(caixaR(0.5, 0.7, 0.42, pintado(0xe0a000, 0.45), tx, 0.43, tz, 0.02)); for (const dx of [-0.2, 0.2]) for (const dz of [-0.16, 0.16]) fx.add(cil(0.03, 0.06, plastico(COR.preto), tx + dx, 0.04, tz + dz, 12)); fx.add(caixaR(0.2, 0.14, 0.01, plastico(0x1b1d1f, 0.3), tx, 0.62, tz - 0.212, 0.004)); const e2 = placa('TERMORREGULADOR', 0.36, 0.05, '#17191b', '#e0a000'); e2.position.set(tx, 0.3, tz - 0.212); e2.rotation.y = Math.PI; fx.add(e2); }
  // esteira de saída com taliscas: recebe a peça do robô a 0,66 m e descarrega a 1,2 m sobre o contentor
  const E0 = new THREE.Vector3(11.08, 0.66, 12.8), E1 = new THREE.Vector3(11.88, 1.2, 12.8), compE = E0.distanceTo(E1), angE = Math.atan2(E1.y - E0.y, E1.x - E0.x);
  const texTal = textura(64, 64, (c) => { c.fillStyle = '#2b2f33'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#4b5258'; c.fillRect(0, 0, 8, 64); }, [8, 1]);
  { const ge = new THREE.Group(); ge.position.copy(E0).lerp(E1, 0.5); ge.rotation.z = angE; fx.add(ge);
    ge.add(caixaR(compE + 0.1, 0.07, 0.44, alu(), 0, -0.045, 0, 0.006)); for (const s of [-1, 1]) ge.add(caixa(compE + 0.1, 0.12, 0.012, metal(0xcdd2d6, 0.35), 0, 0.03, s * 0.205)); for (const xx of [-compE / 2, compE / 2]) ge.add(cilZ(0.035, 0.4, aco(), xx, -0.04, 0, 16));
    ge.add(cilZ(0.06, 0.16, pintado(0x2a5d9a, 0.4), compE / 2 - 0.05, -0.04, 0.3, 18)); ge.add(caixaR(0.3, 0.3, 0.012, metal(0xcdd2d6, 0.35), compE / 2 + 0.2, -0.1, 0, 0.004)).children.at(-1).rotation.z = -1.0;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(compE, 0.38), new THREE.MeshStandardMaterial({ map: texTal, roughness: 0.9 })); b.rotation.x = -Math.PI / 2; b.position.y = -0.008; b.receiveShadow = true; b.userData.vivo = true; ge.add(b);
    for (const [x, h] of [[11.2, 0.66], [11.78, 1.04]]) for (const dz of [-0.2, 0.2]) { fx.add(caixaR(0.045, h, 0.045, alu(), x, h / 2, 12.8 + dz, 0.005, 1)); pes(fx, [[x, 12.8 + dz]], 0.004); } fx.add(caixa(0.03, 0.03, 0.4, alu(), 11.2, 0.3, 12.8)); fx.add(caixa(0.03, 0.03, 0.4, alu(), 11.78, 0.3, 12.8)); }
  // suportes do robô de extração sobre as placas e painel de comando pendente do lado do corredor
  for (const x of [PF, PT]) { fx.add(caixaR(0.16, 0.42, 0.2, mPlaca, x, 1.99, ZC - 0.4, 0.01)); fx.add(caixa(0.22, 0.02, 0.26, aco(), x, 1.79, ZC - 0.4)); }
  fx.add(tubo([[9.0, 1.93, ZC - 0.78], [9.0, 2.0, ZC - 0.95], [9.0, 1.75, ZC - 1.0]], 0.022, mQ, true, 20)); fx.add(caixaR(0.5, 0.56, 0.1, mQ, 9.0, 1.45, ZC - 1.0, 0.02)); for (const [dx, c] of [[-0.16, 0x1d8a45], [-0.05, 0xb8201c], [0.06, 0xe0a000]]) fx.add(cilZ(0.016, 0.02, plastico(c, 0.4), 9.0 + dx, 1.25, ZC - 1.055, 14));
  fx.add(cilZ(0.03, 0.006, pintado(COR.amarelo, 0.5), 9.18, 1.25, ZC - 1.052, 18)); fx.add(cilZ(0.02, 0.03, pintado(COR.vermelho, 0.3), 9.18, 1.25, ZC - 1.066, 18));
  const tela = telaViva(0.4, 0.26, 400, 260); tela.malha.position.set(9.0, 1.52, ZC - 1.052); tela.malha.rotation.y = Math.PI; g.add(tela.malha);
  const sin = torreSinal(g, 10.98, 1.93, ZC - 0.6, ['r', 'a', 'v']);
  fundir(fx);
  // partes móveis: placa móvel com a metade do molde, haste do cilindro, robô de extração e peças
  const pm = new THREE.Group(); g.add(pm); const pmf = new THREE.Group(); pm.add(pmf); pmf.add(caixaR(0.14, 0.94, 0.98, mPlaca, 0, 1.3, ZC, 0.012)); pmf.add(caixaR(0.2, 0.52, 0.52, mMolde, -0.17, 1.3, ZC, 0.006)); pmf.add(caixaR(0.03, 0.56, 0.56, mPlaca, -0.085, 1.3, ZC, 0.004)); pmf.add(cilX(0.07, 0.006, mat(0x2c3136, { metalness: 0.7, roughness: 0.3 }), -0.272, 1.3, ZC, 22));
  for (const dz of [-0.3, 0.3]) pmf.add(caixaR(0.2, 0.07, 0.1, mPlaca, 0, 0.82, ZC + dz, 0.008)); for (const [y, cor] of [[1.42, 0x1e5fd0], [1.2, 0xc8201c]]) pmf.add(tubo([[-0.17, y, ZC + 0.27], [-0.1, y - 0.1, ZC + 0.4], [0.02, y - 0.25, ZC + 0.46], [0.03, 0.9, ZC + 0.44]], 0.011, plastico(cor, 0.5))); fundir(pmf);
  const haste = cilX(0.065, 1, cromo(), 0, 1.3, ZC, 20); haste.userData.vivo = true; g.add(haste);
  const mVerm = plastico(0xd8362c, 0.42), noMolde = tampa(mVerm); noMolde.rotation.z = Math.PI / 2; noMolde.position.set(-0.288, 1.3, ZC); pm.add(noMolde);
  const RX = 9.3, RY = 2.2, RZ = ZC - 0.4, robo = criarCartesiano({ comp: 2.2 }); robo.grupo.position.set(RX, RY, RZ); g.add(robo.grupo); const naMao = tampa(mVerm); naMao.position.y = -0.015; robo.mao.add(naMao);
  const pecas = [], lbl = ctx.rotulo(9.0, 2.95, ZC); let desl = 0;
  const pos = (wx, wz, cupY, giro) => robo.mover(wx - RX, wz - RZ - 0.16, RY - cupY + 0.082 * Math.min(1, Math.abs(giro)), giro);        // giro = -1: ventosas viradas para a placa móvel (+x)
  function atualizar(E, dt, t) {
    const I = E.planta.inj, mo = I.molde, ab = mo >= 0.84 ? faixa(mo, 0.84, 0.9) : mo < 0.08 ? 1 : 1 - faixa(mo, 0.08, 0.14); pm.position.x = FECH + (ABER - FECH) * suave(ab); haste.position.x = (PT + pm.position.x) / 2; haste.scale.y = Math.max(0.05, PT - pm.position.x - 0.1);
    const naGarra = I.pecas.find((s) => s < 0); noMolde.visible = mo > 0.84 && naGarra == null; naMao.visible = naGarra != null;
    const xM = ABER - 0.288 - 0.03 - 0.082, yAlto = 1.95;                    // x do braço com a ventosa encostada na peça (molde aberto)
    if (naGarra != null) { const u = (naGarra + 1.5) / 1.5;
      if (u < 0.1) pos(xM - 0.12 * suave(u / 0.1), ZC, 1.3, -1); else if (u < 0.3) pos(xM - 0.12, ZC, 1.3 + (yAlto - 1.3) * suave((u - 0.1) / 0.2), -1);
      else if (u < 0.75) { const k = suave((u - 0.3) / 0.45); pos(xM - 0.12 + (E0.x + 0.06 - xM + 0.12) * k, ZC + (E0.z - ZC) * k, yAlto, -1 + Math.min(1, k * 1.6)); }
      else pos(E0.x + 0.06, E0.z, yAlto - (yAlto - (E0.y + 0.1)) * suave((u - 0.75) / 0.25), 0);
    } else if (mo >= 0.9) { const k = faixa(mo, 0.9, 0.96), a = faixa(mo, 0.96, 1); pos(xM - 0.12 + 0.12 * suave(a), ZC, yAlto - (yAlto - 1.3) * suave(k), -1); }
    else if (mo > 0.12 && mo < 0.34 && I.habilitada) { const k = suave(faixa(mo, 0.125, 0.32)); pos(E0.x + 0.06 + (xM - 0.12 - E0.x - 0.06) * k, E0.z + (ZC - E0.z) * k, E0.y + 0.1 + (yAlto - E0.y - 0.1) * Math.min(1, k * 3), -Math.max(0, k * 1.6 - 0.6)); }
    else pos(xM - 0.12, ZC, yAlto, -1);
    const naEst = I.pecas.filter((s) => s >= 0); while (pecas.length < naEst.length) { const m = tampa(mVerm); g.add(m); pecas.push(m); }
    if (naEst.length || I.habilitada) { desl += dt * 0.5; texTal.offset.x = -(desl / compE * 8) % 1; }
    pecas.forEach((m, i) => { const s = naEst[i]; m.visible = s != null; if (s == null) return; const k = Math.min(1, s / 0.88); m.position.copy(E0).lerp(E1, k); m.position.y += 0.03; m.rotation.set(0, 0, angE); if (s > 0.88) { const q = (s - 0.88) / 0.12; m.position.x = E1.x + 0.3 * q; m.position.y = E1.y + 0.03 - 0.55 * q * q; m.rotation.z = angE - q * 2.4; } });
    const falta = !E.planta.racks.some((r) => r.no === 27 && !r.erguido); sin.v.emissiveIntensity = I.habilitada ? 2 : 0; sin.a.emissiveIntensity = I.habilitada ? 0 : 1.6; sin.r.emissiveIntensity = falta && I.habilitada ? ((t % 0.8) < 0.4 ? 2.4 : 0.1) : 0;
  }
  function pintar(E) {
    const I = E.planta.inj, mo = I.molde, c = tela.g, fase = !I.habilitada ? 'PARADA (sem habilitação)' : mo < 0.08 ? 'Extração pelo robô' : mo < 0.14 ? 'Fechando o molde' : mo < 0.3 ? 'Injeção' : mo < 0.42 ? 'Recalque' : mo < 0.84 ? 'Resfriamento / dosagem' : mo < 0.9 ? 'Abrindo o molde' : 'Extração pelo robô';
    c.fillStyle = '#0d1418'; c.fillRect(0, 0, 400, 260); c.fillStyle = '#2c8c86'; c.fillRect(0, 0, 400, 36); c.fillStyle = '#fff'; c.font = '700 19px Arial'; c.fillText('INJETORA 01 · TAMPA PP', 12, 25);
    c.fillStyle = I.habilitada ? '#4be08a' : '#ffb000'; c.font = '700 20px Arial'; c.fillText(fase, 12, 68); c.fillStyle = '#1c2a33'; c.fillRect(12, 80, 376, 16); c.fillStyle = '#39b6e8'; c.fillRect(12, 80, 376 * mo, 16);
    c.font = '600 15px Arial'; [['Ciclo', '12,0 s'], ['Peças', String(I.produzidas)], ['No chão', String(I.noChao)]].forEach(([k, v], i) => { c.fillStyle = '#8fa0ab'; c.fillText(k, 12 + i * 130, 124); c.fillStyle = k === 'No chão' && I.noChao ? '#ff5a4a' : '#e9edf0'; c.font = '700 24px Arial'; c.fillText(v, 12 + i * 130, 152); c.font = '600 15px Arial'; });
    c.fillStyle = '#8fa0ab'; c.fillText('Zonas do cilindro (°C)', 12, 184); [205, 215, 225, 230, 228].forEach((v, i) => { const on = I.habilitada; c.fillStyle = '#1c2a33'; c.fillRect(12 + i * 76, 194, 68, 50); c.fillStyle = on ? '#ff9a3a' : '#6f8290'; c.font = '700 20px Arial'; c.fillText(String(on ? v + ((i * 7 + I.produzidas) % 3) - 1 : 40 + i), 24 + i * 76, 226); c.font = '600 15px Arial'; }); tela.pronto();
    const ri = E.planta.racks.find((r) => r.no === 27 && !r.erguido); lbl.set(`<b>INJ1 · Injetora</b>${ri ? 'contentor ' + Math.round(ri.nivel * 100) + ' %' : 'sem contentor'} · ${I.habilitada ? 'em ciclo' : 'parada'} · ${I.produzidas} peças`);
  }
  return { atualizar, pintar };
}

// ====================================================================================================== célula robotizada
export function criarCelula(ctx) {
  const g = new THREE.Group(); ctx.cena.add(g); const fx = new THREE.Group(); g.add(fx);
  // gradil de 2,1 m: postes chumbados, quadros com tela soldada, rodapé; porta de manutenção com chave de segurança
  const tTela = texTela('#1f2326', 11), mPoste = pintado(COR.amarelo, 0.45), mQuadro = plastico(0x202326, 0.5), chumb = [];
  function gradil(x0, z0, x1, z1, porta) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 1.2)), ang = Math.atan2(z1 - z0, x1 - x0);
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; fx.add(caixaR(0.06, 2.1, 0.06, mPoste, x, 1.05, z, 0.006, 1)); fx.add(caixa(0.18, 0.012, 0.18, aco(), x, 0.006, z)); fx.add(caixa(0.064, 0.006, 0.064, plastico(COR.preto), x, 2.103, z)); for (const [a, b] of [[0.06, 0.06], [-0.06, -0.06], [0.06, -0.06], [-0.06, 0.06]]) chumb.push([x + a, 0.016, z + b]); }
    const t = tTela.clone(); t.repeat.set(len / 0.06, 1.8 / 0.06); t.needsUpdate = true;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.8), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, roughness: 0.6, metalness: 0.4, color: 0x9aa1a6 })); p.position.set((x0 + x1) / 2, 1.1, (z0 + z1) / 2); p.rotation.y = -ang; p.renderOrder = 2; g.add(p);
    for (const y of [0.2, 2.0]) { const b = caixa(len, 0.035, 0.035, mQuadro, (x0 + x1) / 2, y, (z0 + z1) / 2); b.rotation.y = -ang; fx.add(b); }
    if (porta) { const xm = (x0 + x1) / 2, zm = (z0 + z1) / 2; fx.add(caixaR(0.05, 0.14, 0.05, mPoste, xm - 0.06, 1.05, zm + 0.02, 0.006)); fx.add(caixaR(0.04, 0.18, 0.03, plastico(COR.preto), xm - 0.07, 1.0, zm - 0.2, 0.008)); const e = placa('ACESSO SÓ COM A CÉLULA PARADA', 0.5, 0.09, '#17191b', '#f0c400', { icone: 'aviso' }); e.rotation.y = -Math.PI / 2; e.position.set(xm - 0.04, 1.5, zm); fx.add(e); }
  }
  gradil(14.8, 0.6, 18.4, 0.6); gradil(14.8, 0.6, 14.8, 1.8); gradil(14.8, 1.8, 14.8, 3.0, true); gradil(14.8, 3.0, 14.8, 5.4); gradil(18.4, 0.6, 18.4, 5.4); gradil(14.8, 5.4, 15.6, 5.4); gradil(17.2, 5.4, 18.4, 5.4);
  fx.add(parafusos(chumb, 0.008, metal(0x9aa1a6, 0.35), 'y', 0.008));
  // cortina de luz de segurança na abertura (emissor e receptor), lâmpada de muting e caixa de rearme
  const feixes = [], mFeixe = new THREE.MeshBasicMaterial({ color: 0xff2a20, transparent: true, opacity: 0.5 });
  for (const x of [15.66, 17.14]) { fx.add(caixaR(0.05, 1.5, 0.05, mPoste, x, 0.95, 5.47, 0.006, 1)); fx.add(caixa(0.02, 1.3, 0.012, mat(0x7a1512, { roughness: 0.2 }), x + (x < 16 ? 0.03 : -0.03), 0.95, 5.47)); fx.add(caixa(0.07, 0.02, 0.07, aco(), x, 0.19, 5.47)); fx.add(tubo([[x, 0.2, 5.5], [x, 0.05, 5.52], [x + (x < 16 ? -0.06 : 0.06), 0.03, 5.43]], 0.008, plastico(0x101214, 0.6))); }
  for (let i = 0; i < 12; i++) { const f = caixa(1.44, 0.006, 0.006, mFeixe, 16.4, 0.32 + i * 0.11, 5.47); f.castShadow = false; g.add(f); feixes.push(f); }
  const mMuting = luz(0x8d9296, 0xffffff); g.add(cil(0.05, 0.09, mMuting, 15.6, 2.2, 5.4, 16)); fx.add(cil(0.055, 0.02, plastico(COR.preto), 15.6, 2.15, 5.4, 16));
  const luzMuting = new THREE.PointLight(0xffffff, 0, 4, 2); luzMuting.position.set(15.6, 2.25, 5.5); g.add(luzMuting);
  { const e = placa('CÉLULA 01 · MUTING', 0.9, 0.16, '#17191b', '#f0c400'); e.position.set(17.8, 1.75, 5.44); fx.add(e); }
  // gabinete do controlador do robô (fora do gradil) com o terminal de programação no suporte e canaleta de piso até o pedestal
  { const cxg = 15.4, czg = 0.3; fx.add(caixaR(0.8, 1.15, 0.48, maq(), cxg, 0.64, czg, 0.02)); fx.add(caixa(0.82, 0.06, 0.5, aco(), cxg, 0.03, czg)); fx.add(caixaR(0.74, 1.05, 0.012, pintado(0xd2d6d8, 0.4), cxg, 0.64, czg + 0.243, 0.006)); fx.add(cil(0.035, 0.03, plastico(COR.preto), cxg + 0.28, 0.9, czg + 0.26, 16)).children.at(-1).rotation.x = Math.PI / 2;
    for (let i = 0; i < 6; i++) fx.add(caixa(0.3, 0.012, 0.004, plastico(0x16181a), cxg - 0.15, 0.25 + i * 0.03, czg + 0.25)); const e = placa('CONTROLADOR R-01 · GP25', 0.4, 0.06, '#fff', '#0f5fb4'); e.position.set(cxg - 0.1, 1.08, czg + 0.2502); fx.add(e);
    fx.add(caixaR(0.26, 0.18, 0.05, plastico(0x2a2d30, 0.5), cxg + 0.6, 1.1, 0.555, 0.02)); fx.add(caixaR(0.17, 0.11, 0.006, mat(0x0b2a3a, { emissive: 0x2a9fd0, emissiveIntensity: 0.5, roughness: 0.2 }), cxg + 0.6, 1.11, 0.528, 0.003)); fx.add(cil(0.018, 0.02, pintado(COR.vermelho, 0.3), cxg + 0.7, 1.17, 0.522, 14)).children.at(-1).rotation.x = Math.PI / 2;
    fx.add(tubo([[cxg + 0.6, 1.01, 0.555], [cxg + 0.56, 0.7, 0.5], [cxg + 0.48, 0.45, 0.4], [cxg + 0.41, 0.4, 0.3]], 0.01, plastico(0x101214, 0.6), true, 24));
    fx.add(caixaR(0.12, 0.035, 2.34, pintado(0x8f979c, 0.5), 15.9, 0.018, 1.69, 0.006)); fx.add(caixaR(0.3, 0.035, 0.12, pintado(0x8f979c, 0.5), 16.0, 0.018, 2.8, 0.006)); fx.add(caixaR(0.5, 0.035, 0.12, pintado(0x8f979c, 0.5), 15.65, 0.018, 0.56, 0.006)); }
  // centro de usinagem vertical: carenagem, porta automática com visor, mesa com morsa, cabeçote, painel, esteira de cavacos
  const VX = 17.62, VY = 0.975, VZ = 2.45, MX = 17.82, M0 = 1.2, M1 = 3.5, branco = pintado(0xe9ebec, 0.38), mInt = mat(0x2f3438, { metalness: 0.5, roughness: 0.6 });
  fx.add(caixaR(0.95, 0.78, 2.3, branco, MX, 0.41, 2.35, 0.02)); fx.add(caixa(0.97, 0.06, 2.32, aco(), MX, 0.03, 2.35)); fx.add(caixaR(0.95, 0.36, 2.3, branco, MX, 2.02, 2.35, 0.02)); fx.add(caixaR(0.96, 0.1, 2.31, maqV(), MX, 1.9, 2.35, 0.01));
  fx.add(caixa(0.03, 1.1, 2.3, branco, MX + 0.46, 1.3, 2.35)); for (const z of [M0 + 0.015, M1 - 0.015]) fx.add(caixa(0.95, 1.1, 0.03, branco, MX, 1.3, z)); fx.add(caixa(0.03, 1.1, 0.75, branco, MX - 0.46, 1.3, M0 + 0.375)); fx.add(caixa(0.03, 1.1, 0.55, branco, MX - 0.46, 1.3, M1 - 0.275));
  fx.add(caixa(0.86, 0.02, 2.2, mInt, MX, 0.81, 2.35)); fx.add(caixa(0.02, 1.0, 2.2, mInt, MX + 0.43, 1.3, 2.35)); fx.add(caixaR(0.5, 0.07, 0.9, metal(0x8a9196, 0.35), MX - 0.1, 0.87, VZ, 0.006)); for (const dz of [-0.3, 0, 0.3]) fx.add(caixa(0.5, 0.004, 0.02, mat(0x1a1c1e), MX - 0.1, 0.906, VZ + dz));
  fx.add(caixaR(0.2, 0.05, 0.3, metal(0x6f777d, 0.35), VX, 0.93, VZ, 0.006));
  fx.add(caixaR(0.3, 0.5, 0.36, branco, MX + 0.22, 1.6, VZ, 0.02)); fx.add(caixa(0.06, 0.5, 0.06, metal(0xaab1b5, 0.3), MX + 0.34, 1.6, VZ - 0.28));
  fx.add(caixaR(0.3, 0.28, 0.5, pintado(0x2a5d9a, 0.45), MX, 0.2, 0.92, 0.02)); for (const dx of [-0.12, 0.12]) for (const dz of [-0.2, 0.2]) fx.add(cil(0.03, 0.06, plastico(COR.preto), MX + dx, 0.03, 0.92 + dz, 12)); { const r = caixa(0.26, 0.04, 0.55, aco(), MX, 0.52, 1.08); r.rotation.x = 0.65; fx.add(r); }
  { const e = placa('CENTRO DE USINAGEM 01', 1.5, 0.14, '#fff', '#2c8c86'); e.rotation.y = -Math.PI / 2; e.position.set(MX - 0.481, 2.05, 2.35); fx.add(e); const w = placa('CAVACOS', 0.2, 0.05, '#fff', '#2a5d9a'); w.rotation.y = -Math.PI / 2; w.position.set(MX - 0.152, 0.2, 0.92); fx.add(w); }
  fx.add(caixaR(0.07, 0.56, 0.42, branco, MX - 0.5, 1.42, 3.2, 0.015)); for (const [dz, c] of [[-0.12, 0x1d8a45], [-0.04, 0xb8201c]]) fx.add(cilX(0.016, 0.02, plastico(c, 0.4), MX - 0.54, 1.23, 3.2 + dz, 14)); fx.add(cilX(0.02, 0.03, pintado(COR.vermelho, 0.3), MX - 0.545, 1.23, 3.32, 14)); fx.add(cilX(0.03, 0.006, pintado(COR.amarelo, 0.5), MX - 0.538, 1.23, 3.32, 16));
  fx.add(caixaR(0.5, 0.34, 0.7, branco, MX + 0.18, 2.36, 1.75, 0.03)); { const e = placa('ATC · 20 FERRAMENTAS', 0.5, 0.06, '#fff', '#2c8c86'); e.rotation.y = -Math.PI / 2; e.position.set(MX - 0.072, 2.36, 1.75); fx.add(e); }
  for (let i = 0; i < 9; i++) for (const sz of [-1, 1]) fx.add(caixa(0.46, 0.05 - (i % 2) * 0.012, 0.03, mat(0x1c1e20, { roughness: 0.7 }), MX - 0.1, 0.875, VZ + sz * (0.47 + i * 0.032)));                    // sanfonas das guias
  fx.add(caixaR(0.5, 0.36, 0.34, pintado(0x8f979c, 0.5), MX, 0.2, 3.72, 0.02)); fx.add(cil(0.05, 0.16, pintado(0x2a5d9a, 0.4), MX + 0.12, 0.46, 3.72, 16)); fx.add(tubo([[MX + 0.12, 0.54, 3.72], [MX + 0.12, 0.66, 3.62], [MX + 0.12, 0.7, 3.5]], 0.014, plastico(0x101214, 0.6)));
  fx.add(cil(0.02, 0.012, vidro(0xbfe6ff, 0.6), MX - 0.2, 0.3, 3.892, 12)).children.at(-1).rotation.x = Math.PI / 2; { const e = placa('FLUIDO DE CORTE', 0.3, 0.05, '#fff', '#2a5d9a'); e.position.set(MX, 0.14, 3.892); fx.add(e); }
  { const tk = textura(128, 64, (c) => { c.fillStyle = '#d9dcde'; c.fillRect(0, 0, 128, 64); for (let i = 0; i < 9; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 7 === 0 ? '#2f9e5b' : i === 8 ? '#c8201c' : '#4a5158'; c.fillRect(5 + i * 13.5, 5 + j * 14.5, 10, 10); } }); const k = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.09), new THREE.MeshStandardMaterial({ map: tk, roughness: 0.6 })); k.rotation.y = -Math.PI / 2; k.position.set(MX - 0.536, 1.36, 3.2); fx.add(k); }
  fx.add(caixa(0.02, 0.03, 2.0, metal(0xb4bbc0, 0.4), MX - 0.44, 1.86, 2.9)); fx.add(caixa(0.02, 0.03, 2.0, metal(0xb4bbc0, 0.4), MX - 0.44, 0.78, 2.9));
  const tela = telaViva(0.3, 0.2, 300, 200); tela.malha.rotation.y = -Math.PI / 2; tela.malha.position.set(MX - 0.537, 1.52, 3.2); g.add(tela.malha);
  const sin = torreSinal(g, MX - 0.2, 2.2, 3.3, ['r', 'a', 'v']);
  fundir(fx);
  // partes móveis da máquina: porta, morsa, cabeçote com fuso e luz interna
  const porta = new THREE.Group(); porta.position.set(MX - 0.43, 1.3, VZ); g.add(porta); porta.add(caixaR(0.025, 1.08, 1.02, branco, 0, 0, 0, 0.008)); for (const y of [-0.24, 0.44]) porta.add(caixa(0.032, 0.03, 0.72, metal(0x6f777d, 0.4), 0, y, 0)); for (const z of [-0.345, 0.345]) porta.add(caixa(0.032, 0.68, 0.03, metal(0x6f777d, 0.4), 0, 0.1, z)); { const v = caixa(0.03, 0.6, 0.66, vidro(0x9fc4d8, 0.3), 0, 0.1, 0); v.castShadow = false; v.renderOrder = 2; porta.add(v); } 
  const mord = [-1, 1].map((s) => { const m = caixaR(0.16, 0.07, 0.06, metal(0x4f575d, 0.35), VX, 0.99, VZ + s * 0.07, 0.006); g.add(m); return m; });
  const cab = new THREE.Group(); cab.position.set(VX, 1.98, VZ); g.add(cab); cab.add(caixaR(0.24, 0.3, 0.24, branco, 0.06, 0.12, 0, 0.02)); cab.add(cil(0.07, 0.1, metal(0x8a9196, 0.3), 0, -0.07, 0, 20)); const frs = new THREE.Group(); frs.position.y = -0.12; cab.add(frs); frs.add(cil(0.035, 0.06, metal(0x30343a, 0.3), 0, -0.03, 0, 14)); frs.add(cil(0.012, 0.09, cromo(), 0, -0.1, 0, 8)); frs.add(caixa(0.03, 0.02, 0.004, cromo(), 0, -0.13, 0));
  const jato = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.22, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); jato.position.set(0.05, -0.2, 0.05); jato.rotation.z = 0.35; cab.add(jato);
  const luzInt = new THREE.PointLight(0xdfefff, 0, 2.5, 2); luzInt.position.set(MX, 1.7, VZ); g.add(luzInt);
  const naMorsa = { b: pecaBruta(), u: pecaUsinada() }; for (const k of ['b', 'u']) { naMorsa[k].position.set(VX, VY, VZ); g.add(naMorsa[k]); }
  // robô R-01: Yaskawa MOTOMAN GP25 (modelo do simulador GP25 do HUB) com garra dupla: troca a peça pronta pela bruta na morsa e devolve a pronta no ninho
  const RB = { x: 16.4, z: 2.8 }, robo = criarGP25(g, { x: RB.x, y: 0.45, z: RB.z, rumo: 0, nome: 'R-01', ped: 0.56 }), garra = garraDupla(), naA = pecaBruta(), naB = pecaUsinada(); robo.ferr.add(garra.grupo); garra.mao.A.add(naA); garra.mao.B.add(naB);
  const BARRA = new THREE.Vector3(0, 0, 1), alvoR = new THREE.Vector3();          // barra da garra paralela à porta da máquina
  const cilP = (p) => ({ a: Math.atan2(p.z - RB.z, p.x - RB.x), r: Math.hypot(p.x - RB.x, p.z - RB.z), y: p.y }), deCil = (c) => new THREE.Vector3(RB.x + c.r * Math.cos(c.a), c.y, RB.z + c.r * Math.sin(c.a));
  const mix = (A, B, k) => { k = suave(k); let da = B.a - A.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; return { a: A.a + da * k, r: A.r + (B.r - A.r) * k, y: A.y + (B.y - A.y) * k }; };
  const sobe = (c, dy) => ({ a: c.a, r: c.r, y: c.y + dy }), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const CASA = cilP(V3(15.75, 1.4, 2.35)), FRENTE = cilP(V3(17.0, 1.36, VZ)), MOR = cilP(V3(VX, VY + 0.06, VZ)); let NIN = cilP(V3(16.4, 0.9, 3.7)), abertura = 0;
  const lbl = ctx.rotulo(16.4, 2.85, 1.6), FI = Math.PI / 2;       // barra da garra paralela à porta da máquina
  function atualizar(E, dt, t, racks) {
    const cl = E.planta.cel, p = cl.p, rCel = E.planta.racks.find((r) => r.no === 26 && !r.erguido), mCel = rCel && racks.get(rCel.codigo);
    const semF = cl.muting; mFeixe.opacity = semF ? 0.08 : cl.cortinaLivre ? 0.5 : 0.95; mFeixe.color.setHex(cl.cortinaLivre || semF ? 0xff2a20 : 0xffffff); mMuting.emissiveIntensity = cl.muting ? 2.6 : 0; luzMuting.intensity = cl.muting ? 2.5 : 0;
    if (mCel && cl.idx >= 0) { const w = mCel.grupo.localToWorld(mCel.pecaLocal(cl.idx).clone()); NIN = cilP(V3(w.x, w.y + 0.06, w.z)); }
    // trajetória por fase (o núcleo dá a fase e o avanço p de 0 a 1): pega 3 s, leva 5 s, volta 4 s
    let c = CASA, q = 0, gA = 1, gB = 1, temA = false, temB = false, morsa = 'u', abre = 0, aperta = 1;
    if (cl.fase === 'casa') { morsa = cl.tMaq > 2 ? 'b' : 'u'; }
    else if (cl.fase === 'pega') { q = suave(p / 0.5); c = p < 0.6 ? mix(CASA, sobe(NIN, 0.28), p / 0.6) : mix(sobe(NIN, 0.28), NIN, (p - 0.6) / 0.25); gA = p < 0.88 ? 1 : 0; temA = p >= 0.9; }
    else if (cl.fase === 'leva') { temA = p < 0.86; temB = p >= 0.6; gA = p < 0.86 ? 0 : 1; gB = p >= 0.6 ? 0 : 1; abre = p > 0.12 ? 1 : 0; morsa = p < 0.6 ? 'u' : p < 0.86 ? '' : 'b'; aperta = p > 0.56 && p < 0.9 ? 0 : 1;
      if (p < 0.1) { q = 1; c = mix(NIN, sobe(NIN, 0.3), p / 0.1); } else if (p < 0.4) { q = 1 - 2 * suave((p - 0.1) / 0.3); c = mix(sobe(NIN, 0.3), FRENTE, (p - 0.1) / 0.3); }
      else if (p < 0.5) { q = -1; c = mix(FRENTE, sobe(MOR, 0.2), (p - 0.4) / 0.1); } else if (p < 0.58) { q = -1; c = mix(sobe(MOR, 0.2), MOR, (p - 0.5) / 0.08); } else if (p < 0.63) { q = -1; c = MOR; }
      else if (p < 0.7) { q = -1; c = mix(MOR, sobe(MOR, 0.2), (p - 0.63) / 0.07); } else if (p < 0.76) { q = -1 + 2 * suave((p - 0.7) / 0.06); c = sobe(MOR, 0.2); } else if (p < 0.84) { q = 1; c = mix(sobe(MOR, 0.2), MOR, (p - 0.76) / 0.08); }
      else if (p < 0.89) { q = 1; c = MOR; } else { q = 1; c = mix(MOR, FRENTE, (p - 0.89) / 0.11); } }
    else if (cl.fase === 'volta') { q = p < 0.45 ? 1 - 2 * suave(p / 0.45) : p < 0.7 ? -1 : -1 + suave((p - 0.7) / 0.3); morsa = 'b'; temB = p < 0.66; gB = p < 0.64 ? 0 : 1; abre = p < 0.12 ? 1 : 0;
      c = p < 0.45 ? mix(FRENTE, sobe(NIN, 0.28), p / 0.45) : p < 0.62 ? mix(sobe(NIN, 0.28), NIN, (p - 0.45) / 0.17) : p < 0.7 ? NIN : mix(NIN, CASA, (p - 0.7) / 0.3); }
    alvoR.copy(deCil(c)); alvoR.z -= q * garra.dG; robo.mover(alvoR, garra.comp, BARRA); garra.garras(gA, gB); naA.visible = temA; naB.visible = temB;
    naMorsa.b.visible = morsa === 'b'; naMorsa.u.visible = morsa === 'u'; mord.forEach((m, i) => { m.position.z = VZ + (i ? 1 : -1) * (aperta ? 0.068 : 0.085); });
    abertura += ((abre ? 1 : 0) - abertura) * Math.min(1, dt * 5); porta.position.z = VZ + 0.95 * abertura;
    // usinagem: cabeçote desce, fuso gira, fluido de corte e luz interna
    const usina = cl.fase === 'casa' && cl.tMaq > 0 && !cl.falha, yCab = usina ? 1.33 + 0.012 * Math.sin(t * 1.3) : 1.98; cab.position.y += (yCab - cab.position.y) * Math.min(1, dt * 3); cab.position.x = VX + (usina ? 0.03 * Math.sin(t * 0.9) : 0); cab.position.z = VZ + (usina ? 0.03 * Math.cos(t * 0.7) : 0);
    if (usina) frs.rotation.y += dt * 55; jato.material.opacity = usina ? 0.28 + 0.08 * Math.sin(t * 23) : 0; luzInt.intensity = usina || abertura > 0.2 ? 2.2 : 0.5;
    sin.v.emissiveIntensity = cl.fase !== 'casa' || usina ? 2 : 0; sin.a.emissiveIntensity = !cl.habilitado && !cl.falha ? 1.6 : 0; sin.r.emissiveIntensity = cl.falha ? ((t % 0.8) < 0.4 ? 2.4 : 0.2) : 0;
    // ninho vazio da bandeja enquanto a peça está com o robô ou na máquina
    return rCel && cl.idx >= 0 && ((cl.fase === 'pega' && p >= 0.9) || cl.fase === 'leva' || (cl.fase === 'volta' && p < 0.66)) ? { codigo: rCel.codigo, vazio: cl.idx } : null;
  }
  function pintar(E) {
    const cl = E.planta.cel, c = tela.g, usina = cl.fase === 'casa' && cl.tMaq > 0 && !cl.falha, est = cl.falha ? 'SEGURANÇA ATUADA' : usina ? 'USINANDO' : cl.fase !== 'casa' ? 'TROCA DE PEÇA' : cl.habilitado ? 'AGUARDANDO PEÇA' : 'PARADA';
    c.fillStyle = '#0d1418'; c.fillRect(0, 0, 300, 200); c.fillStyle = cl.falha ? '#c8201c' : '#2c8c86'; c.fillRect(0, 0, 300, 30); c.fillStyle = '#fff'; c.font = '700 16px Arial'; c.fillText('CU-01 · O1207 FLANGE', 10, 21);
    c.fillStyle = cl.falha ? '#ff5a4a' : usina ? '#4be08a' : '#ffb000'; c.font = '700 20px Arial'; c.fillText(est, 10, 60); c.font = '600 14px Arial';
    [['S (rpm)', usina ? '8500' : '0'], ['F (mm/min)', usina ? '1200' : '0'], ['Resta (s)', String(cl.tMaq)], ['Peças', String(cl.feitas)]].forEach(([k, v], i) => { const x = 10 + (i % 2) * 150, y = 92 + Math.floor(i / 2) * 54; c.fillStyle = '#8fa0ab'; c.fillText(k, x, y); c.fillStyle = '#e9edf0'; c.font = '700 24px Arial'; c.fillText(v, x, y + 28); c.font = '600 14px Arial'; }); tela.pronto();
    const rc = E.planta.racks.find((r) => r.no === 26 && !r.erguido);
    lbl.set(`<b>CEL1 · Célula robotizada</b>${rc ? 'brutas ' + Math.round(rc.nivel * 100) + ' %' : 'sem bandeja'} · ${cl.falha ? 'SEGURANÇA ATUADA' : cl.muting ? 'muting ativo' : usina ? 'usinando ' + cl.tMaq + ' s' : cl.fase === 'casa' ? 'robô em casa' : 'robô trocando a peça'} · ${cl.feitas} prontas`);
  }
  return { atualizar, pintar, feixes };
}

// ====================================================================================================== bancada colaborativa (UR5e)
// Processo à parte, sem gradil por ser robô colaborativo: o UR5e (R-03) aperta em cruz os 4 parafusos da tampa de quatro bombas
// presas no dispositivo e espera a troca das peças. Tem controle próprio: não depende do CLP nem do AMR.
export function criarBancada(ctx) {
  const g = new THREE.Group(); ctx.cena.add(g); const fx = new THREE.Group(); g.add(fx); const BX = 16.6, BZ = 12.6, TY = 0.92;
  fx.add(caixaR(1.9, 0.04, 0.95, metal(0xb9bfc3, 0.45), BX, TY - 0.02, BZ, 0.006)); for (const dx of [-0.9, 0.9]) for (const dz of [-0.42, 0.42]) { fx.add(caixaR(0.045, TY - 0.05, 0.045, alu(), BX + dx, (TY - 0.05) / 2 + 0.01, BZ + dz, 0.005, 1)); pes(fx, [[BX + dx, BZ + dz]], 0.008); }
  for (const dz of [-0.42, 0.42]) { fx.add(caixa(1.8, 0.045, 0.045, alu(), BX, TY - 0.07, BZ + dz)); fx.add(caixa(1.8, 0.045, 0.045, alu(), BX, 0.2, BZ + dz)); } for (const dx of [-0.9, 0.9]) fx.add(caixa(0.045, 0.045, 0.84, alu(), BX + dx, 0.2, BZ)); fx.add(caixa(1.76, 0.02, 0.8, pintado(0x8f979c, 0.5), BX, 0.235, BZ));
  fx.add(caixaR(0.5, 0.42, 0.3, pintado(0xe6e8ea, 0.4), BX - 0.55, 0.46, BZ + 0.1, 0.015)); { const e = placa('CONTROLADOR R-03', 0.3, 0.05, '#fff', '#74aad2'); e.position.set(BX - 0.55, 0.56, BZ - 0.0505); e.rotation.y = Math.PI; fx.add(e); }
  fx.add(caixaR(1.5, 0.02, 0.36, metal(0x8a9196, 0.35), BX, TY + 0.01, BZ - 0.14, 0.004)); fx.add(parafusos([-0.7, -0.35, 0, 0.35, 0.7].flatMap((x) => [[BX + x, TY + 0.021, BZ - 0.3], [BX + x, TY + 0.021, BZ + 0.02]]), 0.007, metal(0x30343a, 0.4), 'y', 0.004));
  fx.add(caixaR(0.16, 0.14, 0.12, pintado(0x2a5d9a, 0.4), BX + 0.72, TY + 0.07, BZ + 0.3, 0.01)); fx.add(cil(0.05, 0.05, metal(0xcdd2d6, 0.3), BX + 0.72, TY + 0.165, BZ + 0.3, 18)); fx.add(cil(0.012, 0.03, plastico(COR.preto), BX + 0.72, TY + 0.2, BZ + 0.3, 10));
  fx.add(cil(0.012, 0.5, cromo(), BX - 0.8, TY + 0.25, BZ + 0.36, 10)); fx.add(caixaR(0.3, 0.2, 0.02, plastico(0x23262a, 0.4), BX - 0.8, TY + 0.55, BZ + 0.36, 0.01)); fx.add(caixaR(0.26, 0.16, 0.004, mat(0x0b2a3a, { emissive: 0x2a9fd0, emissiveIntensity: 0.5, roughness: 0.2 }), BX - 0.8, TY + 0.55, BZ + 0.348, 0.003));
  { const e = placa('BC1 · BANCADA COLABORATIVA', 0.9, 0.09, '#fff', '#17191b'); e.position.set(BX, TY - 0.07, BZ - 0.4435); e.rotation.y = Math.PI; fx.add(e); const w = placa('ROBÔ COLABORATIVO · R-03 UR5e', 0.6, 0.07, '#fff', '#1f5fb4'); w.position.set(BX, 0.2, BZ - 0.4435); w.rotation.y = Math.PI; fx.add(w); }
  const sin = torreSinal(g, BX + 0.86, TY, BZ + 0.38, ['a', 'v']); fundir(fx);
  const ur = criarUR5e(g, { x: BX, y: TY, z: BZ + 0.27, rumo: Math.PI / 2, ped: 0 }), chave = parafusadeira(); ur.ferr.add(chave.grupo);
  const DX = [-0.54, -0.18, 0.18, 0.54], prods = DX.map((dx) => { const o = ctx.novoProduto(); g.add(o.p); o.p.visible = true; o.p.position.set(BX + dx, TY + 0.02, BZ - 0.14); o.cap.visible = true; o.tag.emissiveIntensity = 0; return o; });
  const SEQ = [[0.048, 0.048], [-0.048, -0.048], [0.048, -0.048], [-0.048, 0.048]], REP = new THREE.Vector3(BX + 0.1, TY + 0.5, BZ - 0.05), alvo = REP.clone(), mao = REP.clone(), pA = new THREE.Vector3(), pF = new THREE.Vector3(BX + 0.72, TY + 0.215, BZ + 0.3), mMang = plastico(0x1e7bff, 0.5);
  let mang = null; const lbl = ctx.rotulo(BX, 2.1, BZ), CICLO = 28, POR = 1.4;
  function atualizar(E, dt, t) {
    const c = ((t % CICLO) + CICLO) % CICLO, n = Math.floor(c / POR), u = (c / POR) % 1, trabalha = n < 16, yP = TY + 0.02 + 0.127, alto = yP + 0.1;
    prods.forEach((o, i) => { o.par.count = !trabalha ? 4 : Math.max(0, Math.min(4, n - i * 4 + (u >= 0.6 && Math.floor(n / 4) === i ? 1 : 0))); });
    if (trabalha) { const i = Math.floor(n / 4), k = n % 4, d = u < 0.3 ? 0 : u < 0.45 ? (u - 0.3) / 0.15 : u < 0.85 ? 1 : 1 - (u - 0.85) / 0.15; alvo.set(BX + DX[i] + SEQ[k][0], alto - (alto - yP) * suave(d), BZ - 0.14 + SEQ[k][1]); if (d >= 1) chave.bit.rotation.y += dt * 45; }
    else alvo.copy(REP);
    mao.lerp(alvo, Math.min(1, dt * 7)); ur.mover(mao, chave.comp); sin.v.emissiveIntensity = trabalha ? 2 : 0; sin.a.emissiveIntensity = trabalha ? 0 : ((t % 1) < 0.5 ? 2 : 0.2);
    chave.ancora.getWorldPosition(pA); if (!mang || pA.distanceToSquared(mang.userData.p) > 4e-6) { if (mang) { g.remove(mang); mang.geometry.dispose(); }
      const m1 = pF.clone().lerp(pA, 0.35), m2 = pF.clone().lerp(pA, 0.7); m1.y = Math.max(pF.y, pA.y) + 0.36; m2.y = pA.y + 0.24; m2.z += 0.1;
      mang = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pF, new THREE.Vector3(pF.x, pF.y + 0.12, pF.z), m1, m2, pA.clone()]), 28, 0.006, 6), mMang); mang.castShadow = true; mang.userData.p = pA.clone(); g.add(mang); }
    lbl.set(`<b>BC1 · Bancada colaborativa</b>UR5e ${trabalha ? 'aparafusando a bomba ' + (Math.floor(n / 4) + 1) + ' de 4' : 'aguardando a troca das peças'}`);
  }
  return { atualizar };
}
