#!/usr/bin/env python3
"""Gera o guia do simulador: GUIA.md (lido pelo HUB), public/guia.html (botão Guia da tela) e as figuras.
Os números, tabelas e gráficos vêm do próprio simulador: node tools/dados-guia.js roda o núcleo e entrega as séries.
Uso: python3 tools/gerar-guia.py      (os prints de tela 01..22 em guia/ são tirados à parte, com o simulador rodando)"""
import json, os, re, shutil, subprocess, sys, html
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = os.path.join(RAIZ, 'guia'); os.makedirs(G, exist_ok=True)
D = json.loads(subprocess.run(['node', 'tools/dados-guia.js'], cwd=RAIZ, capture_output=True, text=True, check=True).stdout)
br = lambda v, d=1: f'{v:.{d}f}'.replace('.', ',')

# ------------------------------------------------------------------ gráficos (matplotlib) a partir das séries do núcleo
import matplotlib; matplotlib.use('Agg')
import matplotlib.pyplot as plt
plt.rcParams.update({'font.size': 10, 'axes.grid': True, 'grid.alpha': .3, 'axes.spines.top': False, 'axes.spines.right': False, 'font.family': 'DejaVu Sans'})
LAR, AZ, VD, VM, RX, CZ = '#E8641B', '#2C6CB0', '#2EA043', '#D1342B', '#8E44D8', '#5D6A72'

def g_obstaculo():
    s = D['serieObst']; t = [r[0] for r in s]; v = [r[1] for r in s]; fr = [r[2] for r in s]; d = [r[3] for r in s]; ob = [r[4] for r in s]
    f, (a1, a2) = plt.subplots(2, 1, figsize=(8.6, 5.2), sharex=True, gridspec_kw={'height_ratios': [1, 1]})
    a1.plot(t, v, color=LAR, lw=2); a1.set_ylabel('velocidade (m/s)'); a1.set_title('Obstáculo parado no corredor: a KMP reduz por níveis e espera')
    for nivel, (vm, _, _) in enumerate(D['campos']['vazio'][:3], 1): a1.axhline(vm, color=CZ, ls=':', lw=1); a1.text(t[-1], vm, f' nível {nivel}', va='bottom', ha='right', fontsize=8, color=CZ)
    ini = next((t[i] for i, o in enumerate(ob) if o), None); fim = next((t[i] for i in range(len(ob) - 1, -1, -1) if ob[i]), None)
    if ini is not None:
        for a in (a1, a2): a.axvspan(ini, fim, color=RX, alpha=.12)
        a1.text((ini + fim) / 2, 0.62, 'fita roxa:\nobstáculo na trajetória', ha='center', color=RX, fontsize=9)
    a2.plot(t, [x if x is not None else float('nan') for x in d], color=AZ, lw=2, label='distância até o obstáculo')
    a2.plot(t, fr, color=VM, lw=2, label='campo de proteção à frente'); a2.set_ylabel('metros'); a2.set_xlabel('tempo (s)'); a2.set_ylim(0, 4.2); a2.legend(loc='upper right', fontsize=8)
    f.tight_layout(); f.savefig(os.path.join(G, 'g-obstaculo.png'), dpi=110); plt.close(f)

def g_parada():
    P = D['serieParada']; s = P['s']; t0 = P['t0']; t = [r[0] - t0 for r in s]; v = [r[1] for r in s]
    f, a = plt.subplots(figsize=(8.6, 3.4)); a.plot(t, v, color=LAR, lw=2.2)
    tp = next(r[0] - t0 for r in s if r[3]); tz = next(r[0] - t0 for r in s if r[0] > t0 and abs(r[1]) < 0.002)
    a.axvspan(0, tp, color='#E0A040', alpha=.25); a.axvspan(tp, tz, color=VM, alpha=.14)
    a.annotate('reação: 368 ms', xy=(tp / 2, 0.5), xytext=(-1.1, 0.5), fontsize=9, arrowprops=dict(arrowstyle='-', color='#8a6d1c'), va='center')
    a.text(tz + 0.12, 0.42, 'frenagem a 1,25 m/s²\n(fita vermelha)', fontsize=9, color=VM, va='center')
    a.axvline(0, color='k', lw=1); a.text(0, 1.27, ' o corpo de prova entra no campo', fontsize=9)
    a.set_xlim(-1.2, 4.5); a.set_ylim(0, 1.4); a.set_xlabel('tempo (s)'); a.set_ylabel('velocidade (m/s)')
    a.set_title(f'Parada de segurança 1 a 1,2 m/s: {br(P["xf"] - P["x0"], 2)} m percorridos até parar')
    f.tight_layout(); f.savefig(os.path.join(G, 'g-parada.png'), dpi=110); plt.close(f)
    return P['xf'] - P['x0']

