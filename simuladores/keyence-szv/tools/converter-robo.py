"""Converte o robô em CAD (STEP) nas malhas por elo usadas pelo simulador: public/modelos/robo.bin + robo.json.

Uso (precisa de Python 3 e internet uma vez, para instalar os conversores):
    pip install cascadio trimesh fast-simplification
    cd tools
    python converter-robo.py CAMINHO/KUKAassembly.STEP

O que ele faz:
  1. STEP -> malha (kuka.glb), uma por peça do CAD;
  2. alinha o modelo: eixo 1 na origem e o braço apontando para +z (o CAD foi salvo girado ~17 graus no eixo 1);
  3. leva cada peça para o referencial do seu elo (base, j1, j2, j3, j5), usando os eixos das juntas medidos no modelo
     (J2, J3 e J5, abaixo) e endireitando o punho + garra pela orientação da própria garra (ferramenta para baixo);
  4. simplifica as malhas (186 mil -> 60 mil triângulos) e grava posições (Float32), normais (Int8) e índices (Uint32).
Os números impressos no fim (H_J2, A1, L2, L3, D_FER, X_PUNHO, TCP_X, TCP_Z) são os da cinemática em public/js/processo3d.js.
Para outro robô: troque os nomes das peças em ELOS e os eixos J2/J3/J5 (a função eixo() ajuda a achá-los).
"""
import sys, cascadio
if len(sys.argv) > 1: cascadio.step_to_glb(sys.argv[1], 'kuka.glb', tol_linear=0.25, tol_angular=0.35)
import trimesh, numpy as np
sc=trimesh.load('kuka.glb')
P={}
for n in sc.graph.nodes_geometry:
    M,g=sc.graph[n]; m=sc.geometry[g].copy(); m.apply_transform(M); P[g]=m
def eixo(nomes, ao_longo, rmin=0.02, rmax=0.22, res=0.002, top=4, janela=None):
    """Acha eixos de cilindros paralelos ao eixo 'ao_longo' (0=x, 1=y, 2=z) por votação das normais."""
    C=np.vstack([P[n].triangles_center for n in nomes]); Nn=np.vstack([P[n].face_normals for n in nomes]); A=np.hstack([P[n].area_faces for n in nomes])
    ok=(np.abs(Nn[:,ao_longo])<0.05)&(np.linalg.norm(Nn,axis=1)>0.5)&np.isfinite(Nn).all(1)&(A>1e-9); C,Nn,A=C[ok],Nn[ok],A[ok]
    o=[i for i in range(3) if i!=ao_longo]; c2=C[:,o]; n2=Nn[:,o]; n2/=np.linalg.norm(n2,axis=1)[:,None]
    # descarta planos: num plano todas as normais têm a mesma direção (muita área no mesmo ângulo); num cilindro elas variam
    ang=np.round(np.degrees(np.arctan2(n2[:,1],n2[:,0]))*2).astype(int); area_ang={}
    for k,v in zip(ang,A): area_ang[k]=area_ang.get(k,0)+v
    fica=np.array([area_ang[k]<6e-4 for k in ang]); c2,n2,A=c2[fica],n2[fica],A[fica]
    lo=c2.min(0)-rmax; hi=c2.max(0)+rmax; sh=np.ceil((hi-lo)/res).astype(int)+1; H=np.zeros(sh)
    for r in np.arange(rmin,rmax,res):
        for s in (1,-1):
            q=((c2-s*r*n2-lo)/res).round().astype(int); np.add.at(H,(q[:,0],q[:,1]),A)
    out=[]; H2=H.copy()
    for _ in range(top):
        i=np.unravel_index(H2.argmax(),H2.shape); p=lo+np.array(i)*res
        d=np.linalg.norm(c2-p,axis=1); proj=np.abs(((c2-p)*n2).sum(1)); cyl=(np.abs(d-proj)<0.004)   # faces cuja normal passa pelo eixo
        raios=np.round(d[cyl],3); rr=[(float(v),round(float(A[cyl][raios==v].sum())*1e4,1)) for v in np.unique(raios)]; rr=sorted(rr,key=lambda t:-t[1])[:3]
        out.append((np.round(p,4).tolist(), round(float(H2[i])*1e4,1), rr)); a,b=i; H2[max(0,a-12):a+13, max(0,b-12):b+13]=0
    return out, [ 'xyz'[k] for k in o]

# ---- alinhamento: eixo 1 na origem, braço apontando para +z (direção tirada do STEP: 0.29476, 0.95557 -> GLB x, -z)
fx, fz = 0.2947551744109, -0.9555728057861
c, s_ = fz, -fx
R = np.array([[c, 0, s_, 0], [0, 1, 0, 0], [-s_, 0, c, 0], [0, 0, 0, 1.0]])
T0 = np.eye(4); T0[0, 3] = -0.1149; T0[2, 3] = -0.544
ALINHA = R @ T0
for g in list(P): P[g].apply_transform(ALINHA)

