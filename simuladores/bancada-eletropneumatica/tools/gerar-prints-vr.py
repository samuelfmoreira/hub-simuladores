# Figuras da seção "Realidade virtual no celular" do guia: sobe o simulador, abre a tela do PC e um celular emulado e fotografa.
# Precisa do HTML montado com GANCHO=1 (como o gerar-prints.py), do Playwright e do Chrome do sistema.
#   python3 tools/gerar-prints-vr.py [porta]        (padrão 3461; usa também a porta + 5000)
import asyncio, os, subprocess, sys, time, socket
from playwright.async_api import async_playwright
PASTA = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); GUIA = os.path.join(PASTA, 'guia'); PORTA = int(sys.argv[1]) if len(sys.argv) > 1 else 3461
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--no-sandbox', '--disable-background-networking', '--disable-component-update', '--no-first-run', '--ignore-certificate-errors']
def aberta(q):
    with socket.socket() as s:
        s.settimeout(0.3); return s.connect_ex(('127.0.0.1', q)) == 0
async def main():
    srv = subprocess.Popen(['node', os.path.join(PASTA, 'server.js')], env=dict(os.environ, SIM_HTTP_PORT=str(PORTA), SIM_SEM_GRAVAR='1', HUB='1'), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            if aberta(PORTA) and aberta(PORTA + 5000): break
            time.sleep(0.2)
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
            pc = await b.new_page(viewport={'width': 1366, 'height': 760}); P = pc.evaluate
            await pc.add_init_script("localStorage.setItem('ep.viuAjuda','1'); localStorage.setItem('ep.imagem','alta');")
            await pc.goto(f'http://127.0.0.1:{PORTA}/'); await pc.wait_for_function("window.__ep && document.querySelector('#doca-folha .dg-pal [data-pal]')", timeout=60000)
            await P("(c) => { for (const x of c) __ep.motor.comando(x); }", [{'cmd': 'gabarito', 'id': 'processo'}, {'cmd': 'compressor', 'v': True}, {'cmd': 'registro', 'v': True}, {'cmd': 'fonte', 'v': True}])
            await pc.wait_for_timeout(1500); await P("__ep.p3d.pausa(true)")
            # ---- a janela do QR Code
            await P("document.querySelector('#btVR').click()"); await pc.wait_for_function("document.querySelector('#vrUrl').textContent", timeout=15000); await pc.wait_for_timeout(300)
            await pc.locator('.vr-janela').screenshot(path=f'{GUIA}/vr-janela.jpg', type='jpeg', quality=88); await P("document.querySelector('#vrFechar').click()"); print('vr-janela')
            async def celular(larg, alt, movel=False):
                ctx = await b.new_context(viewport={'width': larg, 'height': alt}, ignore_https_errors=True, has_touch=movel, is_mobile=movel, device_scale_factor=1)
                pg = await ctx.new_page(); await pg.goto(f'https://127.0.0.1:{PORTA + 5000}/vr.html?gancho&comando=olhar'); await pg.wait_for_function("window.__vr", timeout=60000); await pg.evaluate("__vr.parar(true)")
                for _ in range(80):
                    await pg.evaluate("__vr.desenhar(1, 30)")
                    if await pg.evaluate("__vr.cena.pronto() && !document.querySelector('#btMono').disabled"): break
                    await pg.wait_for_timeout(250)
                return pg
            def ajudas(pg):
                async def quadros(n=1, ms=50, pausa=110):
                    for _ in range(n): await pg.evaluate(f"__vr.desenhar(1, {ms})"); await pg.wait_for_timeout(pausa)
                async def ir(i): await pg.evaluate("__vr.mirar({ yaw: 0, pitch: 0 })"); await quadros(2); await pg.evaluate("(i) => __vr.irPonto(i, true)", i); await quadros(6, 100)
                async def foto(nome): await quadros(3, 30, 150); await pg.evaluate("document.querySelector('#barraVR').hidden = true"); await pg.screenshot(path=f'{GUIA}/{nome}.jpg', type='jpeg', quality=86); print(nome)
                return quadros, ir, foto
            # ---- tela de preparo (celular em pé) e os dois olhos (celular deitado)
            cel = await celular(412, 900, True); await cel.wait_for_timeout(500); await cel.screenshot(path=f'{GUIA}/vr-preparo.jpg', type='jpeg', quality=88); print('vr-preparo'); await cel.context.close()
            cel = await celular(1280, 592, True); C = cel.evaluate; quadros, ir, foto = ajudas(cel)
            giro = "(a) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a[0], beta: 0, gamma: -90 - a[1] }))"
            await C("__vr.giroFixo(90)"); await C("__vr.entrar('vr')"); await cel.wait_for_timeout(400); await C(giro, [0, -10]); await quadros(12, 1000); await foto('vr-olhos')
            await C(giro, [0, -62]); await quadros(8, 100); await foto('vr-menu')
            # ---- espelho na tela do PC, com a pessoa no ponto do quadro elétrico
            await C(giro, [0, -8]); await quadros(6, 100); await C("__vr.irPonto(1, true)"); await quadros(6, 100); await pc.wait_for_timeout(300)
            await P("document.querySelector('#btEspelho').click()")
            for _ in range(5): await quadros(2); await P("__ep.p3d.desenhar(1, 60)"); await pc.wait_for_timeout(150)
            await pc.locator('.cena').screenshot(path=f'{GUIA}/vr-espelho.jpg', type='jpeg', quality=86); print('vr-espelho')
            await P("document.querySelector('#espSair').click()"); await C("__vr.sair()"); await cel.context.close()
            # ---- sem óculos (um olho só), para as figuras de perto
            cel = await celular(1280, 720); C = cel.evaluate; quadros, ir, foto = ajudas(cel)
            await C("__vr.entrar('mono')"); await cel.wait_for_timeout(300); await quadros(12, 1000)
            await ir(6); await foto('vr-sala')
            await ir(1); bot = await C("(() => { const g = __vr.cena.acoes().find((x) => x.item === 'BOT'); return g.centro.toArray(); })()")
            await C("(p) => __vr.mirarEm(p)", bot); await quadros(10, 60); await foto('vr-botoes')
            s1 = await C("__vr.estado().agir.alvos.find((a) => a.txt.startsWith('S1')).pos"); await C("(p) => __vr.mirarEm(p)", s1); await quadros(1, 20); await quadros(12, 100)
            t0 = time.time()
            while time.time() - t0 < 1.2: await quadros(1, 30, 80)
            await foto('vr-apertado'); await C("(p) => __vr.mirarEm(p)", bot); await quadros(4, 60)
            await ir(2); v1 = await C("(() => { const g = __vr.cena.acoes().find((x) => x.item === '1V1'); return g.centro.toArray(); })()")
            await C("(p) => __vr.mirarEm(p)", v1); await quadros(10, 60); await foto('vr-valvula')
            await b.close()
    finally:
        srv.terminate()
asyncio.run(main())
