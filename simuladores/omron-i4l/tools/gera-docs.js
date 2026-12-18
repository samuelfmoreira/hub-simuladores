'use strict';
/** Gera, da tabela única (src/tags.js): docs/i4L_SIM.eds, docs/GVL_SIM.st e docs/PRG_Celula.st.  Uso: node tools/gera-docs.js */
const fs = require('fs'), path = require('path');
const TG = require('../src/tags');
const DOCS = path.join(__dirname, '..', 'docs'); fs.mkdirSync(DOCS, { recursive: true });
const grava = (nome, txt, latin) => { fs.writeFileSync(path.join(DOCS, nome), latin ? txt.replace(/\n/g, '\r\n') : txt, latin ? 'latin1' : 'utf8'); console.log('gerado: docs/' + nome); };
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '-');

// ---------------------------------------------------------------- GVL
const tab = TG.tabela(), larg = Math.max(...tab.map((t) => t.nome.length));
const linha = (t) => `    ${t.nome.padEnd(larg)} AT ${t.codesys.padEnd(9)} : ${t.tipo === 'BOOL' ? 'BOOL' : 'INT '};   (* ${t.sig} *)`;
const bloco = (rede, sent) => tab.filter((t) => t.rede === rede && t.sent === sent).map(linha).join('\n');
const IBm = TG.EIP_IN_WORDS * 2, QBm = TG.EIP_OUT_WORDS * 2;
grava('GVL_SIM.st', `(* =====================================================================================
   GVL_SIM: Robô SCARA Omron i4L (simulador do HUB) e a célula de pick-and-place
   Gerada da tabela "Comunicação com o CLP" do simulador: mesmos nomes, tipos, endereços e significados.
   Cada variável está presa ao seu endereço com AT: não há programa de cópia. Não há vetores.

   SÃO DUAS REDES, como numa célula de verdade, no MESMO IP do simulador:

   1) ROBÔ = ETHERNET/IP (o CODESYS é o scanner). Adicione PRIMEIRO na árvore:
        Ethernet > EtherNet_IP_Scanner > i4L-SIM (do arquivo i4L_SIM.eds), IP do simulador.
        A conexão tem ${IBm} bytes de entrada e ${QBm} de saída -> %IB0..%IB${IBm - 1} e %QB0..%QB${QBm - 1}.

   2) PROCESSO = MODBUS TCP (o CODESYS é o mestre). Adicione DEPOIS:
        Ethernet > Modbus_TCP_Master > Modbus_TCP_Slave (IP do simulador, porta 502).
        Crie os 4 canais NESTA ORDEM, para os endereços baterem com os AT abaixo:
          1. FC02 Read Discrete Inputs      offset 0, ${TG.MB_N_BITS_E} bits   -> %IB${IBm}..%IB${IBm + 1}
          2. FC04 Read Input Registers      offset 0, ${TG.MB_REG_E.length} reg.    -> %IW${(IBm + 2) / 2}..%IW${(IBm + 2) / 2 + TG.MB_REG_E.length - 1}
          3. FC15 Write Multiple Coils      offset 0, ${TG.MB_N_BITS_S} bits   -> %QB${QBm}..%QB${QBm + 1}
          4. FC16 Write Multiple Registers  offset 0, ${TG.MB_REG_S.length} reg.    -> %QW${(QBm + 2) / 2}..%QW${(QBm + 2) / 2 + TG.MB_REG_S.length - 1}

   Os endereços abaixo valem com essa ordem e sem outro equipamento antes. São deduzidos (não foram
   conferidos num CODESYS de verdade): confira sempre a aba "I/O Mapping" e, se o seu projeto começar em
   outro endereço, ajuste os AT.
   Valores com casa decimal vêm como INT x 10 (2500 = 250,0 mm; -444 = -44,4 graus).
   ===================================================================================== *)
VAR_GLOBAL
    (* ============ ROBÔ · EtherNet/IP · robô -> CLP (o CLP lê) ============ *)
${bloco('eip', 'E')}

    (* ============ ROBÔ · EtherNet/IP · CLP -> robô (o CLP escreve os soft signals 2033 a 2048) ============ *)
${bloco('eip', 'S')}

    (* ============ PROCESSO · Modbus TCP · célula -> CLP (o CLP lê) ============ *)
${bloco('mb', 'E')}

    (* ============ PROCESSO · Modbus TCP · CLP -> célula (o CLP escreve) ============ *)
${bloco('mb', 'S')}
END_VAR
`);

