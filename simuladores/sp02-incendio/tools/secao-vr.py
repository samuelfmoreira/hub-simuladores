#!/usr/bin/env python3
"""Escreve a secao "Realidade virtual no celular" nos dois guias (docs/guia.md e GUIA.md), entre as marcas VR:INICIO e VR:FIM.
A tabela dos pontos de observacao e LIDA do public/js/vr.js, para nunca divergir. Rode antes de tools/gerar-guia.py."""
import re
from pathlib import Path
ROOT = Path(__file__).resolve().parent.parent
vr = (ROOT / 'public' / 'js' / 'vr.js').read_text(encoding='utf-8')
pontos = re.findall(r"\{ nome: '([^']+)', pos: \[([-\d.]+), ([-\d.]+)\][^}]*\}", vr)
alt = dict(re.findall(r"\{ nome: '([^']+)', pos:[^}]*?alt: ([\d.]+)", vr))
VE = {
  'Entrada da casa de bombas': 'Dentro, junto da porta: as duas bombas principais à frente, o barrilete por cima e o painel ao fundo. É onde a pessoa "nasce".',
  'Painel de operação': 'De frente para o painel, a 1,5 m: lâmpadas, chaves e botoeiras. **Daqui se opera o painel pelo olhar.**',
  'Bombas principais': 'Ao lado do motor da bomba 01: acoplamento com proteção, carcaça, válvulas de retenção e de gaveta.',
  'Bomba jockey': 'Bomba vertical, lanterna com o acoplamento à vista, válvulas do recalque e a sucção vinda do reservatório.',
  'Instrumentos, do alto': 'Na altura do manômetro e dos pressostatos PJ e PB, sobre o barrilete (não há escada desenhada: é só o ponto de vista).',
  'Hidrante, no pátio': 'Do lado de fora, junto do hidrante e da canaleta. **Daqui se abre e fecha o hidrante pelo olhar** e se vê o jato.',
  'Reservatório, no pátio': 'Do lado de fora, o reservatório com a escada, o visor de nível e a saída de sucção entrando na casa de bombas.',
  'Pátio, em frente à casa de bombas': 'O conjunto visto de fora: a casa de bombas com a porta corta-fogo, o hidrante, a cerca do pátio e a fábrica ao fundo.',
}
linhas = '\n'.join(f"| {i + 1} | {n} | {VE.get(n, '')}{' Olhos a ' + alt[n].replace('.', ',') + ' m.' if n in alt else ''} |" for i, (n, x, z) in enumerate(pontos))

