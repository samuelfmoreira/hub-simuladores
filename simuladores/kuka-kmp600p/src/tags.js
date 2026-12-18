'use strict';
// Endereçamento único, sem vetores: cada sinal é UMA variável com nome próprio e UM endereço.
// A mesma tabela alimenta o cliente Modbus, o CLP de demonstração, a tela, a GVL_SIM do CODESYS e o guia.
//   dir 'sim' = o simulador escreve, o CLP lê      dir 'clp' = o CLP escreve, o simulador lê
//   mb: tabela Modbus e endereço (base 0) no CODESYS "Modbus TCP Slave Device"
//   tipo: tipo da variável na GVL_SIM (BOOL, INT, UINT). Não há REAL na troca: o que tem casa decimal vai como INT × escala.
//   grupo: para o guia e para a tela (painel, estações, porta, AMR/Fleet, sinalização)
// No sistema real quem faz este papel é o ECS do KUKA.AMR Fleet: cliente (mestre) Modbus, com o CLP como servidor
// (manual do Fleet 2.16, 5.14.6.1), lendo e escrevendo registradores combinados num "documento de sinais" como este.

const TAGS = [
  // ---------------- simulador -> CLP: bits (coils -> %IX)
  { nome: 'S1_Liga',           dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 0 },  grupo: 'Painel',   desc: 'Botoeira S1 liga o sistema (NA): 1 enquanto pressionada' },
  { nome: 'S2_Desliga_NF',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 1 },  grupo: 'Painel',   desc: 'Botoeira S2 desliga (NF): 1 em repouso, 0 pressionada' },
  { nome: 'S3_Reset',          dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 2 },  grupo: 'Painel',   desc: 'Botoeira S3 reset de falhas (NA)' },
  { nome: 'S0_Emerg_NF',       dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 3 },  grupo: 'Painel',   desc: 'Emergência geral S0 (NF): 1 destravada, 0 acionada' },
  { nome: 'B1_Chama_Linha',    dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 4 },  grupo: 'Linha',    desc: 'Botoeira de chamada do AMR no posto da linha (NA)' },
  { nome: 'B2_Chama_Injetora', dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 5 },  grupo: 'Injetora', desc: 'Botoeira de chamada do AMR na injetora (NA)' },
  { nome: 'B3_Chama_Celula',   dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 6 },  grupo: 'Célula',   desc: 'Botoeira de chamada do AMR na célula (NA)' },
  { nome: 'LM_RackPresente',   dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 7 },  grupo: 'Linha',    desc: 'Sensor: rack de kits apoiado na vaga da linha' },
  { nome: 'LM_NivelBaixo',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 8 },  grupo: 'Linha',    desc: 'Rack da linha com menos de 15 % de kits' },
  { nome: 'INJ_RackPresente',  dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 9 },  grupo: 'Injetora', desc: 'Sensor: contentor apoiado na vaga da injetora' },
  { nome: 'INJ_RackCheio',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 10 }, grupo: 'Injetora', desc: 'Sensor de nível alto do contentor (95 % ou mais)' },
  { nome: 'CEL_RackPresente',  dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 11 }, grupo: 'Célula',   desc: 'Sensor: carro-bandeja apoiado na vaga da célula' },
  { nome: 'CEL_RackVazio',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 12 }, grupo: 'Célula',   desc: 'Bandeja sem peças (o robô da célula não tem o que pegar)' },
  { nome: 'CEL_RoboEmCasa',    dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 13 }, grupo: 'Célula',   desc: 'Robô da célula parado na posição de casa (fora do caminho do AMR)' },
  { nome: 'CEL_Cortina_OK',    dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 14 }, grupo: 'Célula',   desc: 'Cortina de luz da entrada (NF): 1 livre ou em muting, 0 interrompida' },
  { nome: 'PT_FC_Aberta',      dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 15 }, grupo: 'Porta',    desc: 'Fim de curso: porta totalmente aberta' },
  { nome: 'PT_FC_Fechada',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 16 }, grupo: 'Porta',    desc: 'Fim de curso: porta totalmente fechada' },
  { nome: 'PT_Fotocelula_OK',  dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 17 }, grupo: 'Porta',    desc: 'Fotocélula do vão (NF): 1 vão livre, 0 algo embaixo da porta' },
  { nome: 'AMR_PedeLinha',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 18 }, grupo: 'Fleet',    desc: 'Fleet: o AMR quer entrar na vaga da linha (fica em 1 até ele sair)' },
  { nome: 'AMR_PedeInjetora',  dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 19 }, grupo: 'Fleet',    desc: 'Fleet: o AMR quer entrar na vaga da injetora (fica em 1 até ele sair)' },
  { nome: 'AMR_PedeCelula',    dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 20 }, grupo: 'Fleet',    desc: 'Fleet: o AMR quer entrar na célula (fica em 1 até ele sair)' },
  { nome: 'AMR_PedePorta',     dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 21 }, grupo: 'Fleet',    desc: 'Fleet: o AMR quer atravessar a porta (fica em 1 até ele passar)' },
  { nome: 'AMR_Disponivel',    dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 22 }, grupo: 'Fleet',    desc: 'AMR em automático, localizado, sem erro e com bateria para aceitar missão' },
  { nome: 'AMR_Falha',         dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 23 }, grupo: 'Fleet',    desc: 'AMR em estado anormal (status 7 do Fleet): emergência, para-choque, erro' },
  { nome: 'AMR_ComCarga',      dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 24 }, grupo: 'Fleet',    desc: 'AMR com rack levantado (liftStatus = 1)' },
  { nome: 'Missao_Ativa',      dir: 'sim', tipo: 'BOOL', mb: { t: 'coil', a: 25 }, grupo: 'Fleet',    desc: 'Há um job em execução ou na fila do Fleet' },
  // ---------------- simulador -> CLP: palavras (holding registers -> %IW)
  { nome: 'HB_Fleet',          dir: 'sim', tipo: 'UINT', mb: { t: 'holding', a: 0 }, grupo: 'Fleet', desc: 'Heartbeat do Fleet: +1 por segundo' },
  { nome: 'AMR_Status',        dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 1 }, grupo: 'Fleet', desc: 'Status do robô no Fleet: 2 offline, 3 livre, 4 executando, 5 carregando, 7 anormal' },
  { nome: 'AMR_Bateria',       dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 2, escala: 100 }, un: '%', grupo: 'Fleet', desc: 'Nível da bateria, % × 100 (8650 = 86,50 %)' },
  { nome: 'AMR_No',            dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 3 }, grupo: 'Fleet', desc: 'Número do último nó (código QR) lido pelo AMR' },
  { nome: 'AMR_Velocidade',    dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 4 }, un: 'mm/s', grupo: 'Fleet', desc: 'Velocidade do AMR em mm/s (negativa de ré)' },
  { nome: 'Missao_Status',     dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 5 }, grupo: 'Fleet', desc: 'Status do job: 0 nenhum, 10 criado, 20 executando, 25 esperando, 30 completo, 31 cancelado, 50 aviso' },
  { nome: 'Missao_Etapa',      dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 6 }, grupo: 'Fleet', desc: 'Última etapa: 1 MOVE_BEGIN, 2 ARRIVED, 3 UP_CONTAINER, 4 DOWN_CONTAINER, 5 WAITFEEDBACK, 6 COMPLETED, 7 CANCELED' },
  { nome: 'LM_Nivel',          dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 7, escala: 100 }, un: '%', grupo: 'Linha',    desc: 'Kits no rack da linha, % × 100' },
  { nome: 'INJ_Nivel',         dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 8, escala: 100 }, un: '%', grupo: 'Injetora', desc: 'Enchimento do contentor da injetora, % × 100' },
  { nome: 'CEL_Nivel',         dir: 'sim', tipo: 'INT',  mb: { t: 'holding', a: 9, escala: 100 }, un: '%', grupo: 'Célula',   desc: 'Peças na bandeja da célula, % × 100' },
  // ---------------- CLP -> simulador: bits (discrete inputs <- %QX)
  { nome: 'Chama_Linha',       dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 0 },  grupo: 'Fleet',    desc: 'Evento de dispositivo: borda de subida dispara o workflow W01 (abastecer a linha)' },
  { nome: 'Chama_Injetora',    dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 1 },  grupo: 'Fleet',    desc: 'Borda de subida dispara o workflow W02 (retirar o produto da injetora)' },
  { nome: 'Chama_Celula',      dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 2 },  grupo: 'Fleet',    desc: 'Borda de subida dispara o workflow W03 (abastecer a célula)' },
  { nome: 'Frota_Pausa',       dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 3 },  grupo: 'Fleet',    desc: '1 = o Fleet pausa o AMR onde estiver (ex.: emergência geral); 0 = segue' },
  { nome: 'Libera_Linha',      dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 4 },  grupo: 'Linha',    desc: 'Resposta ao AMR_PedeLinha: vaga pronta para a troca do rack' },
  { nome: 'Libera_Injetora',   dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 5 },  grupo: 'Injetora', desc: 'Resposta ao AMR_PedeInjetora: esteira parada, pode trocar o contentor' },
  { nome: 'Libera_Celula',     dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 6 },  grupo: 'Célula',   desc: 'Resposta ao AMR_PedeCelula: robô em casa e muting ativo, pode entrar' },
  { nome: 'Libera_Porta',      dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 7 },  grupo: 'Porta',    desc: 'Resposta ao AMR_PedePorta: porta totalmente aberta, pode passar' },
  { nome: 'PT_Abre',           dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 8 },  grupo: 'Porta',    desc: 'Contator: motor da porta no sentido abrir' },
  { nome: 'PT_Fecha',          dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 9 },  grupo: 'Porta',    desc: 'Contator: motor da porta no sentido fechar' },
  { nome: 'PT_Sinal',          dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 10 }, grupo: 'Porta',    desc: 'Sinalizador luminoso da porta (porta em movimento ou AMR passando)' },
  { nome: 'LM_EsteiraLiga',    dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 11 }, grupo: 'Linha',    desc: 'Liga a esteira da linha de montagem' },
  { nome: 'LM_Trava',          dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 12 }, grupo: 'Linha',    desc: 'Trava pneumática do rack na vaga da linha: 1 = travado' },
  { nome: 'INJ_Habilita',      dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 13 }, grupo: 'Injetora', desc: 'Habilita o ciclo da injetora e a esteira de saída' },
  { nome: 'CEL_RoboHabilita',  dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 14 }, grupo: 'Célula',   desc: 'Habilita o ciclo do robô da célula' },
  { nome: 'CEL_Muting',        dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 15 }, grupo: 'Célula',   desc: 'Muting da cortina de luz (lâmpada branca acesa) para o AMR entrar' },
  { nome: 'H1_Verde',          dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 16 }, grupo: 'Painel',   desc: 'Torre de sinalização: verde, sistema em operação' },
  { nome: 'H2_Amarela',        dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 17 }, grupo: 'Painel',   desc: 'Torre de sinalização: amarela, aviso (falta de material, AMR a caminho)' },
  { nome: 'H3_Vermelha',       dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 18 }, grupo: 'Painel',   desc: 'Torre de sinalização: vermelha, falha' },
  { nome: 'H4_Sirene',         dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 19 }, grupo: 'Painel',   desc: 'Sirene do painel' },
  { nome: 'L1_Chamada_Linha',    dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 20 }, grupo: 'Linha',    desc: 'Lâmpada azul da botoeira de chamada da linha (chamada aceita)' },
  { nome: 'L2_Chamada_Injetora', dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 21 }, grupo: 'Injetora', desc: 'Lâmpada azul da botoeira de chamada da injetora' },
  { nome: 'L3_Chamada_Celula',   dir: 'clp', tipo: 'BOOL', mb: { t: 'discrete', a: 22 }, grupo: 'Célula',   desc: 'Lâmpada azul da botoeira de chamada da célula' },
  // ---------------- CLP -> simulador: palavras (input registers <- %QW)
  { nome: 'HB_CLP',            dir: 'clp', tipo: 'UINT', mb: { t: 'input', a: 0 }, grupo: 'Fleet', desc: 'Heartbeat do CLP: +1 a cada 0,5 s' },
];

