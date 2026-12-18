#!/usr/bin/env python3
"""Gera o icone.svg do cartão do HUB: KMP 600P levando um rack, com o campo de proteção e a tela do Fleet.

O desenho é montado em milímetros e projetado em perspectiva axonométrica (uma matriz por face), para as
proporções saírem das cotas do manual (980 x 686 x 270 mm, lift de 80 mm). Uso: python3 tools/gerar-icone.py [saida.svg]"""
import math, os, sys

TH, PH = math.radians(28), math.radians(21)      # giro e inclinação da câmera
S = 0.178                                        # px por mm
OX, OY = 135.0, 179.0                            # onde cai o centro do AMR no piso
CT, ST, CP, SP = math.cos(TH), math.sin(TH), math.cos(PH), math.sin(PH)


def vec(dx, dy, dz):
    return (S * (dx * CT - dy * ST), S * ((dx * ST + dy * CT) * SP - dz * CP))


def P(x, y, z):
    vx, vy = vec(x, y, z)
    return (OX + vx, OY + vy)


def f(v):
    s = f'{v:.2f}'.rstrip('0').rstrip('.')
    return '0' if s in ('-0', '') else s


def M(o, u, v):
    """Matriz SVG de um plano: origem o, eixo x local = u, eixo y local = v (vetores em mm)."""
    (ox, oy), (ux, uy), (vx, vy) = P(*o), vec(*u), vec(*v)
    return f'matrix({ux:.5f} {uy:.5f} {vx:.5f} {vy:.5f} {ox:.2f} {oy:.2f})'


def lado(y0):      # face voltada para +Y: x local = X, y local = -Z
    return M((0, y0, 0), (1, 0, 0), (0, 0, -1))


def frente(x0):    # face voltada para +X: x local = -Y, y local = -Z
    return M((x0, 0, 0), (0, -1, 0), (0, 0, -1))


def topo(z0):      # face de cima: x local = X, y local = Y
    return M((0, 0, z0), (1, 0, 0), (0, 1, 0))


def g(m, corpo, extra=''):
    return f'<g transform="{m}"{extra}>{corpo}</g>'


def r(x0, x1, z0, z1, fill, rx=0, extra=''):
    """Retângulo numa face vertical, dado em X (ou -Y) e Z."""
    a = f' rx="{f(rx)}"' if rx else ''
    return f'<rect x="{f(x0)}" y="{f(-z1)}" width="{f(x1 - x0)}" height="{f(z1 - z0)}"{a} fill="{fill}"{extra}/>'


def rt(x0, x1, y0, y1, fill, rx=0, extra=''):
    """Retângulo numa face horizontal, dado em X e Y."""
    a = f' rx="{f(rx)}"' if rx else ''
    return f'<rect x="{f(x0)}" y="{f(y0)}" width="{f(x1 - x0)}" height="{f(y1 - y0)}"{a} fill="{fill}"{extra}/>'


def caixa(x0, x1, y0, y1, z0, z1, ctopo, clado, cfrente, dlado='', dfrente='', dtopo=''):
    """Paralelepípedo: desenha as três faces que a câmera vê. d* = detalhes já em coordenadas da face."""
    o = []
    o.append(g(topo(z1), rt(x0, x1, y0, y1, ctopo) + dtopo))
    o.append(g(frente(x1), r(-y1, -y0, z0, z1, cfrente) + dfrente))
    o.append(g(lado(y1), r(x0, x1, z0, z1, clado) + dlado))
    return ''.join(o)


# ---------------------------------------------------------------------------------------------------------------------
# AMR: prisma de base octogonal (cantos chanfrados), em camadas
A, B, C = 490.0, 343.0, 60.0            # meia frente, meia largura, chanfro
R2 = math.sqrt(0.5)


