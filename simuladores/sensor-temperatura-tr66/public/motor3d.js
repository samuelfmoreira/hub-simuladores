// Motor de indução trifásico (gaiola de esquilo): desenho do Samuel (motor_inducao_gaiola_explodido.step, 28 itens), em modelos/motor-inducao-gaiola.glb.
// O arquivo está em metros, eixo em X (ponta em +X), Y para cima, origem na linha de centro; altura de eixo 100 mm, comprimento 400 mm.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const POR_DENTRO = new Set([2, 3, 4, 5, 7, 8, 9, 12, 13, 22, 23]);          // só aparecem no Raio-X: poupa desenho no dia a dia
export async function criarMotor(escala = 1, url = 'modelos/motor-inducao-gaiola.glb') {
  const g = (await new GLTFLoader().loadAsync(url)).scene, giram = [], dentro = [], casca = new Set(), clones = new Map();
  g.traverse((o) => {
    if (!o.isMesh) return; const pai = o.userData.numero ? o : o.parent, n = pai.userData.numero;
    o.castShadow = !POR_DENTRO.has(n); o.receiveShadow = true;
    if (POR_DENTRO.has(n)) dentro.push(o);
    else if ([1, 10, 14, 16, 20, 25].includes(n)) { if (!clones.has(o.material)) clones.set(o.material, o.material.clone()); o.material = clones.get(o.material); casca.add(o.material); }
    if (pai.userData.gira && !giram.includes(pai)) giram.push(pai);
  });
  g.scale.setScalar(escala); dentro.forEach((o) => { o.visible = false; });
  return { grupo: g, girar: (a) => { for (const p of giram) p.rotation.x = a; },
    raioX: (on) => { dentro.forEach((o) => { o.visible = on; }); casca.forEach((m) => { m.transparent = on; m.opacity = on ? 0.2 : 1; m.depthWrite = !on; m.needsUpdate = true; }); } };
}