// ---------------------------------------------------------------- programa de exemplo (a mesma lógica do CLP virtual)
grava('PRG_Celula.st', `(* =====================================================================================
   PRG_Celula: programa de exemplo para a célula do Robô SCARA Omron i4L (use com a GVL_SIM).
   É a mesma lógica do "CLP virtual" do simulador (src/nucleo.js, clpDemo), escrita em ST.
   O robô roda o template padrão da Omron (rob.monitor na tarefa 5): quem manda no ciclo é o CLP.
   O CLP fala com o ROBÔ pela EtherNet/IP (soft signals) e com o PROCESSO pelo Modbus TCP (motores, sensores).
   Chame este programa numa tarefa cíclica de 20 ms.
   Atenção: este texto NÃO foi compilado num CODESYS de verdade; confira no seu projeto.
   ===================================================================================== *)
PROGRAM PRG_Celula
VAR
    xCiclo     : BOOL;      (* ciclo automático ligado (memória de S1/S2) *)
    xSaida     : BOOL;      (* esteira de saída pedida *)
    xFalhaProc : BOOL;      (* falha do processo: sem ar ou disjuntor-motor desarmado *)
    rtPlaceOk  : R_TRIG;    (* borda de subida do pulso "peça depositada" do robô *)
    tonVazia   : TON;       (* zona de depósito vazia há 2 s *)
END_VAR

(* 0. Falhas do processo (Modbus TCP) *)
xFalhaProc := NOT SP1_ArOk OR NOT Q1_M1_Ok OR NOT Q2_M2_Ok;

(* 1. Ciclo: S1 liga; S2 (NF), emergência (NF), porta aberta ou falha do processo desligam. Desligar tem prioridade. *)
IF S1_Start AND S0_Emerg_NF AND SQ1_PortaFechada AND NOT xFalhaProc THEN
    xCiclo := TRUE;
END_IF
IF NOT S2_Stop_NF OR NOT S0_Emerg_NF OR NOT SQ1_PortaFechada OR xFalhaProc THEN
    xCiclo := FALSE;
END_IF

(* 2. Esteira de saída: parte no pulso o.place.ok do robô (ou se sobrou peça na zona com o robô fora de ciclo)
      e anda até a zona esvaziar e mais 2 s. *)
rtPlaceOk(CLK := Robo_Out4_PlaceOk);
IF rtPlaceOk.Q OR (B2_ZonaPlace AND NOT Robo_Out3_CicloAuto) THEN
    xSaida := TRUE;
END_IF
tonVazia(IN := xSaida AND NOT B2_ZonaPlace, PT := T#2S);
IF tonVazia.Q THEN
    xSaida := FALSE;
END_IF
M2_EsteiraSaida := xSaida AND S0_Emerg_NF;

(* 3. Esteira de entrada: traz peça até o sensor B1 do ponto de pega. Velocidades dos inversores em % (0 = 100 %). *)
M1_EsteiraEntrada := xCiclo AND NOT B1_PecaNoPick;
Vel_M1 := 100;
Vel_M2 := 100;

(* 4. Sinais para o robô pela EtherNet/IP (soft signals 2033 a 2041, lidos pelo template com SIG). *)
Robo_EstopOk   := S0_Emerg_NF AND SQ1_PortaFechada;          (* 2033 i.estop.ok *)
Robo_CicloAuto := xCiclo;                                     (* 2034 i.ciclo.auto: parte máquina *)
Robo_PlaceOk   := NOT B2_ZonaPlace AND NOT M2_EsteiraSaida;   (* 2035 i.place.ok: pode depositar *)
Robo_PlaceFree := NOT M2_EsteiraSaida;                        (* 2036 i.place.free: esteira parada *)
Robo_HighSpeed := TRUE;                                       (* 2037 i.high.speed: FALSE = velocidade baixa *)
(* seletor de produto 1, 2, 3 -> "modelo" 1, 2, 4 do template (um bit por produto) *)
Robo_Setup0 := NOT Sel_Prod_b0 AND NOT Sel_Prod_b1;           (* 2039 *)
Robo_Setup1 := Sel_Prod_b0 AND NOT Sel_Prod_b1;               (* 2040 *)
Robo_Setup2 := Sel_Prod_b1;                                   (* 2041 *)

(* 5. Coluna luminosa (Modbus TCP) *)
H1_Verde    := xCiclo AND Robo_Out3_CicloAuto;
H2_Amarelo  := NOT xCiclo AND NOT xFalhaProc;
H3_Vermelho := NOT S0_Emerg_NF OR NOT Robo_Out2_SemFalhas OR xFalhaProc;
END_PROGRAM
`);

