# Converte o STEP do motor (motor_inducao_gaiola_montado_reconstruido.step) em malha leve para o three.js: public/models/motor.json + motor.bin
# Uso: pip install cadquery-ocp numpy ; python3 tools/converter-motor.py <arquivo.step> public/models/motor 0.1 0.3 38
# (so as pecas que aparecem com o motor montado; o CAD veio facetado, entao as normais sao suavizadas ate 38 graus)
import sys, json, time, struct
import numpy as np
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool
from OCP.TDF import TDF_Label
from OCP.collections import Sequence_TDF_Label
from OCP.TDataStd import TDataStd_Name
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.TopExp import TopExp_Explorer
from OCP.TopoDS import TopoDS
from OCP.TopLoc import TopLoc_Location
from OCP.BRep import BRep_Tool
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.IFSelect import IFSelect_RetDone

SRC, OUT, LIN, ANG = sys.argv[1], sys.argv[2], float(sys.argv[3]), float(sys.argv[4])
# peça -> (grupo, gira com o eixo?)   | peças internas (não aparecem com o motor montado) ficam de fora
GRUPO = {
  '01_CARCACA': ('pintura', 0), '10_TAMPA_DIANTEIRA': ('pintura', 0), '14_TAMPA_TRASEIRA': ('pintura', 0),
  '20_CAIXA_DE_LIGACAO': ('pintura', 0), '25_TAMPA_DA_CAIXA': ('pintura', 0),
  '16_TAMPA_DEFLETORA': ('defletora', 0), '18_ANEL_VRING': ('borracha', 0), '24_JUNTA_DE_VEDACAO': ('borracha', 0),
  '15_PARAFUSO_M6_TAMPA': ('parafuso', 0), '17_PARAFUSO_M5_DEFLETORA': ('parafuso', 0), '26_PARAFUSO_M5_TAMPA_CAIXA': ('parafuso', 0),
  '19_OLHAL_M8': ('parafuso', 0), '27_PRENSA_CABO_M20': ('prensa', 0), '28_PLACA_DE_IDENTIFICACAO': ('placa', 0),
  '06_EIXO': ('eixo', 1), '07_CHAVETA': ('eixo', 1), '11_VENTILADOR': ('ventilador', 1),
}
def grupo_de(nome):
    for k, v in GRUPO.items():
        if nome == k or nome.startswith(k + '_'): return v
    return None

t0 = time.time()
doc = TDocStd_Document(TCollection_ExtendedString('x'))
r = STEPCAFControl_Reader(); r.SetNameMode(True)
assert r.ReadFile(SRC) == IFSelect_RetDone
r.Transfer(doc)
st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main())
def nome(l):
    n = TDataStd_Name()
    return n.Get().ToExtString() if l.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
free = Sequence_TDF_Label(); st.GetFreeShapes(free)
comps = Sequence_TDF_Label(); st.GetComponents_s(free.Value(1), comps)
acc = {}   # (grupo, gira) -> listas
usadas, fora = [], []
for i in range(1, comps.Length() + 1):
    c = comps.Value(i); n = nome(c); g = grupo_de(n)
    if not g: fora.append(n); continue
    usadas.append(n)
    shape = st.GetShape_s(c)
    BRepMesh_IncrementalMesh(shape, LIN, False, ANG, True)
    P = acc.setdefault(g, [])
    ex = TopExp_Explorer(shape, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current()); loc = TopLoc_Location()
        tri = BRep_Tool.Triangulation_s(f, loc)
        ex.Next()
        if tri is None: continue
        trsf = loc.Transformation(); nn = tri.NbNodes(); nt = tri.NbTriangles()
        pts = np.empty((nn, 3))
        for k in range(1, nn + 1):
            p = tri.Node(k).Transformed(trsf); pts[k - 1] = (p.X(), p.Y(), p.Z())
        idx = np.empty((nt, 3), dtype=np.int64)
        for k in range(1, nt + 1):
            t = tri.Triangle(k); idx[k - 1] = (t.Value(1) - 1, t.Value(2) - 1, t.Value(3) - 1)
        if f.Orientation() == TopAbs_REVERSED: idx = idx[:, ::-1]
        P.append(pts[idx].reshape(-1, 3))   # 3 cantos por triangulo (as normais sao calculadas depois, por peca)
