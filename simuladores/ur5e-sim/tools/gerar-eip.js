/*
 * Gera, a partir do mapa único de dados (public/js/eip-campos.js), os arquivos que o
 * aluno usa para configurar o CLP:
 *   public/UR5e_sim.eds                 EDS simples (igual ao que o robô anuncia: revisão 1.1)
 *   public/eip/UR5e_sim_nomes.eds       EDS com cada dado nomeado (revisão 1.2)
 *   public/eip/UR5e_CODESYS.txt         estruturas, variáveis e exemplo em ST para o CODESYS
 *   public/eip/UR_Entrada.L5X           UDT da entrada (480 bytes) para o Studio 5000
 *   public/eip/UR_Saida.L5X             UDT da saída (224 bytes) para o Studio 5000
 * Uso:  node tools/gerar-eip.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { T2O, O2T, tam } = require('../public/js/eip-campos.js');

const PUB = path.join(__dirname, '..', 'public'), DIR = path.join(PUB, 'eip');
fs.mkdirSync(DIR, { recursive: true });
const ascii = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[–—]/g, '-').replace(/×/g, 'x').replace(/·/g, '-').replace(/°/g, 'graus ').replace(/[^\x20-\x7e]/g, '').replace(/"/g, "'");
const hoje = new Date(), d2 = (n) => String(n).padStart(2, '0');
const DATA = `${d2(hoje.getMonth() + 1)}-${d2(hoje.getDate())}-${hoje.getFullYear()}`;

// ------------------------------------------------------------------ EDS
const TIPO_EDS = { USINT: ['0xC6', 1], UINT: ['0xC7', 2], UDINT: ['0xC8', 4], DINT: ['0xC4', 4], REAL: ['0xCA', 4], BYTE: ['0xD1', 1], DWORD: ['0xD3', 4] };
const CABECALHO = (desc, rev, extra) => `$ ============================================================================
$  EDS do Simulador UR5e - EtherNet/IP Adapter${extra}
$  Mesma identidade e assemblies do robo Universal Robots e-Series:
$    Vendor 1399, Product Type 43, Product Code 1
$    Assembly 100 = robo -> CLP (480 bytes)  /  Assembly 112 = CLP -> robo (224 bytes)
$  Somente mensagens implicitas (classe 1). RPI 2 ms a 3200 ms.
$  Arquivo gerado por tools/gerar-eip.js
$ ============================================================================
[File]
        DescText = "${desc}";
        CreateDate = ${DATA};
        CreateTime = 12:00:00;
        ModDate = ${DATA};
        ModTime = 12:00:00;
        Revision = 1.${rev};

[Device]
        VendCode = 1399;
        VendName = "Universal Robots A/S";
        ProdType = 43;
        ProdTypeStr = "Generic Device";
        ProdCode = 1;
        MajRev = 1;
        MinRev = ${rev};
        ProdName = "Universal Robot";
        Catalog = "UR";

[Device Classification]
        Class1 = EtherNetIP;
`;
const PARAM_RPI = `        Param1 =
                0,                      $ reservado
                ,,                      $ caminho
                0x0000,                 $ descritor
                0xC8,                   $ tipo de dado UDINT
                4,                      $ tamanho
                "RPI",                  $ nome
                "microsecond",          $ unidade
                "Requested Packet Interval",
                2000,3200000,20000,     $ min, max, padrao
                ,,,,
                ,,,,
                ;
`;
function param(n, f, leitura) {
  const [cod, t] = TIPO_EDS[f.t];
  return `        Param${n} =
                0,
                ,,
                ${leitura ? '0x0010' : '0x0000'},
                ${cod},
                ${t},
                "${ascii(f.n)}",
                "${ascii(f.u || '')}",
                "${ascii(f.d)}",
                ,,0,
                ,,,,
                ,,,,
                ;
`;
}
// Conexoes: formato do tempo real  O->T = cabecalho Run/Idle de 32 bits (Exclusive Owner) ou heartbeat; T->O = sem cabecalho
const CONEXOES = (a112, a100) => `
[Connection Manager]
        Object_Name = "Connection Manager Object";
        Object_Class_Code = 0x06;
        Connection1 =
                0x04010002,             $ classe 1, ciclico, Exclusive Owner
                0x44640405,             $ O->T ponto a ponto com cabecalho Run/Idle de 32 bits; T->O ponto a ponto ou multicast
                Param1,224,${a112},    $ O->T: RPI, tamanho, formato
                Param1,480,${a100},    $ T->O: RPI, tamanho, formato
                ,,
                ,,
                "Exclusive Owner",
                "",
                "20 04 24 01 2C 70 2C 64";
        Connection2 =
                0x02010002,             $ classe 1, ciclico, Input Only
                0x44640305,             $ O->T so heartbeat
                Param1,0,,
                Param1,480,${a100},
                ,,
                ,,
                "Input Only",
                "",
                "20 04 24 01 2C FE 2C 64";
        Connection3 =
                0x01010002,             $ classe 1, ciclico, Listen Only
                0x44640305,
                Param1,0,,
                Param1,480,${a100},
                ,,
                ,,
                "Listen Only",
                "",
                "20 04 24 01 2C FF 2C 64";

[Capacity]
        MaxIOConnections = 2;
        MaxMsgConnections = 2;
        TSpec1 = Rx, 224, 500;
        TSpec2 = Tx, 480, 500;
`;

// --- EDS simples (o assembly inteiro como um bloco de bytes)
const edsSimples = CABECALHO('Universal Robots UR5e - Simulador didatico', 1, '') + `
[Params]
${PARAM_RPI}
[Assembly]
        Object_Name = "Assembly Object";
        Object_Class_Code = 0x04;
        Assem100 =
                "Robot to PLC (T->O)",
                "20 04 24 64 30 03",
                480,
                0x0000,
                ,,
                3840,;
        Assem112 =
                "PLC to Robot (O->T)",
                "20 04 24 70 30 03",
                224,
                0x0000,
                ,,
                1792,;
` + CONEXOES('Assem112', 'Assem100');
fs.writeFileSync(path.join(PUB, 'UR5e_sim.eds'), edsSimples.replace(/\n/g, '\r\n'), 'latin1');

// --- EDS com nomes: um parametro por dado; os assemblies listam os membros na ordem dos bytes
function membros(lista, base, leitura) {
  let params = '', mem = [];
  lista.forEach((f, i) => {
    if (f.t === 'PAD') { mem.push(`                ${f.tam * 8},,`.padEnd(40) + `$ byte ${f.o}: reservado`); return; }
    const n = base + i;
    params += param(n, f, leitura);
    mem.push(`                ${tam(f) * 8},Param${n},`.padEnd(40) + `$ byte ${f.o}: ${ascii(f.n)}`);
  });
  // a ultima linha termina com ';' no lugar da virgula
  const ult = mem.length - 1;
  mem[ult] = mem[ult].replace(/,(\s*\$)/, ';$1');
  return { params, mem: mem.join('\n') };
}
const mT = membros(T2O, 100, true), mO = membros(O2T, 500, false);
const edsNomes = CABECALHO('Universal Robots UR5e - Simulador didatico (dados com nomes)', 2, ' - DADOS COM NOMES') + `
[Params]
${PARAM_RPI}${mT.params}${mO.params}
[Assembly]
        Object_Name = "Assembly Object";
        Object_Class_Code = 0x04;
        Assem100 =
                "Robot to PLC (T->O)",
                "20 04 24 64 30 03",
                480,
                0x0000,
                ,,
${mT.mem}
        Assem112 =
                "PLC to Robot (O->T)",
                "20 04 24 70 30 03",
                224,
                0x0000,
                ,,
${mO.mem}
` + CONEXOES('Assem112', 'Assem100');
fs.writeFileSync(path.join(DIR, 'UR5e_sim_nomes.eds'), edsNomes.replace(/\n/g, '\r\n'), 'latin1');

// ------------------------------------------------------------------ CODESYS (texto estruturado)
const TIPO_ST = { USINT: 'USINT', UINT: 'UINT', UDINT: 'UDINT', DINT: 'DINT', REAL: 'REAL', BYTE: 'BYTE', DWORD: 'DWORD' };
function dut(nome, titulo, lista) {
  let s = `{attribute 'pack_mode' := '1'}\nTYPE ${nome} :   (* ${titulo} *)\nSTRUCT\n`;
  for (const f of lista) {
    if (f.t === 'PAD') { for (let k = 0; k < f.tam; k++) s += `    Reservado_${f.o + k} : BYTE;`.padEnd(46) + `(* byte ${f.o + k} *)\n`; continue; }
    s += `    ${f.n} : ${TIPO_ST[f.t]};`.padEnd(46) + `(* byte ${f.o} · ${f.d}${f.u ? ' [' + f.u + ']' : ''} *)\n`;
    if (f.bits && f.bits.length <= 11) s += `        (* bits: ${f.bits.map((b, i) => `${i} ${b}`).join(' · ')} *)\n`;
  }
  return s + 'END_STRUCT\nEND_TYPE\n';
}
const st = `(* =====================================================================
   SIMULADOR UR5e — EtherNet/IP no CODESYS
   Arquivo gerado por tools/gerar-eip.js a partir do mapa de dados do robô.

   CAMINHO 1 (recomendado, sem vetores): instale o EDS "UR5e_sim_nomes.eds".
     Na aba "EtherNet/IP I/O Mapping" do dispositivo cada dado aparece com o
     seu nome e tipo. Escreva o nome da variável na coluna "Variável" (por
     exemplo GVL_UR.Modo_Robo) e pronto: não há conta de bytes.
     As variáveis da GVL abaixo já estão com os nomes certos.

   CAMINHO 2 (EDS simples "UR5e_sim.eds"): o CODESYS mostra 480 bytes de
     entrada e 224 de saída. Use as estruturas ST_UR_Entrada / ST_UR_Saida
     e copie os bytes com SysMemCpy, como no fim deste arquivo.

   Todos os valores são little-endian (padrão do EtherNet/IP), o mesmo do
   CODESYS em PC: REAL e DINT entram direto, sem troca de bytes.
   ===================================================================== *)


(* ---------------------------------------------------------------------
   1) GVL_UR — variáveis mais usadas (crie uma GVL e cole)
   --------------------------------------------------------------------- *)
VAR_GLOBAL
    (* --- robô -> CLP (Assembly 100) --- *)
    Modo_Robo            : USINT;   (* 7 = executando (freios liberados) *)
    Modo_Seguranca       : USINT;   (* 1 = normal *)
    Status_Robo          : DWORD;   (* bit 0 robô ligado · bit 1 programa rodando *)
    Status_Seguranca     : DWORD;   (* bit 0 normal · bit 2 parada protetiva · bit 7 emergência *)
    Entradas_Digitais    : BYTE;    (* DI0..DI7 do robô *)
    Saidas_Digitais_Robo : BYTE;    (* DO0..DO7 do robô (estado atual) *)
    output_bit_reg_0_31  : DWORD;   (* bit 0 = Robo_Ciclo_OK *)
    output_int_reg_0     : DINT;    (* Contador_Pecas *)
    TCP_X                : REAL;    (* m *)
    TCP_Y                : REAL;
    TCP_Z                : REAL;
    (* --- CLP -> robô (Assembly 112) --- *)
    input_bit_reg_0_31   : DWORD;   (* bit 0 = CLP_Iniciar · bit 1 = CLP_Libera_Ciclo *)
    input_int_reg_0      : DINT;
    Mascara_Velocidade   : DWORD;   (* bit 0 = 1: o CLP comanda a velocidade *)
    Velocidade           : REAL;    (* 0.0 a 1.0 *)
    Mascara_Saidas_Digitais : BYTE; (* bit em 1 = o CLP comanda aquela saída *)
    Saidas_Digitais      : BYTE;
END_VAR


(* ---------------------------------------------------------------------
   2) Exemplo de programa (ST): partida do robô e liberação de ciclo
      Pré-requisitos no pendant: Controle Remoto habilitado e ação
      "Iniciar" no registrador booleano de entrada 0 (Instalação > E/S).
   --------------------------------------------------------------------- *)
PROGRAM PRG_Robo
VAR
    bMarcha        : BOOL;       (* botão Liga da linha (sua IHM ou entrada do CLP) *)
    bRoboPronto    : BOOL;
    bProgramaRoda  : BOOL;
    bPedePartida   : BOOL;
    rtPede         : R_TRIG;
    tonRepete      : TON;        (* tenta de novo a cada 3 s enquanto o programa não rodar *)
    tpIniciar      : TP;         (* pulso de 300 ms em CLP_Iniciar *)
    rtCiclo        : R_TRIG;
    nCiclosOK      : DINT;
    nPecasRobo     : DINT;
END_VAR

bRoboPronto   := (GVL_UR.Modo_Robo = 7) AND GVL_UR.Status_Seguranca.0;   (* executando e em modo Normal *)
bProgramaRoda := GVL_UR.Status_Robo.1;

(* CLP_Iniciar (input_bit_reg[0]): pulso quando o robô está pronto e o programa parado *)
bPedePartida := bMarcha AND bRoboPronto AND NOT bProgramaRoda;
rtPede(CLK := bPedePartida);
tonRepete(IN := bPedePartida AND NOT tonRepete.Q, PT := T#3S);
tpIniciar(IN := rtPede.Q OR tonRepete.Q, PT := T#300MS);
GVL_UR.input_bit_reg_0_31.0 := tpIniciar.Q;

(* CLP_Libera_Ciclo (input_bit_reg[1]): o robô só pega a próxima peça com este bit em 1 *)
GVL_UR.input_bit_reg_0_31.1 := bMarcha AND bRoboPronto;

(* Robo_Ciclo_OK (output_bit_reg[0]) é um pulso a cada ciclo; Contador_Pecas vem em output_int_reg[0] *)
rtCiclo(CLK := GVL_UR.output_bit_reg_0_31.0);
IF rtCiclo.Q THEN nCiclosOK := nCiclosOK + 1; END_IF
nPecasRobo := GVL_UR.output_int_reg_0;
END_PROGRAM


(* ---------------------------------------------------------------------
   3) Estruturas completas (para o CAMINHO 2). Crie dois DUTs e cole.
   --------------------------------------------------------------------- *)
${dut('ST_UR_Entrada', 'Assembly 100 (0x64): robô -> CLP, 480 bytes', T2O)}

${dut('ST_UR_Saida', 'Assembly 112 (0x70): CLP -> robô, 224 bytes', O2T)}

(* Uso com o EDS simples: mapeie o primeiro byte de entrada e o primeiro de saída
   em endereços fixos e copie os blocos a cada ciclo.

   VAR
       abEntrada AT %IB1000 : ARRAY[0..479] OF BYTE;   (* ajuste o endereço ao do seu projeto *)
       abSaida   AT %QB1000 : ARRAY[0..223] OF BYTE;
       stEntrada : ST_UR_Entrada;
       stSaida   : ST_UR_Saida;
   END_VAR
   SysMemCpy(ADR(stEntrada), ADR(abEntrada), SIZEOF(stEntrada));   (* biblioteca SysMem *)
   SysMemCpy(ADR(abSaida), ADR(stSaida), SIZEOF(stSaida));
*)
`;
fs.writeFileSync(path.join(DIR, 'UR5e_CODESYS.txt'), '﻿' + st.replace(/\n/g, '\r\n'), 'utf8');

// ------------------------------------------------------------------ Studio 5000 (UDT em L5X)
const TIPO_L5X = { USINT: 'SINT', BYTE: 'SINT', UINT: 'INT', UDINT: 'DINT', DWORD: 'DINT', DINT: 'DINT', REAL: 'REAL' };
function l5x(nome, titulo, lista) {
  let m = '';
  const membro = (n, tipo, desc) => `<Member Name="${n}" DataType="${tipo}" Dimension="0" Radix="${tipo === 'REAL' ? 'Float' : 'Decimal'}" Hidden="false" ExternalAccess="Read/Write">\n<Description>\n<![CDATA[${desc}]]>\n</Description>\n</Member>\n`;
  for (const f of lista) {
    if (f.t === 'PAD') { for (let k = 0; k < f.tam; k++) m += membro(`Reservado_${f.o + k}`, 'SINT', `byte ${f.o + k}`); continue; }
    const aviso = f.t === 'USINT' || f.t === 'BYTE' ? ' (SINT com sinal: 253 aparece como -3, 255 como -1)' : f.t === 'UINT' ? ' (INT com sinal)' : '';
    m += membro(f.n, TIPO_L5X[f.t], `byte ${f.o}: ${f.d}${f.u ? ' [' + f.u + ']' : ''}${f.t === 'USINT' && /Modo/.test(f.n) ? aviso : ''}`);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<RSLogix5000Content SchemaRevision="1.0" SoftwareRevision="30.00" TargetName="${nome}" TargetType="DataType" ContainsContext="true" ExportDate="${hoje.toUTCString()}" ExportOptions="References NoRawData L5KData DecoratedData Context Dependencies ForceProtectedEncoding AllProjDocTrans">
<Controller Use="Context" Name="UR5e_Sim">
<DataTypes Use="Context">
<DataType Use="Target" Name="${nome}" Family="NoFamily" Class="User">
<Description>
<![CDATA[${titulo}]]>
</Description>
<Members>
${m}</Members>
</DataType>
</DataTypes>
</Controller>
</RSLogix5000Content>
`;
}
fs.writeFileSync(path.join(DIR, 'UR_Entrada.L5X'), l5x('UR_Entrada', 'Simulador UR5e - Assembly 100: robo para CLP, 480 bytes. Use COP(UR:I.Data[0], UR_In, 1).', T2O).replace(/\n/g, '\r\n'), 'utf8');
fs.writeFileSync(path.join(DIR, 'UR_Saida.L5X'), l5x('UR_Saida', 'Simulador UR5e - Assembly 112: CLP para robo, 224 bytes. Use COP(UR_Out, UR:O.Data[0], 224).', O2T).replace(/\n/g, '\r\n'), 'utf8');

const kb = (f) => (fs.statSync(f).size / 1024).toFixed(1) + ' kB';
for (const f of [path.join(PUB, 'UR5e_sim.eds'), ...['UR5e_sim_nomes.eds', 'UR5e_CODESYS.txt', 'UR_Entrada.L5X', 'UR_Saida.L5X'].map(x => path.join(DIR, x))]) console.log('gerado', path.relative(path.join(__dirname, '..'), f), kb(f));
