<!-- simuladores: unidade-hidraulica -->
# Para que serve cada componente da unidade hidráulica

Explicação didática de cada peça da Unidade hidráulica com painel de comando do HUB: para que serve, como opera e o que o simulador respeita. Os números (1 a 17) são os mesmos das etiquetas do 3D e do diagrama ISO 1219. Motor, bomba e cilindro usam valores de exemplo, que podem ser trocados na aba Dados.

## 1 – Reservatório (tanque)

Para que serve: guardar o óleo, deixar o ar e a sujeira se separarem e trocar calor. A chicana separa a sucção do retorno. No simulador: 40 L de óleo ISO VG 46, com visor de nível (trabalhe entre MÍN e MÁX, 36 a 42 L) e termômetro. Abaixo de 15 L a chave de nível LS1 não deixa a bomba ligar.

## 2 – Motor elétrico trifásico M1

Para que serve: girar a bomba. No simulador: 2,2 kW, 380 V, 4,9 A, 1750 rpm, partida direta pelo contator K1. Se duas fases estiverem invertidas o motor gira ao contrário e a bomba não aspira: desligue e inverta duas fases. Com falta de fase o motor ronca, a corrente sobe e o relé térmico FT1 desarma.

## 3 – Bomba de engrenagens

Para que serve: gerar **vazão** (não pressão: a pressão aparece quando o óleo encontra resistência). Deslocamento fixo de 6 cm³/rot. A vazão é Q = Vg × n × ηv ÷ 1000: com 6 cm³ a 1750 rpm dá perto de 10 L/min. Filtro de sucção entupido causa vazão baixa, vácuo alto na sucção e ruído de cavitação.

## 4 – Válvula de alívio com piloto

Para que serve: limitar a pressão máxima do sistema e proteger a bomba. Quando a pressão chega no ajuste, ela abre e manda o óleo para o tanque. Ajuste de 20 a 120 bar; no comissionamento, calibre em 80 bar com a direcional no centro e trave a contraporca. Todo óleo que passa pelo alívio vira calor (calor = Q × Δp ÷ 600, em kW). Alívio baixo demais: a haste não vence a carga. Travada aberta: a pressão não passa de 5 bar.

## 5 – Manômetro com glicerina (0 a 160 bar)

Para que serve: mostrar a pressão da linha P. A glicerina amortece a vibração do ponteiro; o ponteiro vermelho marca o valor de referência.

## 6 – Resfriador ar-óleo e ventilador M2

Para que serve: tirar o calor do óleo do retorno. O termostato TS1 liga o contator K2 do ventilador a 45 °C e desliga a 40 °C. Se o ventilador não girar, K2 atraca mas o óleo continua aquecendo até TS2 desligar a bomba a 90 °C.

## 7 – Válvula direcional 4/3, centro fechado, duplo solenoide (NG6)

Para que serve: escolher para onde vai o óleo. **Y2** energizado avança o cilindro; **Y1** energizado recua. Sem sinal, as molas centram o carretel e todas as vias ficam bloqueadas (centro fechado): a haste para e fica travada, e toda a vazão da bomba passa pela válvula de alívio. Vias: P pressão, T tanque, A e B para o cilindro. A e B trocadas fazem a haste andar ao contrário.

Por dentro: escolha a vista **Válvula em corte (Raio-X)**. Aparecem o carretel com os ressaltos, os cinco canais do corpo (T, A, P, B, T), as molas de centragem e o núcleo de cada solenoide; a bobina energizada fica alaranjada. No avanço o óleo passa P → A e B → T; no recuo, P → B e A → T.

## 8 – Cilindro de dupla ação com carro de carga (Ø50 × Ø28 × 300 mm)

Para que serve: transformar pressão e vazão em força e movimento. Força F = p × A; velocidade v = Q ÷ A. Com 10 L/min no lado do êmbolo (Ø50) a haste avança a cerca de 84 mm/s; o recuo é mais rápido porque o lado da haste tem área menor. Vedação do êmbolo gasta: haste mais lenta sob carga e vazão no retorno com a haste parada no fim de curso.

