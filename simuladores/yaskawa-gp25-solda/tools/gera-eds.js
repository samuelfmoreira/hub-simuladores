/* Gera docs/*.eds, docs/GVL_ROBO.st e docs/PRG_ROBO.st a partir de src/mapa-rede.js (fonte única).
 *   node tools/gera-eds.js
 * ATENÇÃO: não é o EDS oficial da Yaskawa (placa EtherNet/IP do YRC1000). É a identidade própria do simulador, para laboratório. */
'use strict';
const fs = require('fs'), path = require('path');
const MR = require('../src/mapa-rede'), { ID } = require('../src/rede');
const hex4 = (n) => n.toString(16).toUpperCase().padStart(4, '0'), dd = (n) => String(n).padStart(2, '0');
const param = (i, name, help, type, size, mm = ',,0') => `        Param${i} =\n                0,,,0x0000,${type},${size},\n                "${name}","","${help}",\n                ${mm},\n                ,,,,\n                ,,,,\n                0;`;
const asc = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '');
// um parâmetro por byte (os bits de cada byte são mapeados um a um no CODESYS) e a palavra do contador
const CLP = [['Ctrl_Robo', 'Bits 0..5: Ext_Servo_On, Ext_Start, Ext_Hold, Alarm_Reset, Call_Master_Job, Proibir_Solda', 1], ['Num_Job', 'Numero do job (1..255), lido pelo job mestre em IG#(3)', 1], ['Clp_Bits', 'Bits livres Clp_Bit1..8 = IN#(25) a IN#(32)', 1], ['Reserva_Clp', 'Reservado (alinhamento)', 1]];
const ROBO = [['Estado1', 'Running, Servo_On, Top_Master_Job, Alarm_Occur, Remote_Sel, Play_Sel, Teach_Sel, Work_Home', 1], ['Estado2', 'Hold_Status, Estop_Ok, Protecao_Ok, Arc_On, Gas_Shortage, Wire_Shortage, Arc_Shortage, Rob_Parado', 1], ['Rob_Bits', 'Bits livres Rob_Bit1..8 = OT#(17) a OT#(24)', 1],
  ['Processo1', 'Carroceria_Na_Estacao, Grampos_Fechados, Grampos_Abertos, Limpeza_Concluida, Botao_Partida, Protecao_Fechada, Gas_Ok, Arame_Ok', 1], ['Processo2', 'Bit 0: Transportador_Parado', 1], ['Num_Job_Atual', 'Job em execucao', 1], ['Contador_Carrocerias', 'Carrocerias que sairam da estacao', 2]];
