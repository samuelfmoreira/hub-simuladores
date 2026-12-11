/**
 * MOTOR DE INDUÇÃO TRIFÁSICO (gaiola de esquilo) — modelo 3D do desenho do Samuel
 * (motor_inducao_gaiola_explodido.step, 28 itens), convertido para modelos/motor-inducao-gaiola.glb.
 *
 * O GLB está em METROS, com o eixo do motor em X (ponta de eixo em +X), Y para cima e a origem no
 * centro do pacote do estator, na linha de centro do eixo (altura de eixo 100 mm; comprimento 400 mm).
 * Cada peça é um nó com userData:
 *   numero   1…28 (o número do item no desenho)      rotulo  nome da peça
 *   gira     true para o conjunto girante (eixo, rotor, gaiola, chaveta, ventilador, anel elástico, V-ring)
 *   explodir vetor [x, y, z] que leva a peça da posição montada à posição da vista explodida do desenho
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let modelo = null;
export function carregarMotor(url = 'modelos/motor-inducao-gaiola.glb') {
  if (!modelo) modelo = new GLTFLoader().loadAsync(url).then(g => g.scene);
  return modelo;
}

/** Cria uma instância do motor (geometrias e materiais são compartilhados entre as instâncias). */
export async function criarMotor() {
  const grupo = (await carregarMotor()).clone(true);
  const pecas = [], giram = [];
  grupo.traverse(o => {
    if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; }
    if (o.userData.explodir) { pecas.push(o); if (o.userData.gira) giram.push(o); }
  });
  return {
    grupo, pecas,
    /** ângulo do conjunto girante, em radianos */
    girar(angulo) { for (const p of giram) p.rotation.x = angulo; },
    /** 0 = montado · 1 = vista explodida do desenho */
    explodir(f) { for (const p of pecas) p.position.fromArray(p.userData.explodir).multiplyScalar(f); },
  };
}

/** Centro de uma peça (no espaço local dela), útil para etiquetas. */
export function centroDaPeca(peca) {
  peca.geometry.computeBoundingBox();
  return peca.geometry.boundingBox.getCenter(new THREE.Vector3());
}