## 9 – Válvula de ventagem do alívio Y3 (descarga da bomba)

Para que serve: descarregar a bomba sem desligar o motor. Com a seletora S6 em DESCARGA, Y3 energiza, abre a ventagem do alívio e a bomba circula óleo em baixa pressão, sem aquecer. No simulador essa válvula foi interpretada a partir do CAD: confirme no projeto da unidade real.

## 17 – Fins de curso indutivos FC1 e FC2

Para que serve: informar a posição da haste. FC1 = recuado, FC2 = avançado. No modo automático (S5 em AUTO) eles fazem o ciclo contínuo: FC2 manda recuar, FC1 manda avançar. Sensores trocados travam o automático.

## Q0 – Chave geral (seccionadora)

Para que serve: ligar e isolar o painel da rede. Ligada, o voltímetro P1 marca 380 V e o sinaleiro H0 acende.

## Q1 – Disjuntor-motor

Para que serve: proteger o circuito de força do motor contra curto-circuito. Fica na placa de montagem (abra a porta do painel para ligar e desligar).

## K1 – Contator da bomba e selo

Para que serve: ligar o motor da bomba. **S2 LIGA** (NA) energiza a bobina de K1; o contato auxiliar 13-14 de K1, em paralelo com S2, faz o **selo** e mantém K1 ligado depois que você solta o botão. **S1 DESLIGA** (NF) e **S0 EMERGÊNCIA** (NF) em série desfazem o selo. H1 acende com a bomba ligada. Contato de selo com defeito: a bomba só fica ligada enquanto LIGA está apertado.

## FT1 – Relé térmico (2,8 a 6,3 A)

Para que serve: proteger o motor contra sobrecarga. Ajuste o dial na corrente de placa do motor (4,9 A). Se a corrente passar do ajuste por alguns segundos, o contato 95-96 abre, K1 cai e H2 acende. O rearme é manual, depois de esfriar. Ajuste abaixo da corrente de placa faz o relé desarmar à toa.

## K2 – Contator do ventilador

Para que serve: ligar o ventilador do resfriador quando o termostato TS1 fecha (45 °C).

## KA e KR – Relés de avanço e de recuo, intertravados

Para que serve: comandar os solenoides da direcional. **S3 AVANÇA** energiza KA, que liga Y2; **S4 RECUA** energiza KR, que liga Y1. Um contato NF de cada relé fica em série com a bobina do outro (**intertravamento**): apertando os dois botões juntos, o segundo relé não atraca, e os dois solenoides nunca ficam ligados ao mesmo tempo. Bobina Y2 queimada: KA atraca e o LED do conector acende, mas a haste não avança.

## F3 e G1 – Minidisjuntor do comando e fonte 24 Vcc

Para que serve: G1 gera os 24 Vcc do comando a partir da rede; F3 protege essa linha. Todo o comando (botões, relés, solenoides, sensores) trabalha em 24 Vcc.

## TS1, TS2 e LS1 – Termostatos e chave de nível

Para que serve: proteger o óleo e a bomba. **TS1** (45 °C) liga o ventilador; **TS2** (90 °C) derruba K1 e acende H3, e só fecha de novo abaixo de 75 °C; **LS1** (nível baixo, menos de 15 L) não deixa K1 atracar ou o derruba.

## S5 e S6 – Seletoras Manual/Automático e Descarga

Para que serve: **S5** escolhe o modo: em MANUAL a haste anda só enquanto AVANÇA ou RECUA estiver apertado; em AUTO, com a haste recuada, os fins de curso fazem o ciclo contínuo. **S6** liga a descarga da bomba (Y3).

## Como ligar a unidade hidráulica no CLP: A1, Modbus TCP e seletora S7

Para que serve: deixar o CLP do aluno (CODESYS, XP325 ou outro) ler e comandar a unidade. O **A1** representa o CLP do aluno. A unidade é o **mestre Modbus TCP** e o CLP é o **servidor**: na aba **CLP** da tela informe IP (padrão 192.168.100.10), porta 502 e Unit ID 1 e clique em Conectar. O botão **Usar o CLP de demonstração** liga um CLP interno com o programa PRG_UH_CLP.

