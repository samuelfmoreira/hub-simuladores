<!-- simuladores: keyence-szv -->
# Para que serve a realidade virtual do Scanner de segurança Keyence SZ-V

Explicação didática da realidade virtual do SZ-V. Os valores são os do guia do simulador; o resto do SZ-V (display, Configurator, zonas, EDM, rede) está no guia.

## Realidade virtual do scanner: o robô para quando a pessoa de óculos entra na zona de proteção

Para que serve: sentir na pele o que o scanner faz. Diferente dos robôs do HUB, aqui quem está de óculos é uma pessoa dentro da célula. Ela anda pela área e o SZ-V a detecta como detecta qualquer pessoa: as pernas dela entram no plano do laser, 12 cm atrás dos olhos, e aparecem no display, no Configurator e nas distâncias da rede. Fora das zonas: nada acontece. Zona de aviso (amarela): o SZ-V sinaliza, a OSSD continua ligada e o robô continua. Zona de proteção (vermelha): a OSSD desliga no tempo de resposta, K1/K2 abrem e o robô fica sem potência. Saiu da zona de proteção: com interlock manual o robô não volta sozinho; quem está na tela do PC dá RESET e PARTIDA na coluna de comando. Para uma demonstração contínua, ligue o Operador automático na aba Célula. Atenção: sem configuração transferida, com a zona pequena demais ou com o SZ-V em erro, a pessoa chega até a mesa e o robô não para; o aviso no olhar diz "Atenção: o SZ-V não está protegendo".

## Realidade virtual no SZ-V: como entrar

Clique em **Realidade virtual**, junto dos botões de vista. Na janela, escolha quem entra de óculos: **Uma pessoa** (o SZ-V enxerga e para o robô) ou **Só câmera** (passeio, nada percebe); e como a pessoa vai comandar: pelo olhar (sem nada na mão) ou pelo teclado ou mouse deste PC. As duas escolhas vão dentro do QR Code. Aponte a câmera do celular para o QR Code; o celular avisa que "a conexão não é particular" (é esperado: Avançado e Continuar; no iPhone, Mostrar detalhes e visitar este site). Espere as luzes ficarem verdes, toque em Entrar com o óculos, deite o celular e encaixe no óculos. Precisa de celular com giroscópio e de celular e PC no mesmo Wi-Fi. Endereço: https://IP-do-computador:8240/vr.html (porta 8240 = porta da tela + 5000). Até 8 pessoas de óculos ao mesmo tempo; as demais só olham.

## Realidade virtual no SZ-V: menu do olhar e botão Zonas

Olhe para os seus pés: aparece um menu com seis botões; fique 1 segundo olhando um botão para escolher. Próximo ponto, Painel (OSSD, zonas e robô, à esquerda), Andar / Parar (anda para onde olha, 1,2 m/s), Recentrar, Etiquetas e **Zonas**, que esconde ou mostra as zonas e o plano do laser no piso. Com as zonas ocultas, como no equipamento real, a pessoa só descobre onde a zona começa quando o robô para. Pelo teclado ou mouse do PC: ↑ ↓ andam na direção do olhar, ← → viram o corpo 30° por toque, V (ou os botões esquerdo e direito do mouse juntos) dá meia-volta, Espaço clica no que está na mira, Enter troca de ponto e C abre a mesa de comandos. A pessoa não atravessa paredes, cerca, mesa, coluna de comando, palete, esteira nem carrinho. O celular não aperta botão e não muda parâmetro: coluna de comando, display e Configurator continuam só na tela do PC.

## Realidade virtual no SZ-V: espelho na tela do computador

Para que serve: mostrar para a turma o que a pessoa de óculos vê. Quando alguém entra, aparece o botão **Ver o que o óculos vê**; a cena do PC passa a ser desenhada da cabeça da pessoa, ao vivo. Na tela do PC e no óculos dos colegas a pessoa aparece de corpo inteiro. Sair do espelho devolve a câmera.

## Realidade virtual no SZ-V: o celular não abre o endereço

Causas: celular em outra rede, Wi-Fi que isola os aparelhos entre si ou firewall do Windows fechando a porta 8240. O que fazer: mesmo Wi-Fi; libere a porta 8240 (no HUB, clique de novo em Criar ou completar a rede, na aba Rede virtual; ou rode o INSTALAR.bat do simulador). O endereço da placa SIM-HUB (192.168.100.x) não serve para o celular.
