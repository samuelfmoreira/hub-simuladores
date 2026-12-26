#!/usr/bin/env python3
"""Leva o núcleo da realidade virtual (vr-nucleo/) para um simulador do HUB da família padrão.
Uso: python3 migrar.py <id do simulador> [--so-ver]
Faz o que é igual em todos (celular, janela do QR Code, servidor de arquivos e canal). NÃO faz: criar o comando do PC e a mesa
na tela (isso é próprio de cada simulador: ver LEIA.md). Cada troca que não achar o trecho é avisada com "FALTOU".
"""
import os, re, shutil, sys, json

SIMS = '/home/claude/projeto/HUB-Simuladores/simuladores'
NUCLEO = '/home/claude/nucleo'
sim = sys.argv[1]; R = os.path.join(SIMS, sim); faltou = []

def ler(p): return open(p, encoding='utf8', newline='').read()
def gravar(p, s): open(p, 'w', encoding='utf8', newline='').write(s)
def troca(s, a, b, nome, n=1, opcional=False):
    k = s.count(a)
    if k == 0 or (n and k != n):
        if not opcional: faltou.append(f'{nome} (achei {k})')
        return s
    return s.replace(a, b)
def troca_re(s, padrao, b, nome, opcional=False, flags=0):
    novo, k = re.subn(padrao, b, s, flags=flags)
    if k == 0 and not opcional: faltou.append(nome)
    return novo

# ------------------------------------------------------------------ 1. arquivos do núcleo
dest = os.path.join(R, 'vr-nucleo'); os.makedirs(dest, exist_ok=True)
for f in ('servidor.js', 'celular.js', 'mesa.js', 'comando-pc.js', 'comandos.js', 'pc.js'): shutil.copy(os.path.join(NUCLEO, f), dest)