def g_w01():
    s = D['w01']['s']; t = [r[0] for r in s]
    f, ax = plt.subplots(3, 1, figsize=(8.8, 6.6), sharex=True, gridspec_kw={'height_ratios': [1.1, .8, 1.9]})
    ax[0].plot(t, [r[1] for r in s], color=LAR, lw=1.6); ax[0].set_ylabel('velocidade\n(m/s)'); ax[0].set_title('Fluxo W01 com o programa de exemplo: do B1 ao rack cheio na linha')
    for i in range(len(s)):
        pass
    ac = [r[9] for r in s]; ini = None
    for i, x in enumerate(ac + [0]):
        if x and ini is None: ini = t[i]
        if not x and ini is not None: ax[0].axvspan(ini, t[min(i, len(t) - 1)], color=AZ, alpha=.10); ini = None
    ax[0].text(2, -0.28, 'faixas azuis: AppCase (0,3 m/s) nas docas', fontsize=8, color=AZ)
    ax[1].plot(t, [r[2] for r in s], color=VD, lw=1.8); ax[1].set_ylabel('elevação\n(mm)'); ax[1].set_ylim(-5, 90)
    sinais = [('Chama_Linha', 7, LAR), ('AMR_PedeLinha', 3, AZ), ('LM_Trava', 5, CZ), ('Libera_Linha', 4, VD), ('LM_RackPresente', 8, '#8A6D3B'), ('LM_EsteiraLiga', 6, RX)]
    for k, (nome, col, cor) in enumerate(sinais):
        base = (len(sinais) - 1 - k) * 1.4; ax[2].step(t, [base + r[col] for r in s], where='post', color=cor, lw=1.8); ax[2].text(-2, base + .35, nome, ha='right', fontsize=8.5, color=cor)
    ax[2].set_yticks([]); ax[2].set_xlabel('tempo desde o pulso em B1 (s)'); ax[2].set_xlim(-45, t[-1])
    for a in ax[:2]: a.set_xlim(-45, t[-1])
    f.tight_layout(); f.savefig(os.path.join(G, 'g-w01.png'), dpi=110); plt.close(f)

def g_bateria():
    s = D['serieBat']; t = [r[0] / 60 for r in s]; soc = [r[1] for r in s]
    f, a = plt.subplots(figsize=(8.6, 3.6)); a.plot(t, soc, color=LAR, lw=2)
    ini = None
    for i, r in enumerate(s + [[0, 0, 0, 0]]):
        if r[2] and ini is None: ini = t[i]
        if not r[2] and ini is not None: a.axvspan(ini, t[min(i, len(t) - 1)], color=VD, alpha=.18); ini = None
    for y, nome in [(95, 'High Level 95 %'), (80, 'Idle Level 80 %'), (50, 'Safety Level 50 %'), (30, 'Min Running 30 %'), (20, 'Force Charge 20 %')]: a.axhline(y, color=CZ, ls=':', lw=1); a.text(t[-1], y + .8, nome, ha='right', fontsize=8, color=CZ)
    a.set_ylim(0, 100); a.set_xlabel('tempo (min) · tempo da bateria 20× mais rápido que o real'); a.set_ylabel('carga (%)'); a.set_title('30 min de produção com recarga automática (faixas verdes: carregando)')
    f.tight_layout(); f.savefig(os.path.join(G, 'g-bateria.png'), dpi=110); plt.close(f)

g_obstaculo(); dist_parada = g_parada(); g_w01(); g_bateria()

