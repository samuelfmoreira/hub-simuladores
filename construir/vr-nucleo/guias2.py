# Segundo passe dos guias: os trechos que o primeiro não pegou (cada simulador escreveu de um jeito).
import re, glob
PC = '↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos'
def ler(a): return open(a, encoding='utf8', newline='').read()
def gr(a, s): open(a, 'w', encoding='utf8', newline='').write(s)
def bloco(s, ini, fim, novo, arq):           # troca de `ini` (inclusive) até `fim` (exclusive)
    i = s.find(ini)
    if i < 0: return s
    j = s.find(fim, i + len(ini)); assert j > i and j - i < 5000, (arq, ini[:40], j - i); return s[:i] + novo + s[j:]
GER = [
 (r'ou (\*\*|\*)?[Pp]elo controle(\*\*|\*)?(?=[.,)\n ])(?! remoto)', lambda m: f'ou {m.group(1) or ""}pelo teclado ou mouse deste PC{m.group(2) or ""}'),
 (r'\(olhar ou controle Bluetooth\)', '(pelo olhar ou por este PC)'),
 (r'\*\*Pelo controle:\*\* aperte o botão \*\*A\*\*\.', '**Pelo computador:** aperte **Espaço**.'),
 (r'no modo \*Pelo controle\*, aperte o botão A', 'comandando pelo computador, aperte Espaço'),
 (r'Anda-se pelo menu do olhar ou pelo controle\.', 'Anda-se pelo menu do olhar ou pelas setas do computador.'),
 (r'Mexer o joystick \(ou escolher Andar\)', 'Andar (pelas setas do computador ou por Andar, no menu)'),
 (r'^\*\*pelo teclado ou mouse deste PC:\*\* [^\n]*joystick[^\n]*$', '**Pelo teclado ou mouse deste PC:** ' + PC + '. A cabeça continua girando a câmera.'),
 (r'^\*\*Com controle:\*\* o joystick[^\n]*$', '**Pelo computador:** ' + PC + '. Na prévia sem óculos, no próprio computador: setas ou W A S D andam, Enter troca de ponto, F aciona o que está na mira, P mostra o painel.'),
 (r'^Pelo controle, um dos botões aciona na hora[^\n]*$', 'Comandando pelo computador, **Espaço** aciona na hora o que está na mira (na prévia sem óculos, a tecla F). Olhar, nesse modo, não aciona nada.'),
 (r'### Comandar pelo olhar ou pelo controle', '### Comandar pelo olhar ou pelo computador'),
 (r'Com controle Bluetooth também funciona \(escolhe-se na janela do QR Code\)\.', 'Também dá para comandar pelo teclado e mouse do PC (escolhe-se na janela do QR Code).'),
 (r' Com controle Bluetooth: joystick anda \(1,4 m/s; gatilho corre\) e gira em saltos de 30°\.', ' Pelo teclado ou mouse do PC: ' + PC + '.'),
 (r'pelo teclado ou mouse deste PC: joystick para frente e para trás anda, para os lados gira 30°, botão A próximo ponto, botão B painel, botão C alcance\.', 'Pelo teclado ou mouse do PC: ' + PC + '.'),
 (r'Andar: joystick do controle Bluetooth do óculos para frente e para trás \(teclas ↑ ↓ ou W S\); girar o corpo: joystick para os lados, um salto de 30° por toque \(← → ou A D\); correr: gatilho \(Shift\)\. Botão A \(Enter ou Espaço\): próximo ponto de observação\. Botão B \(P\): painel\. Botão C \(M\): máscara de solda\. Botão D \(R\): recentrar\.', 'Pelo teclado ou mouse do PC (escolha na janela do QR Code): ' + PC + '. Na prévia do computador: P painel, M máscara de solda, R recentrar.'),
 (r'comandar a realidade virtual sem controle Bluetooth\.', 'comandar a realidade virtual sem nada na mão.'),
 (r' Sem controle: toque na tela para trocar de ponto', ' Sem teclado: toque na tela para trocar de ponto'),
]
arqs = sorted(set(glob.glob('hub/conhecimento/curado/*.md') + glob.glob('simuladores/*/GUIA.md') + glob.glob('simuladores/*/tools/gerar-guia*.js') + glob.glob('simuladores/*/tools/*.md') + glob.glob('simuladores/*/LEIA-ME.md') + glob.glob('simuladores/*/docs/*.md') + glob.glob('simuladores/*/docs/hub/*.md') + glob.glob('simuladores/*/public/guia*.html') + glob.glob('simuladores/*/tools/secao-vr.py')))
TAB_MD = '| No computador | O que faz |\n|---|---|\n| ↑ e ↓ | anda para a frente e para trás, na direção do olhar |\n| ← e → | vira o corpo 30° por toque (segurando, repete) |\n| V | meia-volta, sem precisar virar a cadeira |\n| Espaço | clica no que está na mira |\n| Enter | próximo ponto |\n| C | abre e fecha a mesa de comandos |\n| Mouse (opcional) | botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica |\n'
for a in arqs:
    if 'keyence-cvx4' in a or 'realidade-virtual-pelo-teclado' in a: continue
    s0 = s = ler(a)
    for p, b in GER: s = re.sub(p, b, s, flags=re.M)
    if 'yaskawa-gp25-solda' in a and ('GUIA.md' in a or 'gerar-guia.js' in a):
        novo = '**Comando pelo teclado ou mouse do computador**\n\nNa janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça continua girando a câmera; o computador anda, vira o corpo e clica. Com essa escolha, olhar para os pés não abre o menu.\n\n' + TAB_MD + '\nNa prévia aberta no próprio computador (sem óculos): arrastar com o mouse olha em volta, P mostra o painel, M abaixa a máscara de solda e R recentra.\n\n**Mesa de comandos:** o pendant dentro do óculos (modo, SERVO ON, START, HOLD, enable, eixos e a demonstração). Tecla **C** no computador, ou baixar um pouco a cabeça e olhar **Comandos**.\n\n'
        fim = '![' if 'GUIA.md' in a else '\n\n', 
        i = s.find('**Comando pelo controle**')
        if i >= 0:
            j = s.find('])}', i) + 3 if 'gerar-guia.js' in a else None
            if j is None:
                k = s.find('| Recentrar', i); j = s.find('\n', k) + 1
            else: j = s.find('\n', j) + 1
            assert 0 < j - i < 3000, (a, j - i); s = s[:i] + novo.rstrip('\n') + '\n' + s[j:]
        s = re.sub(r"^\| O joystick não anda \|[^\n]*\n", '', s, flags=re.M); s = re.sub(r"^  \['O joystick não anda',[^\n]*\n", '', s, flags=re.M)
    if 'bancada-cfw500/tools/gerar-guia.js' in a:
        i = s.find("  w('Você aponta a mira com a cabeça e **aperta o botão para acionar**."); j = s.find("  w('### O motor aberto na sua frente');")
        assert 0 < i < j and j - i < 3000
        linhas = ['Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. Você aponta a mira com a cabeça e **aperta Espaço para acionar**: nesse modo, só olhar não aciona nada e o menu dos pés não abre.', ''] + TAB_MD.rstrip('\n').split('\n') + ['', 'Na prévia aberta no próprio computador (sem óculos): setas ou W A S D andam, **F** ou um clique acionam, N troca de ponto, M abre o motor, P liga o painel, R recentra, E liga as etiquetas.', '', '**Mesa de comandos:** as teclas da HMI do inversor e os ajustes da bancada (carga, volante, eixo travado, chave S1.1) sempre à mão. Tecla **C** no computador, ou baixar um pouco a cabeça e olhar **Comandos**.', '']
        s = s[:i] + ''.join("  w('" + l.replace("'", "\\'") + "');\n" if l else '  w();\n' for l in linhas) + s[j:]
    if 'ur5e-sim' in a and (a.endswith('gerar-guia-vr.js') or a.endswith('guia-vr.html')):
        s = s.replace('5. Comandar pelo controle</a>', '5. Comandar pelo computador</a>').replace('<tr><td>Controle Bluetooth</td><td><b>Opcional.</b> Sem controle, tudo se faz pelo olhar (seção 4).</td></tr>', '<tr><td>Controle</td><td><b>Não precisa.</b> Comanda-se pelo olhar (seção 4) ou pelo teclado e mouse do computador (seção 5).</td></tr>')
        s = s.replace('<b>Pelo olhar, sem controle</b> (é o padrão) ou <b>Pelo controle Bluetooth</b>', '<b>Pelo olhar, sem nada na mão</b> (é o padrão) ou <b>Pelo teclado ou mouse deste PC</b>')
        i = s.find('<section id="controle">'); j = s.find('</section>', i)
        assert 0 < i < j and j - i < 5000
        s = s[:i] + '<section id="controle">\n  <h2>5. Comandar pelo teclado e mouse do computador</h2>\n  <p>Na janela do QR Code, escolha <b>Pelo teclado ou mouse deste PC</b> e clique em <b>Usar só o teclado</b> ou <b>Usar o teclado e o mouse</b>. A cabeça de quem está de óculos continua girando a câmera; o computador anda, vira o corpo e clica. Com essa escolha, olhar para os pés não abre o menu.</p>\n  <table>\n    <tr><th style="width:230px">No computador</th><th>O que faz</th></tr>\n    <tr><td><kbd>↑</kbd> <kbd>↓</kbd></td><td>Anda para a frente e para trás, na direção do olhar.</td></tr>\n    <tr><td><kbd>←</kbd> <kbd>→</kbd></td><td>Vira o corpo 30° por toque (segurando, repete).</td></tr>\n    <tr><td><kbd>V</kbd></td><td>Meia-volta, sem precisar virar a cadeira.</td></tr>\n    <tr><td><kbd>Espaço</kbd></td><td>Clica no que está na mira.</td></tr>\n    <tr><td><kbd>Enter</kbd></td><td>Próximo ponto de observação.</td></tr>\n    <tr><td><kbd>C</kbd></td><td>Abre e fecha a mesa de comandos (teach pendant e célula).</td></tr>\n    <tr><td>Mouse (opcional)</td><td>Botão direito anda, esquerdo volta, mexer para o lado vira 30°, apertar a rodinha clica. Enquanto a cabeça vira, o mouse não vira o corpo.</td></tr>\n  </table>\n  <p><b>Mesa de comandos:</b> ligar o robô, executar, pausar, parar, freedrive, velocidade e emergência, dentro do óculos. O que a pessoa aperta lá é apertado na tela do PC, de verdade. Pelo olhar, baixar um pouco a cabeça e olhar <b>Comandos</b>.</p>\n' + s[j:]
    if s != s0: gr(a, s); print('ok', a)
