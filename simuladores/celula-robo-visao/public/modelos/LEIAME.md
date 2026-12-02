# Modelo 3D do robô

`robo.bin`, `robo.json` e `robo-oclusao.bin` são os mesmos arquivos do simulador do scanner Keyence SZ-V (pasta `keyence-szv/public/modelos`):
o robô do CAD fornecido pelo Samuel (montagem SolidWorks exportada em STEP, arquivo `KUKAassembly.STEP`, autor não informado no arquivo),
convertido para malha por elo. A conversão e o cálculo do sombreamento ficam no SZ-V (`tools/converter-robo.py` e `tools/oclusao-robo.js`).

Nesta célula:

- O modelo entra em **escala reduzida** (`escalaCad` em `comum.js`: 353 mm por metro do modelo), como um robô de bancada com ~640 mm de alcance.
- A cinemática está em `public/js/robo-cad.js` e usa as medidas dos eixos do próprio modelo (as mesmas do `robo.json`).
- Foi acrescentado o **eixo 6**: a garra de vácuo gira em torno do eixo do punho para alinhar a peça ao berço.
- O acabamento de "robô instalado" (conduítes, cabos de potência e de encoder, prensa-cabos, mangueira de vácuo) vem do bloco do SZ-V, nas mesmas posições.
  As etiquetas projetadas do SZ-V não foram trazidas.
- **Sem marca de fabricante** na tela e no guia.
- Se estes arquivos faltarem, a célula usa o robô desenhado por código (`public/js/robo.js`).
- **Antes de publicar em repositório público:** confira a licença do modelo CAD na origem de onde ele foi baixado.
