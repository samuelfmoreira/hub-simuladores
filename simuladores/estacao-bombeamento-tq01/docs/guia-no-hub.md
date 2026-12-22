# Estação de bombeamento: o canal analógico do CLP

## No HUB

1. Em **Dispositivos**, cartão **Estação de bombeamento** → **Iniciar**. A tela abre na janela do HUB.
2. O simulador é **cliente**: ele conecta no CLP, e não ocupa IP na rede virtual SIM-HUB. Na tela de conexão, escolha o protocolo e o endereço do CLP:

O caminho principal é o **Modbus TCP** (seção *Interligar*): a tela já abre com ele marcado e o IP do CODESYS preenchido. Os arquivos para o CLP (GVL, programa e a tabela de tags Modbus) estão no cartão do HUB, em **Arquivos para o CLP**.

| CLP | Protocolo | Endereço na tela |
|---|---|---|
| CODESYS Control Win neste PC | **Modbus TCP** (principal) ou OPC UA | **192.168.100.10**, porta 502 (Modbus) ou 4840 (OPC UA) |
| Altus XP325 real | Modbus TCP ou OPC UA | o IP do CLP na rede do laboratório |
| MasterTool em simulação | OPC DA | antes, uma vez: **INSTALAR_OPCDA.bat** como administrador, na pasta `C:\HUB-Simuladores\simuladores\estacao-bombeamento-tq01` |

3. Sem CLP à mão: **Ligar CLP de demonstração** (OPC UA ou Modbus). Ele roda só neste PC: o Modbus em **127.0.0.50, porta 502** (um endereço só dele, para não disputar a 502 do CODESYS), e o OPC UA em 127.0.0.1, porta 4841 (a 4840 fica para o CODESYS); a tela mostra "ligado".
4. A conexão que você escolher fica guardada. **Restaurar original**, no cartão do HUB, volta o simulador ao de fábrica.
5. **Realidade virtual** (seção *Realidade virtual no celular*): o celular entra pela porta **8050** (HTTPS). No HUB, quem libera essa porta no firewall é o botão **Configurar a rede**, e não o `INSTALAR.bat`.