# ------------------------------------------------------------------ diagramas em SVG, desenhados dos dados do simulador
def svg_mapa():
    M = D['mapa']; E = 34; ox, oy = 30, 30; W = 26 * E + 60; H = 16 * E + 60; p = lambda x, y: (ox + x * E, oy + y * E)
    o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Arial, Helvetica, sans-serif"><rect width="{W}" height="{H}" fill="#fff"/>']
    o.append(f'<rect x="{ox}" y="{oy}" width="{26 * E}" height="{16 * E}" fill="#F4F5F2" stroke="#7B858A" stroke-width="2"/>')
    S = M['sala']; x, y0 = p(S['divisoria'], 0); _, y1 = p(0, S['portaY0']); _, y2 = p(0, S['portaY1']); _, y3 = p(0, 16)
    o.append(f'<path d="M{x} {y0}V{y1}M{x} {y2}V{y3}" stroke="#7B858A" stroke-width="3"/><path d="M{x} {y1}V{y2}" stroke="#E8641B" stroke-width="5" stroke-dasharray="6 4"/><text x="{x + 8}" y="{y1 - 6}" font-size="12" fill="#B7480C" font-weight="700">PT1 porta automática</text>')
    def caixa(x0, y0, w, h, txt, cor='#DDE0DC'):
        a, b = p(x0, y0); o.append(f'<rect x="{a}" y="{b}" width="{w * E}" height="{h * E}" fill="{cor}" stroke="#AEB4B8"/><text x="{a + w * E / 2}" y="{b + h * E / 2 + 4}" font-size="11" text-anchor="middle" fill="#4B5257">{txt}</text>')
    caixa(6.9, 12, 4.9, 1.7, 'Injetora 01'); caixa(10, 1.3, 4.2, 0.8, 'Linha de montagem'); caixa(1.5, 11.76, 0.53, 0.48, ''); caixa(10.4, 5.4, 0.8, 0.4, 'QC-01', '#CFE0F3')
    a, b = p(14.8, 0.6); o.append(f'<rect x="{a}" y="{b}" width="{3.6 * E}" height="{4.8 * E}" fill="none" stroke="#C9A600" stroke-width="2"/><text x="{a + 3.6 * E / 2}" y="{b + 16}" font-size="11" text-anchor="middle" fill="#8A7300">Célula 01 (gradil)</text>')
    a, b = p(15.6, 5.4); c, _ = p(17.2, 5.4); o.append(f'<path d="M{a} {b}H{c}" stroke="#D1342B" stroke-width="3" stroke-dasharray="3 3"/><text x="{c + 6}" y="{b + 4}" font-size="10" fill="#D1342B">cortina de luz</text>')
    for (tx, ty, tt) in [(5.4, 0.75, 'Supermercado'), (24.3, 8.15, 'Expedição'), (1.9, 11.4, 'Estação de carregamento')]:
        a, b = p(tx, ty); o.append(f'<text x="{a}" y="{b}" font-size="12" text-anchor="middle" fill="#4B5257" font-style="italic">{tt}</text>')
    no = {n['n']: n for n in M['nos']}
    for e in M['arestas']:
        A, B = no[e['a']], no[e['b']]; (x1, y1), (x2, y2) = p(A['x'], A['y']), p(B['x'], B['y']); disp = e['opt'].get('disp'); doca = e['opt'].get('doca') or e['opt'].get('docaRe')
        o.append(f'<path d="M{x1} {y1}L{x2} {y2}" stroke="{"#E8641B" if disp else "#7FA0B8"}" stroke-width="{4 if not doca else 3}" {"stroke-dasharray=\'7 4\'" if doca else ""} stroke-linecap="round"/>')
    for q in M['qr']: x, y = p(q['x'], q['y']); o.append(f'<rect x="{x - 2.5}" y="{y - 2.5}" width="5" height="5" fill="#fff" stroke="#30383D" stroke-width=".8"/>')
    cor = {'via': '#5D6A72', 'espera': '#E8641B', 'vaga': '#C9A600', 'carga': '#2EA043', 'standby': '#2C6CB0'}
    for n in M['nos']:
        x, y = p(n['x'], n['y']); r = 9 if n['tipo'] != 'via' else 7
        o.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{cor[n["tipo"]]}"/><text x="{x}" y="{y + 3.5}" font-size="9" text-anchor="middle" fill="#fff" font-weight="700">{n["n"]}</text>')
        if n.get('ext'):
            dy = -15 if (n['y'] < 8 and n['tipo'] == 'vaga') else 23
            o.append(f'<text x="{x}" y="{y + dy}" font-size="11.5" text-anchor="middle" fill="#20262A" font-weight="700">{n["ext"]}</text>')
    lx, ly = ox + 6, H - 16
    for k, (t, c) in enumerate([('corredor', '#5D6A72'), ('espera (pede o dispositivo)', '#E8641B'), ('vaga de rack', '#C9A600'), ('carregador', '#2EA043'), ('espera da frota', '#2C6CB0')]):
        o.append(f'<circle cx="{lx + k * 168}" cy="{ly}" r="6" fill="{c}"/><text x="{lx + 10 + k * 168}" y="{ly + 4}" font-size="11" fill="#30383D">{t}</text>')
    o.append('</svg>'); open(os.path.join(G, 'mapa.svg'), 'w', encoding='utf-8').write('\n'.join(o))