import json
S = 1.15
J2 = np.array([0.0, 0.7589, 0.2365]); J3 = np.array([0.0, 1.2600, -0.1995]); J5 = np.array([-0.0375, 1.4258, 0.4599]); Y_BASE0, Y_J1 = 0.073, 0.466
d2 = J3 - J2; L2 = float(np.hypot(d2[1], d2[2])); f2cad = float(np.arctan2(d2[2], d2[1]))
d3 = J5 - J3; L3 = float(np.hypot(d3[1], d3[2])); psicad = float(np.arctan2(-d3[1], d3[2]))
def Rx(t): c, s = np.cos(t), np.sin(t); return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])
# punho + garra: endireita pela orientação da própria garra (aproximação -> -y, eixo comprido -> x)
gv = P['Vacuum gripper'].vertices; gc = gv.mean(0); w, V = np.linalg.eigh(np.cov((gv - gc).T))
a = V[:, 0].copy();  a *= np.sign((gc - J5) @ a)            # direção de aproximação (a espessura da garra), apontando para fora do punho
b = V[:, 2].copy();  b -= (b @ a) * a; b /= np.linalg.norm(b); c = np.cross(a, b)
alvo_a, alvo_b = np.array([0, -1.0, 0]), np.array([1.0, 0, 0]); alvo_c = np.cross(alvo_a, alvo_b)
M5 = np.outer(alvo_a, a) + np.outer(alvo_b, b) + np.outer(alvo_c, c)
ELOS = {
  'base':  (['Part6'],                                                  lambda v: (v - [0, Y_BASE0, 0])),
  'j1':    (['Part5', 'Servomotor1'],                                   lambda v: (v - [0, Y_J1, 0])),
  'j2':    (['Part4'],                                                  lambda v: (v - J2) @ Rx(-f2cad).T),
  'j3':    (['Part3', 'Part2', 'Servomotor2', 'Servomotor3', 'Servomotor3_1', 'Servomotor3_2'], lambda v: (v - J3) @ Rx(-psicad).T),
  'j5':    (['Part1', 'Vacuum gripper'],                                lambda v: (v - J5) @ M5.T),
}
MAT = {'Part6': 'grafite', 'Part5': 'corpo', 'Part4': 'corpo', 'Part3': 'corpo', 'Part2': 'corpo', 'Part1': 'grafite', 'Vacuum gripper': 'garra'}
ALVO = {'Part6': 9000, 'Part5': 9000, 'Part4': 9000, 'Part3': 10000, 'Part2': 5000, 'Part1': 6000, 'Vacuum gripper': 9000}
bin_, tabela, tot = bytearray(), [], 0
for elo, (pecas, f) in ELOS.items():
    for g in pecas:
        m = P[g].copy(); m.merge_vertices(); m.update_faces(m.nondegenerate_faces()); m.remove_unreferenced_vertices()
        if g in ALVO and len(m.faces) > ALVO[g]: m = m.simplify_quadric_decimation(face_count=ALVO[g])
        m = trimesh.graph.smooth_shade(m, angle=np.radians(38)) if hasattr(trimesh.graph, 'smooth_shade') else m.smoothed(angle=np.radians(38))
        v = (f(np.asarray(m.vertices)) * S).astype('<f4'); nrm = np.asarray(m.vertex_normals)
        Rn = {'j2': Rx(-f2cad), 'j3': Rx(-psicad), 'j5': M5}.get(elo, np.eye(3)); nrm = nrm @ Rn.T
        n8 = np.clip(np.round(nrm * 127), -127, 127).astype('i1')
        idx = np.asarray(m.faces).astype('<u4').ravel()
        o = len(bin_); bin_ += v.tobytes() + n8.tobytes() + idx.tobytes()
        tabela.append({'elo': elo, 'peca': g, 'mat': MAT.get(g, 'motor'), 'v': len(v), 'i': len(idx), 'o': o}); tot += len(idx) // 3
        print(f'{elo:5} {g:15} {len(v):6} vértices {len(idx)//3:6} triângulos | caixa local', np.round(v.min(0), 3).tolist(), np.round(v.max(0), 3).tolist())
# ferramenta: do eixo do punho até a ponta das ventosas (para baixo), e deslocamento lateral do punho
gl = (P['Vacuum gripper'].vertices - J5) @ M5.T * S; D_FER = float(-gl[:, 1].min())
baixo = gl[gl[:, 1] < gl[:, 1].min() + 0.012]; TCP_X, TCP_Z = float((baixo[:, 0].min() + baixo[:, 0].max()) / 2), float((baixo[:, 2].min() + baixo[:, 2].max()) / 2)
print('ventosas (pontos mais baixos): x', np.round([baixo[:,0].min(), baixo[:,0].max()],3), 'z', np.round([baixo[:,2].min(), baixo[:,2].max()],3), '| centro', round(TCP_X,4), round(TCP_Z,4))
info = {'escala': S, 'Y_J1_rel': (Y_J1 - Y_BASE0) * S, 'H_J2': float(J2[1] - Y_J1) * S, 'A1': float(J2[2]) * S, 'L2': L2 * S, 'L3': L3 * S, 'D_FER': D_FER, 'X_PUNHO': float(J5[0]) * S, 'TCP_X': TCP_X, 'TCP_Z': TCP_Z,
        'f2cad_graus': np.degrees(f2cad), 'psicad_graus': np.degrees(psicad), 'garra_caixa': [np.round(gl.min(0), 3).tolist(), np.round(gl.max(0), 3).tolist()], 'pecas': tabela}
open('../public/modelos/robo.bin', 'wb').write(bin_); json.dump(info, open('../public/modelos/robo.json', 'w'))
print('triângulos:', tot, '| arquivo:', round(len(bin_) / 1048576, 2), 'MB'); print({k: (round(v, 4) if isinstance(v, float) else v) for k, v in info.items() if k != 'pecas'})