def camada(z0, z1, ins, cl, cc, cf, ce, ctop=None):
    """Uma fatia do corpo. cl = lado, cc = chanfro da frente, cf = frente, ce = chanfro de trás, ctop = tampa."""
    a, b, c = A - ins, B - ins, C
    o = []
    if ctop:
        pts = [(-a + c, b), (a - c, b), (a, b - c), (a, -b + c), (a - c, -b), (-a + c, -b), (-a, -b + c), (-a, b - c)]
        o.append(g(topo(z1), '<polygon points="' + ' '.join(f'{f(x)},{f(y)}' for x, y in pts) + f'" fill="{ctop}"/>'))
    L = c * math.sqrt(2)
    o.append(g(M((-a, b - c, 0), (R2, R2, 0), (0, 0, -1)), r(0, L, z0, z1, ce)))            # chanfro de trás
    o.append(g(frente(a), r(-(b - c), b - c, z0, z1, cf)))                                 # frente
    o.append(g(lado(b), r(-a + c, a - c, z0, z1, cl)))                                     # lado
    o.append(g(M((a - c, b, 0), (R2, -R2, 0), (0, 0, -1)), r(0, L, z0, z1, cc)))           # chanfro da frente
    return ''.join(o)


def emergencia(o, u, n):
    """Botão de emergência (anel amarelo, cogumelo vermelho) numa face: o = centro, u = eixo x da face, n = normal."""
    s = ''
    base = M(o, u, (0, 0, -1))
    s += g(base, '<circle r="33" fill="#F3C300" stroke="#8C6D00" stroke-width="3"/>')
    for k, cor in ((8, '#7A1512'), (16, '#96130F')):
        s += g(M((o[0] + n[0] * k, o[1] + n[1] * k, o[2]), u, (0, 0, -1)), f'<circle r="22" fill="{cor}"/>')
    s += g(M((o[0] + n[0] * 24, o[1] + n[1] * 24, o[2]), u, (0, 0, -1)),
           '<circle r="23" fill="url(#kmp-cog)"/><ellipse cx="-7" cy="-8" rx="8" ry="5" fill="#fff" opacity=".55"/>')
    return s


