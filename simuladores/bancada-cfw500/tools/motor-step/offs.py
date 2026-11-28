import json, numpy as np
from ler import pecas
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
def caixa(sh):
    b = Bnd_Box(); BRepBndLib.Add_s(sh, b); a, c = b.CornerMin(), b.CornerMax(); return np.array([a.X(), a.Y(), a.Z()]), np.array([c.X(), c.Y(), c.Z()])
mont = pecas('/mnt/user-data/uploads/motor_inducao_gaiola_montado.step'); expl = pecas('/mnt/user-data/uploads/motor_inducao_gaiola_explodido.step')
ex_por = {}
for p in expl:
    if p['nome'][:2].isdigit(): ex_por.setdefault(p['nome'], []).append(p)
    else: a, b = caixa(p['shape']); print('extra', p['nome'], a.round(0), b.round(0))
res, usados = [], {}
for p in mont:
    k = usados.get(p['nome'], 0); usados[p['nome']] = k + 1; a0, a1 = caixa(p['shape']); e = ex_por[p['nome']][k]; b0, b1 = caixa(e['shape'])
    off = (b0 + b1) / 2 - (a0 + a1) / 2; dif = float(np.abs((b1 - b0) - (a1 - a0)).max())
    res.append(dict(nome=p['nome'], k=k, off=[round(float(x), 2) for x in off], dif=round(dif, 3)))
    if k == 0: print(f"{p['nome'][:32]:32s} desloc ({off[0]:7.1f},{off[1]:7.1f},{off[2]:7.1f}) dif {dif:.2f}")
json.dump(res, open('offs.json', 'w'))