const PREFIXO = { coil: '0', discrete: '1', input: '3', holding: '4' };
const FC = { coil: { escreve: 15, le: 1 }, discrete: { le: 2 }, holding: { escreve: 16, le: 3 }, input: { le: 4 } };
const porNome = Object.fromEntries(TAGS.map((t) => [t.nome, t]));
const doSim = TAGS.filter((t) => t.dir === 'sim');
const doClp = TAGS.filter((t) => t.dir === 'clp');
const conta = (t) => TAGS.filter((x) => x.mb.t === t).length;

// Configuração do "Modbus TCP Slave Device" no CODESYS. O CODESYS põe as áreas em sequência na imagem de E/S:
//   entradas (%I): primeiro os holding registers (%IW0..), depois os coils, a partir do byte 2 × nHolding;
//   saídas   (%Q): primeiro os input registers (%QW0..), depois os discrete inputs, a partir do byte 2 × nInput.
const SLAVE = { porta: 502, unitId: 1, holding: conta('holding'), input: conta('input'), coils: conta('coil'), discrete: conta('discrete') };
function codesys(t) {
  const a = t.mb.a;
  if (t.mb.t === 'coil') { const b0 = 2 * SLAVE.holding; return `%IX${b0 + Math.floor(a / 8)}.${a % 8}`; }
  if (t.mb.t === 'discrete') { const b0 = 2 * SLAVE.input; return `%QX${b0 + Math.floor(a / 8)}.${a % 8}`; }
  if (t.mb.t === 'holding') return `%IW${a}`;
  return `%QW${a}`;
}
const classico = (t) => `${PREFIXO[t.mb.t]}${String(t.mb.a + 1).padStart(4, '0')}`;
const nomeTabela = { coil: 'coil', discrete: 'discrete input', holding: 'holding register', input: 'input register' };

function tabelaDocs() {
  return TAGS.map((t) => ({
    nome: t.nome, dir: t.dir, sentido: t.dir === 'sim' ? 'simulador → CLP' : 'CLP → simulador', tipo: t.tipo, grupo: t.grupo,
    tabela: nomeTabela[t.mb.t], fc: `FC${t.dir === 'sim' ? FC[t.mb.t].escreve : FC[t.mb.t].le}`, endereco: t.mb.a,
    classico: classico(t), codesys: codesys(t), escala: t.mb.escala || 1, un: t.un || '', desc: t.desc,
  }));
}

module.exports = { TAGS, porNome, doSim, doClp, codesys, classico, tabelaDocs, FC, SLAVE };
