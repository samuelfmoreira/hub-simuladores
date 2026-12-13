#!/usr/bin/env python3
"""Converte as malhas visuais do Yaskawa Motoman GP25 (repositório ros-industrial/motoman, pacote
motoman_gp25_support, licença BSD-3-Clause) para o arquivo compacto public/modelos/gp25.bin usado pela cena 3D.

Uso:  python3 tools/converter-modelo.py <pasta .../motoman_gp25_support/meshes/gp25/visual>
Precisa de: pip install pycollada numpy.   Só é necessário rodar de novo se o modelo de origem mudar.

No pacote da ROS-Industrial cada malha já vem no sistema do seu elo (o mesmo da junta no URDF), em metros.
Aqui só passam para mm; as cotas das juntas (505 / 150 / 760 / 795 + 200 / 100 mm) ficam em src/cinematica.js e na cena.
Formato: [uint32 tamanho do cabeçalho][cabeçalho JSON][dados]; por grupo: posições int16 (quantizadas na caixa do
grupo), normais int8 e índices uint16/uint32."""
import collada, numpy as np, json, struct, sys, os

ORIGEM = sys.argv[1]
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'modelos', 'gp25.bin')
ELOS = [('base', 'base_link'), ('s', 'link_1_s'), ('l', 'link_2_l'), ('u', 'link_3_u'), ('r', 'link_4_r'), ('b', 'link_5_b'), ('t', 'link_6_t')]

def normais_suaves(v, vinco_graus=38.0):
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

cab, blobs, pos = {'modelo': 'MOTOMAN GP25', 'fonte': 'ros-industrial/motoman (motoman_gp25_support), BSD-3-Clause', 'elos': []}, [], 0
tot_t = 0
for nome, arq in ELOS:
    m = collada.Collada(os.path.join(ORIGEM, arq + '.dae'))
    grupos = {}
    for g in m.scene.objects('geometry'):
        for p in g.primitives():
            if isinstance(p, collada.lineset.BoundLineSet): continue
            tri = p if isinstance(p, collada.triangleset.BoundTriangleSet) else p.triangleset()
            cor = tuple(round(float(c), 4) for c in tri.material.effect.diffuse[:3])
            v = tri.vertex[tri.vertex_index].reshape(-1, 3) * 1000.0          # m -> mm
            grupos.setdefault(cor, []).append(v)
    elo = {'nome': nome, 'grupos': []}
    for cor, vs in grupos.items():
        v = np.concatenate(vs)
        n = normais_suaves(v)
        mn, mx = v.min(0), v.max(0); tam = np.maximum(mx - mn, 1e-6)
        qv = np.round((v - mn) / tam * 65535 - 32768).astype(np.int16); qn = np.round(n * 127).astype(np.int8)
        chave = np.concatenate([qv.astype(np.int32), qn.astype(np.int32)], axis=1)
        _, prim, inv = np.unique(chave, axis=0, return_index=True, return_inverse=True)
        qv, qn = qv[prim], qn[prim]; idx = inv.reshape(-1)
        tipo = 'u16' if len(qv) < 65536 else 'u32'; bi = idx.astype(np.uint16 if tipo == 'u16' else np.uint32).tobytes()
        offs = []
        for b in [qv.tobytes(), qn.tobytes(), bi]:
            pad = (-pos) % 4; blobs.append(b'\0' * pad); pos += pad; offs.append(pos); blobs.append(b); pos += len(b)
        elo['grupos'].append({'cor': cor, 'nv': int(len(qv)), 'ni': int(len(idx)), 'idx': tipo, 'min': [round(float(x), 3) for x in mn], 'tam': [round(float(x), 3) for x in tam], 'oPos': offs[0], 'oNor': offs[1], 'oIdx': offs[2]})
        tot_t += len(idx) // 3
    cab['elos'].append(elo)
    tudo = np.concatenate([np.concatenate(g) for g in grupos.values()])
    print(f'{nome:5} {arq:10} cores {[c for c in grupos]}  caixa local (mm): {tudo.min(0).round(0)} .. {tudo.max(0).round(0)}')
j = json.dumps(cab, separators=(',', ':')).encode('utf-8'); j += b' ' * ((-len(j)) % 4)
with open(SAIDA, 'wb') as f:
    f.write(struct.pack('<I', len(j))); f.write(j); f.write(b''.join(blobs))
print(f'{tot_t} triângulos, {os.path.getsize(SAIDA) / 1024:.0f} kB -> {os.path.normpath(SAIDA)}')
