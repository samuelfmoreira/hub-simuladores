#!/usr/bin/env python3
"""
Gera public/modelos/pessoa.bin + pessoa.json: o corpo de quem anda pela célula no modo "Sou uma pessoa".

Origem: a malha-base humana do projeto MakeHuman (base.obj), liberada em domínio público (CC0) em 2020:
    https://github.com/makehumancommunity/makehuman  ->  makehuman/data/3dobjs/base.obj
Uso:  python3 tools/converter-pessoa.py caminho/para/base.obj        (precisa de numpy)

O que este conversor faz com a malha:
  1. usa só o corpo (descarta os auxiliares de roupa, cabelo, dentes etc.) e lê a posição das articulações;
  2. coloca em pose de quem está parado em pé: fecha as pernas e desce os braços (a malha original vem de pernas e braços abertos);
  3. "veste": pinta por região (camisa, colete refletivo com faixas, cinto, calça, luvas, pele) e engrossa as regiões de roupa;
  4. corta os pés (a cena desenha botas de segurança no lugar) e separa a cabeça do corpo (a cabeça não é desenhada na câmera de quem anda);
  5. põe em metros, de frente para -z, pés em y = 0 e OLHOS em x = 0, z = 0, a 1,65 m: é onde fica a câmera.
Formato do .bin, por peça (igual ao robo.bin, mais a cor): posições Float32 x3, normais Int8 x3, cores Uint8 x3, índices Uint32.
"""
import sys, os, json, collections
import numpy as np

OLHOS = 1.65
src = sys.argv[1] if len(sys.argv) > 1 else 'base.obj'
V, G, g = [], collections.OrderedDict(), None
for l in open(src, encoding='utf-8', errors='ignore'):
    if l.startswith('v '): V.append([float(t) for t in l.split()[1:4]])
    elif l.startswith('g '): g = l.split()[1]; G.setdefault(g, [])
    elif l.startswith('f '): G[g].append([int(t.split('/')[0]) - 1 for t in l.split()[1:]])
V = np.array(V)
junta = lambda n: V[sorted({i for f in G['joint-' + n] for i in f})].mean(axis=0)
faces = G['body']
usados = np.array(sorted({i for f in faces for i in f})); novo = -np.ones(len(V), int); novo[usados] = np.arange(len(usados))
P0 = V[usados].copy(); F = [[novo[i] for i in f] for f in faces]
tri = np.array([t for f in F for t in ([f[0], f[1], f[2]], [f[0], f[2], f[3]] if len(f) == 4 else None) if t is not None])
suave = lambda u, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((u - a) / (b - a), 0, 1))

# ---------------- campos usados para separar regiões e para a pose (na malha original, em decímetros; tudo espelhado para o lado esquerdo)
S, E, W, H = junta('l-shoulder'), junta('l-elbow'), junta('l-hand'), junta('l-upper-leg')
d = (E - S) / np.linalg.norm(E - S); fa = (W - E) / np.linalg.norm(W - E)
def campos(P0):
    X = np.abs(P0[:, 0]); Pm = P0.copy(); Pm[:, 0] = X; rel = Pm - S; t = rel @ d; perp = np.linalg.norm(rel - np.outer(t, d), axis=1)
    braco = (((t > 1.2) & (X > 2.2)) | ((perp < 1.1) & (X > 1.25) & (t > -0.7))) & (P0[:, 1] > 0.2)      # (acima do quadril: tornozelo não é braço)
    wB = np.where(braco, suave(t, -0.6, 0.9), 0.0)
    mao = braco & (((Pm - W) @ fa) > -0.15) & (np.linalg.norm(Pm - W, axis=1) < 2.6)
    wP = suave(H[1] + 0.4 - P0[:, 1], 0, 1.6) * suave(X, 0.0, 0.5)
    decote = P0[:, 1] - (5.25 - np.maximum(0, 0.85 - X) * 1.0)                      # < 0 = abaixo da linha do decote em V do colete
    return dict(X=X, y=P0[:, 1], z=P0[:, 2], wB=wB, mao=mao, wP=wP, decote=decote)

