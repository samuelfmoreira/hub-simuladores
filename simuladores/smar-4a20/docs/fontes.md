# Fontes e dados usados

## Documentos consultados (dez/2026)

| Documento | Endereço |
|---|---|
| Página do LD301 (Smar) | https://www.smar.com.br/pt/produto/ld301-hart-4-20-ma-transmissor-de-pressao-industrial-smar |
| Manual do LD301 em português (ld301mp.pdf) | https://www.smar.com.br/public/img/produtos/arquivos/ld301mp.pdf |
| Página do TT301 (Smar) | https://www.smar.com.br/pt/produto/tt301-transmissor-inteligente-de-temperatura-4-a-20-ma-hart |
| Apostila do centro de treinamento Smar, TT301 | http://www.smarnet.com.br/treina/cursos/conteudos_apostila_ago_07/TT301_Func_2h.pdf |
| Página do FY301 (Smar) | https://www.smar.com.br/pt/produto/fy301-posicionador-inteligente-de-valvulas |
| Manual do FY301 em português (FY301MP.pdf) | http://www.smarnet.com.br/litnet/Manuaispdf/FY301MP.pdf |
| Motor de indução | desenho do Samuel: `motor_inducao_gaiola_explodido.step` (28 itens) |

Não foi possível abrir: o manual do TT301 (tt301mp.pdf) e o catálogo FY300 (fy300cp.pdf), bloqueados para leitura automática no site.

## Dados que o simulador usa

| Grandeza | Valor | De onde veio |
|---|---|---|
| Saída dos transmissores | 4–20 mA a 2 fios, NAMUR NE43 | páginas do LD301 e do TT301 |
| Alarme de falha | 3,6 mA (baixa) ou 21,0 mA (alta), à escolha | manual do LD301, seção 2 |
| Saturação | 3,8 mA e 20,5 mA | manual do LD301, seção 2 |
| Amortecimento (DAMP) | 0 a 128 s, mais 0,1 s do sensor | manual do LD301, seção 3 |
| Funções do LD301 | LINEAR, SQR, SQR3, SQR5 (corte de 6 % na raiz) | manual do LD301, seções 3 e 4 |
| Faixa 2 do LD301 | ±50 kPa (≈ ±5099 mmH2O); span mínimo 0,42 kPa (D2) e 1,25 kPa (L2) | manual do LD301, seção 6 |
| Exatidão do LD301 | ±0,075 % do span (faixas 1 a 6) | manual do LD301, seção 6 — informativo, o simulador só aplica um ruído pequeno |
| Indicador | LCD de 4½ dígitos + 5 caracteres | manual do LD301 e página do TT301 |
| Ajuste local | orifícios Z e S sob a plaqueta; Z percorre, S atua | manual do LD301, seção 4 |
| Jumpers | ajuste local simples (padrão), completo, e proteção de escrita | manual do LD301, seção 4 |
| Árvore do LD301 | SIMUL · CONF (LCD_1, LCD_2, RANGE, FUNCT) · TRIM · QUIT | manual do LD301, seção 4 |
| Pt100 IEC no TT301 | −200 a 850 °C, span mínimo 10 °C, 2, 3 ou 4 fios | apostila do TT301 |
| Burnout do TT301 | 3,6 mA ou 21 mA | apostila do TT301 |
| FY301: corrente mínima | 3,8 mA | manual do FY301 |
| FY301: falta de sinal | OUT1 vai a zero (a mola leva à posição de falha) | manual do FY301, seção 1 |
| FY301: itens do ajuste local | SP%, MODE, CHAR (Lin, EP50, HY), AIR_T, SETUP, TR, TIME, KP | manual do FY301, seção 4 |
| FY301: KP e TIME | KP de 0,5 a 45; TIME de 1 a 60 s | manual do FY301 |
| FY301: auto setup | cerca de 4 minutos no equipamento | manual do FY301 — no simulador leva ~24 s |
| Bornes de teste | medem a corrente sem abrir a malha | manuais do LD301, TT301 e FY301 |
| Polaridade | o LD301 é protegido contra polaridade reversa | manual do LD301, seção 1 |
| Alimentação | 12 a 45 Vcc nos bornes; comunicação pede 250 Ω e 17 Vcc | manual do LD301 e página do TT301 |
| Impedância do FY301 | equivalente a 550 Ω (11 V a 20 mA) | manual e catálogo do FY301 |
| Pintura da carcaça | cinza Munsell N 6,5; azul segurança; azul RAL 5010 (FY301); preto; bege | códigos de pedido nos manuais do LD301 e do FY301 |
| Conexões do LD301 | elétrica 1/2-14 NPT; processo 1/4-18 NPT; rosca do flange 7/16-20 UNF | manual do LD301, código de pedido |
| Materiais do LD301 | carcaça de alumínio; flanges em aço carbono niquelado ou inox 316 | manual do LD301 |
| Conexões do FY301 | ar de suprimento e saída 1/4-18 NPT; manômetros 1/8-27 NPT | manual do FY301 |
| Peso | LD301 3,15 kg; FY301 2,7 kg | manuais |
| Motor | altura de eixo 100 mm, comprimento 400 mm, rolamentos 6206 e 6205, eixo Ø 28 mm | medido no desenho STEP |

## 3D dos instrumentos (versão 1.8.0)

| Instrumento | Conferido com o fabricante | Fonte |
|---|---|---|
| Carcaça da linha 301 | Ø 83 × 114 mm, 97 mm do topo à base; cinza Munsell N 6,5; tampa com duas nervuras e aviso em relevo; furos Z e S sob a plaqueta | figuras 1.1 do manual LD301MP e fotos em smar.com.br |
| LD301 | flanges de 72,5 mm, Y = 54 mm entre as tomadas, Z = 69,6 mm; versão flangeada com tubo de 96 mm e flange de 1" classe 150 | figuras 1.1 (a) e (b) do manual LD301MP |
| FY301 | 260 mm de altura, bloco de 55 mm, três manômetros, conexões 1/4" NPT, ímã linear de 64,5 × 67 × 33 mm com canaleta de 18 mm | figura 1.5 do manual FY301MP |

## Valores de exemplo (não vêm de catálogo)

| Item | Valor | Observação |
|---|---|---|
| Fonte da malha e carga | 24 Vcc e 250 Ω | valores usuais de exemplo |
| Manifold de 3 vias, bocal do tanque, suportes e niples | — | proporcionados; não são de um catálogo |
| Tanque TQ-101 | Ø 1,0 m, ladrão a 2,6 m | processo inventado para a aula |
| Vazões | 20 m³/h de entrada, 14 m³/h de consumo | idem |
| Vapor | 600 kW com a TV-105 toda aberta | idem |
| Resistência do cabo do Pt100 | ≈ 1,2 Ω (soma ≈ 3,1 °C a 2 fios) | valor típico de exemplo |
| Deriva de zero do LD301 (falha) | +1,2 % do limite do sensor | valor de exemplo |
| Tempo por opção com a chave em Z | 1,4 s | interpretação — o manual não dá o número |
| Tempo do ajuste simples | 2 s | o manual fala em "cerca de 2 s" |
| Mensagens PROT e LOCK no visor | — | interpretação; o manual não mostra o texto |
| Árvore do TT301 | igual à do LD301, com SENS e BURN | interpretação a partir da linha 301 |
