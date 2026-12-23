<!-- simuladores: tben-l-sim -->
<!-- gerado por hub/tools/gerar-conhecimento.js a partir de tben-l-sim 0.4.0.1 -->
# Dispositivos, portas e eventos IO-Link do TBEN-L

Dispositivos IO-Link, portas e eventos do remoto Turck TBEN-L simulado.

## Dispositivos IO-Link disponíveis

| Família | Produto | Device ID |
|---|---|---|
| roller | Controlador de rolo motorizado MDR-24-IOL (MDR-24-IOL) | 257 |
| roller | Controlador de rolo motorizado MDR-48-IOL (velocidade máx. 60%) (MDR-48-IOL) | 258 |
| laser | Sensor laser LDS-3000-IOL (alcance 3000 mm) (LDS-3000-IOL) | 513 |
| laser | Sensor laser LDS-1500-IOL (alcance 1500 mm) (LDS-1500-IOL) | 514 |
| valve | Terminal de válvulas VT4-IOL (VT4-IOL) | 769 |
| valve | Terminal de válvulas VT8-IOL (VT8-IOL) | 770 |
| hub | Hub de entradas DI16-IOL (DI16-IOL) | 1025 |
| hub | Hub de entradas DI8-IOL (só 8 entradas) (DI8-IOL) | 1026 |
| drive | Inversor VFD-0K75-IOL (VFD-0K75-IOL) | 1281 |
| drive | Inversor VFD-0K37-IOL (máx. 200 mm/s) (VFD-0K37-IOL) | 1282 |
| light | Torre sinaleira SL4-IOL (SL4-IOL) | 1537 |
| light | Torre sinaleira SL3-IOL (sem sirene) (SL3-IOL) | 1538 |

## Portas do TBEN-L

- Porta 0: n 0, tag C1, name Esteira de entrada, dev roller, inLen 2, outLen 2
- Porta 1: n 1, tag B1, name Sensor de altura da caixa, dev laser, inLen 4, outLen 0
- Porta 2: n 2, tag Y1, name Válvulas do empurrador, dev valve, inLen 1, outLen 1
- Porta 3: n 3, tag K1, name Hub de entradas digitais, dev hub, inLen 2, outLen 0
- Porta 4: n 4, tag M1, name Inversor do elevador, dev drive, inLen 4, outLen 4
- Porta 5: n 5, tag B2, name Sensor de posição do elevador, dev laser, inLen 4, outLen 0
- Porta 6: n 6, tag C2, name Esteira de saída de pallets, dev roller, inLen 2, outLen 2
- Porta 7: n 7, tag H1, name Torre sinaleira, dev light, inLen 0, outLen 1

## Eventos IO-Link

| Código | Evento | Tipo | Origem |
|---|---|---|---|
| 0x1800 (6144) | Sem device na porta | erro | porta |
| 0x1802 (6146) | Vendor ID incorreto | erro | porta |
| 0x1803 (6147) | Device ID incorreto | erro | porta |
| 0x1806 (6150) | Curto-circuito em L+ | erro | porta |
| 0x180A (6154) | Backup inconsistente: identidade diferente | aviso | porta |
| 0x4000 (16384) | Falha de temperatura: sobrecarga | erro | device |
| 0x5000 (20480) | Falha de hardware do device | erro | device |
| 0x8C00 (35840) | Falha de aplicação específica da tecnologia | erro | device |
| 0x8C20 (35872) | Faixa de medição excedida | aviso | device |
| 0x8C40 (35904) | Manutenção necessária: limpeza | aviso | device |
| 0xFF91 (65425) | Data Storage: pedido de upload | notificação | device |

## Verificação de dispositivo (VDS)

0 = Sem verificação; 1 = Tipo compatível; 2 = Tipo compatível com Backup + Restore; 3 = Tipo compatível com Restore
