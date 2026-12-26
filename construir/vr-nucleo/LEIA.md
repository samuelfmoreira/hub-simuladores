# Núcleo da realidade virtual do HUB (pasta vr-nucleo/)

Seis arquivos, iguais em todos os simuladores. O mestre fica em /home/claude/nucleo; cada simulador leva uma cópia em `vr-nucleo/`.

| Arquivo | Onde roda | O que faz |
|---|---|---|
| servidor.js | Node | canal tela do PC ↔ óculos: /api/vr/fluxo, /controle, /mesa, /acao e os arquivos /vr-nucleo/*.js |
| celular.js | celular | teclado e mouse do PC, virar o corpo (setas, V, mouse com "o rosto manda") e a mesa |
| mesa.js | celular | desenha a mesa de comandos dentro do óculos e aciona |
| comando-pc.js | tela do PC | lê teclado e mouse e manda ao óculos; barra sobre o 3D; janela Configurar |
| comandos.js | tela do PC | descreve a mesa apontando para os botões que a tela já tem; executa o que o óculos pede |
| pc.js | tela do PC | o canal usado pelo comandos.js |

## Encaixar num simulador

1. **Servidor:** `const { criarFluxo } = require('./vr-nucleo/servidor'); const fluxo = criarFluxo({ poses: () => vr.posesVivas() });` e, no tratador HTTP (o mesmo da porta HTTPS), antes das rotas: `if (fluxo.tratar(req, res, url)) return;`. Ao encerrar: `fluxo.fechar()`. No vr-servidor.js, a pose precisa aceitar `comando: 'pc'`.
2. **Celular (vr.js):** `import { criarNucleo } from '<caminho>/vr-nucleo/celular.js'`; trocar o leitor de teclado/gamepad por `nucleo.ler()`, passar as ações por `nucleo.acao(a)` antes das do simulador, `nucleo.virar(dt, c.fx)` no lugar do giro e `nucleo.quadro(dt, menu.on)` a cada quadro. Comandos: só `olhar` e `pc`.
3. **Tela do PC:** `criarComandoPC({ onde })` entregue ao `ligarVR({ comandoPC })`, e `ligarMesa({...})` do comandos.js com as páginas do simulador.
4. **Sem controle Bluetooth.** Retirado em 25/12/2026 a pedido do Samuel. Não recolocar.

Teclas no PC: ↑ ↓ andam · ← → viram 30° (repete segurando) · V meia-volta · Espaço clica · Enter próximo ponto · C mesa de comandos. Mouse (opcional): direito frente, esquerdo trás, mexer para o lado vira, rodinha clica.

## Nome (id) de cada item da mesa

Só letras, números e `_`. O núcleo troca qualquer outro caractere por `_`: dois itens como `j0-` e `j0+` viram o MESMO nome (`j0_`) e o óculos aciona sempre o último (foi o erro do Yaskawa até a 1.4.0.2: toda tecla "−" movia para o "+"). Use `j0n` e `j0p`. Nunca termine um id em `+` ou `-` (esse final é reservado aos botões − e + dos itens `num`).
Um botão da tela que só ABRE um menu não serve como `clique` da mesa: de óculos nada acontece (foi o caso de "Demonstração" no KUKA KR AGILUS até a 1.7.0.2). Mande o comando direto por função.
