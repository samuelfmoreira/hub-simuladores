#!/usr/bin/env python3
"""Converte as malhas visuais do Universal Robots UR5e (as mesmas do simulador UR5e do HUB, pacote "ur_description",
licença BSD-3-Clause) do formato DAE para o binário compacto public/modelos/ur5e.bin, no mesmo formato dos modelos
kr10_r1100_2.bin e gp25.bin do HUB: [uint32 tamanho do cabeçalho][cabeçalho JSON][dados]; por grupo: posições int16
(quantizadas na caixa do grupo), normais int8 e índices uint16/uint32. Cada elo sai no sistema da sua junta do URDF, em mm.

Uso:  python3 tools/converter-ur5e.py <pasta com base.dae, shoulder.dae, ... wrist3.dae>
Precisa de: pip install pycollada numpy. Só é preciso rodar de novo se o modelo de origem mudar."""
import collada, numpy as np, json, struct, sys, os, math

ORIGEM = sys.argv[1]
SAIDA = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'modelos', 'ur5e.bin')
P = math.pi
# origem "visual" de cada malha no URDF (x, y, z, roll, pitch, yaw), como no simulador UR5e do HUB
ELOS = [('base', [0, 0, 0, 0, 0, P]), ('shoulder', [0, 0, 0, 0, 0, P]), ('upperarm', [0, 0, 0.138, P / 2, 0, -P / 2]), ('forearm', [0, 0, 0.007, P / 2, 0, -P / 2]),
        ('wrist1', [0, 0, -0.127, P / 2, 0, 0]), ('wrist2', [0, 0, -0.0997, 0, 0, 0]), ('wrist3', [0, -0.0005, -0.0989, P / 2, 0, 0])]
MATS = ['JointGrey', 'LinkGrey', 'URBlue', 'Black']

def rpy(x, y, z, r, p, w):
    cr, sr, cp, sp, cy, sy = math.cos(r), math.sin(r), math.cos(p), math.sin(p), math.cos(w), math.sin(w)
    return np.array([[cy * cp, cy * sp * sr - sy * cr, cy * sp * cr + sy * sr], [sy * cp, sy * sp * sr + cy * cr, sy * sp * cr - cy * sr], [-sp, cp * sr, cp * cr]]), np.array([x, y, z])

def normais_suaves(v, vinco_graus=42.0):
    f = v.reshape(-1, 3, 3); fn = np.cross(f[:, 1] - f[:, 0], f[:, 2] - f[:, 0]); area = np.linalg.norm(fn, axis=1); fu = fn / np.maximum(area[:, None], 1e-12)
    _, ids = np.unique(np.round(v * 50).astype(np.int64), axis=0, return_inverse=True); ids = ids.reshape(-1)
    ordem = np.argsort(ids, kind='stable'); cortes = np.flatnonzero(np.diff(ids[ordem])) + 1
    out = np.zeros_like(v); cosv = np.cos(np.radians(vinco_graus))
    for grupo in np.split(ordem, cortes):
        faces = grupo // 3; N = fu[faces]; W = fn[faces]
        out[grupo] = ((N @ N.T) > cosv).astype(float) @ W
    out /= np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-12)
    return out

cab, blobs, pos, tot = {'modelo': 'UR5e', 'fonte': 'Universal Robots ur_description, BSD-3-Clause', 'elos': []}, [], 0, 0
for nome, org in ELOS:
    m = collada.Collada(os.path.join(ORIGEM, nome + '.dae')); R, t = rpy(*org); grupos = {}
    for g in m.scene.objects('geometry'):
        for p in g.primitives():
            if isinstance(p, collada.lineset.BoundLineSet): continue
            tri = p if isinstance(p, collada.triangleset.BoundTriangleSet) else p.triangleset()
            nm = (getattr(tri.material, 'name', '') or '') + ' ' + (getattr(tri.material, 'id', '') or ''); mat = next((k for k in MATS if k in nm), 'JointGrey')
            v = tri.vertex[tri.vertex_index].reshape(-1, 3) @ R.T + t
            grupos.setdefault(mat, []).append(v * 1000.0)                      # m -> mm
    elo = {'nome': nome, 'grupos': []}
    for mat, vs in grupos.items():
        v = np.concatenate(vs); n = normais_suaves(v); mn, mx = v.min(0), v.max(0); tam = np.maximum(mx - mn, 1e-6)
        qv = np.round((v - mn) / tam * 65535 - 32768).astype(np.int16); qn = np.round(n * 127).astype(np.int8)
        _, prim, inv = np.unique(np.concatenate([qv.astype(np.int32), qn.astype(np.int32)], axis=1), axis=0, return_index=True, return_inverse=True)
        qv, qn = qv[prim], qn[prim]; idx = inv.reshape(-1); tipo = 'u16' if len(qv) < 65536 else 'u32'; offs = []
        for b in [qv.tobytes(), qn.tobytes(), idx.astype(np.uint16 if tipo == 'u16' else np.uint32).tobytes()]:
            pad = (-pos) % 4; blobs.append(b'\0' * pad); pos += pad; offs.append(pos); blobs.append(b); pos += len(b)
        elo['grupos'].append({'mat': mat, 'nv': int(len(qv)), 'ni': int(len(idx)), 'idx': tipo, 'min': [round(float(x), 3) for x in mn], 'tam': [round(float(x), 3) for x in tam], 'oPos': offs[0], 'oNor': offs[1], 'oIdx': offs[2]})
        tot += len(idx) // 3
    cab['elos'].append(elo); tudo = np.concatenate([np.concatenate(g) for g in grupos.values()])
    print(f'{nome:9} mats {list(grupos)}  caixa (mm): {tudo.min(0).round(0)} .. {tudo.max(0).round(0)}')
j = json.dumps(cab, separators=(',', ':')).encode('utf-8'); j += b' ' * ((-len(j)) % 4)
with open(SAIDA, 'wb') as f: f.write(struct.pack('<I', len(j))); f.write(j); f.write(b''.join(blobs))
print(f'{tot} triângulos, {os.path.getsize(SAIDA) / 1024:.0f} kB -> {os.path.normpath(SAIDA)}')
