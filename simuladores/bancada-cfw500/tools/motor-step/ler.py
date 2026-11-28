import sys, json, time
from OCP.STEPCAFControl import STEPCAFControl_Reader
from OCP.TDocStd import TDocStd_Document
from OCP.TCollection import TCollection_ExtendedString
from OCP.XCAFDoc import XCAFDoc_DocumentTool, XCAFDoc_ColorType
from OCP.TDF import TDF_Label
from OCP.collections import Sequence_TDF_Label as TDF_LabelSequence
from OCP.TDataStd import TDataStd_Name
from OCP.Quantity import Quantity_Color
from OCP.BRepMesh import BRepMesh_IncrementalMesh
from OCP.TopExp import TopExp_Explorer
from OCP.TopAbs import TopAbs_FACE, TopAbs_REVERSED
from OCP.BRep import BRep_Tool
from OCP.TopLoc import TopLoc_Location
from OCP.TopoDS import TopoDS
from OCP.Bnd import Bnd_Box
from OCP.BRepBndLib import BRepBndLib
from OCP.IFSelect import IFSelect_RetDone

def carrega(arq):
    doc = TDocStd_Document(TCollection_ExtendedString('doc'))
    rd = STEPCAFControl_Reader(); rd.SetNameMode(True); rd.SetColorMode(True)
    assert rd.ReadFile(arq) == IFSelect_RetDone; rd.Transfer(doc)
    st = XCAFDoc_DocumentTool.ShapeTool_s(doc.Main()); ct = XCAFDoc_DocumentTool.ColorTool_s(doc.Main())
    return doc, st, ct
def nome(lab):
    n = TDataStd_Name()
    return n.Get().ToExtString() if lab.FindAttribute(TDataStd_Name.GetID_s(), n) else ''
def percorre(st, ct, lab, loc, nivel, out, caminho):
    ref = TDF_Label(); eh_ref = st.IsReference_s(lab)
    alvo = lab
    if eh_ref: st.GetReferredShape_s(lab, ref); alvo = ref
    l2 = loc.Multiplied(st.GetLocation_s(lab)) if eh_ref else loc
    nm = nome(alvo) or nome(lab)
    filhos = TDF_LabelSequence(); st.GetComponents_s(alvo, filhos)
    if filhos.Length() and st.IsAssembly_s(alvo):
        for i in range(1, filhos.Length() + 1): percorre(st, ct, filhos.Value(i), l2, nivel + 1, out, caminho + [nm])
    else:
        sh = st.GetShape_s(alvo).Moved(l2)
        cor = Quantity_Color(); tem = ct.GetColor_s(alvo, XCAFDoc_ColorType.XCAFDoc_ColorSurf, cor) or ct.GetColor_s(alvo, XCAFDoc_ColorType.XCAFDoc_ColorGen, cor)
        out.append({'nome': nm, 'caminho': caminho, 'shape': sh, 'cor': (cor.Red(), cor.Green(), cor.Blue()) if tem else None})
def pecas(arq):
    doc, st, ct = carrega(arq); livres = TDF_LabelSequence(); st.GetFreeShapes(livres); out = []
    for i in range(1, livres.Length() + 1): percorre(st, ct, livres.Value(i), TopLoc_Location(), 0, out, [])
    return out
if __name__ == '__main__':
    t = time.time(); ps = pecas(sys.argv[1]); print(len(ps), 'folhas em', round(time.time() - t, 1), 's')
    for p in ps:
        b = Bnd_Box(); BRepBndLib.Add_s(p['shape'], b); mn, mx = b.CornerMin(), b.CornerMax(); x0, y0, z0, x1, y1, z1 = mn.X(), mn.Y(), mn.Z(), mx.X(), mx.Y(), mx.Z()
        print(f"{p['nome'][:34]:34s} {'/'.join(p['caminho'][-1:]):18s} x[{x0:7.1f},{x1:7.1f}] y[{y0:7.1f},{y1:7.1f}] z[{z0:7.1f},{z1:7.1f}] cor={None if not p['cor'] else tuple(round(c,2) for c in p['cor'])}")