# ------------------------------------------------------------------ 2. celular: vr.js
vr = next(p for p in (f'{R}/public/js/vr.js', f'{R}/public/vr.js') if os.path.exists(p)); rel = '../vr-nucleo' if '/js/' in vr else './vr-nucleo'
s = ler(vr)
if 'criarNucleo' not in s:
    m = re.search(r"ACAO_TECLA = \{([^}]*)\}", s); extras = {}
    if m:
        for k, v in re.findall(r"(\w+): '(\w+)'", m.group(1)):
            if k not in ('Enter', 'Space', 'KeyP', 'KeyR', 'KeyE', 'KeyF', 'Backspace', 'Escape', 'KeyC', 'KeyV') or (k == 'KeyF' and v != 'agir'): extras[k] = v
    tem_agir = 'function agirAgora' in s or "a === 'agir'" in s
    # bloco do controle antigo (gamepad, iCade, teclado) → núcleo
    i = s.find('// ---------------------------------------------------------------- controle: gamepad'); j = s.find('let comPainel', i)
    if i < 0 or j < 0: faltou.append('bloco do controle')
    else:
        tec = ', '.join(f"{k}: '{v}'" for k, v in extras.items())
        novo = f"""// ---------------------------------------------------------------- comando: 'olhar' (sem nada na mão) ou 'pc' (teclado e mouse do computador)
// O núcleo do HUB (vr-nucleo/celular.js) cuida do teclado e do mouse do PC, de virar o corpo (setas, V, mouse: "o rosto manda") e da mesa de comandos (tecla C).
// O controle Bluetooth foi retirado em 25/12/2026 (não funcionou): não recolocar.
let ultCtl = '';
function diagCtl(t) {{ if (t === ultCtl) return; ultCtl = t; avisaComando(); const d = $('#diagCtl'); if (d) d.textContent = 'Último comando do computador: ' + t; }}
const nucleo = criarNucleo({{ THREE, rig, cabeca, olhar, modo: () => modo, comando: () => cfg.comando, sinal: diagCtl, dica: (t, seg) => dicaNaFrente(t, seg), veu: () => {{ veuOp = 1; }}, teclas: {{ {tec} }}, temAgir: {'true' if tem_agir else 'false'} }});
"""
        s = s[:i] + novo + s[j:]
    s = troca_re(s, r"(import [^\n]*\n)", lambda m: m.group(1) + f"import {{ criarNucleo }} from '{rel}/celular.js';   // núcleo da realidade virtual do HUB\n", 'import', flags=0) if s.count('criarNucleo }') == 0 else s
    # só a primeira linha de import recebe o acréscimo
    partes = s.split(f"import {{ criarNucleo }} from '{rel}/celular.js';   // núcleo da realidade virtual do HUB\n"); s = partes[0] + f"import {{ criarNucleo }} from '{rel}/celular.js';   // núcleo da realidade virtual do HUB\n" + ''.join(partes[1:])
    s = troca_re(s, r"\{ const c = new URLSearchParams\(location\.search\)\.get\('comando'\);[^\n]*\}", "{ const c = new URLSearchParams(location.search).get('comando'); if (c) cfg.comando = c; if (cfg.comando !== 'pc') cfg.comando = 'olhar'; delete cfg.icade; }", 'comando da URL')
    s = troca_re(s, r"comando: 'olhar' \(menu do olhar, sem controle\) ou 'controle' \(Bluetooth\)", "comando: 'olhar' ou 'pc' (teclado e mouse do computador)", 'comentário do cfg', opcional=True)
    s = s.replace("icade: false, ", "")
    s = troca(s, "const c = lerControle(); if (!modo) return; for (const a of c.ap) acao(a);", "const c = nucleo.ler(); if (!modo) return; for (const a of c.ap) if (!nucleo.acao(a)) acao(a);   // o núcleo fica com: virar de costas, virar pelo mouse, mesa de comandos e o clique na mesa", 'andar: leitura')
    s = troca_re(s, r"  if \(modo === 'vr'\) \{ if \(Math\.abs\(c\.fx\) > 0\.6 && giroArmado\)[^\n]*\n\s*else rig\.rotation\.y -= c\.fx \* 1\.3 \* dt;", "  nucleo.virar(dt, c.fx);   // no óculos e pelo PC gira aos saltos de 30° (girar contínuo enjoa); segurando, repete", 'andar: giro')
    s = troca_re(s, r"menuDoOlhar\(dt\);", "menuDoOlhar(dt); nucleo.quadro(dt, menu.on);", 'quadro: mesa')
    s = s.replace("function menuDoOlhar(dt); nucleo.quadro(dt, menu.on);", "function menuDoOlhar(dt);")
    s = troca_re(s, r"const dicaEntrada = \(\) => dicaNaFrente\(cfg\.comando === 'olhar' \? '([^']*)' : '[^']*'\);", lambda m: f"const dicaEntrada = () => dicaNaFrente(cfg.comando === 'olhar' ? 'Olhe para baixo: Comandos. Para os pés: menu' : 'Setas andam e viram · V vira de costas · C abre os comandos');", 'dica de entrada')
    s = troca_re(s, r"  if \(modo && cfg\.comando === 'controle' && !avisouCtl[^\n]*\n", "  // PC calado por 20 s: o menu do olhar passa a valer, para a pessoa não ficar presa; se o PC der sinal, o menu sai\n  if (modo && cfg.comando === 'pc') { if (!avisouCtl && !ultCtl && performance.now() - tEntrou > 20000) { avisouCtl = true; dicaNaFrente('PC sem sinal: olhe para os pés, o menu abre', 12); } else if (avisouCtl && ultCtl) avisouCtl = false; }\n", 'aviso de PC calado')
    s = troca(s, "if (!modo || cfg.comando !== 'olhar') menu.on = false;", "if (!modo || (cfg.comando !== 'olhar' && !avisouCtl)) menu.on = false;", 'menu do olhar', opcional=True)
    s = s.replace("['#cIcade', 'icade'], ", "")
    s = troca(s, "function mostraComando() { ", "function avisaComando() {\n  if (cfg.comando === 'olhar') st('#stCtl', 'ok', 'Você comanda pelo olhar');\n  else if (!ultCtl) st('#stCtl', 'esp', 'Computador: no PC, clique em \"Usar só o teclado\" ou \"Usar o teclado e o mouse\"');\n  else st('#stCtl', 'ok', 'Computador comandando');\n}\nfunction mostraComando() { avisaComando(); ", 'mostraComando')
    s = troca(s, "{ if (r.checked) { cfg.comando = r.value; guardar(); mostraComando(); } }", "{ if (r.checked) { cfg.comando = r.value; guardar(); nucleo.limpar(); ultCtl = ''; mostraComando(); } }", 'troca de comando', opcional=True)
    s = troca_re(s, r"(\n\s*modo = m; \$\('#preparo'\)\.hidden = true;)", r"\1 nucleo.limpar();", 'entrar: limpar', opcional=True)
    # alvos próprios da cena: pelo PC, só o clique aciona; com a mira na mesa, o que fica atrás não conta
    if 'function interagir' in s:
        s = troca_re(s, r"else if \(a && agir\.armado\) \{ agir\.t \+= dt;", "else if (a && agir.armado && !nucleo.soNoClique()) { agir.t += dt;", 'interagir: só no clique')
        s = troca_re(s, r"agir\.alvos = menu\.on \? \[\] :", "agir.alvos = menu.on || nucleo.naMesa() ? [] :", 'interagir: mesa na frente', opcional=True)
    s = s.replace("pelo botão B ou na tela de preparo", "pela tecla P ou na tela de preparo")
    gravar(vr, s)
    for resto in ('lerControle', 'ICADE', 'getGamepads', 'giroArmado', "'controle'"):
        if resto in s: faltou.append(f'vr.js ainda tem "{resto}"')

