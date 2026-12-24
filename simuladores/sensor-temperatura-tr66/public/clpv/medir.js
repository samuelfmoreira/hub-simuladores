// Multímetro no próprio instrumento, fora do painel: a tampa abre, os bornes de verdade aparecem e o aluno escolhe a função e onde põe
// cada ponta (clicando no borne ou nas listas). Um módulo só para o PT100, o VEGA e a válvula; cada simulador diz onde estão os bornes e o que se lê.
import * as THREE from 'three';
import { criarKit } from './kit.js';
import { criarMultimetro3D, pontaDeProva, pinoBanana, alicateMa } from './multimetro.js';

const CSS = `.med{position:absolute;z-index:30;left:12px;bottom:12px;width:300px;max-width:calc(100% - 24px);background:#12181dee;color:#eaf0f3;border:1px solid #35424c;border-radius:12px;font:14px/1.4 system-ui,Arial,sans-serif;box-shadow:0 10px 30px #0007;user-select:none}
.med[hidden]{display:none}.med .t{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #2b363e}.med .t b{flex:1;font-size:14px}.med button{background:#24303a;color:#eaf0f3;border:1px solid #3d4c57;border-radius:8px;padding:6px 9px;font:600 13px system-ui,Arial;cursor:pointer}.med button:hover{background:#2f3e4a}.med button.on{background:#f2b705;color:#16181a;border-color:#f2b705}
.med .c{padding:9px 10px 11px;display:grid;gap:8px}.med.min .c{display:none}.med .f{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}.med .v{background:#b7c5a8;color:#141a14;border-radius:8px;padding:5px 12px;text-align:right;font:700 30px/1.25 Consolas,ui-monospace,monospace}.med .v small{font-size:17px;margin-left:6px}
.med label{display:flex;align-items:center;gap:7px;font-size:13px}.med label i{width:11px;height:11px;border-radius:50%;flex:none}.med select{flex:1;min-width:0;background:#0d1216;color:#eaf0f3;border:1px solid #3d4c57;border-radius:7px;padding:5px;font:13px system-ui,Arial}.med p{margin:0;font-size:13px;color:#b9c6ce}.med p.a{color:#ffd45c}`;
const V = (a) => (a.isVector3 ? a.clone() : new THREE.Vector3(...a)), virg = (t) => String(t).replace('.', ',');

/** cfg: { titulo, host, canvas, raiz, camera(), escala (unidades da cena por metro), chao() (altura onde o cabo encosta),
 *   medidor() → { p, q } (posição e giro do aparelho), bornes() → [{ id, nome, p, n }], fio() → { p, y, z } (fio do laço, para o alicate; y = direção do fio, z = para onde sai o cabo),
 *   funcoes: [['V','Tensão'],...], padrao: { V: ['1','2'] }, ler(f, a, b) → { txt, un, max, nota, aviso }, abrir(on), olhar(on), aviso() } */
