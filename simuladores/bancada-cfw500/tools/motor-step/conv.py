import sys, json, time, pickle
import numpy as np
from ler import pecas
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
DEF, ANG = float(sys.argv[1]), float(sys.argv[2])
def malha(sh):
    BRepMesh_IncrementalMesh(sh, DEF, False, ANG, True)
    V, I = [], []; ex = TopExp_Explorer(sh, TopAbs_FACE)
    while ex.More():
        f = TopoDS.Face(ex.Current()); loc = TopLoc_Location(); tri = BRep_Tool.Triangulation_s(f, loc)
        if tri is not None:
            tr = loc.Transformation(); base = len(V); rev = f.Orientation() == TopAbs_REVERSED
            for i in range(1, tri.NbNodes() + 1): p = tri.Node(i).Transformed(tr); V.append((p.X(), p.Y(), p.Z()))
            for i in range(1, tri.NbTriangles() + 1):
                a, b, c = tri.Triangle(i).Get(); I.append((base + a - 1, base + c - 1, base + b - 1) if rev else (base + a - 1, base + b - 1, base + c - 1))
        ex.Next()
    return np.array(V, dtype=np.float64).reshape(-1, 3), np.array(I, dtype=np.int64).reshape(-1, 3)
t0 = time.time(); mont = pecas('/mnt/user-data/uploads/motor_inducao_gaiola_montado.step'); offs = json.load(open('offs.json'))
out, tv, tt = [], 0, 0
for p, o in zip(mont, offs):
    assert p['nome'] == o['nome']; V, I = malha(p['shape']); tv += len(V); tt += len(I)
    out.append(dict(nome=p['nome'], k=o['k'], cor=p['cor'], off=o['off'], V=V, I=I))
    if o['k'] == 0: print(f"{p['nome'][:32]:32s} verts {len(V):6d} tris {len(I):6d}")
print('TOTAL verts', tv, 'tris', tt, 'tempo', round(time.time() - t0, 1), 's'); pickle.dump(out, open('/tmp/motor_malha.pkl', 'wb'))