# ------------------------------------------------------------------ 3. celular: vr.html
vh = f'{R}/public/vr.html'; s = ler(vh)
if 'value="pc"' not in s:
    s = troca_re(s, r'<label><input type="radio" name="comando" value="olhar"><b>Pelo olhar</b><small>[^<]*</small></label>', '<label><input type="radio" name="comando" value="olhar"><b>Pelo olhar</b><small>sem nada na mão</small></label>', 'rádio olhar', opcional=True)
    s = troca_re(s, r'<label><input type="radio" name="comando" value="controle">.*?</label>', '<label><input type="radio" name="comando" value="pc"><b>Pelo computador</b><small>teclado ou mouse do PC</small></label>', 'rádio controle')
    s = troca_re(s, r'<li data-so="controle">.*?</li>', '<li data-so="pc"><b>Pelo computador:</b> no PC, clique em <b>Usar só o teclado</b> ou <b>Usar o teclado e o mouse</b>. <kbd>↑</kbd><kbd>↓</kbd> andam para onde você olha · <kbd>←</kbd><kbd>→</kbd> viram o corpo · <kbd>V</kbd> vira de costas · <kbd>Espaço</kbd> clica · <kbd>Enter</kbd> próximo ponto · <kbd>C</kbd> abre a mesa de comandos. No mouse: direito anda, mexer para o lado vira, apertar a rodinha clica.</li>\n      <li><b>Mesa de comandos:</b> os botões do equipamento dentro do óculos. Pelo olhar, baixe um pouco a cabeça e fique olhando <b>Comandos</b>. Pelo computador, aperte <b>C</b>.</li>', 'passo do controle', flags=re.S)
    s = troca_re(s, r'\s*<label class="lin"><input type="checkbox" id="cIcade">.*?</label>', '', 'caixa iCade', opcional=True, flags=re.S)
    s = s.replace('Ajustes do óculos e do controle', 'Ajustes do óculos').replace('Nenhum sinal do controle ainda.', 'Nenhum comando do computador ainda.')
    s = troca_re(s, r'(<li id="stCtl" class="esp">)[^<]*(</li>)', r'\1Comando: aguardando a escolha\2', 'estado do comando', opcional=True)
    gravar(vh, s)
    if re.search(r'controle|joystick|Bluetooth|iCade', s, re.I): faltou.append('vr.html ainda fala de controle: ' + ' | '.join(sorted(set(m.group(0) for m in re.finditer(r'[^<>]{0,30}(?:controle|joystick|Bluetooth|iCade)[^<>]{0,30}', s, re.I)))[:4]))
css = next((p for p in (f'{R}/public/css/vr.css', f'{R}/public/vr.css') if os.path.exists(p)), None)
if css:
    c = ler(css)
    if 'kbd {' not in c: gravar(css, c.rstrip() + "\nkbd { display: inline-block; font: 600 13px system-ui; padding: 1px 7px; margin: 0 1px; border: 1px solid #5b6b7c; border-bottom-width: 3px; border-radius: 5px; background: #20303f; }\n")

