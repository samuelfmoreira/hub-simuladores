/* Gera docs/*.eds, docs/GVL_ROBO.st e docs/PRG_ROBO.st a partir de src/mapa-rede.js (fonte única).
 *   node tools/gera-eds.js
 * ATENÇÃO: não é o EDS oficial da KUKA (opção KUKA.EtherNet/IP). É a identidade própria do simulador, para laboratório. */
'use strict';
const fs = require('fs'), path = require('path');
const MR = require('../src/mapa-rede'), { ID } = require('../src/rede');
const hex4 = (n) => n.toString(16).toUpperCase().padStart(4, '0'), dd = (n) => String(n).padStart(2, '0');
const param = (i, name, help, type, size, mm = ',,0') => `        Param${i} =\n                0,,,0x0000,${type},${size},\n                "${name}","","${help}",\n                ${mm},\n                ,,,,\n                ,,,,\n                0;`;
const asc = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\x20-\x7e]/g, '');
// um parâmetro por byte (os bits de cada byte são mapeados um a um no CODESYS) e a palavra do contador
const CLP = [['Ctrl_Robo', 'Bits 0..5: Mov_Enable, Drives_Off, Drives_On, Conf_Mess, Ext_Start, Pgno_Valid', 1], ['Pgno', 'Numero do programa (1..255)', 1], ['Clp_Bits', 'Bits livres Clp_Bit1..8 ($IN[117..124])', 1], ['Reserva_Clp', 'Reservado (alinhamento)', 1]];
const ROBO = [['Estado1', 'Peri_Rdy, Alarm_Stop, User_Saf, Stopmess, Pgno_Req, Appl_Run, Pro_Act, In_Home', 1], ['Estado2', 'On_Path, Modo_T1, Modo_T2, Modo_Aut, Modo_Ext, Io_ActConf, Rob_Stopped', 1], ['Rob_Bits', 'Bits livres Rob_Bit1..8 ($OUT[117..124])', 1],
  ['Processo1', 'Peca_Na_Coleta, Esteira_Ligada, Garra_Fechada, Garra_Aberta, Peca_Na_Garra, Porta_Maq_Aberta, Porta_Maq_Fechada, Morsa_Fechada', 1], ['Processo2', 'Maq_Em_Ciclo, Ciclo_Concluido, Botao_Partida, Protecao_Fechada', 1], ['Pgno_Atual', 'Programa em execucao', 1], ['Contador_Pecas', 'Pecas prontas no cenario', 2]];
const params = []; let k = 1;
const refs = (l) => l.map(([n, h, t]) => { params.push(param(k, n, h, t === 2 ? '0xC3' : '0xC6', t)); return `${t * 8},Param${k++}`; });
const outRefs = refs(CLP), inRefs = refs(ROBO), rpiP = k; params.push(param(k, 'RPI', 'Requested Packet Interval (us)', '0xC8', 4, '1000,3200000,20000'));
const date = '12-11-2026', time = '12:00:00';
const eds = `$ EDS do SIMULADOR do robo KUKA KR AGILUS (NAO e o EDS oficial da KUKA) - gerado por tools/gera-eds.js
[File]
        DescText = "Simulador didatico: robo KUKA KR 10 R1100-2 / KR C4 compact, interface Automatico Externo por EtherNet/IP";
        CreateDate = ${date};
        CreateTime = ${time};
        ModDate = ${date};
        ModTime = ${time};
        Revision = 1.0;

[Device]
        VendCode = ${ID.vendor};
        VendName = "Simulador HUB (KUKA KR C4 SIM)";
        ProdType = ${ID.deviceType};
        ProdTypeStr = "Communications Adapter";
        ProdCode = ${ID.productCode};
        MajRev = ${ID.major};
        MinRev = ${ID.minor};
        ProdName = "${ID.name}";
        Catalog = "KRC4-SIM-EIP";

[Device Classification]
        Class1 = EtherNetIP;

[Params]
${params.join('\n')}

[Assembly]
        Object_Name = "Assembly Object";
        Object_Class_Code = 0x04;
        Number_Of_Static_Instances = 2;
        Assem100 =
                "Robo -> CLP: estado, bits livres, processo, programa e contador (T->O)",
                "",
                ${MR.BYTES_ROBO},
                0x0000,
                ,,
                ${inRefs.join(',\n                ')};
        Assem150 =
                "CLP -> robo: Automatico Externo, numero do programa e bits livres (O->T)",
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
const nomeEds = `${hex4(ID.vendor)}${hex4(ID.deviceType)}${hex4(ID.productCode)}${dd(ID.major)}00_KUKA_KRC4_SIM.eds`;
fs.writeFileSync(path.join(docs, nomeEds), eds.replace(/\n/g, '\r\n'), 'latin1');
// ---- GVL: uma variável por sinal, com o endereço do EtherNet/IP no comentário (o endereço % sai do I/O Mapping)
const col = (s, n) => s + ' '.repeat(Math.max(1, n - s.length));
let gvl = `(* GVL_ROBO: sinais trocados com o robô KUKA (simulador). Gerado de src/mapa-rede.js.\n   EtherNet/IP: mapeie cada variável no bit indicado (aba EtherNet/IP I/O Mapping).\n   Modbus TCP: coil / discrete input / registrador indicado. *)\nVAR_GLOBAL\n    (* ---- CLP -> robô (saídas do CLP) ---- *)\n`;
for (const t of MR.DO_CLP) gvl += `    ${col(t.n, 18)}: ${col(t.bits ? 'BYTE;' : 'BOOL;', 6)} (* ${t.bits ? `byte ${t.bit >> 3} | Modbus holding 0` : `${['Ctrl_Robo', 'Pgno', 'Clp_Bits'][t.bit >> 3]}.${t.bit & 7} | Modbus coil ${t.bit}`} | ${asc(t.sys || '$IN[' + (101 + t.bit) + ']')} | ${asc(t.pt)} *)\n`;
gvl += `    (* ---- robô -> CLP (entradas do CLP) ---- *)\n`;
const nb = ['Estado1', 'Estado2', 'Rob_Bits', 'Processo1', 'Processo2'];
for (const t of MR.DO_ROBO) gvl += `    ${col(t.n, 18)}: ${col(t.bits === 16 ? 'INT;' : t.bits ? 'BYTE;' : 'BOOL;', 6)} (* ${t.bits ? `byte ${t.bit >> 3} | Modbus input register ${t.n === 'Pgno_Atual' ? 0 : 1}` : `${nb[t.bit >> 3]}.${t.bit & 7} | Modbus discrete input ${t.bit}`} | ${asc(t.sys || (t.cel ? 'celula $IN[' + t.cel + ']' : '$OUT[' + (101 + t.bit) + ']'))} | ${asc(t.pt)} *)\n`;
gvl += `    (* ---- operação (use na sua IHM ou force no CODESYS) ---- *)\n    Cmd_Partir        : BOOL;  (* pedido de partida do programa Num_Programa *)\n    Cmd_Parar         : BOOL;  (* tira a liberação de movimento: o robô para *)\n    Num_Programa      : BYTE := 2;  (* 1 ex_contorno, 2 ex_pick_place, 3 ex_palete, 4 ex_maquina *)\nEND_VAR\n`;
fs.writeFileSync(path.join(docs, 'GVL_ROBO.st'), gvl.replace(/\n/g, '\r\n'));
const prg = `(* PRG_ROBO: sequência do Automático Externo da KUKA. Chame em uma tarefa cíclica de 20 ms.
   É a mesma lógica do "CLP virtual" da tela do simulador (src/nucleo.js, passoDemo), validada contra o núcleo.
   Pulsos de 300 ms: bem maiores que o ciclo da rede (RPI 20 ms), para o robô nunca perder a borda. *)