def amr():
    o = []
    o.append(camada(6, 24, 30, '#0D0E10', '#0D0E10', '#0A0B0C', '#0A0B0C'))                              # vão das rodas
    o.append(camada(22, 46, -4, '#24272A', '#202326', '#17191B', '#1B1D1F'))                             # para-choque de borracha
    o.append(camada(46, 72, 0, 'url(#kmp-lar)', 'url(#kmp-lar)', 'url(#kmp-larF)', 'url(#kmp-larF)'))                    # faixa laranja
    o.append(camada(72, 194, 0, 'url(#kmp-casca)', 'url(#kmp-cascaC)', 'url(#kmp-cascaF)', 'url(#kmp-cascaF)'))          # carcaça
    o.append(camada(194, 203, 9, '#2A2D30', '#25282B', '#1D1F22', '#1D1F22'))                            # junta
    o.append(camada(203, 247, 4, 'url(#kmp-capo)', 'url(#kmp-capoC)', 'url(#kmp-capoF)', 'url(#kmp-capoF)', '#FAFBFC'))  # capôs

    # ---- frente: nicho da fita de LED, câmera 3D
    d = r(-236, 236, 96, 131, '#1A1C1E', 9)
    d += r(-232, 232, 94, 133, 'url(#kmp-ledF)', 12, ' opacity=".55" filter="url(#kmp-brilho)"')
    d += r(-216, 216, 104, 123, 'url(#kmp-ledF)', 9)
    d += r(-200, 200, 115, 120, '#EFFFF5', 3, ' opacity=".8"')
    d += r(-84, 84, 208, 240, '#08090A', 6)
    d += '<circle cx="-48" cy="-224" r="10" fill="#27467F"/><circle cx="48" cy="-224" r="10" fill="#27467F"/>'
    d += '<circle cx="-51" cy="-227" r="3.5" fill="#9CC4FF"/><circle cx="45" cy="-227" r="3.5" fill="#9CC4FF"/><circle cy="-224" r="6" fill="#C8281E"/>'
    d += r(-283, 283, 190, 194, '#fff', 0, ' opacity=".5"')
    for x in (-262, 262):
        d += f'<circle cx="{x}" cy="-150" r="5" fill="#9AA1A6"/><circle cx="{x}" cy="-84" r="5" fill="#9AA1A6"/>'
    o.append(g(frente(A), d))

    # ---- lado: letreiro, juntas dos painéis, grelhas, fita de LED
    d = ''
    for x in (-262, 262):
        d += f'<path d="M{x} -76V-190" stroke="#AEB4B9" stroke-width="4"/>'
    for x0 in (-410, 318):
        for z in (104, 118, 132, 146, 160):
            d += r(x0, x0 + 78, z, z + 7, '#3A3E42', 3)
    d += r(-420, 420, 189, 194, '#fff', 0, ' opacity=".7"')
    d += '<text x="-236" y="-104" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="66" letter-spacing="1" fill="#F0600F">KMP 600P</text>'
    d += '<text x="128" y="-108" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="36" fill="#8A9196">00001</text>'
    d += r(-300, 300, 74, 92, 'url(#kmp-led)', 9, ' opacity=".6" filter="url(#kmp-brilho)"')
    d += r(-286, 286, 78, 88, 'url(#kmp-led)', 5)
    d += r(-270, 270, 84, 87, '#EFFFF5', 2, ' opacity=".75"')
    for x in (-415, -270, 270, 415):
        d += f'<circle cx="{x}" cy="-180" r="5" fill="#9AA1A6"/>'
    o.append(g(lado(B), d))

    # ---- chanfro da frente: scanner de segurança no nicho e botão de emergência
    L = C * math.sqrt(2)
    d = r(5, L - 5, 142, 190, '#141618', 5) + r(17, L - 17, 146, 176, '#0A0B0C', 4) + r(17, L - 17, 174, 186, '#F3C300', 3)
    d += f'<rect x="{f(20)}" y="-170" width="{f(L - 40)}" height="9" rx="3" fill="#2A8CFF" opacity=".9"/>'
    o.append(g(M((A - C, B, 0), (R2, -R2, 0), (0, 0, -1)), d))
    o.append(emergencia((A - C / 2, B - C / 2, 108), (R2, -R2, 0), (R2, R2, 0)))
    o.append(emergencia((-A + C / 2, B - C / 2, 108), (R2, R2, 0), (-R2, R2, 0)))

    # ---- bloco preto do lift (com as setas), colunas e placa de carga levantada
    setas = ''
    for x0 in (-262, 196):
        for k in (0, 34):
            x = x0 + k
            setas += f'<path d="M{x} -246l24 15l-24 15h13l24 -15l-24 -15z" fill="#F26A1B"/>'
    o.append(caixa(-300, 300, -B + 6, B - 2, 203, 262, '#26292C', 'url(#kmp-preto)', '#15171A', dlado=setas))
    for x, y in ((-215, -235), (215, -235), (-215, 235), (215, 235)):
        o.append(caixa(x - 16, x + 16, y - 16, y + 16, 262, 334, '#E6EAED', 'url(#kmp-cromo)', '#8E969C'))
    o.append(caixa(-270, 270, -290, 290, 328, 346, '#2B2E31', '#3A3E42', '#1E2023'))
    return ''.join(o)


# ---------------------------------------------------------------------------------------------------------------------
# Rack de kits (modelo azul do simulador), levantado 80 mm pela placa de carga
RK, PO = 500.0, 50.0                    # meia largura do rack, seção do montante
Z0, ZT = 70.0, 712.0                    # pé (fora do piso) e topo


def montante(sx, sy):
    x0, x1 = (RK - PO, RK) if sx > 0 else (-RK, -RK + PO)
    y0, y1 = (RK - PO, RK) if sy > 0 else (-RK, -RK + PO)
    s = caixa(x0 - 6, x1 + 6, y0 - 6, y1 + 6, Z0 - 14, Z0, '#1C1E20', '#232629', '#141618')
    s += caixa(x0, x1, y0, y1, Z0, ZT, '#5C93D6', 'url(#kmp-azulL)', 'url(#kmp-azulF)', dlado=r(x0 + 5, x0 + 13, Z0, ZT, '#9CC6F5', 0, ' opacity=".55"'))
    return s