# ------------------------------------------------------------------ 4. tela do PC: index.html e tela-vr.js
ih = f'{R}/public/index.html'; s = ler(ih)
if 'id="vrPC"' not in s:
    s = troca_re(s, r'> Pelo olhar, sem controle</label>', '> Pelo olhar, sem nada na mão</label>', 'rádio olhar (PC)', opcional=True)
    s = troca_re(s, r'<label><input type="radio" name="vrComando" value="controle">[^<]*</label></fieldset>', '<label><input type="radio" name="vrComando" value="pc"> Pelo teclado ou mouse deste PC</label></fieldset>\n          <button class="btn go" id="vrPC" hidden title="As teclas deste PC passam a andar, virar e clicar no óculos. O mouse continua livre.">Usar só o teclado</button>\n          <button class="btn go" id="vrPCm" hidden title="Além das teclas, o mouse anda, vira e clica no óculos. Esc devolve o mouse.">Usar o teclado e o mouse</button>\n          <button class="btn" id="vrPCconf" hidden title="Escolher as teclas e os botões do mouse">Configurar teclas e mouse</button>', 'rádio controle (PC)')
    s = s.replace('(olhar ou controle)', '(pelo olhar ou por este PC)')
    s = troca_re(s, r'<b>Sem controle:</b>(.*?)<b>Com controle:</b>.*?</li>', r'<b>Pelo olhar:</b>\1<b>Por este PC:</b> clique em <b>Usar só o teclado</b> ou <b>Usar o teclado e o mouse</b>. A cabeça gira a câmera. No teclado, ↑ e ↓ andam, ← e → viram o corpo, V vira de costas, Espaço clica e Enter vai ao próximo ponto. No mouse, o botão direito anda para a frente, o esquerdo para trás, mexer para o lado vira o corpo e apertar a rodinha clica.</li>\n          <li><b>Mesa de comandos:</b> os botões do equipamento dentro do óculos. Pelo PC, tecla <b>C</b>. Pelo olhar, baixar um pouco a cabeça e olhar <b>Comandos</b>. O que a pessoa aperta lá é apertado nesta tela.</li>', 'passo do controle (PC)', flags=re.S)
    gravar(ih, s)
    if re.search(r'vr[^\n]{0,400}(joystick|Bluetooth)', s, re.I): faltou.append('index.html ainda fala de joystick ou Bluetooth')
tv = next((p for p in (f'{R}/public/js/tela-vr.js', f'{R}/public/tela-vr.js') if os.path.exists(p)), None)
if tv:
    s = ler(tv)
    if 'comandoPC' not in s:
        s = troca_re(s, r"ligarVR(\s*=\s*function)?\s*\(\{ cena, ", lambda m: m.group(0) + 'comandoPC = null, ', 'tela-vr: parâmetro')
        s = troca(s, "try { if (localStorage.getItem(K) === 'controle') vrComando = 'controle'; } catch (e) { /* sem armazenamento */ }", "const opcoes = [...document.querySelectorAll('input[name=vrComando]')].map((r) => r.value); try { const g = localStorage.getItem(K), q = opcoes.includes(g) ? g : ''; if (q) vrComando = q; } catch (e) { /* sem armazenamento */ }", 'tela-vr: escolha guardada')
        s = troca_re(s, r"(  async function vrAtualiza\(\) \{\n)", r"\1    for (const lp of [$('#vrPC'), $('#vrPCm'), $('#vrPCconf')]) if (lp) lp.hidden = vrComando !== 'pc' || !comandoPC;\n", 'tela-vr: botões')
        s = troca(s, "$('#vrIp').onchange = vrAtualiza;", "$('#vrIp').onchange = vrAtualiza; if ($('#vrPC')) { $('#vrPC').onclick = () => { vrAbre(false); comandoPC?.ligar(); }; if ($('#vrPCm')) $('#vrPCm').onclick = () => { vrAbre(false); comandoPC?.ligar(true); }; $('#vrPCconf').onclick = () => comandoPC?.configurar(); }", 'tela-vr: cliques')
        s = troca(s, "p.comando === 'olhar' ? 'comando pelo olhar' : 'comando pelo controle'", "({ olhar: 'comando pelo olhar', pc: 'comando pelo PC' })[p.comando] || ''", 'tela-vr: faixa do espelho')
        s = troca(s, "poses(lista) { vrPoses = Array.isArray(lista) ? lista : []; ", "poses(lista) { vrPoses = Array.isArray(lista) ? lista : []; comandoPC?.oculos(vrPoses.filter((p) => p.comando === 'pc').length); ", 'tela-vr: poses')
        s = s.replace('(olhar ou controle)', '(olhar ou computador)')
        gravar(tv, s)
