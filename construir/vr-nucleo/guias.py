# Tira o controle Bluetooth dos guias e textos (markdown, geradores de guia e html) e põe a seção padrão do teclado/mouse e da mesa de comandos.
import re, sys, glob, os
STD = """Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça de quem está de óculos continua girando a câmera; o computador só anda, vira o corpo e clica. Serve para quem está sentado, com o óculos no rosto e a mão no teclado.

| No computador | O que faz |
|---|---|
| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |
| ← e → | vira o corpo 30° por toque (segurando, repete) |
| V | meia-volta, sem precisar virar a cadeira |
| Espaço | clica no que está na mira |
| Enter | próximo ponto |
| C | abre e fecha a mesa de comandos |
| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |

Enquanto a cabeça está virando, o mouse não vira o corpo: o rosto manda. Comandando pelo computador, olhar não aciona nada: só o clique. O botão **Configurar teclas e mouse** troca as teclas.

**Mesa de comandos:** os botões do equipamento dentro do óculos, em qualquer ponto. Pelo computador, tecla **C**. Pelo olhar, baixar um pouco a cabeça e ficar olhando **Comandos**. O que a pessoa aperta lá é apertado na tela do PC, de verdade.
"""
STD_HTML = """<p>Na janela do QR Code, escolha <strong>Pelo teclado ou mouse deste PC</strong> e clique em <strong>Usar só o teclado</strong> ou <strong>Usar o teclado e o mouse</strong>. A cabeça de quem está de óculos continua girando a câmera; o computador só anda, vira o corpo e clica.</p>
<table><thead><tr><th>No computador</th><th>O que faz</th></tr></thead><tbody>
<tr><td>↑ e ↓</td><td>anda para a frente e para trás, na direção do olhar</td></tr>
<tr><td>← e →</td><td>vira o corpo 30° por toque (segurando, repete)</td></tr>
<tr><td>V</td><td>meia-volta, sem precisar virar a cadeira</td></tr>
<tr><td>Espaço</td><td>clica no que está na mira</td></tr>
<tr><td>Enter</td><td>próximo ponto</td></tr>
<tr><td>C</td><td>abre e fecha a mesa de comandos</td></tr>
<tr><td>Mouse (opcional)</td><td>botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica</td></tr>
</tbody></table>
<p>Enquanto a cabeça está virando, o mouse não vira o corpo: o rosto manda. Comandando pelo computador, olhar não aciona nada: só o clique.</p>
<p><strong>Mesa de comandos:</strong> os botões do equipamento dentro do óculos, em qualquer ponto. Pelo computador, tecla <strong>C</strong>. Pelo olhar, baixar um pouco a cabeça e ficar olhando <strong>Comandos</strong>. O que a pessoa aperta lá é apertado na tela do PC, de verdade.</p>
"""
SEM = 'Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador'
def trata(t, html):
    n = 0
    if html:
        def sh(m):
            nonlocal n
            if len(m.group(3)) > 4000: return m.group(0)
            n += 1; return f'<h{m.group(1)}{m.group(2)}>Pelo teclado e mouse do computador</h{m.group(1)}>\n' + STD_HTML
        t = re.sub(r'<h([234])([^>]*)>[^<]*controle Bluetooth[^<]*</h\1>\n?(.*?)(?=<h[1234][ >]|</section|</main|</body)', sh, t, flags=re.S | re.I)
    else:
        def sm(m):
            nonlocal n
            if len(m.group(2)) > 4000: return m.group(0)
            n += 1; return m.group(1) + 'Pelo teclado e mouse do computador\n\n' + STD + '\n'
        t = re.sub(r'^(#{2,4} (?:\d+\.\d+ )?)[^\n]*controle Bluetooth[^\n]*\n(.*?)(?=^#{1,4} |^[`\'"]|^\$\{|^w\(|\Z)', sm, t, flags=re.S | re.M | re.I)
    B = r'(?:\*\*|\*|<strong>|<em>|</strong>|</em>)?'
    subs = [
        (r'((?:<li>|[-–] )?)(?:O |um )?[Cc]ontrole Bluetooth(?: do óculos)?(?: é|:) ' + B + 'opcional' + B + r'(?:[:.] [Ss]em (?:ele|controle), tudo se faz pelo ' + B + '(?:menu do )?olhar' + B + ')?', lambda m: m.group(1) + SEM),
        (r' e, se quiser, um controle Bluetooth', ''),
        (r'(' + B + r')[Pp]elo controle Bluetooth(' + B + ')', lambda m: m.group(1) + 'pelo teclado ou mouse deste PC' + m.group(2)),
        (r'[Pp]elo olhar, sem controle', 'Pelo olhar, sem nada na mão'), (r'\(sem controle\)', '(sem nada na mão)'),
        (r'Ajustes do óculos e do controle', 'Ajustes do óculos'),
    ]
    for a, b in subs:
        t, k = re.subn(a, b, t); n += k
    return t, n
for arq in sys.argv[1:]:
    s = open(arq, encoding='utf8', newline='').read(); t, n = trata(s, arq.endswith('.html'))
    if t != s: open(arq, 'w', encoding='utf8', newline='').write(t)
    sobra = [l[:150] for l in t.split('\n') if re.search(r'bluetooth|joystick|icade|gamepad', l, re.I)]
    print(f'{n:3d} {arq}' + ''.join('\n        · ' + l for l in sobra[:6]))
