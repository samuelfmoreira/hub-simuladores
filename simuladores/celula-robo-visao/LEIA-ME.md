# Célula robótica 3D guiada por Sistema de Visão

O guia completo está no **GUIA.md** (botão Guia no cartão do HUB).

Fora do HUB:
1. `INSTALAR.bat` (uma vez; precisa do Node.js).
2. `INICIAR_SIMULADOR.bat` e abra http://localhost:3062.
3. Para a câmera, abra também o simulador Keyence CV-X480 (versão 1.2.0 ou mais nova), programa 048, modo Run.
4. `TESTAR.bat` faz o papel do CLP (teste sem CODESYS): servidor Modbus TCP para a célula e scanner EtherNet/IP para o CV-X.
5. Realidade virtual: botão **Realidade virtual** na barra de cima. O celular (no mesmo Wi-Fi) lê o QR Code e entra pela porta 8062 (HTTPS). Se o celular não abrir o endereço, rode `LIBERAR_FIREWALL_VR.bat` como administrador.
