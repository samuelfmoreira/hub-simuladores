<!-- simuladores: hub -->
# Como usar o HUB de Simuladores

## O que é o HUB

O HUB reúne num lugar só os simuladores de dispositivos de automação: inversores, servo, soft-starter, sensores, Sistema de Visão, scanner de segurança, robô, remoto IO-Link e processos 3D. Cada simulador responde ao CLP (CODESYS, MasterTool ou outro) como o equipamento real responderia: mesma rede, mesmos protocolos, mesmos arquivos EDS. O HUB roda no PC de cada aluno; um aluno não interfere no outro.

O HUB tem três abas: **Dispositivos** (os cartões dos simuladores), **Rede virtual** (a placa SIM-HUB com os IPs) e **Aprender** (aulas de redes, Modbus TCP, EtherNet/IP, EDS, PROFINET, IO-Link e diagnóstico).

## Iniciar um simulador

1. Abra a aba **Dispositivos** e clique no cartão do equipamento.
2. Clique em **Iniciar**. O LED do cartão fica âmbar enquanto inicia e verde quando está rodando.
3. A tela do simulador abre sozinha se a opção **Abrir a tela do simulador ao iniciar** estiver marcada. Se não abrir, clique em **Abrir tela**.
4. Para desligar, clique em **Parar**. **Parar todos**, no topo, desliga todos de uma vez.

Com a opção **Parar o simulador ao fechar a tela dele** marcada, fechar a janela do simulador desliga o simulador alguns segundos depois. Desmarque se quiser deixar o simulador rodando só para o CLP.

Você também pode pedir ao assistente: "inicie o CFW500", "abra a tela do SCA06", "pare todos".

## LEDs dos cartões

- Verde: em execução, no IP próprio.
- Âmbar: iniciando, ou rodando em todas as placas (sem IP próprio).
- Vermelho: erro. Leia as mensagens do simulador no detalhe do cartão.
- Apagado: parado.

## Instalar dependências

Se o cartão mostrar "As dependências deste simulador não estão instaladas", clique em **Instalar dependências**. Precisa de internet só nessa hora. Acompanhe nas mensagens do simulador; quando terminar, clique em Iniciar.

## Rede virtual (placa SIM-HUB)

A rede virtual é uma placa de rede de mentira (Microsoft KM-TEST Loopback, com o nome SIM-HUB) criada no Windows. Ela dá um IP próprio para o CLP e para cada simulador, no mesmo PC, como se todos estivessem ligados num switch.

1. Abra a aba **Rede virtual**.
2. Clique em **Criar ou completar a rede**. O Windows pede permissão de administrador uma vez.
3. Confira que todos os IPs aparecem com o indicador verde.

A rede só existe dentro do PC: ela não sai para a rede da escola. Por isso 30 alunos podem usar os mesmos IPs ao mesmo tempo, cada um no seu computador. O único cuidado é a rede da escola não usar a mesma faixa (192.168.100.x). Se usar, troque a faixa do HUB na aba Rede virtual.

**Remover a rede do HUB** apaga a placa SIM-HUB do Windows.

## Endereços padrão

O CLP / CODESYS fica em **192.168.100.10**. Os simuladores com IP próprio usam 192.168.100.20 em diante (o assistente mostra a lista atualizada com "qual o IP de cada simulador?"). Modbus TCP sempre na porta 502. Cada simulador tem a sua porta de tela (8080, 3060...), que nunca se repete.

Para mudar o IP ou a porta de um simulador: abra o cartão, altere os campos e clique em **Salvar IP e porta**. Vale na próxima vez que o simulador iniciar.

## Conectar o CODESYS do mesmo PC

1. Crie a rede virtual (aba Rede virtual).
2. Inicie o simulador e anote o IP dele.
3. No CODESYS, no dispositivo Ethernet, escolha a interface **SIM-HUB** (IP 192.168.100.10).
4. Para EtherNet/IP: baixe o EDS do simulador (botão no cartão, em Arquivos para o CLP), instale em **Ferramentas > Repositório de dispositivos > Instalar**, acrescente o Scanner EtherNet/IP e o equipamento com o IP do simulador.
5. Para Modbus TCP: acrescente o Modbus TCP Master e um Slave com o IP do simulador e a porta 502.
6. Faça login, baixe o programa e rode. O simulador mostra que o CLP conectou.

O guia de cada simulador tem o passo a passo completo, com os endereços e o programa de exemplo.

## CLP de teste e CLP virtual

Vários simuladores têm um CLP de teste ou CLP virtual embutido: ele faz o papel do CLP para você ver o equipamento funcionando antes de programar. Ligue pela tela do próprio simulador. Desligue antes de conectar o seu CLP, para os dois não brigarem pelo mesmo equipamento.

## Restaurar original

**Restaurar original**, no cartão do simulador, apaga tudo o que foi salvo nele (parâmetros, programas, configurações, IP e porta escolhidos) e volta ao estado de quando foi instalado. A versão do simulador não muda. Use quando a bancada ficou bagunçada ou antes de uma aula nova.

