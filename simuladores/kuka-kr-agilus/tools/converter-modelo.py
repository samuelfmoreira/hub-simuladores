#!/usr/bin/env python3
"""Converte as malhas visuais do KUKA KR 10 R1100-2 (repositório kroshu/kuka_robot_descriptions, pacote
kuka_agilus_support, licença Apache-2.0) para o arquivo compacto public/modelos/kr10_r1100_2.bin usado pela cena 3D.

Uso:  python3 tools/converter-modelo.py <pasta .../meshes/kr10_r1100_2/visual>
Precisa de: pip install pycollada numpy.   Só é necessário rodar de novo se o modelo de origem mudar.

As malhas vêm no sistema da base do robô, na pose (A1..A6) = (0, -90, 90, 0, 0, 0), em metros.
Aqui cada elo é levado para o sistema da sua junta (mm), o mesmo usado em src/cinematica.js:
  cotas 400 / 25 / 560 / 25 / 515 / 90 mm (iguais às do URDF do fabricante).
Formato: [uint32 tamanho do cabeçalho][cabeçalho JSON][dados]; por grupo: posições int16 (quantizadas na caixa do
grupo), normais int8 e índices uint16/uint32."""
import collada, numpy as np, json, struct, sys, os

ORIGEM = sys.argv[1]
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'modelos', 'kr10_r1100_2.bin')
# origem de cada junta na pose (0,-90,90,0,0,0) e rotação do sistema local (colunas = eixos locais em base)
RY_M90 = np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0]], float)          # Ry(-90°)
I = np.eye(3)
ELOS = [('base', 'base_link', [0, 0, 0], I), ('a1', 'link_1', [0, 0, 0], I), ('a2', 'link_2', [25, 0, 400], RY_M90), ('a3', 'link_3', [25, 0, 960], I),
        ('a4', 'link_4', [25, 0, 985], I), ('a5', 'link_5', [540, 0, 985], I), ('a6', 'link_6', [540, 0, 985], I)]

def normais_suaves(v, vinco_graus=38.0):
    """Normais suavizadas: em cada canto, média (ponderada pela área) das faces vizinhas que fazem menos de
    'vinco' graus com a face do canto. Tira o aspecto facetado da malha CAD sem arredondar as arestas vivas."""
    f = v.reshape(-1, 3, 3); fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); area = np.linalg.norm(fn, axis=1); fu = fn / np.maximum(area[:, None], 1e-12)
    _, ids = np.unique(np.round(v * 50).astype(np.int64), axis=0, return_inverse=True); ids = ids.reshape(-1)
    ordem = np.argsort(ids, kind='stable'); cortes = np.flatnonzero(np.diff(ids[ordem])) + 1
    out = np.zeros_like(v); cosv = np.cos(np.radians(vinco_graus))
    for grupo in np.split(ordem, cortes):
        faces = grupo // 3; N = fu[faces]; W = fn[faces]
        viz = (N @ N.T) > cosv
        out[grupo] = viz.astype(float) @ W
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
    return out

cab, blobs, pos = {'modelo': 'KR 10 R1100-2', 'fonte': 'kroshu/kuka_robot_descriptions (kuka_agilus_support), Apache-2.0', 'elos': []}, [], 0
tot_t = 0
for nome, arq, org, Rl in ELOS:
    m = collada.Collada(os.path.join(ORIGEM, arq + '.dae'))
    grupos = {}
    for g in m.scene.objects('geometry'):
        for p in g.primitives():
            tri = p if isinstance(p, collada.triangleset.BoundTriangleSet) else p.triangleset()
            cor = tuple(round(float(c), 4) for c in tri.material.effect.diffuse[:3])
            v = tri.vertex[tri.vertex_index].reshape(-1, 3) * 1000.0          # m -> mm, base
            n = tri.normal[tri.normal_index].reshape(-1, 3)
            v = (v - np.array(org)) @ Rl                                     # base -> local: Rlᵀ·(v - org)
            n = n @ Rl
            grupos.setdefault(cor, [[], []]); grupos[cor][0].append(v); grupos[cor][1].append(n)
    elo = {'nome': nome, 'grupos': []}
    for cor, (vs, ns) in grupos.items():
        v = np.concatenate(vs)
        n = normais_suaves(v)
        mn, mx = v.min(0), v.max(0); tam = np.maximum(mx - mn, 1e-6)
        qv = np.round((v - mn) / tam * 65535 - 32768).astype(np.int16); qn = np.round(n * 127).astype(np.int8)
        chave = np.concatenate([qv.astype(np.int32), qn.astype(np.int32)], axis=1)
        _, prim, inv = np.unique(chave, axis=0, return_index=True, return_inverse=True)
        qv, qn = qv[prim], qn[prim]; idx = inv.reshape(-1)
        tipo = 'u16' if len(qv) < 65536 else 'u32'; bi = idx.astype(np.uint16 if tipo == 'u16' else np.uint32).tobytes()
        partes = [qv.tobytes(), qn.tobytes(), bi]; offs = []
        for b in partes:
            pad = (-pos) % 4; blobs.append(b'\0' * pad); pos += pad; offs.append(pos); blobs.append(b); pos += len(b)
        elo['grupos'].append({'cor': cor, 'nv': int(len(qv)), 'ni': int(len(idx)), 'idx': tipo, 'min': [round(float(x), 3) for x in mn], 'tam': [round(float(x), 3) for x in tam], 'oPos': offs[0], 'oNor': offs[1], 'oIdx': offs[2]})
        tot_t += len(idx) // 3
    cab['elos'].append(elo)
    print(f'{nome:5} {arq:10} grupos {len(elo["grupos"])}  caixa local (mm): {np.concatenate([np.concatenate(g[0]) for g in grupos.values()]).min(0).round(0)} .. {np.concatenate([np.concatenate(g[0]) for g in grupos.values()]).max(0).round(0)}')
j = json.dumps(cab, separators=(',', ':')).encode('utf-8'); j += b' ' * ((-len(j)) % 4)
with open(SAIDA, 'wb') as f:
    f.write(struct.pack('<I', len(j))); f.write(j); f.write(b''.join(blobs))
print(f'{tot_t} triângulos, {os.path.getsize(SAIDA) / 1024:.0f} kB -> {os.path.normpath(SAIDA)}')