def svg_rede():
    o = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 300" font-family="Arial, Helvetica, sans-serif"><rect width="900" height="300" fill="#fff"/><defs><marker id="s" markerWidth="9" markerHeight="9" refX="8" refY="4.5" orient="auto"><path d="M0 0L9 4.5L0 9z" fill="#30383D"/></marker></defs>']
    def cx(x, y, w, h, t1, t2, cor, t3=''):
        o.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="10" fill="{cor}" stroke="#30383D" stroke-width="1.5"/><text x="{x + w / 2}" y="{y + 28}" font-size="15" font-weight="700" text-anchor="middle" fill="#20262A">{t1}</text><text x="{x + w / 2}" y="{y + 48}" font-size="12" text-anchor="middle" fill="#30383D">{t2}</text><text x="{x + w / 2}" y="{y + 66}" font-size="12" text-anchor="middle" fill="#30383D">{t3}</text>')
    cx(20, 40, 230, 110, 'CLP · CODESYS', 'servidor Modbus TCP', '#DCE9F7', '192.168.100.10 : 502'); cx(330, 40, 250, 110, 'KUKA.AMR Fleet (simulado)', 'ECS: cliente Modbus TCP', '#FCE3D3', 'lê e escreve a cada 200 ms'); cx(660, 40, 220, 110, 'KMP 600P', 'AMR na fábrica 3D', '#E7E9E6', 'Wi-Fi (simulado)')
    cx(290, 200, 330, 80, 'Sistema de cima (WMS, MES, Python)', 'API KUKA-interface (HTTP)', '#E6F4E8', 'POST /interfaces/api/amr/submitMission')
    o.append('<path d="M330 80H252" stroke="#30383D" stroke-width="2" marker-end="url(#s)"/><text x="291" y="72" font-size="11" text-anchor="middle">FC15 / FC16</text><path d="M330 112H252" stroke="#30383D" stroke-width="2" marker-end="url(#s)"/><text x="291" y="128" font-size="11" text-anchor="middle">FC2 / FC4</text>')
    o.append('<path d="M580 95H658" stroke="#30383D" stroke-width="2" marker-end="url(#s)"/><path d="M660 110H582" stroke="#30383D" stroke-width="2" marker-end="url(#s)"/><text x="620" y="86" font-size="11" text-anchor="middle">missões</text><text x="620" y="128" font-size="11" text-anchor="middle">estado</text>')
    o.append('<path d="M455 200V152" stroke="#30383D" stroke-width="2" marker-end="url(#s)"/><text x="463" y="182" font-size="11">jobs · consultas · callbacks</text>')
    o.append('<text x="135" y="176" font-size="11.5" text-anchor="middle" fill="#30383D">o aluno programa aqui</text></svg>'); open(os.path.join(G, 'rede.svg'), 'w', encoding='utf-8').write('\n'.join(o))