## Versões anteriores

Cada atualização guarda a versão anterior em backups (as 3 últimas). Para voltar, abra o cartão e use **Versões anteriores > Restaurar**.

## Atualizações do HUB

Quando sai versão nova, o HUB mostra "Vamos atualizar o seu HUB" com o que mudou. Clique em **OK, atualizar agora**: em menos de um minuto ele volta atualizado, mantendo IPs, configurações e parâmetros salvos. O botão com o número da versão, no topo, mostra as novidades e procura atualização.

## Problemas comuns

### O simulador não inicia

- Leia as mensagens do simulador no detalhe do cartão.
- "Porta ocupada": outro programa (ou outro simulador) usa a porta da tela. Pare o outro ou mude a porta no cartão.
- "Dependências não instaladas": clique em Instalar dependências (precisa de internet).
- "O IP não existe no PC": crie ou complete a rede virtual.

### O CLP não conecta no simulador

- O simulador está rodando (LED verde)?
- A rede virtual está pronta e o CODESYS usa a interface SIM-HUB, com o IP 192.168.100.10?
- O IP e a porta no CLP são os do cartão do simulador? Modbus TCP na 502.
- Desligue o CLP de teste do simulador antes de conectar o CLP real.
- No EtherNet/IP, confira o EDS instalado e as instâncias de assembly (estão no guia).
- Firewall do Windows: na primeira vez, clique em **Permitir acesso**.

### A tela do simulador não abre

Clique em **Abrir tela** no cartão. Se continuar sem abrir, abra o navegador em http://localhost:PORTA (a porta está no cartão).

### O Windows protegeu o computador

O HUB não tem assinatura digital de empresa. Clique em **Mais informações > Executar assim mesmo**.

## Assistente do HUB

O botão **Assistente**, no canto da tela, abre uma conversa que responde com base em tudo o que existe no HUB: guias, manuais, parâmetros, falhas, mapas de E/S, programas de exemplo e aulas. Ele também inicia, para e abre os simuladores. Dá para perguntar por voz (botão do microfone) e ouvir a resposta (botão do alto-falante).

O assistente usa a **IA local** (Ollama), que roda no próprio PC, sem internet e sem chave. No Windows, na primeira vez que o HUB abre, ele instala o Ollama sozinho (cerca de 1,5 GB, sem pedir administrador) e baixa o modelo (Qwen3 4B, cerca de 2,5 GB). Depois, toda vez que o HUB abre, liga a IA local e deixa o modelo carregado. Enquanto isso acontece, a faixa no topo do painel mostra o progresso, e o assistente responde pela base.

Depois de baixar o modelo, o HUB cria no Ollama o modelo **hub-assistente**, já configurado para responder sempre em português do Brasil, como instrutor. Ele também aparece no aplicativo do Ollama.

Se a instalação for cancelada ou a internet cair, o HUB tenta de novo sozinho na próxima vez que o painel do assistente for aberto.

**Laboratório com vários PCs:** num PC com a IA local pronta, abra a engrenagem do assistente e use **Gerar pacote para outros PCs**. O HUB guarda o instalador do Ollama e o modelo na pasta **ia-local** dentro da pasta do HUB. Copie essa pasta para dentro da pasta do HUB dos outros PCs (no PC do aluno, `%LOCALAPPDATA%\HUB-Simuladores`): eles instalam e copiam o modelo de lá, sem baixar nada.

Para trocar o modelo (por exemplo, o Gemma 3 1B, mais leve, para PC com pouca memória), desligar a instalação automática ou usar uma IA na nuvem (Claude, Gemini, ChatGPT), use a engrenagem do painel. Sem nenhuma IA, o assistente continua funcionando, mostrando o trecho certo da base.

## Preciso criar todos os endereços Modbus no CLP?

Não. Na estação de bombeamento TQ-01, no sistema de incêndio SP02, no sensor ultrassônico VEGA, no sensor de temperatura TR66 e na célula robótica 3D guiada por Sistema de Visão, criar os coils, discrete inputs, holding registers e input registers no CLP é opcional. Você pode configurar no Modbus TCP Slave Device (CODESYS) ou no XP325 só os endereços que o seu programa usa, ou menos do que o simulador tem.

- O simulador descobre sozinho, uma vez por conexão, até onde vai cada área do CLP e troca só esses endereços.
- O que não existe no CLP fica em 0 (desligado) e não é escrito.
- O log avisa uma vez, por exemplo: "O CLP não tem todos os coils que o simulador usa (0 a 8): existem só até o 3. Os sinais do 4 em diante ficam sem troca e o simulador segue funcionando."
- A conexão não cai por isso. Se um sinal que você precisa ficou parado em 0, aumente a quantidade daquela área no CLP.
- Exemplo da TQ-01: o completo é Holding Registers 4, Input Registers 3, Coils 9, Discrete Inputs 6, mas funciona com menos.
