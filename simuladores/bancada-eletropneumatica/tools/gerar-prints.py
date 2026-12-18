# Gera as figuras do guia a partir do próprio simulador (Chrome sem tela, WebGL por software).
# Antes: GANCHO=1 node tools/montar.js   (a montagem de teste expõe window.__ep; a montagem normal não tem isso).
# Uso:   python3 tools/gerar-prints.py [nomes...]      (sem nomes: todas)
# O laço de desenho do 3D fica parado: cada figura pede só os quadros de que precisa (p3d.foto / estudio.foto).
import asyncio, sys, os
from playwright.async_api import async_playwright

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARQ = 'file://' + os.path.join(RAIZ, 'bancada-eletropneumatica.html')
SAIDA = os.environ.get('SAIDA', os.path.join(RAIZ, 'guia'))
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome')
QUAIS = set(sys.argv[1:])

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--no-first-run'])
        pg = await b.new_page(viewport={'width': 1440, 'height': 860}); erros = []
        pg.on('pageerror', lambda e: erros.append(str(e)[:300])); pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        await pg.add_init_script("localStorage.setItem('ep.viuAjuda','1'); localStorage.setItem('ep.imagem','alta');")
        await pg.goto(ARQ); await pg.wait_for_timeout(2500)
        js = pg.evaluate
        await js("__ep.p3d.pausa(true)")
        async def cmd(*cs):
            for c in cs: await js("(c) => __ep.motor.comando(c)", c)
        async def toque(idb, ms=300): await cmd({'cmd': 'botao', 'id': idb, 'v': True}); await pg.wait_for_timeout(ms); await cmd({'cmd': 'botao', 'id': idb, 'v': False})
        async def tela(tam=None, lado=None, doca=None, aba=None):
            if tam: await js(f"document.querySelector('[data-tam={tam}]').click()")
            if lado is not None: await js(f"document.body.classList.toggle('sem-lado', {str(not lado).lower()})")
            if doca:                                    # 'pneu' / 'eletrico' / 'junto' = a folha única, aproximada numa parte ou inteira
                ver = {'pneu': 'verpn', 'eletrico': 'verel', 'junto': 'enq'}.get(doca); await js(f"document.querySelector('[data-doca={'folha' if ver else doca}]').click()")
                if ver: await js(f"document.querySelector('#doca-folha [data-a={ver}]').click()")
            if aba: await js(f"document.querySelector('[data-aba={aba}]').click()")
            await js("__ep.p3d.pausa(true)"); await pg.wait_for_timeout(400)
        async def foto(nome, cam=None, sel=None):
            if QUAIS and nome not in QUAIS: return
            if cam is not False: await js("(c) => __ep.p3d.foto(c)", cam); await pg.wait_for_timeout(500)
            if sel:
                r = await js("(s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; }", sel)
                await pg.screenshot(path=os.path.join(SAIDA, nome + '.jpg'), type='jpeg', quality=84, clip=r, timeout=120000)
            else: await pg.screenshot(path=os.path.join(SAIDA, nome + '.jpg'), type='jpeg', quality=84, timeout=120000)
            print('  ', nome, flush=True)
        quer = lambda *n: not QUAIS or any(x in QUAIS for x in n)
        COMP = [[-1.5, 1.25, 2.2], [-2.2, 0.62, -0.1]]

        await cmd({'cmd': 'compressor', 'v': True}, {'cmd': 'registro', 'v': True}, {'cmd': 'fonte', 'v': True}); await pg.wait_for_timeout(6000)
        # ---- bancada limpa: visão geral, ar comprimido, compressor
        if quer('3d-geral', '3d-lubrefil', '3d-compressor', '3d-compressor-aberto', '3d-clp'):
            await tela('min', False); await foto('3d-geral', 'geral'); await foto('3d-lubrefil', 'ar'); await foto('3d-compressor', COMP); await foto('3d-clp', 'clp')
            esconde = "(v) => { for (const p of __ep.p3d.peca('0P').userData.partes) if (/Porta frontal|Painel do controlador/.test(p.userData.parte.nome)) p.visible = v; }"
            await js(esconde, False); await foto('3d-compressor-aberto', [[-2.15, 1.05, 1.75], [-2.52, 0.62, -0.2]]); await js(esconde, True)
        # ---- a Biblioteca (cartões com a peça em 3D), arrastar para a bancada, peça selecionada e o modo Arrumar
        if quer('biblioteca-aba', 'arrastar', 'selecao', 'arrumar', 'quadro'):
            await tela('meio', True, 'pneu', 'componentes'); await pg.wait_for_function("document.querySelectorAll('#aba-componentes img[data-mini]:not([src])').length === 0", timeout=180000)
            for i in ['1V1', '1V2', '1V3', '1S1']: await js("(i) => __ep.api.montar(i)", i); await pg.wait_for_timeout(300)
            await cmd({'cmd': 'tubo', 'a': '0D:1', 'b': '1V1:1'}, {'cmd': 'tubo', 'a': '1V1:4', 'b': '1V2:1'}, {'cmd': 'tubo', 'a': '1V2:2', 'b': '1A:A'}, {'cmd': 'tubo', 'a': '1V1:2', 'b': '1V3:1'}, {'cmd': 'tubo', 'a': '1V3:2', 'b': '1A:B'}, {'cmd': 'fio', 'a': 'G1:+', 'b': 'S1:13'}, {'cmd': 'fio', 'a': 'S1:14', 'b': '1M1:1'}, {'cmd': 'fio', 'a': '1M1:2', 'b': 'G1:-'})
            await pg.wait_for_timeout(600); await foto('biblioteca-aba', 'placa')
            if quer('arrastar'):
                a = await js("(() => { const r = document.querySelector('#aba-componentes [data-mais=cil_da]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()"); await pg.mouse.move(a[0], a[1]); await pg.mouse.down()
                for i in range(1, 9): await pg.mouse.move(a[0] + (760 - a[0]) * i / 8, a[1] + (330 - a[1]) * i / 8); await pg.wait_for_timeout(40)
                await foto('arrastar', False); await js("window.dispatchEvent(new PointerEvent('pointercancel'))"); await pg.mouse.up(); await pg.mouse.move(700, 20)
            await tela('min', True); await js("__ep.api.escolherFixo('1V1')"); await pg.wait_for_timeout(300); await foto('selecao', 'placa')
            await js("document.querySelector('#btnArrumar').click(); __ep.api.escolherFixo('1V1')"); await tela(None, False); await foto('arrumar', 'placa')
            await cmd({'cmd': 'mover', 'id': 'REL', 'x': 0.13, 'z': 1.44}, {'cmd': 'mover', 'id': 'SIN', 'x': 0.5, 'z': 1.44}, {'cmd': 'mover', 'id': 'KT', 'x': -0.3, 'z': 1.16}); await pg.wait_for_timeout(500)
            await js("__ep.api.escolherFixo('REL')"); await foto('quadro', 'eletrica'); await js("document.querySelector('#btnArrumar').click(); __ep.api.escolherFixo(null)"); await cmd({'cmd': 'fabrica'})
        # ---- componentes a mais, diagrama e 3D da mesma montagem, painel solto
        if quer('dg-extras', '3d-extras', 'janela-solta'):
            await cmd({'cmd': 'guardar'}, {'cmd': 'montar', 'id': 'EST'})
            for t in ['v52_sol', 'v52_sol', 'cil_da']: await cmd({'cmd': 'montar', 'tipo': t}); await js("__ep.p3d.foto('placa')"); await pg.wait_for_timeout(250)
            await cmd(*[{'cmd': 'tubo', 'a': a, 'b': b} for a, b in [('0D:1', '1V1:1'), ('1V1:4', '1A:A'), ('1V1:2', '1A:B'), ('0D:2', '5V1:1'), ('5V1:4', '4A:A'), ('5V1:2', '4A:B')]])
            await cmd(*[{'cmd': 'fio', 'a': a, 'b': b} for a, b in [('G1:+', 'S1:13'), ('S1:14', '1M1:1'), ('1M1:2', 'G1:-'), ('S1:14', '5M1:1'), ('5M1:2', 'G1:-')]])
            await cmd({'cmd': 'dmover', 'id': '5V1', 'x': 1250, 'y': 520}, {'cmd': 'dmover', 'id': '4A', 'x': 1270, 'y': 150}, {'cmd': 'botao', 'id': 'S1', 'v': True}); await pg.wait_for_timeout(1500)
            await tela('max', True, 'pneu', 'componentes'); await pg.wait_for_timeout(600); await foto('dg-extras', False)
            await tela('min', False); await foto('3d-extras', 'placa')
            await js("document.querySelector('[data-doca=folha]').click(); document.querySelector('#btnSoltar').click()"); await pg.wait_for_timeout(500); await foto('janela-solta', 'bancada'); await js("document.querySelector('#btnSoltar').click()")
            await cmd({'cmd': 'botao', 'id': 'S1', 'v': False}, {'cmd': 'fabrica'})
        # ---- biblioteca com peças avulsas, linha de elo e trajeto-tempo
        if quer('biblioteca', 'elo', 'trajeto'):
            await cmd({'cmd': 'gabarito', 'id': 'selo_rele'})
            for t in ['botao_v', 'botao_r', 'rele1', 'lamp_v', 'v52_sol2', 'cil_da']: await cmd({'cmd': 'montar', 'tipo': t}); await js("__ep.p3d.foto('bancada')"); await pg.wait_for_timeout(250)
            await cmd(*[{'cmd': 'fio', 'a': a, 'b': b} for a, b in [('G1:+', 'S4:13'), ('S4:14', 'K4:A1'), ('K4:A2', 'G1:-'), ('G1:+', 'K4:13'), ('K4:14', 'H5:X1'), ('H5:X2', 'G1:-'), ('K4:14', '2M1:1'), ('2M1:2', 'G1:-'), ('G1:+', 'S5:13'), ('S5:14', '2M2:1'), ('2M2:2', 'G1:-')]])
            await cmd(*[{'cmd': 'tubo', 'a': a, 'b': b} for a, b in [('0D:2', '2V1:1'), ('2V1:4', '4A:A'), ('2V1:2', '4A:B')]])
            await cmd({'cmd': 'dmover', 'id': 'e:K4:c', 'x': -40, 'y': 0}, {'cmd': 'dmover', 'id': '4A', 'x': 1290, 'y': 150}, {'cmd': 'dmover', 'id': '2V1', 'x': 1270, 'y': 520})
            await tela('max', True, 'eletrico', 'componentes'); await js("document.querySelector('#aba-componentes [data-bv=simb]').click(); document.querySelector('#aba-componentes').scrollTop = 0"); await toque('S4', 400); await pg.wait_for_timeout(600); await foto('biblioteca', False); await js("document.querySelector('#aba-componentes [data-bv=peca]').click()")
            await tela('meio', False, 'pneu'); await js("__ep.api.escolher(null); __ep.api.selecionar('4A')"); await pg.wait_for_timeout(300); await foto('elo', 'bancada'); await pg.wait_for_timeout(300); await foto('elo', 'bancada'); await js("__ep.api.escolher('4A')")
            await tela('meio', False, 'trajeto')
            for bt in ['S1', 'S4', 'S2', 'S5', 'S1', 'S4']: await toque(bt, 350); await pg.wait_for_timeout(1500)
            await pg.wait_for_timeout(800); await foto('trajeto', 'bancada'); await tela(doca='pneu')
        # ---- gabarito 3: selo com relé
        await cmd({'cmd': 'gabarito', 'id': 'selo_rele'}); await pg.wait_for_timeout(500); await toque('S1'); await pg.wait_for_timeout(1200)
        if quer('dg-eletrico-selo'):
            await tela('max', True, 'eletrico', 'operar'); await pg.wait_for_timeout(600); await foto('dg-eletrico-selo', False)
        if quer('3d-eletrica', '3d-valvulas', 'ligar-3d', 'multimetro'):
            await tela('min', False); await foto('3d-eletrica', 'eletrica'); await foto('3d-valvulas', 'valvulas')
            await js("document.querySelector('#btnCabo3d').click()"); await foto('ligar-3d', 'eletrica'); await js("document.querySelector('#btnCabo3d').click()")
            await js("document.querySelector('#btnMM3d').click()"); await pg.wait_for_timeout(500); await js("__ep.api.ponto('K1:A1'); __ep.api.ponto('K1:A2')"); await pg.wait_for_timeout(800); await foto('multimetro', [[-0.3, 1.1, 0.75], [-0.3, 0.98, -0.2]]); await js("document.querySelector('#btnMM3d').click()")
        # ---- erro de ligação de propósito: aba Montagem
        if quer('aba-montagem'):
            await cmd({'cmd': 'fio', 'a': '1M1:2', 'b': 'G1:-', 'tirar': True}, {'cmd': 'tubo', 'a': '1V1:4', 'b': '1V2:1', 'tirar': True}); await toque('S1'); await tela('meio', True, 'pneu', 'montagem'); await pg.wait_for_timeout(600); await foto('aba-montagem', 'valvulas')
        # ---- gabarito 7: processo completo com CLP
        await cmd({'cmd': 'gabarito', 'id': 'processo'}, {'cmd': 'repor'}, {'cmd': 'zerar'}); await pg.wait_for_timeout(600); await toque('S1')
        if quer('tela'): await tela('meio', True, 'pneu', 'processo'); await cmd({'cmd': 'repor'}); await pg.wait_for_timeout(2500); await foto('tela', 'bancada')
        if quer('3d-processo', '3d-bancada'):
            await tela('min', False); await cmd({'cmd': 'repor'}); await pg.wait_for_timeout(3200); await foto('3d-processo', 'processo'); await cmd({'cmd': 'repor'}); await pg.wait_for_timeout(2500); await foto('3d-bancada', 'bancada')
        if quer('dg-pneumatico', 'dg-eletrico', 'folha', 'ladder', 'aba-missoes'):
            await cmd({'cmd': 'repor'}); await tela('max', True, 'pneu', 'missoes'); await pg.wait_for_timeout(900); await foto('dg-pneumatico', False); await tela(doca='eletrico'); await pg.wait_for_timeout(700); await foto('dg-eletrico', False); await tela(doca='junto'); await pg.wait_for_timeout(700); await foto('folha', False); await tela(doca='ladder'); await pg.wait_for_timeout(700); await foto('ladder', False)
        # ---- estúdio das peças
        # ---- folha única de perto: válvula 3/2, a bobina dela e um botão elétrico, lado a lado
        if quer('folha-perto'):
            await cmd({'cmd': 'guardar'}, {'cmd': 'fabrica'}, {'cmd': 'montar', 'id': 'EST'}, {'cmd': 'montar', 'id': '3V1'}, {'cmd': 'montar', 'tipo': 'botao_v'}); await tela('max', True, 'junto', 'componentes'); await pg.wait_for_timeout(600)
            sb = await js("(() => { const s = __ep.motor.estado(); return s.montados.find((i) => s.extras[i] === 'botao_v'); })()")
            async def levar(g, x, y):               # leva um grupo elétrico para um ponto da folha (mede onde ele está e calcula o desvio)
                c = await js("(g) => { const r = document.querySelector(`#doca-folha .pega-el[data-g=\"${g}\"]`).getBoundingClientRect(); return __ep.folha.ptTela(r.left + r.width / 2, r.top + r.height / 2); }", g)
                await cmd({'cmd': 'dmover', 'id': 'e:' + g, 'x': round((x - c[0]) / 10) * 10, 'y': round((y - c[1]) / 10) * 10})
            await levar('3M1:b', 1150, 500); await levar(f'{sb}:c', 1330, 400)
            await cmd({'cmd': 'tubo', 'a': '0D:1', 'b': '3V1:1'}, {'cmd': 'tubo', 'a': '3V1:2', 'b': '3A:A'}, {'cmd': 'fio', 'a': 'G1:+', 'b': f'{sb}:13'}, {'cmd': 'fio', 'a': f'{sb}:14', 'b': '3M1:1'}, {'cmd': 'fio', 'a': '3M1:2', 'b': 'G1:-'}); await pg.wait_for_timeout(700)
            await pg.wait_for_timeout(6000); await js("__ep.folha.ver([690, 50, 800, 730])"); await cmd({'cmd': 'botao', 'id': sb, 'v': True}); await pg.wait_for_timeout(1300); await foto('folha-perto', False); await cmd({'cmd': 'botao', 'id': sb, 'v': False}); await js("__ep.folha.enquadrar()")
        # ---- 1.7.0: paleta do painel na seção Elétrica, silenciador no escape e o fio sendo puxado no 3D
        if quer('paleta-eletrica', 'silenciador', 'fio-3d'):
            await cmd({'cmd': 'guardar', 'tudo': True}, {'cmd': 'montar', 'tipo': 'cil_sa'}, {'cmd': 'montar', 'id': '3V1'}, {'cmd': 'montar', 'tipo': 'silenciador'}, {'cmd': 'montar', 'tipo': 'botao_v'}, {'cmd': 'montar', 'tipo': 'rele1'}); await tela('max', True, 'junto', 'componentes'); await pg.wait_for_timeout(700)
            st = await js("(() => { const s = __ep.motor.estado(), de = (t) => s.montados.find((i) => s.extras[i] === t); return { cil: de('cil_sa'), sil: de('silenciador'), bot: de('botao_v'), rel: de('rele1') }; })()")
            async def levar(g, x, y):
                c = await js("(g) => { const r = document.querySelector(`#doca-folha .pega-el[data-g=\"${g}\"]`).getBoundingClientRect(); return __ep.folha.ptTela(r.left + r.width / 2, r.top + r.height / 2); }", g)
                await cmd({'cmd': 'dmover', 'id': 'e:' + g, 'x': round((x - c[0]) / 10) * 10, 'y': round((y - c[1]) / 10) * 10})
            await cmd({'cmd': 'dmover', 'id': st['cil'], 'x': 955, 'y': 170}, {'cmd': 'dmover', 'id': '3V1', 'x': 955, 'y': 470}, {'cmd': 'dmover', 'id': st['sil'], 'x': 1040, 'y': 620})
            await levar('3M1:b', 1160, 450); await levar(st['bot'] + ':c', 1320, 330); await levar(st['rel'] + ':c', 1520, 330); await levar(st['rel'] + ':b', 1520, 500)
            await cmd({'cmd': 'tubo', 'a': '0D:1', 'b': '3V1:1'}, {'cmd': 'tubo', 'a': '3V1:2', 'b': st['cil'] + ':A'}, {'cmd': 'tubo', 'a': '3V1:3', 'b': st['sil'] + ':1'}, {'cmd': 'fio', 'a': 'G1:+', 'b': st['bot'] + ':13'}, {'cmd': 'fio', 'a': st['bot'] + ':14', 'b': '3M1:1', 'cor': 'verde'}, {'cmd': 'fio', 'a': '3M1:2', 'b': 'G1:-'}, {'cmd': 'fio', 'a': st['bot'] + ':21', 'b': st['rel'] + ':A1', 'cor': 'amarelo'})
            await js("document.querySelector('#doca-folha [data-lado=el]').click(); __ep.folha.ver([700, 60, 960, 720])"); await pg.wait_for_timeout(6000); await foto('paleta-eletrica', False)
            await js("document.querySelector('#doca-folha [data-lado=pn]').click(); __ep.folha.ver([820, 380, 420, 320])"); await pg.wait_for_timeout(500); await foto('silenciador', False); await js("__ep.folha.enquadrar()")
            if quer('fio-3d'):
                await tela('min', False); await js("document.querySelector('#btnCabo3d').click()"); await pg.wait_for_timeout(400); await js("__ep.p3d.foto('eletrica')"); await pg.wait_for_timeout(500)
                T = lambda i: js("(i) => { const ps = typeof __ep.p3d.pontos === 'function' ? __ep.p3d.pontos() : __ep.p3d.pontos, P = ps[i]; return __ep.p3d.naTela(P.p.clone().addScaledVector(P.d, 0.004)); }", i)
                a = await T(st['rel'] + ':A1'); c = await T(st['bot'] + ':14'); await pg.mouse.move(a[0], a[1]); await pg.mouse.down()
                for i in range(1, 9): await pg.mouse.move(a[0] + (c[0] - a[0]) * i / 9 * 0.8, a[1] + (c[1] - a[1]) * i / 9 * 0.8 + 6 * i); await pg.wait_for_timeout(40)
                await foto('fio-3d', 'eletrica'); await pg.mouse.move(40, 300); await pg.mouse.up(); await js("document.querySelector('#btnCabo3d').click()")
        # ---- 1.8.0: contator WEG CWB9 com bloco frontal BFB-22, de perto, com um circuito ligado
        if quer('contator'):
            await cmd({'cmd': 'guardar', 'tudo': True}, {'cmd': 'montar', 'tipo': 'contator'}, {'cmd': 'montar', 'tipo': 'botao_v'}, {'cmd': 'montar', 'tipo': 'lamp_v'}); await tela('min', False); await js("__ep.api.escolherFixo(null); __ep.p3d.foto('eletrica')"); await pg.wait_for_timeout(700); await js("__ep.p3d.foto('eletrica')"); await pg.wait_for_timeout(400)
            st = await js("(() => { const s = __ep.motor.estado(), de = (t) => s.montados.find((i) => s.extras[i] === t); return { k: de('contator'), s: de('botao_v'), h: de('lamp_v') }; })()"); k, sb, h = st['k'], st['s'], st['h']
            await cmd({'cmd': 'fio', 'a': 'G1:+', 'b': f'{sb}:13'}, {'cmd': 'fio', 'a': f'{sb}:14', 'b': f'{k}:A1', 'cor': 'amarelo'}, {'cmd': 'fio', 'a': f'{k}:A2', 'b': 'G1:-'}, {'cmd': 'fio', 'a': 'G1:+', 'b': f'{k}:53'}, {'cmd': 'fio', 'a': f'{k}:54', 'b': f'{h}:X1', 'cor': 'verde'}, {'cmd': 'fio', 'a': f'{h}:X2', 'b': 'G1:-'}, {'cmd': 'fonte', 'v': True}, {'cmd': 'botao', 'id': sb, 'v': True}); await pg.wait_for_timeout(600)
            cam = await js("(k) => { const c = __ep.p3d.centroItem(k); return [[c.x + 0.2, c.y + 0.09, c.z + 0.5], [c.x + 0.02, c.y - 0.01, c.z + 0.04]]; }", k)
            for _ in range(6): await js("(v) => __ep.p3d.foto(v)", cam); await pg.wait_for_timeout(120)
            await foto('contator', cam); await cmd({'cmd': 'botao', 'id': sb, 'v': False})
        # ---- a cena inteira, de longe
        if quer('de-longe'):
            await cmd({'cmd': 'gabarito', 'id': (await js("__ep.motor.fixos().gabaritos.map((g) => g.id)"))[3]}); await tela('min', True); await pg.wait_for_timeout(6500)
            await foto('de-longe', [[-1.0, 2.5, 5.6], [-1.0, 0.85, -0.1]], '#cena3d'); await foto('de-longe', [[-1.0, 2.5, 5.6], [-1.0, 0.85, -0.1]], '#cena3d'); await tela('meio', True)
        # ---- barras recolhidas (☰)
        if quer('barra-recolhida'):
            await cmd({'cmd': 'gabarito', 'id': (await js("__ep.motor.fixos().gabaritos.map((g) => g.id)"))[3]}); await tela('meio', True, 'junto', 'componentes'); await js("document.querySelector('#btnBarra').click(); document.querySelector('#doca-folha [data-a=barra]').click()"); await pg.wait_for_timeout(6500)
            await foto('barra-recolhida', 'bancada'); await js("document.querySelector('#btnBarra').click(); document.querySelector('#doca-folha [data-a=barra]').click()")
        # ---- o 3D limpo (botão Ocultar tudo, tecla H)
        if quer('tudo-oculto'):
            await tela('meio', True); await js("document.querySelector('#btnTudo').click()"); await pg.wait_for_timeout(500)
            await foto('tudo-oculto', 'bancada', '#palco .cena'); await js("document.querySelector('#btnTudo').click()")
        # ---- cilindro de simples ação avulso, de perto
        if quer('cil-simples'):
            await cmd({'cmd': 'guardar'}, {'cmd': 'montar', 'tipo': 'cil_sa'}); await tela('min', False); await js("__ep.api.escolherFixo(null); __ep.p3d.foto('bancada')"); await pg.wait_for_timeout(600)
            cid = await js("(() => { const s = __ep.motor.estado(); return s.montados.find((i) => s.extras[i] === 'cil_sa'); })()")
            cam = await js("(i) => { const c = __ep.p3d.centroItem(i); return [[c.x + 0.15, c.y + 0.13, c.z + 0.19], [c.x, c.y, c.z]]; }", cid); await foto('cil-simples', cam)
        if quer('estudio-simples-corte', 'estudio-cilindro', 'estudio-cilindro-corte', 'estudio-valvula-corte', 'estudio-valvula-explodida', 'estudio-lubrefil-corte', 'estudio-compressor', 'estudio-compressor-corte', 'estudio-fluxo-corte'):
            async def est(nome, item, explodir=0, corte=False):
                if QUAIS and nome not in QUAIS: return
                await js("(a) => { document.querySelector('#esLista [data-id=' + a[0] + ']').click(); const g = document.querySelector('#esGira'); if (g.checked) g.click(); const c = document.querySelector('#esCorte'); c.checked = a[2]; c.dispatchEvent(new Event('change')); const r = document.querySelector('#esExplodir'); r.value = a[1]; r.dispatchEvent(new Event('input')); __ep.estudio.foto(4, 0.3); }", [item, explodir, corte])
                await pg.wait_for_timeout(700); await foto(nome, False)
            await js("document.querySelector('#btnEstudio').click(); __ep.estudio.foto(1)"); await pg.wait_for_timeout(800)
            await est('estudio-cilindro', 'cil_da', 100); await est('estudio-cilindro-corte', 'cil_da', 0, True); await est('estudio-simples-corte', 'cil_sa', 0, True)
            await est('estudio-valvula-explodida', 'v52_sol', 100); await est('estudio-valvula-corte', 'v52_sol', 0, True)
            await est('estudio-lubrefil-corte', 'lubrefil', 0, True); await est('estudio-fluxo-corte', 'fluxo', 0, True); await est('estudio-compressor', 'compressor', 100); await est('estudio-compressor-corte', 'compressor', 0, True)
        print('erros de JavaScript:', erros if erros else 'nenhum'); await b.close()
asyncio.run(main())