def prateleira(z):
    d = r(-RK, RK, z + 38, z + 44, '#8FBDF0', 0, ' opacity=".8"')
    return caixa(-RK, RK, -RK, RK, z, z + 46, 'url(#kmp-zinco)', 'url(#kmp-azulL)', 'url(#kmp-azulF)', dlado=d)


def klt(cx, cy, z, etiqueta='#F7F3E2'):
    h, m = 186, 190
    x0, x1, y0, y1 = cx - m, cx + m, cy - m, cy + m
    dl = r(x0, x1, z + h - 26, z + h, '#174A8E') + r(cx - 78, cx + 78, z + 58, z + 122, etiqueta, 5)
    dl += r(cx - 60, cx + 20, z + 98, z + 108, '#2B2E31') + r(cx - 60, cx + 52, z + 76, z + 84, '#9AA1A6')
    dl += r(x0, x0 + 14, z, z + h - 26, '#fff', 0, ' opacity=".12"')
    df = r(-y1, -y0, z + h - 26, z + h, '#113C76') + r(-cy - 70, -cy + 70, z + 126, z + 146, '#0F3060', 8)
    dt = rt(x0 + 22, x1 - 22, y0 + 22, y1 - 22, 'url(#kmp-tampa)', 10)
    return caixa(x0, x1, y0, y1, z, z + h, '#1B56A6', 'url(#kmp-kltL)', 'url(#kmp-kltF)', dl, df, dt)


def travessa(eixo, sinal, z):
    if eixo == 'x':      # corre ao longo de X, no lado sinal de Y
        y0, y1 = (RK - PO, RK) if sinal > 0 else (-RK, -RK + PO)
        return caixa(-RK, RK, y0, y1, z, z + 44, '#5C93D6', 'url(#kmp-azulL)', 'url(#kmp-azulF)')
    x0, x1 = (RK - PO, RK) if sinal > 0 else (-RK, -RK + PO)
    return caixa(x0, x1, -RK, RK, z, z + 44, '#5C93D6', 'url(#kmp-azulL)', 'url(#kmp-azulF)')


# ---------------------------------------------------------------------------------------------------------------------
def piso():
    o = []
    # sombra do conjunto
    o.append(g(topo(0), '<ellipse cx="10" cy="30" rx="760" ry="700" fill="url(#kmp-sombra)"/>'))
    # campo de proteção do scanner (retângulo âmbar, como na tela do simulador)
    cx0, cx1, cy = -545, 885, 482
    o.append(g(topo(0), rt(cx0, cx1, -cy, cy, 'url(#kmp-campo)', 26, ' stroke="#FFB000" stroke-width="9" stroke-opacity=".95"')
               + rt(A + 30, cx1 - 30, -cy + 30, cy - 30, 'none', 14, ' stroke="#FFD25E" stroke-width="5" stroke-dasharray="44 30" stroke-opacity=".7"')))
    # rota com etiquetas de QR Code
    d = '<path d="M505 0H1180" stroke="url(#kmp-rota)" stroke-width="13" stroke-dasharray="74 50" stroke-linecap="round"/>'
    d += '<rect x="-330" y="350" width="660" height="150" rx="70" fill="#19E06B" opacity=".5" filter="url(#kmp-brilhoPiso)"/>'
    d += '<rect x="500" y="-250" width="150" height="500" rx="70" fill="#19E06B" opacity=".45" filter="url(#kmp-brilhoPiso)"/>'
    for x in (705,):
        d += f'<g transform="translate({x} 0)"><rect x="-92" y="-92" width="184" height="184" rx="12" fill="#fff" stroke="#8D949A" stroke-width="7"/>'
        d += '<path d="M-66 -66h48v48h-48zM18 -66h48v48h-48zM-66 18h48v48h-48z" fill="#17191B"/><path d="M-52 -52h20v20h-20zM32 -52h20v20h-20zM-52 32h20v20h-20z" fill="#fff"/>'
        d += '<path d="M-6 -66h14v30h-14zM-6 -18h30v14h-30zM-66 -8h28v14h-28zM40 -6h26v22h-26zM10 12h22v22h-22zM44 34h22v32h-22zM8 46h24v20h-24z" fill="#17191B"/></g>'
    o.append(g(topo(0), d))
    return ''.join(o)