else: faltou.append('não achei tela-vr.js')
# CSS da barra e da janela Configurar
EST = f'{SIMS}/estacao-bombeamento-tq01/public/css/style.css'
bloco = '\n'.join(l for l in ler(EST).split('\n') if re.match(r'\.pc-barra|\.pcj', l))
alvo = None
for raiz, _, arqs in os.walk(f'{R}/public'):
    if 'vendor' in raiz: continue
    for a in arqs:
        if a.endswith('.css') and '.vr-comando' in ler(os.path.join(raiz, a)): alvo = os.path.join(raiz, a)
if not alvo and '.vr-comando' in ler(ih): faltou.append('o CSS da janela está dentro do index.html: pôr a barra (.pc-barra, .pcj) à mão')
elif not alvo: faltou.append('não achei o CSS da janela do QR Code')
elif '.pc-barra' not in ler(alvo): gravar(alvo, ler(alvo).rstrip() + '\n/* realidade virtual: barra do comando pelo PC e janela Configurar (núcleo do HUB) */\n' + bloco + '\n')

# ------------------------------------------------------------------ 5. servidor: a pose aceita 'pc'
for raiz, _, arqs in os.walk(R):
    if 'node_modules' in raiz or 'vr-nucleo' in raiz: continue
    for a in arqs:
        if not a.endswith('.js'): continue
        p = os.path.join(raiz, a); t = ler(p)
        if "comando: d.comando === 'controle' ? 'controle' : 'olhar'" in t: gravar(p, t.replace("comando: d.comando === 'controle' ? 'controle' : 'olhar'", "comando: d.comando === 'pc' ? 'pc' : 'olhar'"))

# ------------------------------------------------------------------ 6. servidor: o canal do núcleo, antes das rotas da realidade virtual
feito = False
for raiz, _, arqs in os.walk(R):
    if 'node_modules' in raiz or 'vr-nucleo' in raiz or '/public' in raiz or '/tools' in raiz or '/dist' in raiz: continue
    for a in arqs:
        if not a.endswith('.js') or a == 'vr-servidor.js': continue
        p = os.path.join(raiz, a); t = ler(p)
        if 'fluxoVR' in t: feito = True; continue
        m = re.search(r"if \((vr && )?vr\.tratar\(req, res, ", t)
        if not m: continue
        i = m.end(); nivel = 1; j = i
        while nivel: nivel += {'(': 1, ')': -1}.get(t[j], 0); j += 1
        arg = t[i:j - 1]; relp = os.path.relpath(os.path.join(R, 'vr-nucleo', 'servidor'), raiz).replace(os.sep, '/'); relp = relp if relp.startswith('.') else './' + relp
        t = t[:m.start()] + f"if (fluxoVR.tratar(req, res, {arg})) return;   // núcleo: teclado e mouse do PC → óculos; mesa de comandos do óculos → tela do PC\n  " + t[m.start():]
        r = re.search(r"\n(const [^\n]*require\([^\n]*vr-servidor[^\n]*\n)", t)
        if not r: faltou.append('servidor: não achei o require do vr-servidor em ' + a); continue
        t = t[:r.end()] + f"const fluxoVR = require('{relp}').criarFluxo({{ poses: () => {{ try {{ return vr.posesVivas(); }} catch (_) {{ return []; }} }} }});   // núcleo da realidade virtual do HUB (pasta vr-nucleo/)\n" + t[r.end():]
        gravar(p, t); feito = True
if not feito: faltou.append('servidor: não achei onde ligar o fluxoVR (fazer à mão)')

print(sim, '· vr.js:', os.path.relpath(vr, R), '· FALTOU:' if faltou else '· tudo aplicado', *['\n   - ' + f for f in faltou])