def secao(com_figuras):
    fig = (lambda arq, leg: f"\n![{leg}](img/guia/{arq})\n\n*{leg}*\n") if com_figuras else (lambda arq, leg: '')
    return f"""<!-- VR:INICIO (secao gerada por tools/secao-vr.py: edite o script, nao este trecho) -->
## Passo 14 — Realidade virtual no celular

Com um celular e um óculos simples (tipo VR Box ou Cardboard), o aluno **entra na casa de bombas**: vê as bombas girando, o manômetro, as lâmpadas do painel e o jato do hidrante, tudo ao vivo, igual à tela do computador. Pelo olhar, ele também **opera o painel de operação e o hidrante**. O CLP continua comandando o sistema como sempre: a realidade virtual é mais um jeito de ver e de operar o campo.

A casa de bombas do 3D segue o que as normas pedem para bomba de incêndio (ABNT NBR 16704 e NFPA 20): um **compartimento exclusivo**, separado da fábrica, com acesso direto de fora por porta corta-fogo, ventilação, iluminação e dreno. O reservatório e o hidrante ficam no pátio cercado, do lado de fora.

### 14.1 O que precisa

- um celular com giroscópio (quase todos têm) e navegador atualizado;
- um óculos de realidade virtual para celular (VR Box, Cardboard ou parecido);
- o celular no **mesmo Wi-Fi** do computador do simulador;
- Não precisa de controle: comanda-se pelo olhar ou pelo teclado e mouse do computador.

### 14.2 Como entrar

1. Na vista **3D**, clique em **Realidade virtual**. Abre uma janela com um QR Code.
2. Escolha **como a pessoa vai comandar** (pelo olhar ou pelo teclado ou mouse deste PC) e deixe marcada, ou desmarque, a caixa **O que o óculos pode fazer**.
3. Aponte a câmera do celular para o **QR Code** e abra o endereço.
4. O celular avisa que **a conexão não é particular**. É esperado: o simulador roda na sua rede, com um certificado próprio. No Android (Chrome): **Avançado** e depois **Continuar**. No iPhone (Safari): **Mostrar detalhes** e **visitar este site**. Esse aviso aparece uma vez.
5. Toque em **Entrar com o óculos**. No iPhone, permita **Movimento e orientação** quando ele perguntar.
6. Deite o celular, encaixe no óculos e olhe em volta.
{fig('vr-janela.jpg', 'Janela do botão Realidade virtual: QR Code, escolha do comando e a caixa do que o óculos pode fazer')}{fig('vr-preparo.jpg', 'Tela de preparo no celular, antes de encaixar no óculos')}{fig('vr-olhos.jpg', 'Dentro do óculos: uma imagem para cada olho')}
O endereço usa `https` e a porta da tela **+ 5000** (tela na 3070, realidade virtual na **8070**). O `INSTALAR.bat` libera as duas no firewall.

Sem óculos também funciona: na tela de preparo, toque em **Ver sem óculos** e mova o celular.

### 14.3 Menu do olhar (sem nada na mão)

Olhe para os **seus pés**: aparece um menu com seis botões. Fique olhando um botão por **1 segundo** para escolher.

| Botão | O que faz |
| --- | --- |
| Próximo ponto | leva ao próximo ponto de observação |
| Painel | mostra ou oculta o painel de informações (CLP, pressão, bombas, pressostatos). Ele fica à sua esquerda |
| Andar / Parar | anda para onde você olha, até escolher Parar |
| Recentrar | põe a cena de novo à sua frente |
| Etiquetas | mostra ou oculta as etiquetas das bombas, da pressão e do hidrante |
| Fluxo | mostra ou oculta as setas de fluxo sobre os tubos |
{fig('vr-menu.jpg', 'Menu do olhar, aos pés de quem está de óculos')}
### 14.4 Pelo teclado e mouse do computador

Na janela do QR Code, escolha **Pelo teclado ou mouse deste PC** e clique em **Usar só o teclado** ou **Usar o teclado e o mouse**. A cabeça de quem está de óculos continua girando a câmera; o computador só anda, vira o corpo e clica. Serve para quem está sentado, com o óculos no rosto e a mão no teclado.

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

### 14.5 Operar o painel e o hidrante pelo olhar

1. Vá ao ponto **Painel de operação** (menu do olhar → Próximo ponto). Aparece uma **mira** no centro da vista.
2. **Botoeira**: olhe para ela por 1 segundo. Um anel verde em volta da mira mostra o tempo. O simulador aperta e solta a botoeira (pulso).
3. **Chave** (Seleção, Manual/Automático): ao lado de cada chave aparecem dois botões, **◄** e **►**, com a posição para onde a chave vai. Olhe para um deles por 1 segundo.
4. **Hidrante**: vá ao ponto **Hidrante, no pátio** e olhe para o **volante** por 1 segundo para abrir. Para fechar, olhe de novo (meio segundo).
5. O que já estava na mira quando você chegou não conta: tire o olhar e volte.
{fig('vr-painel.jpg', 'No ponto do painel: os botões ◄ e ► ao lado de cada chave; as botoeiras são alvos na própria porta')}{fig('vr-hidrante.jpg', 'No pátio: o hidrante aberto pelo olhar')}
Pelo óculos só se comandam as **quatro chaves e as seis botoeiras do painel de operação** e o **volante do hidrante**. Disjuntores, soft-starters, pressostatos, vazamento e conexão com o CLP continuam só na tela do computador.

Para o óculos **só observar**, desmarque a caixa **O que o óculos pode fazer** na janela do QR Code. Vale na hora. Cada comando feito pelo óculos aparece no **Diagnóstico** com o texto "Óculos:".

### 14.6 Pontos de observação

| Nº | Ponto | O que se vê |
| --- | --- | --- |
{linhas}

### 14.7 Espelho do óculos

Quando alguém entra de óculos, aparece na barra do 3D o botão **Ver o que o óculos vê**. A tela do computador passa a mostrar, ao vivo, o que a pessoa está vendo: bom para a turma acompanhar pelo projetor. A faixa **Espelho do óculos** pode ser ocultada (botão **–**) e reexibida. **Sair do espelho** devolve a câmera.
{fig('vr-espelho.jpg', 'Espelho do óculos na tela do computador')}
Com várias bancadas (Passo 12), cada QR Code leva à bancada da tela que o mostrou, e o espelho mostra só os óculos dessa bancada.

### 14.8 Problemas comuns

| O que acontece | O que fazer |
| --- | --- |
| O celular não abre o endereço | Confira se está no mesmo Wi-Fi; escolha outro endereço na lista da janela; libere a porta no firewall (`INSTALAR.bat`). Possível causa: a rede da escola isola os aparelhos entre si. Nesse caso, use um roteador próprio |
| Abre, mas a imagem não acompanha a cabeça | A página foi aberta por `http://` (digitada à mão). Use o QR Code. No iPhone, permita "Movimento e orientação" |
| Aparece "a conexão não é particular" | É esperado. Avançado → Continuar (iPhone: Mostrar detalhes → visitar este site) |
| Vejo duas imagens que não fecham | Na tela de preparo: Ajustes → Distância entre as lentes |
| A janela diz que a realidade virtual não iniciou | A porta está em uso por outro programa. A janela mostra o motivo |
| Não aparecem a mira nem os botões ◄ ► | A caixa "O que o óculos pode fazer" está desmarcada, ou você está longe do painel (mais de 2,3 m) ou do hidrante (mais de 2,6 m) |
| Celular fraco, imagem travando | Na tela de preparo: Ajustes → Imagem leve |

### 14.9 O que é aproximação

- as lentes do óculos distorcem a imagem e isso **não** é corrigido; o campo de visão é estimado pelo tamanho da tela;
- a cabeça só gira: inclinar o corpo ou dar um passo de verdade não move a câmera;
- o óculos mostra o estado com o atraso da rede (não foi medido em Wi-Fi real);
- dá para atravessar paredes e equipamentos andando: não há colisão;
- o jato do hidrante é uma representação, não um cálculo de alcance;
- o ponto "Instrumentos, do alto" e a altura do olhar no painel são só pontos de vista: não há escada nem plataforma desenhadas;
- não há som.
<!-- VR:FIM -->
"""
for arq, figs in (('docs/guia.md', True), ('GUIA.md', False)):
    p = ROOT / arq; t = p.read_text(encoding='utf-8'); s = secao(figs)
    if '<!-- VR:INICIO' in t: t = re.sub(r'<!-- VR:INICIO.*?<!-- VR:FIM -->\n', lambda m: s, t, flags=re.S)
    else:
        i = t.index('## Solução de problemas'); t = t[:i] + s + '\n' + t[i:]
    p.write_text(t, encoding='utf-8'); print('secao escrita em', arq, f'({len(pontos)} pontos)')