def fleet(x, y):
    """Tela do KUKA.AMR Fleet (mapa de rotas com o AMR e a missão), com as ondas de rádio até o robô."""
    w, h = 96, 66
    s = f'<g transform="translate({x} {y})">'
    s += f'<rect x="1.5" y="3" width="{w}" height="{h}" rx="8" fill="#000" opacity=".18"/>'
    s += f'<rect width="{w}" height="{h}" rx="8" fill="url(#kmp-tela)" stroke="#59616A" stroke-width="1.2"/>'
    s += f'<rect x="4" y="4" width="{w - 8}" height="{h - 8}" rx="5" fill="url(#kmp-mapa)"/>'
    s += '<rect x="4" y="4" width="88" height="11" rx="5" fill="#E8641B"/><rect x="4" y="10" width="88" height="5" fill="#E8641B"/>'
    s += '<text x="9" y="12.6" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="7.6" fill="#fff">AMR Fleet</text>'
    s += '<circle cx="84" cy="9.5" r="2.4" fill="#7DFFB4"/>'
    # grafo de rotas (o corredor, as estações) e a missão em laranja
    s += '<path d="M12 40H84M30 40V24M52 40V24M70 40V54M30 40V54" stroke="#8A97A6" stroke-width="1.6" stroke-linecap="round" fill="none"/>'
    s += '<path d="M12 40H52V24" stroke="#FF8A3C" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
    for cx, cy in ((12, 40), (30, 24), (30, 54), (70, 54), (84, 40), (70, 40), (30, 40)):
        s += f'<circle cx="{cx}" cy="{cy}" r="2.5" fill="#DDE4EC"/>'
    s += '<circle cx="52" cy="24" r="4.6" fill="none" stroke="#FF8A3C" stroke-width="1.4"/><circle cx="52" cy="24" r="2.5" fill="#FF8A3C"/>'
    s += '<rect x="36" y="36" width="11" height="8" rx="2" fill="#F4F5F6" stroke="#E8641B" stroke-width="1.3"/>'
    s += '</g>'
    return s


def ondas(x, y, giro):
    s = f'<g transform="translate({x} {y}) rotate({giro})" fill="none" stroke="#E8641B" stroke-linecap="round">'
    for i, (rr, op) in enumerate(((7, 1), (13, .75), (19, .5))):
        s += f'<path d="M{f(-rr * .7)} {f(-rr * .7)}A{rr} {rr} 0 0 1 {f(rr * .7)} {f(-rr * .7)}" stroke-width="2.4" opacity="{op}"/>'
    s += '<circle r="2.6" fill="#E8641B" stroke="none"/></g>'
    return s