// ---------------------------------------------------------------- EDS
const id = { vendor: 0x04D2, deviceType: 0x0C, productCode: 0x0358, major: 1, minor: 1, name: 'i4L-SIM robo (simulador didatico)' };
const d = new Date(), dd = (n) => String(n).padStart(2, '0'), data = `${dd(d.getMonth() + 1)}-${dd(d.getDate())}-${d.getFullYear()}`, hora = `${dd(d.getHours())}:${dd(d.getMinutes())}:${dd(d.getSeconds())}`;
const params = []; let k = 1;
const param = (nome, ajuda, tipo, tam, mm = ',,0') => { params.push(`        Param${k} =\n                0,,,0x0000,${tipo},${tam},\n                "${nome}","","${semAcento(ajuda).slice(0, 60)}",\n                ${mm},\n                ,,,,\n                ,,,,\n                0;`); return `${tam * 8},Param${k++}`; };
const bitsDe = (lista, ini) => lista.slice(ini, ini + 16).map((b, i) => `${i}=${b[0]}`).join(' ');
const inRefs = [param('Bits_E_0', bitsDe(TG.EIP_BITS_E, 0), '0xC7', 2), param('Bits_E_1', bitsDe(TG.EIP_BITS_E, 16), '0xC7', 2)].concat(TG.EIP_REG_E.map(([n, s]) => param(n, s, '0xC3', 2)));
const outRefs = [param('Bits_S_0', bitsDe(TG.EIP_BITS_S, 0), '0xC7', 2)].concat(TG.EIP_REG_S.map(([n, s]) => param(n, s, '0xC3', 2)));
const rpi = k; param('RPI', 'Requested Packet Interval (us)', '0xC8', 4, '1000,3200000,20000');
const IB = TG.EIP_IN_WORDS * 2, OB = TG.EIP_OUT_WORDS * 2;
grava('i4L_SIM.eds', `$ EDS do SIMULADOR didatico do robo SCARA i4L (HUB de Simuladores).
$ NAO e o EDS oficial da Omron e nao serve para um robo de verdade. Gerado por tools/gera-docs.js
[File]
        DescText = "Simulador didatico i4L-SIM: robo SCARA i4L em EtherNet/IP (o processo fala Modbus TCP)";
        CreateDate = ${data};
        CreateTime = ${hora};
        ModDate = ${data};
        ModTime = ${hora};
        Revision = 1.1;

[Device]
        VendCode = ${id.vendor};
        VendName = "HUB de Simuladores (didatico)";
        ProdType = ${id.deviceType};
        ProdTypeStr = "Communications Adapter";
        ProdCode = ${id.productCode};
        MajRev = ${id.major};
        MinRev = ${id.minor};
        ProdName = "${id.name}";
        Catalog = "i4L-SIM-EIP";

[Device Classification]
        Class1 = EtherNetIP;

[Params]
${params.join('\n')}

[Assembly]
        Object_Name = "Assembly Object";
        Object_Class_Code = 0x04;
        Number_Of_Static_Instances = 2;
        Assem100 =
                "Entradas do CLP: saidas digitais, estado, posicao e soft signals do robo (T->O)",
                "",
                ${IB},
                0x0000,
                ,,
                ${inRefs.join(',\n                ')};
        Assem150 =
                "Saidas do CLP: soft signals 2033-2048 e q_int do robo (O->T)",
                "",
                ${OB},
                0x0001,
                ,,
                ${outRefs.join(',\n                ')};

[Connection Manager]
        Revision = 1;
        Object_Name = "Connection Manager Object";
        Object_Class_Code = 0x06;
        MaxInst = 1;
        Number_Of_Static_Instances = 1;
        Max_Number_Of_Dynamic_Instances = 0;
        Connection1 =
                0x84010002,
                0x44640405,
                Param${rpi},${OB},Assem150,
                Param${rpi},${IB},Assem100,
                ,,
                0,,
                "Exclusive Owner (${IB} bytes de entrada, ${OB} de saida)",
                "",
                "20 04 24 01 2C 96 2C 64";

[Capacity]
        MaxIOConnections = 1;
        MaxMsgConnections = 6;
        TSpec1 = TxRx, ${IB}, 1000;
        TSpec2 = TxRx, ${OB}, 1000;
`, true);