const params = []; let k = 1;
const refs = (l) => l.map(([n, h, t]) => { params.push(param(k, n, h, t === 2 ? '0xC3' : '0xC6', t)); return `${t * 8},Param${k++}`; });
const outRefs = refs(CLP), inRefs = refs(ROBO), rpiP = k; params.push(param(k, 'RPI', 'Requested Packet Interval (us)', '0xC8', 4, '1000,3200000,20000'));
const date = '12-13-2026', time = '12:00:00';
const eds = `$ EDS do SIMULADOR do robo Yaskawa MOTOMAN GP25 / YRC1000 (NAO e o EDS oficial da Yaskawa) - gerado por tools/gera-eds.js
[File]
        DescText = "Simulador didatico: robo Yaskawa MOTOMAN GP25 / YRC1000, comando em modo REMOTE por EtherNet/IP";
        CreateDate = ${date};
        CreateTime = ${time};
        ModDate = ${date};
        ModTime = ${time};
        Revision = 1.0;

[Device]
        VendCode = ${ID.vendor};
        VendName = "Simulador HUB (YRC1000 SIM)";
        ProdType = ${ID.deviceType};
        ProdTypeStr = "Communications Adapter";
        ProdCode = ${ID.productCode};
        MajRev = ${ID.major};
        MinRev = ${ID.minor};
        ProdName = "${ID.name}";
        Catalog = "YRC1000-SIM-EIP";

[Device Classification]
        Class1 = EtherNetIP;

[Params]
${params.join('\n')}

[Assembly]
        Object_Name = "Assembly Object";
        Object_Class_Code = 0x04;
        Number_Of_Static_Instances = 2;
        Assem100 =
                "Robo -> CLP: estado, bits livres, processo, job e contador (T->O)",
                "",
                ${MR.BYTES_ROBO},
                0x0000,
                ,,
                ${inRefs.join(',\n                ')};
        Assem150 =
                "CLP -> robo: comando em REMOTE, numero do job e bits livres (O->T)",
                "",
                ${MR.BYTES_CLP},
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
                Param${rpiP},${MR.BYTES_CLP},Assem150,
                Param${rpiP},${MR.BYTES_ROBO},Assem100,
                ,,
                0,,
                "Exclusive Owner (${MR.BYTES_ROBO} bytes de entrada, ${MR.BYTES_CLP} de saida)",
                "",
                "20 04 24 01 2C 96 2C 64";

[Capacity]
        MaxIOConnections = 1;
        MaxMsgConnections = 6;
        TSpec1 = TxRx, ${MR.BYTES_ROBO}, 1000;
        TSpec2 = TxRx, ${MR.BYTES_CLP}, 1000;
`;
const docs = path.join(__dirname, '..', 'docs'); fs.mkdirSync(docs, { recursive: true });
const nomeEds = `${hex4(ID.vendor)}${hex4(ID.deviceType)}${hex4(ID.productCode)}${dd(ID.major)}00_YRC1000_SIM.eds`;
fs.writeFileSync(path.join(docs, nomeEds), eds.replace(/\n/g, '\r\n'), 'latin1');
// ---- GVL: uma variável por sinal, com o endereço do EtherNet/IP no comentário (o endereço % sai do I/O Mapping)
const col = (s, n) => s + ' '.repeat(Math.max(1, n - s.length));
let gvl = `(* GVL_ROBO: sinais trocados com o robô Yaskawa GP25 / YRC1000 (simulador). Gerado de src/mapa-rede.js.\n   EtherNet/IP: mapeie cada variável no bit indicado (aba EtherNet/IP I/O Mapping).\n   Modbus TCP: coil / discrete input / registrador indicado (endereços base 0). *)\nVAR_GLOBAL\n    (* ---- CLP -> robô (saídas do CLP) ---- *)\n`;
for (const t of MR.DO_CLP) gvl += `    ${col(t.n, 22)}: ${col(t.bits ? 'BYTE;' : 'BOOL;', 6)} (* ${t.bits ? `byte ${t.bit >> 3} | Modbus holding 0` : `${['Ctrl_Robo', 'Num_Job', 'Clp_Bits'][t.bit >> 3]}.${t.bit & 7} | Modbus coil ${t.bit}`} | ${asc(t.sys || 'IN#(' + (9 + t.bit) + ')')} | ${asc(t.pt)} *)\n`;
gvl += `    (* ---- robô -> CLP (entradas do CLP) ---- *)\n`;
const nb = ['Estado1', 'Estado2', 'Rob_Bits', 'Processo1', 'Processo2'];
for (const t of MR.DO_ROBO) gvl += `    ${col(t.n, 22)}: ${col(t.bits === 16 ? 'INT;' : t.bits ? 'BYTE;' : 'BOOL;', 6)} (* ${t.bits ? `byte ${t.bit >> 3} | Modbus input register ${t.n === 'Num_Job_Atual' ? 0 : 1}` : `${nb[t.bit >> 3]}.${t.bit & 7} | Modbus discrete input ${t.bit}`} | ${asc(t.sys || (t.cel ? 'celula IN#(' + t.cel + ')' : t.bit >= 16 && t.bit < 24 ? 'OT#(' + (1 + t.bit) + ')' : 'simulador'))} | ${asc(t.pt)} *)\n`;
gvl += `    (* ---- operação (use na sua IHM ou force no CODESYS) ---- *)\n    Cmd_Partir            : BOOL;  (* pedido de partida do job Num_Programa: cada borda de subida roda o job uma vez *)\n    Cmd_Parar             : BOOL;  (* HOLD externo: o robô para; ao soltar, continua de onde parou *)\n    Cmd_Sem_Arco          : BOOL;  (* roda o job sem abrir o arco (teste de trajetória) *)\n    Num_Programa          : BYTE := 1;  (* 1 SOLDA-CARROCERIA, 2 LIMPA-TOCHA, 3 CORDAO-SOLEIRA *)\nEND_VAR\n`;
fs.writeFileSync(path.join(docs, 'GVL_ROBO.st'), gvl.replace(/\n/g, '\r\n'));
const prg = `(* PRG_ROBO: sequência de comando do YRC1000 em modo REMOTE. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada pela rede em tools/teste-rede.js.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda.
   No pendant: chave em REMOTE e o job MASTER registrado como job mestre (já vem assim de fábrica no simulador). *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 apaga alarmes, 2 liga o servo, 3 chama o job mestre, 4 espera o pedido e parte, 5 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já atendeu este pedido de partida *)
    Retomar : BOOL;         (* o job parou em HOLD no meio: ao soltar, continuar *)
END_VAR

Ext_Hold      := Cmd_Parar;               (* nível: 1 = robô em HOLD *)
Proibir_Solda := Cmd_Sem_Arco;
Num_Job       := Num_Programa;            (* o job mestre lê este número em IG#(3) *)

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Ext_Servo_On := FALSE; Ext_Start := FALSE; Alarm_Reset := FALSE; Call_Master_Job := FALSE;

IF NOT Remote_Sel THEN
    Passo := 0;                           (* o CLP só comanda com a chave do pendant em REMOTE *)
END_IF

CASE Passo OF
0:  IF Remote_Sel THEN Passo := 1; END_IF
1:  IF NOT Alarm_Occur THEN Passo := 2; ELSE Alarm_Reset := Pisca; END_IF            (* apaga alarmes e erros *)
2:  IF Alarm_Occur THEN Passo := 1;
    ELSIF Servo_On THEN Passo := 3; ELSE Ext_Servo_On := Pisca; END_IF                (* liga a potência dos servos *)
3:  IF NOT Servo_On THEN Passo := 1;
    ELSIF Top_Master_Job THEN Passo := 4; ELSE Call_Master_Job := Pisca; END_IF       (* volta ao início do job mestre *)
4:  Retomar := FALSE;
    IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;
    ELSIF Running THEN Passo := 5;
    ELSIF Cmd_Partir AND NOT Feito AND NOT Cmd_Parar THEN Ext_Start := Pisca; END_IF  (* partida *)
5:  IF NOT Servo_On OR Alarm_Occur THEN Passo := 1;                                   (* emergência, porta, colisão, falha de arco: recomeça *)
    ELSIF Hold_Status THEN Retomar := TRUE;                                           (* parado em HOLD: espera soltar *)
    ELSIF Running THEN Retomar := FALSE;
    ELSIF Retomar THEN Ext_Start := Pisca;                                            (* soltou o HOLD: continua de onde parou *)
    ELSIF Tempo.ET > T#500MS THEN Feito := TRUE; Passo := 3; END_IF                   (* o job terminou *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                                         (* novo pedido = nova borda de Cmd_Partir *)
`;
fs.writeFileSync(path.join(docs, 'PRG_ROBO.st'), prg.replace(/\n/g, '\r\n'));
console.log('gerados:', nomeEds, 'GVL_ROBO.st', 'PRG_ROBO.st');