DEFS = '''<defs>
<linearGradient id="kmp-casca" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FBFCFC"/><stop offset=".6" stop-color="#E9ECEE"/><stop offset="1" stop-color="#CDD2D6"/></linearGradient>
<linearGradient id="kmp-cascaC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F1F3F5"/><stop offset="1" stop-color="#C3C9CE"/></linearGradient>
<linearGradient id="kmp-cascaF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#DDE1E5"/><stop offset="1" stop-color="#AEB5BB"/></linearGradient>
<linearGradient id="kmp-capo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E3E6E9"/></linearGradient>
<linearGradient id="kmp-capoC" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F6F7"/><stop offset="1" stop-color="#D3D8DC"/></linearGradient>
<linearGradient id="kmp-capoF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E2E6E9"/><stop offset="1" stop-color="#BCC3C8"/></linearGradient>
<linearGradient id="kmp-lar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FF9A4D"/><stop offset="1" stop-color="#E8590C"/></linearGradient>
<linearGradient id="kmp-larF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E8701F"/><stop offset="1" stop-color="#BF4707"/></linearGradient>
<linearGradient id="kmp-preto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A3E42"/><stop offset=".2" stop-color="#25282B"/><stop offset="1" stop-color="#1A1C1E"/></linearGradient>
<linearGradient id="kmp-cromo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#9AA2A8"/><stop offset=".45" stop-color="#F4F7F9"/><stop offset="1" stop-color="#7C858B"/></linearGradient>
<linearGradient id="kmp-led" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#19E06B"/><stop offset=".5" stop-color="#8DFFC0"/><stop offset="1" stop-color="#19E06B"/></linearGradient>
<linearGradient id="kmp-ledF" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#12C45B"/><stop offset=".5" stop-color="#7DFFB4"/><stop offset="1" stop-color="#12C45B"/></linearGradient>
<linearGradient id="kmp-azulL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4583CF"/><stop offset="1" stop-color="#2B60A6"/></linearGradient>
<linearGradient id="kmp-azulF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2C5E9E"/><stop offset="1" stop-color="#1D4479"/></linearGradient>
<linearGradient id="kmp-kltL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3A82DB"/><stop offset="1" stop-color="#1F5FB4"/></linearGradient>
<linearGradient id="kmp-kltF" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2463B5"/><stop offset="1" stop-color="#164684"/></linearGradient>
<linearGradient id="kmp-tampa" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#DDE2E6"/></linearGradient>
<linearGradient id="kmp-zinco" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#C9CFD4"/><stop offset="1" stop-color="#9BA3A9"/></linearGradient>
<linearGradient id="kmp-campo" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#FFB000" stop-opacity=".16"/><stop offset=".55" stop-color="#FFB000" stop-opacity=".3"/><stop offset="1" stop-color="#FF8A00" stop-opacity=".42"/></linearGradient>
<linearGradient id="kmp-tela" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3B4249"/><stop offset="1" stop-color="#1D2126"/></linearGradient>
<linearGradient id="kmp-mapa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#222B36"/><stop offset="1" stop-color="#141A21"/></linearGradient>
<radialGradient id="kmp-cog" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#FF7469"/><stop offset="1" stop-color="#C2160F"/></radialGradient>
<radialGradient id="kmp-sombra"><stop offset="0" stop-color="#000" stop-opacity=".36"/><stop offset=".62" stop-color="#000" stop-opacity=".2"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<linearGradient id="kmp-rota" gradientUnits="userSpaceOnUse" x1="505" y1="0" x2="1180" y2="0"><stop offset="0" stop-color="#3AA0FF"/><stop offset=".7" stop-color="#3AA0FF"/><stop offset="1" stop-color="#3AA0FF" stop-opacity="0"/></linearGradient>
<filter id="kmp-brilhoPiso" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="38"/></filter>
<filter id="kmp-brilho" x="-20%" y="-150%" width="140%" height="400%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>'''


def montar():
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240" role="img" '
         'aria-label="AMR KUKA KMP 600P levando um rack de kits, com o campo de proteção do scanner à frente, a rota de QR Code no piso e a tela do KUKA.AMR Fleet">',
         '<!-- Cartão do HUB: 320x240, fundo transparente. Gerado por tools/gerar-icone.py (cotas do manual, em mm, projetadas). -->', DEFS]
    o.append('<g>' + piso() + '</g>')
    o.append('<g>' + montante(-1, -1) + montante(1, -1) + '</g>')
    o.append('<g>' + amr() + '</g>')
    o.append('<g>' + montante(-1, 1) + prateleira(346))
    z1 = 392
    o.append(travessa('x', -1, ZT - 44) + travessa('y', -1, ZT - 44))
    o.append(klt(-212, -212, z1) + klt(212, -212, z1) + klt(-212, 212, z1) + klt(212, 212, z1))
    o.append(travessa('y', 1, ZT - 44) + travessa('x', 1, ZT - 44) + montante(1, 1) + '</g>')
    o.append('<g>' + ondas(291, 78, 180) + fleet(221, 5) + '</g>')
    o.append('</svg>')
    return '\n'.join(o) + '\n'


if __name__ == '__main__':
    saida = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icone.svg')
    with open(saida, 'w', encoding='utf-8', newline='\n') as arq:
        arq.write(montar())
    print('icone gravado em', os.path.normpath(saida), '-', os.path.getsize(saida), 'bytes')