export function criarMedicao(cfg) {
  if (!document.getElementById('cssMed')) { const s = document.createElement('style'); s.id = 'cssMed'; s.textContent = CSS; document.head.appendChild(s); }
  const k = cfg.escala || 1, rig = new THREE.Group(), K = criarKit(rig); cfg.raiz.add(rig); rig.visible = false;
  const mm = criarMultimetro3D(THREE, K), gM = new THREE.Group(); gM.add(mm.g); gM.scale.setScalar(k); rig.add(gM);
  { const pe = K.caixaR(0.05, 0.13, 0.004, 0.002, K.M(0x1b1e21, { roughness: 0.6 }), 0, 0, 0, gM); pe.geometry.translate(0, -0.065, 0); pe.position.set(0, 0.045, -0.002); pe.rotation.x = 0.62; }                                             // pé traseiro aberto
  const cor = { a: 0xc62828, b: 0x1c1e20 }, prova = {}, pino = {}, cabo = {}, alic = alicateMa(THREE, K); alic.g.scale.setScalar(k); rig.add(alic.g);
  for (const n of ['a', 'b']) { prova[n] = pontaDeProva(THREE, K, cor[n]); prova[n].g.scale.setScalar(k); rig.add(prova[n].g); const p = pinoBanana(THREE, K, cor[n]); pino[n] = p.g || p; pino[n].scale.setScalar(k); rig.add(pino[n]); cabo[n] = new THREE.Mesh(new THREE.BufferGeometry(), K.M(cor[n], { roughness: 0.55 })); cabo[n].castShadow = true; cabo[n].frustumCulled = false; rig.add(cabo[n]); }
  const marcas = new THREE.Group(); rig.add(marcas);
  let on = false, f = cfg.funcoes[0][0], par = {}, prox = 'a', t = 0, sujo = true, bornes = []; const atual = { a: null, b: null, qa: new THREE.Quaternion(), qb: new THREE.Quaternion(), c: null, qc: new THREE.Quaternion() };
  for (const [g] of cfg.funcoes) par[g] = (cfg.padrao[g] || []).slice();

  // ---------------------------------------------------------------- janela com a leitura
  const el = document.createElement('div'); el.className = 'med'; el.hidden = true; if (cfg.css) el.style.cssText = cfg.css;
  el.innerHTML = `<div class="t"><b>${cfg.titulo}</b><button class="mi" title="Ocultar ou mostrar esta janela">Ocultar</button><button class="fe" title="Guardar o multímetro e fechar a tampa">Guardar</button></div><div class="c"><div class="f">${cfg.funcoes.map(([g, n]) => `<button data-f="${g}">${n}</button>`).join('')}</div><div class="v">--</div><label class="medA"><i style="background:#e03a34"></i>Vermelha<select></select></label><label class="medB"><i style="background:#0a0b0c;border:1px solid #67737c"></i>Preta<select></select></label><p class="n"></p><p class="a"></p></div>`;
  cfg.host.appendChild(el); const $ = (s) => el.querySelector(s), selA = $('.medA select'), selB = $('.medB select');
  for (const ev of ['pointerdown', 'pointerup', 'wheel', 'click', 'dblclick']) el.addEventListener(ev, (e) => e.stopPropagation());
  $('.mi').onclick = () => { const m = el.classList.toggle('min'); $('.mi').textContent = m ? 'Mostrar' : 'Ocultar'; }; $('.fe').onclick = () => ligar(false);
  $('.f').onclick = (e) => { const b = e.target.closest('button'); if (b) funcao(b.dataset.f); }; selA.onchange = () => { par[f][0] = selA.value; mudou(); }; selB.onchange = () => { par[f][1] = selB.value; mudou(); };
  function funcao(g) { f = g; prox = 'a'; el.querySelectorAll('.f button').forEach((b) => b.classList.toggle('on', b.dataset.f === g)); const m = g === 'mA'; $('.medA').style.display = $('.medB').style.display = m ? 'none' : ''; mudou(); }
  function mudou() { selA.value = par[f][0] || ''; selB.value = par[f][1] || ''; sujo = true; t = 9; if (cfg.mudar) cfg.mudar(); }

  // ---------------------------------------------------------------- bornes: etiqueta ao lado de cada um
  function etiqueta(txt) { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#12181de6'; g.beginPath(); g.roundRect(2, 2, 124, 60, 14); g.fill(); g.strokeStyle = '#f2b705'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#fff'; g.font = '700 38px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 64, 34, 112); const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: x, depthTest: false, transparent: true, toneMapped: false })); s.scale.set(0.014 * k, 0.007 * k, 1); s.renderOrder = 60; return s; }
  function refazerBornes() {
    bornes = cfg.bornes().map((b) => ({ ...b, p: V(b.p), n: V(b.n).normalize() })); for (const o of [...marcas.children]) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); o.removeFromParent(); }
    const m = bornes.reduce((s, b) => s.add(b.p), new THREE.Vector3()).multiplyScalar(1 / Math.max(1, bornes.length)); for (const b of bornes) { const e = etiqueta(b.curto || b.id), d = b.etq ? V(b.etq) : b.p.clone().sub(m); d.addScaledVector(b.n, -d.dot(b.n)); if (d.length() < 1e-6) d.set(0, 1, 0); e.position.copy(b.p).addScaledVector(d.normalize(), 0.0105 * k).addScaledVector(b.n, 0.004 * k); marcas.add(e); }
    for (const s of [selA, selB]) s.innerHTML = bornes.map((b) => `<option value="${b.id}">${b.nome}</option>`).join(''); selA.value = par[f] && par[f][0]; selB.value = par[f] && par[f][1];
  }
  const Z = new THREE.Vector3(0, 0, 1);
  function alvo(n) {
    const b = bornes.find((q) => q.id === par[f][n === 'a' ? 0 : 1]); if (!b) return null; const outro = bornes.find((q) => q.id === par[f][n === 'a' ? 1 : 0]), lado = new THREE.Vector3(); if (outro && outro !== b) lado.copy(b.p).sub(outro.p); else lado.set(n === 'a' ? -1 : 1, 0, 0); lado.addScaledVector(b.n, -lado.dot(b.n)); if (lado.length() > 1e-9) lado.normalize();
    const cam = cfg.camera().position.clone().sub(b.p); cam.addScaledVector(b.n, -cam.dot(b.n)).normalize(); const d = b.n.clone().addScaledVector(lado, 0.34).addScaledVector(cam, cfg.inclina === undefined ? -0.3 : cfg.inclina).normalize(); return { p: b.p, q: new THREE.Quaternion().setFromUnitVectors(Z, d), d };
  }
  function caboDe(n, ini, dirIni, fim, dirFim) {
    const c = cfg.chao ? cfg.chao() : -1e9, r = 0.0021 * k, P = [ini, ini.clone().addScaledVector(dirIni, 0.02 * k)], a = P[1].clone(), b = fim.clone().addScaledVector(dirFim, 0.05 * k), dist = a.distanceTo(b), cai = Math.max(0.05 * k, dist * 0.34);
    for (const u of [0.22, 0.45, 0.7]) { const p = a.clone().lerp(b, u); p.y -= cai * Math.sin(Math.PI * u) * (1 - u * 0.45); p.addScaledVector(new THREE.Vector3(Math.sign(a.x - b.x) * (n === 'a' ? 1 : 0.35), 0, n === 'a' ? 0.1 : -0.5).normalize(), 0.035 * k * Math.sin(Math.PI * u)); P.push(p); } P.push(b, fim);
    const cv = new THREE.CatmullRomCurve3(P, false, 'centripetal').getPoints(60); for (const p of cv) if (p.y < c + r) p.y = c + r; const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(cv), 80, r, 10); cabo[n].geometry.dispose(); cabo[n].geometry = g;
  }
  function posicionar(dt) {
    let mexe = false; const m = cfg.medidor(); gM.position.copy(V(m.p)); gM.quaternion.copy(m.q); gM.updateMatrixWorld(true); const q = 1 - Math.exp(-dt * 9), alicate = f === 'mA'; alic.g.visible = alicate; for (const n of ['a', 'b']) prova[n].g.visible = !alicate; let fimA = {};
    if (alicate) { const w = cfg.fio(), y = V(w.y).normalize(), z = V(w.z); z.addScaledVector(y, -z.dot(y)).normalize(); const x = new THREE.Vector3().crossVectors(y, z); alic.g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); const p = V(w.p); if (!atual.c) { atual.c = p.clone().addScaledVector(z, 0.09 * k); mexe = true; } if (atual.c.distanceTo(p) > 1e-4 * k) { atual.c.lerp(p, q); mexe = true; } alic.g.position.copy(atual.c); atual.a = atual.b = null; const f0 = atual.c.clone().addScaledVector(z, alic.fim * k); fimA = { a: [f0.clone().addScaledVector(x, -0.002 * k), z], b: [f0.clone().addScaledVector(x, 0.002 * k), z] }; }
    else for (const n of ['a', 'b']) { atual.c = null; const w = alvo(n); if (!w) { prova[n].g.visible = false; continue; } const qn = n === 'a' ? 'qa' : 'qb'; if (!atual[n]) { atual[n] = w.p.clone().addScaledVector(w.d, 0.07 * k); atual[qn].copy(w.q); mexe = true; } const d = atual[n].distanceTo(w.p); if (d > 1e-4 * k) { atual[n].lerp(w.p, q); atual[qn].slerp(w.q, q); mexe = true; } else atual[qn].copy(w.q); const alto = w.p.clone().sub(atual[n]).length() * 0.35; prova[n].g.position.copy(atual[n]).addScaledVector(w.d, alto > 0.002 * k ? alto : 0); prova[n].g.quaternion.copy(atual[qn]); const z = Z.clone().applyQuaternion(atual[qn]); fimA[n] = [prova[n].g.position.clone().addScaledVector(z, prova[n].fim * k), z]; }
    if (mexe || sujo) for (const n of ['a', 'b']) { const j = mm.jacks[n === 'a' ? 'V' : 'COM'], bj = mm.g.localToWorld(j.clone()); rig.worldToLocal(bj); pino[n].position.copy(bj); pino[n].quaternion.copy(gM.quaternion); const s = rig.worldToLocal(mm.g.localToWorld(j.clone().add(new THREE.Vector3(0, -0.012, 0.0165)))), dn = new THREE.Vector3(0, -1, 0).applyQuaternion(gM.quaternion); cabo[n].visible = !!fimA[n]; if (fimA[n]) caboDe(n, s, dn, fimA[n][0], fimA[n][1].clone().multiplyScalar(1)); }
    sujo = false; return mexe;
  }
  // clique no borne: vai a ponta vermelha, depois a preta, e assim por diante
  let p0 = null; const naTela = (e) => { const r = cfg.canvas.getBoundingClientRect(); let m = null, dm = 24; for (const b of bornes) { const q = b.p.clone().project(cfg.camera()), x = r.left + (q.x + 1) / 2 * r.width, y = r.top + (1 - q.y) / 2 * r.height, d = Math.hypot(e.clientX - x, e.clientY - y); if (q.z < 1 && d < dm) { dm = d; m = b; } } return m; };
  cfg.canvas.addEventListener('pointerdown', (e) => { if (!on || f === 'mA') return; p0 = naTela(e) ? [e.clientX, e.clientY] : null; if (p0) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
  cfg.canvas.addEventListener('pointerup', (e) => { if (!on || !p0) return; const b = naTela(e), d = Math.hypot(e.clientX - p0[0], e.clientY - p0[1]); p0 = null; e.stopImmediatePropagation(); if (b && d < 8) { par[f][prox === 'a' ? 0 : 1] = b.id; prox = prox === 'a' ? 'b' : 'a'; mudou(); } }, true);
  cfg.canvas.addEventListener('click', (e) => { if (on && f !== 'mA' && naTela(e)) e.stopImmediatePropagation(); }, true);
  const FN = { V: 'V=', ohm: 'ohm', mA: 'pinca' };
  function ligar(v) { v = !!v; if (v === on) return; on = v; el.hidden = !on; cfg.abrir(on); rig.visible = on; if (on) { atual.a = atual.b = atual.c = null; refazerBornes(); funcao(f); } if (cfg.olhar) cfg.olhar(on); if (cfg.botao) { cfg.botao.classList.toggle('on', on); cfg.botao.setAttribute('aria-pressed', String(on)); } if (cfg.mudar) cfg.mudar(); }
  return { ligar, ligado: () => on, funcao, por: (g, a, b) => { par[g] = [a, b]; funcao(g); }, refazer() { if (on) { refazerBornes(); sujo = true; } }, leitura: () => ({ f, par: par[f], txt: $('.v').textContent }), el,
    /** Chamar a cada quadro. Devolve true enquanto alguma coisa se mexe ou o visor mudou (para quem só desenha quando precisa). */
    passo(dt) {
      if (!on) return false; let m = posicionar(Math.min(dt, 0.05)); if (mm.girar(dt)) m = true; t += dt; if (t > 0.3) { t = 0; const [a, b] = par[f], e = cfg.ler(f, a, b) || {}, txt = e.txt === undefined ? '0.00' : String(e.txt); if (mm.mostrar({ on: true, txt, un: e.un, dc: f !== 'ohm', modo: f === 'mA' ? 'ALICATE' : 'AUTO', max: e.max || 30 }, FN[f])) { m = true; $('.v').innerHTML = `${virg(txt === 'OL' ? '0L' : txt)}<small>${e.un || ''}</small>`; } const n = e.nota || '', w = e.aviso || ''; if ($('.n').textContent !== n) $('.n').textContent = n; if ($('.a').textContent !== w) $('.a').textContent = w; } return m;
    } };
}
