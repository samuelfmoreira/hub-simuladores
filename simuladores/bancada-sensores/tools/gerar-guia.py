#!/usr/bin/env python3
"""Gera o GUIA.md da Bancada de Sensores: tabelas tiradas do catálogo, números calculados no núcleo,
gráficos (matplotlib) e diagramas de ligação (SVG). Os prints da tela (guia/*.png de tela) são tirados à parte.

Uso (na pasta do simulador):  python3 tools/gerar-guia.py
Precisa de Node.js e matplotlib. Não muda nada do simulador: só reescreve GUIA.md e as figuras geradas.
"""
import json
import os
import subprocess

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G = os.path.join(RAIZ, 'guia')
os.makedirs(G, exist_ok=True)
N = json.loads(subprocess.check_output(['node', 'tools/numeros-guia.js'], cwd=RAIZ))
CAT = json.loads(subprocess.check_output(['node', '-e', "const c=require('./src/catalogo');console.log(JSON.stringify({s:c.SENSORES,p:c.PECAS}))"], cwd=RAIZ))
S, P = CAT['s'], CAT['p']
v = lambda x, c=2: f'{x:.{c}f}'.replace('.', ',')


# ---------------------------------------------------------------- gráficos
def graficos():
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    plt.rcParams.update({'font.size': 10, 'axes.spines.top': False, 'axes.spines.right': False})
    c = N['curva']
    fig, ax = plt.subplots(figsize=(7.2, 3.6), dpi=130)
    ax.semilogy(c['d'], c['branco'], color='#8a8f8b', lw=2.2, label='Plástico branco (90 %)')
    ax.semilogy(c['d'], c['papelao'], color='#b08a5a', lw=2.2, label='Papelão (55 %)')
    ax.semilogy(c['d'], c['preto'], color='#1b1c1e', lw=2.2, label='Borracha preta (6 %)')
    ax.semilogy(c['d'], c['fundo'], color='#1f5fb4', lw=2, ls='--', label='Fundo (anteparo 260 mm atrás)')
    ax.axhline(1, color='#c62828', lw=1.4); ax.text(596, 1.12, 'limiar', color='#c62828', ha='right')
    ax.axhspan(0.8, 1.2, color='#e8a200', alpha=0.25, lw=0)
    ax.set_xlabel('Distância do sensor até a peça (mm)'); ax.set_ylabel('Sinal (× o limiar)'); ax.set_title('PZ-G41 no máximo: sinal por distância')
    ax.set_xlim(30, 600); ax.set_ylim(0.3, 1500); ax.grid(True, which='both', alpha=0.25); ax.legend(frameon=False, fontsize=9)
    fig.tight_layout(); fig.savefig(os.path.join(G, 'grafico-difuso.png')); plt.close(fig)

    t = N['transparente']
    fig, ax = plt.subplots(figsize=(7.2, 3.4), dpi=130)
    x = range(len(t))
    ax.bar([i - 0.2 for i in x], [q['livre'] for q in t], 0.4, color='#35a04a', label='Feixe livre')
    ax.bar([i + 0.2 for i in x], [q['garrafa'] for q in t], 0.4, color='#7fb8e0', label='Garrafa PET vazia na frente')
    ax.set_yscale('log'); ax.axhline(1, color='#c62828', lw=1.4); ax.text(len(t) - 0.5, 1.25, 'limiar', color='#c62828', ha='right')
    ax.set_xticks(list(x)); ax.set_xticklabels([q['nome'].replace(' ', '\n', 1) for q in t]); ax.set_ylabel('Sinal (× o limiar)'); ax.set_ylim(0.5, 6000)
    ax.set_title('Trimpot no máximo, 400 mm: a garrafa não tira luz que chegue'); ax.legend(frameon=False, fontsize=9, loc='upper right'); ax.grid(True, axis='y', which='both', alpha=0.25)
    fig.tight_layout(); fig.savefig(os.path.join(G, 'grafico-transparente.png')); plt.close(fig)

    ind = N['indutivo']
    fig, ax = plt.subplots(figsize=(7.2, 3.2), dpi=130)
    mats = [a['nome'] for a in ind[0]['alc']]; cores = ['#6f767c', '#9fa9b0', '#c9ced1']
    for k, m in enumerate(mats):
        ax.bar([i + (k - 1) * 0.26 for i in range(len(ind))], [s['alc'][k]['mm'] for s in ind], 0.26, color=cores[k], edgecolor='#3a4046', label=m)
    ax.set_xticks(range(len(ind))); ax.set_xticklabels([f"{s['modelo']}\n{s['rosca']}" for s in ind], fontsize=8)
    ax.set_ylabel('Alcance (mm)'); ax.set_title('Indutivo: o alcance muda com o metal'); ax.legend(frameon=False, fontsize=9); ax.grid(True, axis='y', alpha=0.25)
    fig.tight_layout(); fig.savefig(os.path.join(G, 'grafico-indutivo.png')); plt.close(fig)


