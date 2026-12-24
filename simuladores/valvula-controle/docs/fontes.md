# Fontes e ficha técnica

Conjunto reproduzido a partir de duas fotos da válvula da bancada (frente e verso) e dos documentos abaixo.

## Documentos consultados

| Documento | Onde |
|---|---|
| Manual do produto YT-1000 / YT-1050 series, versão 1.01 (Rotork YTC) | https://jmcic.yodify.com/Documentation/Document/lbDlR/YT-1000-Manual.pdf |
| Página do produto YT-1000 (manuais e desenhos dimensionais) | https://www.rotork.com/products/valve-automation/valve-positioners/yt-1000 |
| Manual do usuário YT-1000L series (YTC) | https://manualshive.com/manual/ytc/yt-1000l/3647045 |
| Folha de dados YT-1000 (A-T Controls), figura do princípio de funcionamento | https://hvac.yodify.com/Documentation/Document/XjngD/YT-1000-Electro-Pneumatic-Positioner-Manual.pdf |

O modelo do posicionador foi **identificado pela aparência** (carcaça, caixa de ligação, alavanca com escala 10~20/30/40/60, bloco SUP). A etiqueta da foto é do fornecedor, e não mostra o modelo. Se a plaqueta lateral disser outro modelo, avise para ajustar.

## Dados usados pelo simulador

| Grandeza | Valor | Unidade | Origem |
|---|---|---|---|
| Sinal de entrada | 4 a 20 | mA CC | manual YT-1000L |
| Impedância de entrada | 250 ± 15 | Ω | manual YT-1000L |
| Pressão de suprimento | 1,4 a 7,0 | kgf/cm² | manual YT-1000L |
| Curso aceito | 10 a 150 | mm | manual YT-1000L |
| Linearidade | ± 1,0 | % F.E. | manual YT-1000L |
| Histerese | ± 1,0 | % F.E. | manual YT-1000L |
| Sensibilidade | ± 0,2 | % F.E. | manual YT-1000L |
| Repetibilidade | ± 0,5 | % F.E. | manual YT-1000L |
| Consumo de ar | 2,5 | NL/min (sup. 1,4) | manual YT-1000L |
| Capacidade de vazão | 80 | NL/min (sup. 1,4) | manual YT-1000L |
| Conexões | 1/4" (ar), 1/8" (manômetro), G 1/2" (eletroduto) | | manual YT-1000L |
| Grau de proteção, massa | IP66, 2,7 | kg | manual YT-1000L |
| Chave A/M: em M o suprimento vai direto ao atuador | | | manual YT-1000L |
| Zero com 4 mA e span com 20 mA (ação reversa de fábrica), um mexe no outro | | | manual YT-1000L |
| Alavanca na horizontal a 50 % do curso | | | manual YT-1000L |
| Orifício para atuador pequeno (acaba com a oscilação) | | | manual YT-1000L |
| Tabela de defeitos (sem resposta, oscilação, liga-desliga, linearidade) | | | manual YT-1000L |
| Válvula globo 3/4", classe 150, corpo WCB, flangeada | | | foto (fundido do corpo) |
| Curso da haste | 3/4" = 19,05 | mm | foto (plaqueta "CURSO 3/4") |
| Face a face | 184 | mm | ISA-75.08.01 (3/4", classe 150), valor usual; a norma não foi consultada, confira no catálogo |
| Diâmetro do flange | 98,4 | mm | ASME B16.5 (3/4", classe 150), valor usual; a norma não foi consultada, confira no catálogo |
| Ação do atuador | ar abre, mola fecha | | interpretação das fotos (entrada de ar na tampa inferior, seta "FECHA" para baixo) |
| Área efetiva do diafragma | 200 | cm² | **valor de exemplo** |
| Faixa da mola | 0,2 a 1,0 | kgf/cm² | **valor de exemplo** (faixa padrão 3–15 psi) |
| Cv da válvula | 6,0 (Kv 5,19) | | **valor de exemplo** |
| Característica do obturador | igual porcentagem 50:1 | | **valor de exemplo** (dá para trocar na tela) |
| Filtro regulador | 0 a 8,5 | kgf/cm² | **valor de exemplo** |
| Rede de ar | 7,0 | kgf/cm² | **valor de exemplo** |
| Bomba, linha e transmissor de vazão | 3,0 bar a vazão zero, 6 m³/h com a válvula aberta, FIT 0–8 m³/h | | **valor de exemplo** (o circuito de água não existe na bancada real) |

## Decisões anotadas

- Não achei catálogo desta válvula (ARV) nem do atuador. Tudo o que depende deles está marcado como valor de exemplo.
- O motor da bomba é o desenho do Samuel (`motor_inducao_gaiola_explodido.step`, 28 itens), já convertido em `public/modelos/motor-inducao-gaiola.glb`, aproveitado do simulador Smar 4–20 mA v1.5.0.
- Galpão, skid, tanque TQ-101, manifold com bypass e painel QC-101 são cenário de exemplo, sem projeto de referência. Cores das tubulações pelo costume da NBR 6493 (verde = água, azul = ar comprimido); a norma não foi consultada.
- Unidade de pressão do ar: kgf/cm², como no manômetro da bancada.