print('pecas usadas:', len(usadas), '| de fora (internas):', ', '.join(fora))
# eixos: CAD = eixo do motor em X, caixa de ligacao em +Z (mm)  ->  three: eixo em Z, caixa em +Y, ponta de eixo em -Z? decidimos na cena; aqui: x'=Y, y'=Z, z'=X (metros)
def conv(a): return np.stack([a[:, 1], a[:, 2], a[:, 0]], axis=1)
COS = np.cos(np.radians(float(sys.argv[5]) if len(sys.argv) > 5 else 38))
def suavizar(c):
    # c: (T*3, 3) cantos. O CAD veio facetado (so planos): faces vizinhas com angulo pequeno recebem normal comum (curva lisa);
    # quinas de verdade (aletas, rebaixos) continuam vivas.
    tri = c.reshape(-1, 3, 3)
    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(fn, axis=1)
    ok = ar > 1e-9; tri, fn, ar = tri[ok], fn[ok], ar[ok]
    un = fn / ar[:, None]
    c = tri.reshape(-1, 3); cf = np.repeat(fn, 3, axis=0); cu = np.repeat(un, 3, axis=0)
    _, pid = np.unique(np.round(c * 2000).astype(np.int64), axis=0, return_inverse=True); pid = pid.reshape(-1)
    order = np.argsort(pid, kind='stable'); ps = pid[order]
    cortes = np.flatnonzero(np.diff(ps)) + 1
    out = np.empty_like(c)
    for g in np.split(order, cortes):
        if len(g) == 1: out[g] = cu[g]; continue
        m = (cu[g] @ cu[g].T) > COS
        v = m.astype(float) @ cf[g]
        out[g] = v / np.maximum(np.linalg.norm(v, axis=1), 1e-12)[:, None]
    return c, out
allp = np.concatenate([np.concatenate(P) for P in acc.values()])
lo, hi = allp.min(0), allp.max(0)
blob = bytearray(); grupos = []; tot = 0
for (g, gira), P in acc.items():
    p, n = suavizar(np.concatenate(P)); ix = np.arange(len(p)).reshape(-1, 3)
    # solda vertices identicos (posicao+normal quantizadas) para reduzir
    q = np.round((p - lo) / (hi - lo).max() * 65535).astype(np.uint16)
    nq = np.clip(np.round(n * 127), -127, 127).astype(np.int8)
    key = np.concatenate([q.view(np.uint8).reshape(len(q), 6), nq.view(np.uint8)], axis=1)
    _, first, inv = np.unique(key, axis=0, return_index=True, return_inverse=True)
    q, nq, ix = q[first], nq[first], inv.reshape(-1)[ix]
    ok = (ix[:, 0] != ix[:, 1]) & (ix[:, 1] != ix[:, 2]) & (ix[:, 0] != ix[:, 2]); ix = ix[ok]
    q = np.stack([q[:, 1], q[:, 2], q[:, 0]], axis=1); nq = np.stack([nq[:, 1], nq[:, 2], nq[:, 0]], axis=1)
    while len(blob) % 4: blob.append(0)
    o_p = len(blob); blob += q.astype('<u2').tobytes()
    while len(blob) % 4: blob.append(0)
    o_n = len(blob); blob += nq.tobytes()
    while len(blob) % 4: blob.append(0)
    o_i = len(blob); blob += ix.astype('<u4').tobytes()
    grupos.append({'nome': g, 'gira': bool(gira), 'verts': int(len(q)), 'tris': int(len(ix)), 'pos': o_p, 'nor': o_n, 'idx': o_i})
    tot += len(ix); print(f'  {g:11s} gira={gira} verts={len(q):6d} tris={len(ix):6d}')
esc = float((hi - lo).max()) / 65535 / 1000   # passo da quantizacao, em metros
cab = {'formato': 'motor-malha-1', 'origem': 'motor_inducao_gaiola_montado_reconstruido.step', 'unidade': 'm',
       'eixos': 'Z = eixo do motor (ponta de eixo em +Z), Y = para cima (caixa de ligacao)',
       'min': [float(lo[1]) / 1000, float(lo[2]) / 1000, float(lo[0]) / 1000], 'passo': esc,
       'caixaMm': {'min': [float(v) for v in lo], 'max': [float(v) for v in hi]}, 'grupos': grupos, 'triangulos': tot}
open(OUT + '.json', 'w').write(json.dumps(cab, indent=1)); open(OUT + '.bin', 'wb').write(blob)
print('triangulos:', tot, '| bin:', round(len(blob) / 1024), 'kB | tempo', round(time.time() - t0, 1), 's')