A seletora **S7** escolhe quem comanda:
- **Painel**: só os botões; o CLP recebe tudo, mas as saídas dele são ignoradas.
- **Paralelo**: botões e CLP. As saídas 0 a 5 (CMD_LIGA, CMD_DESLIGA, CMD_AVANCA, CMD_RECUA, CMD_AUTO, CMD_DESCARGA) ficam em paralelo com S2 a S6 e em série com S1; selo, intertravamento e proteções continuam por relés.
- **CLP**: só o CLP. As saídas 8 a 12 energizam K1, Y1, Y2, Y3 e K2 direto; o programa faz o selo, o intertravamento, o ciclo e as proteções de nível e temperatura. Só S0 e FT1 continuam por fio.

O sinaleiro azul **H4** acende com o CLP no comando e pisca quando S7 pede o CLP mas não há CLP conectado.

No CODESYS: ModbusTCP Server Device na porta 502, Discrete Bit Areas marcado, 24 coils (entradas I0.0 a I2.7), 16 discrete inputs (saídas Q0.0 a Q1.7) e 8 holding registers (medidas: pressão P em bar×10, posição da haste em mm, temperatura em °C×10, corrente em A×10, vazão em L/min×10, nível em L×10, pressões A e B). A GVL é o arquivo GVL_UH.st. Criar todos os endereços não é obrigatório: o que faltar fica em 0 e a aba CLP avisa. S0, S1, FT1, LS1 e TS2 chegam como contato NF (1 = normal).

## P1, P2 e P3 – Voltímetro, amperímetro e horímetro

Para que serve: P1 mostra a tensão da rede (0 a 500 V), P2 a corrente do motor da bomba (0 a 10 A) e P3 as horas de funcionamento da bomba.

## Multímetro do diagrama de comando

Para que serve: achar defeitos no comando. Com o diagrama de comando aberto, clique em Multímetro e depois num fio: a ponteira mostra a tensão daquele ponto em relação ao 0 V, ao vivo. Serve para achar um contato que não fecha ou uma bobina que recebe tensão e não atua.

## Fórmulas da aba Cálculos

- Vazão da bomba: Q = Vg × n × ηv ÷ 1000 (L/min, com Vg em cm³ e n em rpm).
- Pressão: p = F ÷ A. Força: F = p × A.
- Velocidade da haste: v = Q ÷ A.
- Potência hidráulica: P = p × Q ÷ 600 (kW, com p em bar e Q em L/min).
- Calor no alívio: Q × Δp ÷ 600 (kW).

## Realidade virtual no celular

**Para que serve:** ver a unidade hidráulica por dentro de uma oficina, em tamanho real, com o celular num óculos tipo VR Box, e acionar a porta do painel pelo olhar.
**Como ligar:** deixe a tela do simulador aberta no PC (é ela que simula), clique em "Realidade virtual", escolha o comando (pelo olhar ou pelo teclado ou mouse deste PC) e aponte a câmera do celular para o QR Code. O celular precisa estar no mesmo Wi-Fi do PC. O endereço é https na porta 8430; o aviso de "conexão não é particular" é esperado.
**Como mexer:** olhar para os pés abre o menu (Próximo ponto, Painel, Andar, Recentrar, Etiquetas e Raio-X). No ponto "Porta do painel", ficar olhando um botão por 0,9 s aciona: LIGA (S2), DESLIGA (S1), AVANÇA (S3) e RECUA (S4) enquanto a pessoa olha, as seletoras S5 Manual/Automático e S6 Descarga, e a emergência S0. O óculos não troca S7, não mexe na chave geral nem em cabos, mangueiras e falhas. A caixa "O que o óculos pode fazer", na janela do QR Code, desliga a interação: aí o óculos só observa.
**Raio-X e espelho:** no ponto "Blocos e válvulas", o Raio-X mostra o óleo colorido pela pressão e a direcional em corte. Com alguém de óculos, o botão "Ver o que o óculos vê" mostra na tela do PC o que a pessoa está vendo.