def svg_pede_libera():
    W, H = 900, 330; o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Arial, Helvetica, sans-serif"><rect width="{W}" height="{H}" fill="#fff"/>']
    x0 = 190; xs = [x0, 250, 400, 560, 700, 790, 860]
    def linha(y, nome, cor, pts, quem):
        o.append(f'<text x="{x0 - 12}" y="{y - 4}" font-size="13" font-weight="700" text-anchor="end" fill="{cor}">{nome}</text><text x="{x0 - 12}" y="{y + 11}" font-size="10.5" text-anchor="end" fill="#5D6A72">{quem}</text>')
        d = f'M{x0} {y}'; niv = 0
        for x, v in pts: d += f'H{x}V{y - 26 * v}'; niv = v
        d += f'H{W - 20}'; o.append(f'<path d="{d}" fill="none" stroke="{cor}" stroke-width="2.6"/>')
    linha(70, 'AMR_Pede…', '#2C6CB0', [(xs[1], 1), (xs[5], 0)], 'Fleet → CLP'); linha(140, 'estação pronta', '#5D6A72', [(xs[2], 1), (xs[5] + 40, 0)], 'porta aberta, trava solta…'); linha(210, 'Libera…', '#2EA043', [(xs[3], 1), (xs[5], 0)], 'CLP → Fleet')
    linha(280, 'AMR na zona', '#E8641B', [(xs[3] + 30, 1), (xs[4] + 30, 0)], 'anda, levanta, sai')
    for x, t in [(xs[1], '1 · chega e pede'), (xs[2], '2 · o CLP prepara'), (xs[3], '3 · libera: o AMR anda'), (xs[5], '4 · saiu: o pedido cai')]:
        o.append(f'<path d="M{x} 30V300" stroke="#AEB4B8" stroke-dasharray="4 4"/><text x="{x + 4}" y="24" font-size="11" fill="#30383D">{t}</text>')
    o.append('</svg>'); open(os.path.join(G, 'pede-libera.svg'), 'w', encoding='utf-8').write('\n'.join(o))

