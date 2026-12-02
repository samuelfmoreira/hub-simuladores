# Modelo 3D do robô

`robo.bin` e `robo.json` são o robô da célula, convertido do CAD fornecido pelo Samuel (montagem SolidWorks 2016 exportada em STEP,
arquivo `KUKAassembly.STEP`, autor não informado no arquivo). O simulador carrega as malhas e articula o robô pelos eixos das juntas.

| Elo no simulador | Peças do CAD |
| --- | --- |
| base (fixa no pedestal) | Part6 |
| j1 (torre, gira no eixo vertical) | Part5, Servomotor1 |
| j2 (braço) | Part4 |
| j3 (cotovelo e antebraço) | Part3, Part2, Servomotor2, Servomotor3 (3 motores) |
| j5 (punho e garra de vácuo) | Part1, Vacuum gripper |

Medidas (m), em escala 1,15 sobre o CAD: altura da base 0,452; ombro (J2) 0,337 acima e 0,272 à frente do eixo 1; braço 0,764;
antebraço 0,782; do eixo do punho às ventosas 0,308. São as constantes do começo do bloco do robô em `public/js/processo3d.js`.

- **Cores:** corpo cinza-claro, base e punho grafite, motores pretos, garra de alumínio com ventosas de borracha. Para mudar, edite `matRobo` em `processo3d.js`.
- **Sombreamento (`robo-oclusao.bin`):** 1 byte por vértice dizendo quanto cada ponto fica tapado por cantos e rebaixos do próprio elo. Escurece a tinta
  nesses pontos e dá volume às peças de uma cor só. É opcional: sem o arquivo o robô aparece com a pintura lisa. Para refazer depois de converter
  de novo ou de trocar o modelo: `node tools/oclusao-robo.js` (só Node, leva uns segundos).
- **Acabamento de robô instalado:** conduíte corrugado no braço e no antebraço, cabos de potência (laranja) e de encoder (verde) dos servomotores,
  caixa de distribuição, mangueira de vácuo até a garra, parafusos da base, placa de identificação e etiquetas. Não vêm do CAD: são desenhados no bloco
  "robô instalado" de `processo3d.js`, em posições medidas neste modelo (ressaltos de fixação, faces dos motores, pés da base). **Se o modelo for
  trocado, esse bloco precisa ser reposicionado ou desligado** (basta não atribuir `aoRoboPronto`).
- **Peça e pega:** a peça da célula (`corpoPeca` em `processo3d.js`) é dimensionada pela garra. As ventosas ficam em um retângulo de 190 x 132 mm
  (centros), com 44 mm de borda, e o cubo da garra fica 64 mm acima delas. Por isso a face de cima da peça tem 260 x 200 mm e o ressalto central
  tem 35 mm de altura. Se a garra for trocada, meça de novo e ajuste a peça, o gabarito da mesa e `H_PEGA`.
- **Sem marca de fabricante:** a identificação no robô é só "R-01", como no resto da célula.
- **Refazer a conversão ou trocar de robô:** `tools/converter-robo.py` (o cabeçalho explica).
- **Antes de publicar em repositório público:** confira a licença do modelo CAD na origem de onde ele foi baixado.

## Pessoa do modo "Andar" (`pessoa.bin` + `pessoa.json`)

- **Origem:** malha-base humana do projeto MakeHuman (`makehuman/data/3dobjs/base.obj`, em github.com/makehumancommunity/makehuman), liberada pelos
  autores em **domínio público (CC0)** em 2020. Pode ser distribuída com o curso sem crédito obrigatório.
- **Conversão:** `python3 tools/converter-pessoa.py caminho/para/base.obj` (precisa de numpy). O conversor põe a malha em pé (fecha as pernas, desce
  os braços), veste o uniforme (camisa, colete refletivo com faixas, cinto, calça, luvas), corta os pés (a cena desenha botas no lugar) e grava em
  metros, com os olhos na origem, que é onde fica a câmera de quem anda. Cores e espessuras da roupa ficam nas tabelas `COR` e `GROSSO` do conversor.
- **Na cena:** capacete, óculos e botas são desenhados em `processo3d.js`, ajustados às medidas gravadas em `pessoa.json`. A cabeça não é desenhada na
  câmera de quem anda (só na sombra, na câmera do SZ-V e nas fotos do histórico).
- **No laser:** `src/mundo.js` representa a pessoa por dois círculos de Ø110 mm (o cano das botas), afastados 184 mm, 12 cm atrás dos olhos.