# Corta os triângulos exatamente nas linhas onde uma região encontra a outra (barra do colete, faixas, cinto, cava, decote, gola).
# Sem isso a divisa seguiria os vértices da malha e a roupa sairia serrilhada.
def cortar(P0, tri, nome, nivel):
    f = campos(P0)[nome] - nivel; f[np.abs(f) < 1e-7] = 0; novos, cache, saida = [], {}, []
    def meio(i, j):
        k = (min(i, j), max(i, j))
        if k not in cache: u = f[i] / (f[i] - f[j]); novos.append(P0[i] + (P0[j] - P0[i]) * u); cache[k] = len(P0) + len(novos) - 1
        return cache[k]
    for a, b, c in tri:
        sg = (np.sign(f[a]), np.sign(f[b]), np.sign(f[c]))
        if min(sg) >= 0 or max(sg) <= 0: saida.append((a, b, c)); continue
        for _ in range(3):                                                           # gira até o vértice "sozinho" ficar em a
            if (sg[0] > 0) != (sg[1] > 0) and (sg[0] > 0) != (sg[2] > 0) and sg[0] != 0: break
            a, b, c = b, c, a; sg = (sg[1], sg[2], sg[0])
        if sg[1] == 0: ac = meio(a, c); saida += [(a, b, ac), (b, c, ac)]
        elif sg[2] == 0: ab = meio(a, b); saida += [(a, ab, c), (ab, b, c)]
        else: ab, ac = meio(a, b), meio(a, c); saida += [(a, ab, ac), (ab, b, c), (ab, c, ac)]
    return (np.vstack([P0, np.array(novos)]) if novos else P0), np.array(saida)
CINTO, CAMISA, BARRA, GOLA, PESCOCO = 0.72, 0.98, 1.05, 5.52, 5.78
FAIXAS = [(1.8, 2.2), (2.9, 3.3)]
for nome, nivel in [('y', CINTO), ('y', CAMISA), ('y', BARRA), ('y', GOLA), ('y', PESCOCO), ('wB', 0.5), ('decote', 0.0)] + [('y', v) for ab in FAIXAS for v in ab]:
    P0, tri = cortar(P0, tri, nome, nivel)
c = campos(P0); y = c['y']; lado = np.where(P0[:, 0] >= 0, 1.0, -1.0)

# ---------------- região de cada triângulo, pelo seu centro
m3 = lambda v: v[tri].mean(axis=1)
yc, Xc, zc, wBc, dec = m3(y), m3(c['X']), m3(c['z']), m3(c['wB']), m3(c['decote'])
COR = dict(pele=(0xc8, 0x9c, 0x7d), cabelo=(0x2b, 0x21, 0x1a), camisa=(0x39, 0x43, 0x4f), colete=(0xe6, 0xe4, 0x1c), faixa=(0xcb, 0xcf, 0xd2), cinto=(0x1d, 0x1a, 0x17), calca=(0x2b, 0x3c, 0x5a), luva=(0x9c, 0x90, 0x7c))
GROSSO = dict(pele=0, cabelo=0.004, camisa=0.011, colete=0.02, faixa=0.02, cinto=0.016, calca=0.012, luva=0.004)
NOMES = list(COR); reg = np.full(len(tri), NOMES.index('calca'))
def poe(masc, nome): reg[masc] = NOMES.index(nome)
poe(yc > CINTO, 'cinto'); poe(yc > CAMISA, 'camisa')
colete = (wBc < 0.5) & (yc > BARRA) & (dec < 0) & (Xc < 2.1)
poe(colete, 'colete')
for a, b in FAIXAS: poe(colete & (yc > a) & (yc < b), 'faixa')
poe(wBc >= 0.5, 'camisa'); poe(c['mao'][tri].all(axis=1), 'luva')
poe(yc > PESCOCO, 'pele')
poe((yc > 5.98) & (((zc < 0.15) & (yc > 6.75)) | (yc > 8.0)), 'cabelo')

# ---------------- pose: gira braço em torno do ombro e perna em torno do quadril (eixo de frente para trás), com transição suave
def gira(P, centro, graus, peso):
    a = np.radians(graus) * lado; cs, sn = np.cos(a), np.sin(a); C = centro * np.stack([lado, np.ones_like(lado), np.ones_like(lado)], 1); r = P - C
    Q = np.stack([r[:, 0] * cs - r[:, 1] * sn, r[:, 0] * sn + r[:, 1] * cs, r[:, 2]], 1) + C
    return P + (Q - P) * peso[:, None]
P = gira(P0, S, -29.0, c['wB'])
P = gira(P, H, -8.2, c['wP'])