# ---------------------------------------------------------------- diagramas de ligação
def diagrama(nome, tipo):
    pnp = tipo == 'PNP'
    comum = '0 V' if pnp else '+24 V'
    cor_c = '#1f5fb4' if pnp else '#c62828'
    yc = 150 if pnp else 40
    s = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 190" font-family="Arial, Helvetica, sans-serif" font-size="12">
<rect width="640" height="190" fill="#f6f7f4"/>
<line x1="30" y1="40" x2="610" y2="40" stroke="#c62828" stroke-width="3"/><text x="34" y="32" fill="#c62828" font-weight="700">+24 V</text>
<line x1="30" y1="150" x2="610" y2="150" stroke="#1f5fb4" stroke-width="3"/><text x="34" y="168" fill="#1f5fb4" font-weight="700">0 V</text>
<rect x="120" y="62" width="150" height="66" rx="6" fill="#2a2d31"/><text x="195" y="84" fill="#fff" text-anchor="middle" font-weight="700">Sensor {tipo}</text>
<text x="195" y="102" fill="#cfd6d2" text-anchor="middle" font-size="10.5">{"ligado: fornece +24 V" if pnp else "ligado: fecha para o 0 V"}</text><text x="195" y="117" fill="#cfd6d2" text-anchor="middle" font-size="10.5">no fio preto</text>
<line x1="150" y1="62" x2="150" y2="40" stroke="#7a4a21" stroke-width="4"/><text x="156" y="55" font-size="10.5">marrom</text>
<line x1="150" y1="128" x2="150" y2="150" stroke="#1f5fb4" stroke-width="4"/><text x="156" y="144" font-size="10.5">azul</text>
<line x1="270" y1="95" x2="420" y2="95" stroke="#17181a" stroke-width="4"/><text x="345" y="88" text-anchor="middle" font-size="10.5">preto (saída)</text>
<rect x="420" y="62" width="150" height="66" rx="6" fill="#3b4147"/><text x="495" y="84" fill="#fff" text-anchor="middle" font-weight="700">Entrada do S7-1200</text>
<text x="495" y="102" fill="#cfd6d2" text-anchor="middle" font-size="10.5">{"CPU: %I0.x, comum 1M" if pnp else "SM 1221: %I8.x"}</text><text x="495" y="117" fill="#cfd6d2" text-anchor="middle" font-size="10.5">liga com 24 V entre os dois</text>
<line x1="540" y1="{128 if pnp else 62}" x2="540" y2="{yc}" stroke="{cor_c}" stroke-width="4"/><text x="548" y="{144 if pnp else 55}" font-size="10.5">comum no {comum}</text>
<path d="M{286 if pnp else 404} 104 L{404 if pnp else 286} 104" stroke="#e8a200" stroke-width="2" fill="none" marker-end="url(#s)"/>
<defs><marker id="s" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="#e8a200"/></marker></defs>
<text x="345" y="120" text-anchor="middle" font-size="10.5" fill="#8a6100">sentido da corrente</text>
</svg>'''
    open(os.path.join(G, nome), 'w', encoding='utf-8').write(s)


# ---------------------------------------------------------------- tabelas
def tabela_catalogo():
    grupos = {}
    for s in S:
        grupos.setdefault(s['grupo'], []).append(s)
    saida = {'PNP': 'PNP', 'NPN': 'NPN', 'PP': 'push-pull'}
    t = ''
    for g, lista in grupos.items():
        t += f'\n**{g}**\n\n| Modelo | Fabricante | Tipo | Saída | Alcance | Ajuste |\n|---|---|---|---|---|---|\n'
        for s in lista:
            t += f"| {s['modelo']} | {s['fab']} | {s['nomeTipo'].replace('Fotoelétrico ', '')} | {saida[s['saida']]} | {s['alcanceTxt']} | {s['ajusteTxt'].split(':')[0].split('.')[0]} |\n"
    return t


def tabela_pecas():
    t = '| Peça | Reflete (difusa) | Brilho | Deixa passar | Fator indutivo | Fator capacitivo |\n|---|---|---|---|---|---|\n'
    for p in P:
        t += f"| {p['nome']} | {round(p['rho'] * 100)} % | {round(p['brilho'] * 100)} % | {round(p['tau'] * 100)} % | {v(p['metal']) if p['metal'] else '—'} | {v(p['cap'])} |\n"
    return t


def tabela_difuso():
    a, b = N['difuso']
    t = f"| Peça na frente (150 mm) | Trimpot 100 % | Trimpot 55 % (ganho {v(b['ganho'] * 100, 1)} %) |\n|---|---|---|\n"
    t += f"| Nenhuma: só o fundo | {v(a['fundo'])} → **vê o fundo** | {v(b['fundo'])} → não vê |\n"
    for x, y in zip(a['pecas'], b['pecas']):
        sy = '**vê**' if y['ativo'] else ('não vê (perto do limiar)' if y['sinal'] > 0.8 else 'não vê')
        if y['fundo']:
            sy = 'não vê: o fundo devolve mais luz que a peça'
        t += f"| {x['nome']} | {v(x['sinal'])} | {v(y['sinal'])} → {sy} |\n"
    return t


def tabela_indutivo():
    t = '| Sensor | Rosca | Sn | ' + ' | '.join(a['nome'] for a in N['indutivo'][0]['alc']) + ' |\n|---|---|---|' + '---|' * len(N['indutivo'][0]['alc']) + '\n'
    for s in N['indutivo']:
        t += f"| {s['modelo']} | {s['rosca']} {'faceado' if s['faceado'] else 'não faceado'} | {s['sn']} mm | " + ' | '.join(v(a['mm'], 1) + ' mm' for a in s['alc']) + ' |\n'
    return t


def tabela_capacitivo():
    c = N['capacitivo']
    t = '| Peça | Fator | Alcance com o ajuste em 11,8 mm | Com 5 mm de folga |\n|---|---|---|---|\n'
    for p in c['pecas']:
        t += f"| {p['nome']} | {v(p['cap'])} | {v(p['mm'], 1)} mm | {'**detecta**' if p['ve5'] else 'não detecta'} |\n"
    return t


def tabela_vr_pontos():
    """Os pontos de observação da realidade virtual, lidos do public/js/vr.js para o guia nunca divergir da tela."""
    import re
    js = open(os.path.join(RAIZ, 'public', 'js', 'vr.js'), encoding='utf-8').read()
    bloco = js[js.index('const PONTOS = ['):]; bloco = bloco[:bloco.index('\n];')]
    para = {
        'Visão geral': 'É onde a pessoa começa: a bancada inteira à frente',
        'Painel elétrico': 'Alcança as botoeiras B1 e B2, o disjuntor Q1 e o multímetro',
        'Bornes do S7-1200': 'Bem de perto, para pôr as pontas do multímetro',
        'Estações E1 e E2': 'Alcança os sensores das estações E1 e E2, para ajustar',
        'Estações E3 e E4': 'Alcança os sensores das estações E3 e E4, para ajustar',
        'Expulsor': 'O cilindro empurrando a peça e as duas caixas',
        'Do alto': 'A linha inteira vista de cima',
        'Carona': 'Acompanha a peça na esteira e vê o feixe de cada sensor bater nela. Na carona não se aciona nada',
    }
    t = '| Nº | Ponto | Para quê |\n|---|---|---|\n'
    for i, nome in enumerate(re.findall(r"\{ nome: '([^']+)'", bloco), 1):
        t += f"| {i} | {nome} | {next((v2 for k, v2 in para.items() if nome.startswith(k)), '')} |\n"
    return t.rstrip()


def main():
    graficos(); diagrama('ligacao-pnp.svg', 'PNP'); diagrama('ligacao-npn.svg', 'NPN')
    tr, fb, rt, pr = N['transparente'], N['fibra'], N['trimRetro'], N['proc']
    modelo = open(os.path.join(RAIZ, 'tools', 'guia-modelo.md'), encoding='utf-8').read()
    troca = {
        'VR_PONTOS': tabela_vr_pontos(),
        'TOTAL': str(len(S)), 'CATALOGO': tabela_catalogo(), 'PECAS': tabela_pecas(), 'DIFUSO': tabela_difuso(), 'INDUTIVO': tabela_indutivo(), 'CAPACITIVO': tabela_capacitivo(),
        'BGS_CORTE': str(N['bgs']['corte']), 'BGS_FUNDO': str(N['bgs']['fundoEm']),
        'T_LIVRE': v(tr[0]['livre'], 0), 'T_GARRAFA': v(tr[0]['garrafa'], 0), 'R_LIVRE': v(tr[2]['livre'], 0), 'R_GARRAFA': v(tr[2]['garrafa'], 1),
        'RT_GANHO': v(rt['ganho'] * 100, 1), 'RT_LIVRE': v(rt['livre']), 'RT_GARRAFA': v(rt['garrafa']),
        'F_LIVRE': str(fb['livre']), 'F_GARRAFA': str(fb['garrafa']), 'F_LIMIAR': str(round((fb['livre'] + fb['garrafa']) / 2)),
        'VEL': v(pr['vel'] * 100, 0), 'VIAGEM': v(pr['viagemE4']), 'DIST_E4': v((pr['expulsor'] - pr['estacoes'][3]) * 100, 0), 'ESPACO': v(pr['espaco'] * 100, 0),
        'CAP_AJ': v(N['capacitivo']['saj'], 1), 'CAP_FUNDO': str(N['capacitivo']['fundoMm']),
    }
    for k, val in troca.items():
        assert '[[' + k + ']]' in modelo, k
        modelo = modelo.replace('[[' + k + ']]', val)
    assert '[[' not in modelo, modelo[modelo.index('[['):][:60]
    open(os.path.join(RAIZ, 'GUIA.md'), 'w', encoding='utf-8').write(modelo)
    print('GUIA.md gerado:', len(modelo.splitlines()), 'linhas')


if __name__ == '__main__':
    main()