PROGRAM PRG_ROBO
VAR
    Passo   : INT;          (* 0 parado, 1 acionamentos, 2 mensagens, 3 partida do CELL, 4 espera pedido, 5 numero valido, 6 rodando *)
    Tempo   : TON;          (* tempo dentro do passo *)
    Pisca   : BOOL;         (* 300 ms ligado, 300 ms desligado *)
    PassoAnt: INT;
    Feito   : BOOL;         (* já mandou este pedido de partida *)
END_VAR

(* liberações permanentes: sem elas o robô não se move *)
Mov_Enable := NOT Cmd_Parar;
Drives_Off := TRUE;                       (* ativo em nível baixo: TRUE = acionamentos permitidos *)
Pgno       := Num_Programa;

Tempo(IN := (Passo = PassoAnt), PT := T#1H);          (* zera a cada troca de passo *)
PassoAnt := Passo;
Pisca := (TIME_TO_DINT(Tempo.ET) MOD 600) < 300;
Drives_On := FALSE; Conf_Mess := FALSE; Ext_Start := FALSE; Pgno_Valid := FALSE;

IF NOT Modo_Ext THEN
    Passo := 0;                           (* o CLP só comanda com o robô em AUT EXT *)
END_IF

CASE Passo OF
0:  IF Modo_Ext THEN Passo := 1; END_IF
1:  IF Peri_Rdy THEN Passo := 2; ELSE Drives_On := Pisca; END_IF            (* liga os acionamentos *)
2:  IF NOT Stopmess THEN Passo := 3; ELSE Conf_Mess := Pisca; END_IF        (* confirma as mensagens *)
3:  IF Pro_Act THEN Passo := 4; ELSE Ext_Start := Pisca; END_IF             (* parte o CELL *)
4:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;
    ELSIF Pgno_Req AND Cmd_Partir AND NOT Feito AND Tempo.ET > T#300MS THEN Passo := 5; END_IF
5:  Pgno_Valid := TRUE;                                                     (* o número em Pgno vale *)
    IF Appl_Run OR Tempo.ET > T#1S THEN Feito := TRUE; Passo := 6; END_IF
6:  IF NOT Peri_Rdy OR Stopmess THEN Passo := 1;                            (* emergência, porta, colisão: recomeça *)
    ELSIF NOT Appl_Run AND Pgno_Req THEN Passo := 4;                        (* programa terminou *)
    ELSIF NOT Appl_Run AND Tempo.ET > T#500MS THEN Ext_Start := Pisca; END_IF  (* parou no meio: continua *)
END_CASE

IF NOT Cmd_Partir THEN Feito := FALSE; END_IF                               (* novo pedido = nova borda de Cmd_Partir *)
`;
fs.writeFileSync(path.join(docs, 'PRG_ROBO.st'), prg.replace(/\n/g, '\r\n'));
console.log('gerados:', nomeEds, 'GVL_ROBO.st', 'PRG_ROBO.st');