def normais(P):
    n = np.zeros_like(P); fn = np.cross(P[tri[:, 1]] - P[tri[:, 0]], P[tri[:, 2]] - P[tri[:, 0]])
    for k in range(3): np.add.at(n, tri[:, k], fn)
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12)
# ---------------- metros, frente para -z, pés no piso, olhos na origem (dois eixos invertidos = rotação: a ordem dos triângulos não muda)
olho = junta('l-eye'); chao = V[usados][:, 1].min(); esc = OLHOS / (olho[1] - chao)
M = np.stack([-P[:, 0], P[:, 1] - chao, olho[2] - P[:, 2]], 1) * esc
# espessura da roupa em cada vértice = a maior entre as regiões que se encontram nele (assim não abre fresta na divisa)
gro = np.zeros(len(M)); gt = np.array([GROSSO[NOMES[r]] for r in reg])
for k in range(3): np.maximum.at(gro, tri[:, k], gt)
N = normais(M); M = M + N * gro[:, None]; N = normais(M)
lin = lambda cor: np.array([(v / 255) ** 2.2 for v in cor])                                              # cor sRGB -> linear, como o three.js espera
sombra = 0.8 + 0.2 * np.clip(N[:, 1] + 0.9, 0, 1)                                                       # dobras viradas para baixo (axila, entre as pernas, queixo) um pouco mais escuras

yM = M[:, 1]; CORTE_PE = 0.115
def peca(nome, quais):
    # um vértice por (ponto, região): a cor muda de uma vez na divisa, a normal continua suave
    ft, fr = tri[quais], reg[quais]; chave = {}; pos, nor, cor, idx = [], [], [], []
    for (a, b, cc), r in zip(ft, fr):
        for v in (a, b, cc):
            k = (v, r)
            if k not in chave: chave[k] = len(pos); pos.append(M[v]); nor.append(N[v]); cor.append(lin(COR[NOMES[r]]) * sombra[v])
            idx.append(chave[k])
    return nome, np.array(pos, np.float32), np.clip(np.round(np.array(nor) * 127), -127, 127).astype(np.int8), np.clip(np.round(np.array(cor) * 255), 0, 255).astype(np.uint8), np.array(idx, np.uint32)
ty = y[tri]; CAB = 5.98
pecas = [peca('corpo', (ty.mean(axis=1) <= CAB) & (yM[tri].max(axis=1) > CORTE_PE)), peca('cabeca', ty.mean(axis=1) > CAB)]
cabeca = y > CAB; ehMao = c['mao']
print('maior distância de um vértice ao eixo do corpo (m):', round(float(np.abs(M[:, 0]).max()), 3), '| triângulos:', len(tri))

dst = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'modelos'); info, o = [], 0
with open(os.path.join(dst, 'pessoa.bin'), 'wb') as f:
    for nome, p, n, c, i in pecas:
        info.append(dict(peca=nome, o=o, v=len(p), i=i.size)); b = p.tobytes() + n.tobytes() + c.tobytes(); b += b'\0' * (-len(b) % 4) + i.tobytes(); f.write(b); o += len(b)
cab = M[cabeca]; tornoz = (junta('l-ankle'))
meta = dict(origem='MakeHuman base mesh (CC0)', olhos=OLHOS, altura=round(float(M[:, 1].max()), 3), pecas=info,
            cabeca=dict(topo=round(float(cab[:, 1].max()), 3), largura=round(float(cab[:, 0].max() - cab[:, 0].min()), 3), frente=round(float(cab[:, 2].min()), 3), tras=round(float(cab[:, 2].max()), 3)),
            canela=dict(x=round(float(np.abs(M[(yM > 0.12) & (yM < 0.17)][:, 0]).mean()), 3), z=round(float(M[(yM > 0.12) & (yM < 0.17)][:, 2].mean()), 3), raio=round(float(np.ptp(M[(yM > 0.12) & (yM < 0.17) & (M[:, 0] > 0)][:, 0]) / 2), 3)),
            pulso=[round(float(v), 3) for v in M[ehMao & (lado > 0)].mean(axis=0)])
json.dump(meta, open(os.path.join(dst, 'pessoa.json'), 'w'), ensure_ascii=False)
print(json.dumps(meta, ensure_ascii=False)); print('pessoa.bin', o, 'bytes')