def svg_campos():
    E = 112; W, H = 900, 470; o = [f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" font-family="Arial, Helvetica, sans-serif"><rect width="{W}" height="{H}" fill="#fff"/>']
    cores = ['#FFE08A', '#FFC24A', '#FF9E3A', '#F26A1B']
    for k, (nome, tab, yb) in enumerate([('Sem carga (até 2,0 m/s)', D['campos']['vazio'], 125), ('Com carga (até 1,5 m/s)', D['campos']['carga'], 340)]):
        xr = 40; o.append(f'<text x="20" y="{yb - 92}" font-size="14" font-weight="700" fill="#20262A">{nome}</text>')
        for i in range(3, -1, -1):
            v, fr, lat = tab[i]; hw = (0.343 + lat) * E
            o.append(f'<rect x="{xr}" y="{yb - hw}" width="{(0.98 + fr) * E}" height="{2 * hw}" fill="{cores[i]}" fill-opacity=".6" stroke="{cores[i]}"/>')
            xl = xr + (0.98 + fr) * E; o.append(f'<path d="M{xl} {yb - hw}V{yb + hw}" stroke="#7a4a00" stroke-width="1" stroke-dasharray="3 3"/>')
        o.append(f'<rect x="{xr}" y="{yb - 0.343 * E}" width="{0.98 * E}" height="{0.686 * E}" rx="7" fill="#DFE2E4" stroke="#30383D" stroke-width="1.5"/><text x="{xr + 0.49 * E}" y="{yb + 4}" font-size="11.5" text-anchor="middle" font-weight="700" fill="#30383D">KMP 600P →</text>')
        for i in range(4):
            v, fr, lat = tab[i]; yl = yb - 54 + i * 26
            o.append(f'<rect x="640" y="{yl - 11}" width="16" height="14" fill="{cores[i]}" stroke="#7a4a00" stroke-width=".6"/><text x="664" y="{yl}" font-size="12.5" fill="#20262A">nível {i + 1}: {int(fr * 1000)} mm à frente, até {br(v, 3)} m/s</text>')
    o.append('<text x="20" y="458" font-size="11" fill="#5D6A72">Em escala, do manual da KMP 600P (3.4.2). O campo vale no sentido do movimento; nas laterais são 194 mm no nível 1 e 396 mm nos demais.</text></svg>')
    open(os.path.join(G, 'campos.svg'), 'w', encoding='utf-8').write('\n'.join(o))

svg_mapa(); svg_rede(); svg_pede_libera(); svg_campos()

# ------------------------------------------------------------------ tabelas e textos gerados
T = D['tags']
def tab_tags(dirs, tabela):
    l = [t for t in T if t['dir'] == dirs and t['tabela'] == tabela]
    o = ['| Variável | Tipo | Modbus | CODESYS | Significado |', '|---|---|---|---|---|']
    for t in l: o.append(f"| `{t['nome']}` | {t['tipo']} | {t['tabela']} {t['endereco']} ({t['classico']}) | `{t['codesys']}` | {t['desc']} |")
    return '\n'.join(o)
def tab_nos():
    o = ['| Nó | Código no Fleet | Código QR de piso | X (mm) | Y (mm) | O que é |', '|---|---|---|---|---|---|']
    nomes = {'via': 'corredor', 'espera': 'espera', 'vaga': 'vaga de rack', 'carga': 'carregador', 'standby': 'espera da frota'}
    for n in D['mapa']['nos']: o.append(f"| {n['n']}{' · **' + n['ext'] + '**' if n.get('ext') else ''} | `{n['codigo']}` | `{n['qr']}` | {round(n['x'] * 1000)} | {round(n['y'] * 1000)} | {n.get('nome') or nomes[n['tipo']]} |")
    return '\n'.join(o)
def tab_campos():
    o = ['| Nível | Sem carga: frente | Sem carga: até | Com carga: frente | Com carga: até | Lateral | Distância de parada (reação 368 ms + 1,25 m/s²) |', '|---|---|---|---|---|---|---|']
    for i in range(4):
        a, b = D['campos']['vazio'][i], D['campos']['carga'][i]; pa, pb = D['paradas'][0][i], D['paradas'][1][i]
        o.append(f"| {i + 1} | {int(a[1] * 1000)} mm | {br(a[0], 3)} m/s | {int(b[1] * 1000)} mm | {br(b[0], 3)} m/s | {int(a[2] * 1000)} mm | {int(pa['parada'] * 1000)} mm sem carga · {int(pb['parada'] * 1000)} mm com carga |")
    return '\n'.join(o)
ler = lambda p: open(os.path.join(RAIZ, p), encoding='utf-8').read().replace('\r\n', '\n')
du = D['duracoes']; k = D['kpi']; sl = D['slave']
sub = {
    'TAB_BITS_SIM': tab_tags('sim', 'coil'), 'TAB_PAL_SIM': tab_tags('sim', 'holding register'), 'TAB_BITS_CLP': tab_tags('clp', 'discrete input'), 'TAB_PAL_CLP': tab_tags('clp', 'input register'),
    'TAB_NOS': tab_nos(), 'TAB_CAMPOS': tab_campos(), 'PRG_ST': ler('docs/PRG_AMR.st').strip(), 'GVL_ST': ler('docs/GVL_SIM.st').strip(), 'N_TAGS': len(T),
    'SL_H': sl['holding'], 'SL_I': sl['input'], 'SL_C': sl['coils'], 'SL_D': sl['discrete'], 'IX0': 2 * sl['holding'], 'QX0': 2 * sl['input'],
    'DUR_W01': du['W01']['dur'], 'DUR_W02': du['W02']['dur'], 'DUR_W03': du['W03']['dur'], 'DIST_W01': du['W01']['dist'], 'DIST_W02': du['W02']['dist'], 'DIST_W03': du['W03']['dist'],
    'DIST_PARADA': br(dist_parada, 2), 'KPI_MONT': k['montados'], 'KPI_PECAS': k['pecas'], 'KPI_CEL': k['cel'], 'KPI_JOBS': k['jobs'], 'KPI_PARADA': k['tParada'], 'KPI_PARADA_PCT': round(k['tParada'] / 18),
    'VERSAO': json.load(open(os.path.join(RAIZ, 'package.json')))['version'],
}
# pontos de observação da realidade virtual: lidos do vr.js, para o guia nunca divergir da página do celular
def tab_pontos_vr():
    src = ler('public/js/vr.js'); bloco = src[src.index('const PONTOS = ['):]; bloco = bloco[:bloco.index('\n];')]
    o = ['| # | Ponto | O que você vê | Onde fica |', '|---|---|---|---|']
    for i, m in enumerate(re.finditer(r"\{ nome: '([^']+)', ver: '([^']+)',([^\n]*)\}", bloco)):
        resto = m.group(3); pos = re.search(r'pos: \[([\d.]+), ([\d.]+)\]', resto); alt = re.search(r'alt: ([\d.]+)', resto)
        onde = 'anda junto com o AMR' if 'segue: true' in resto else f"x {br(float(pos.group(1)))} m · y {br(float(pos.group(2)))} m" + (f", a {br(float(alt.group(1)))} m de altura" if alt else ', no piso')
        o.append(f'| {i + 1} | **{m.group(1)}** | {m.group(2)} | {onde} |')
    if len(o) < 8: sys.exit('não consegui ler os pontos de observação do vr.js')
    return '\n'.join(o)
pe = D['pessoa']; fich = json.load(open(os.path.join(RAIZ, 'simulador.json'), encoding='utf-8'))
sub.update({'TAB_PONTOS_VR': tab_pontos_vr(), 'PORTA_VR': fich['web']['porta'] + 5000,
    'PES_DIST1': br(pe[0]['dist']), 'PES_D1': br(pe[0]['dParada'], 2), 'PES_T1': br(pe[0]['tParar']), 'PES_V1': br(pe[0]['tVolta']),
    'PES_DIST2': br(pe[1]['dist']), 'PES_D2': br(pe[1]['dParada'], 2), 'PES_T2': br(pe[1]['tParar']), 'PES_V2': br(pe[1]['tVolta']), 'PES_DESVIO': round(max(pe[0]['desvio'], pe[1]['desvio']) * 1000)})
sub.update({'PES_DIST3': br(pe[2]['dist'])})
if pe[0]['seg'] or not pe[1]['seg'] or pe[0]['bump'] or pe[1]['bump'] or not pe[2]['bump']: sys.exit('o ensaio da pessoa mudou de comportamento: reveja a tabela da seção 6 do guia')
md = ler('tools/guia.modelo.md')
for c, v in sub.items(): md = md.replace('{{' + c + '}}', str(v))
falt = re.findall(r'\{\{[A-Z0-9_]+\}\}', md)
if falt: sys.exit(f'campos sem valor no modelo do guia: {sorted(set(falt))}')
imgs = re.findall(r'!\[[^\]]*\]\(([^)]+)\)', md); aus = [i for i in imgs if not os.path.exists(os.path.join(RAIZ, i))]
if aus: print('AVISO: imagens citadas que ainda não existem:', aus)
open(os.path.join(RAIZ, 'GUIA.md'), 'w', encoding='utf-8').write(md)

# ------------------------------------------------------------------ public/guia.html (botão Guia da tela)
import markdown
corpo = markdown.markdown(md, extensions=['tables', 'fenced_code', 'toc'])
corpo = corpo.replace('<table>', '<div class="tw"><table>').replace('</table>', '</table></div>')
pagina = f'''<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<script>/* [HUB] Restaurar original */ try {{ var u = new URL(location.href); if (u.searchParams.has('hubRestaurar')) {{ localStorage.clear(); sessionStorage.clear(); u.searchParams.delete('hubRestaurar'); history.replaceState(null, '', u.pathname + u.search + u.hash); }} }} catch (e) {{}}</script>
<meta name="viewport" content="width=device-width, initial-scale=1"><title>Guia · KUKA KMP 600P</title><link rel="icon" href="favicon.svg"><link rel="stylesheet" href="css/guia.css"></head>
<body><main class="g-body">{corpo}</main></body></html>'''
open(os.path.join(RAIZ, 'public', 'guia.html'), 'w', encoding='utf-8').write(pagina)
shutil.rmtree(os.path.join(RAIZ, 'public', 'guia'), ignore_errors=True)       # as figuras são servidas direto da pasta guia/ (server.js)
print(f'GUIA.md ({len(md.splitlines())} linhas, {len(imgs)} imagens), public/guia.html e {len(os.listdir(G))} figuras em guia/')
