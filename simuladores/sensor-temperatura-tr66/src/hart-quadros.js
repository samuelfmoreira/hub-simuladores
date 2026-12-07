// ============================================================================
//  hart-quadros.js — Os quadros (bytes) que trafegam no laço em cada comando HART
// ----------------------------------------------------------------------------
//  Camada física (Bell 202): a corrente do laço é modulada em ±0,5 mA.
//     1200 Hz = bit 1        2200 Hz = bit 0        1200 bit/s
//  Cada byte vai como um caractere serial de 11 bits:
//     1 start (0) + 8 dados (do bit 0 para o bit 7) + paridade ÍMPAR + 1 stop (1)
//
//  Quadro (HART revisão 5):
//
//   | preâmbulo | delimitador | endereço | comando | nº bytes | [status] | dados | checksum |
//   | FF FF ... |   1 byte    | 1 ou 5   | 1 byte  |  1 byte  | 2 bytes  |  ...  |  1 byte  |
//
//   delimitador  02 = pergunta, endereço curto     82 = pergunta, endereço longo
//                06 = resposta, endereço curto     86 = resposta, endereço longo
//   endereço     curto: bit 7 = mestre primário, bits 0-3 = endereço de polling
//                longo: fabricante (6 bits) + tipo de dispositivo + nº de identificação (3 bytes)
//   status       só na resposta: código de resposta + estado do dispositivo
//   checksum     OU-exclusivo (XOR) de todos os bytes, do delimitador ao último dado
//
//  O comunicador de mão é o mestre SECUNDÁRIO (bit 7 do endereço = 0); o
//  sistema de controle seria o primário (bit 7 = 1).
//
//  Comandos universais e de prática comum usam os números do padrão HART.
//  Os comandos específicos do fabricante (tipo de sensor, conexão, offset...)
//  têm números ILUSTRATIVOS aqui: os reais do TMT182 não são públicos nos
//  documentos consultados. O mesmo vale para o código do tipo de dispositivo.
// ============================================================================

const FABRICANTE = 0x11;          // 17 = Endress+Hauser na tabela de fabricantes HART
const TIPO_DISP = 0xC9;           // código do tipo de dispositivo — ilustrativo
const UNIDADE = { '°C': 32, '°F': 33, 'Ω': 37 };
const NOME_UNIDADE = { 32: '°C', 33: '°F', 37: 'Ω', 39: 'mA' };

const NOMES = {
  0: 'Ler identificador único', 3: 'Ler corrente e variáveis dinâmicas', 6: 'Gravar endereço de polling',
  13: 'Ler TAG, descritor e data', 15: 'Ler informações da saída', 18: 'Gravar TAG, descritor e data',
  34: 'Gravar amortecimento (filtro)', 35: 'Gravar valores da faixa', 40: 'Entrar/sair de corrente fixa',
  44: 'Gravar unidade da PV',
  130: 'Gravar tipo de sensor', 131: 'Gravar tipo de conexão', 132: 'Gravar compensação a 2 fios', 133: 'Gravar modo de falha',
  134: 'Gravar sentido da saída', 135: 'Gravar offset', 136: 'Código de liberação', 137: 'Reset de fábrica', 138: 'Zerar mínimo/máximo',
};
const ESPECIFICO = { tipo: 130, conexao: 131, comp2f: 132, falha: 133, saida: 134, offset: 135, codigo: 136, reset: 137, zerarMinMax: 138 };

// Códigos de resposta (1º byte de status). Alguns mudam de sentido conforme o comando.
function nomeCodigo(cod, cmd) {
  const base = { 0: 'Sucesso', 2: 'Seleção inválida', 3: 'Parâmetro muito grande', 4: 'Parâmetro muito pequeno', 7: 'Em modo de proteção contra escrita', 16: 'Acesso restrito', 64: 'Comando não implementado' };
  const faixa = { 9: 'Início da faixa muito alto', 10: 'Início da faixa muito baixo', 11: 'Fim da faixa muito alto', 12: 'Fim da faixa muito baixo', 14: 'Faixa (span) muito pequena' };
  if (cmd === 35 && faixa[cod]) return faixa[cod];
  if (cmd === 40 && cod === 11) return 'Em modo multidrop';
  return base[cod] || 'Erro ' + cod;
}
const BITS_ESTADO = [[0x80, 'defeito no dispositivo'], [0x40, 'configuração alterada'], [0x20, 'partida a frio'], [0x08, 'saída de corrente fixa'], [0x04, 'saída de corrente saturada'], [0x01, 'PV fora dos limites']];

// ---- utilitários de codificação ---------------------------------------------
const f32 = (v) => { const b = Buffer.alloc(4); b.writeFloatBE(v); return [...b]; };
const hex = (a) => a.map((x) => x.toString(16).toUpperCase().padStart(2, '0')).join(' ');
const num = (v, d = 2) => Number(v).toFixed(d).replace('.', ',');
// ASCII compactado: 4 caracteres de 6 bits em 3 bytes (por isso o TAG só aceita maiúsculas)
function compactar(txt, n) {
  const c = [...String(txt).toUpperCase().padEnd(n, ' ').slice(0, n)].map((ch) => ch.charCodeAt(0) & 0x3f), o = [];
  for (let i = 0; i < n; i += 4) o.push((c[i] << 2) | (c[i + 1] >> 4), ((c[i + 1] & 0xf) << 4) | (c[i + 2] >> 2), ((c[i + 2] & 3) << 6) | c[i + 3]);
  return o;
}

function montarQuadro({ resposta, longo, pre, endereco, cmd, dados, status }) {
  const corpo = [(resposta ? 0x06 : 0x02) | (longo ? 0x80 : 0), ...endereco, cmd, dados.length + (status ? 2 : 0), ...(status || []), ...dados];
  const chk = corpo.reduce((a, b) => a ^ b, 0);
  const seg = [['pre', pre], ['del', 1], ['end', endereco.length], ['cmd', 1], ['bc', 1]];
  if (status) seg.push(['st', 2]);
  if (dados.length) seg.push(['dat', dados.length]);
  seg.push(['chk', 1]);
  return { bytes: [...new Array(pre).fill(0xff), ...corpo, chk], seg };
}

class LinkHart {
  constructor(tx) {
    this.tx = tx;
    this.log = [];
    this.seq = 0;
    this.identificado = false;        // já fez o comando 0? (antes disso só dá para usar endereço curto)
    this.idDisp = () => { const n = parseInt(this.tx.serie.replace(/\D/g, ''), 10) & 0xffffff; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  }

  desligar() { this.identificado = false; }

  estadoDispositivo() {
    const s = this.tx.s, tx = this.tx;
    return (s.falha ? 0x80 : 0) | (tx.cfgAlterada ? 0x40 : 0) | (tx.partidaFria ? 0x20 : 0) | (s.fixa ? 0x08 : 0) | (s.saturada ? 0x04 : 0) | (s.foraSensor ? 0x01 : 0);
  }

  // --------------------------------------------------------------------------
  //  Executa uma operação do comunicador e registra a pergunta e a resposta.
  //    op = { tipo: 'cmd', cmd: 0|3|13|15 }
  //       | { tipo: 'escrever', param, valor }
  //       | { tipo: 'comando', nome, arg }
  // --------------------------------------------------------------------------
  executar(op) {
    const tx = this.tx, p = tx.p;
    let cmd, dadosReq = [], decReq = [];
    const un = UNIDADE[tx.unidadeTexto()] || 32;
    const curto = !this.identificado || op.cmd === 0;

    // ---------- monta a PERGUNTA ----------
    if (op.tipo === 'cmd') { cmd = op.cmd; decReq.push('Sem dados: é só um pedido de leitura'); }
    else if (op.tipo === 'escrever') {
      const v = op.valor, n = Number(String(v).replace(',', '.'));
      switch (op.param) {
        case 'inicio': case 'fim': {
          cmd = 35; const fim = op.param === 'fim' ? n : p.fim, ini = op.param === 'inicio' ? n : p.inicio;
          dadosReq = [un, ...f32(fim), ...f32(ini)];
          decReq.push(`Unidade: ${un} = ${NOME_UNIDADE[un]}`, `Fim da faixa (20 mA): ${num(fim)} → ${hex(f32(fim))}`, `Início da faixa (4 mA): ${num(ini)} → ${hex(f32(ini))}`); break;
        }
        case 'filtro': cmd = 34; dadosReq = f32(n); decReq.push(`Amortecimento: ${num(n)} s → ${hex(f32(n))}`); break;
        case 'unidade': { cmd = 44; const c = v === 'F' ? 33 : 32; dadosReq = [c]; decReq.push(`Unidade: ${c} = ${NOME_UNIDADE[c]}`); break; }
        case 'endereco': cmd = 6; dadosReq = [n & 0xff]; decReq.push(`Novo endereço de polling: ${n}`); break;
        case 'tag': case 'descritor': {
          cmd = 18; const tag = op.param === 'tag' ? v : p.tag, des = op.param === 'descritor' ? v : p.descritor, d = new Date();
          dadosReq = [...compactar(tag, 8), ...compactar(des, 16), d.getDate(), d.getMonth() + 1, d.getFullYear() - 1900];
          decReq.push(`TAG "${String(tag).toUpperCase().slice(0, 8)}" em 6 bytes (ASCII compactado, 6 bits por letra)`, `Descritor "${String(des).toUpperCase().slice(0, 16)}" em 12 bytes`, 'Data: dia, mês, ano − 1900'); break;
        }
        case 'tipo': cmd = 130; dadosReq = [Math.max(0, Object.keys(require('./tmt182').TIPOS).indexOf(v))]; decReq.push(`Tipo de sensor: código ${dadosReq[0]} (${v})`); break;
        case 'conexao': cmd = 131; dadosReq = [n & 0xff]; decReq.push(`Conexão: ${n} fios`); break;
        case 'comp2f': cmd = 132; dadosReq = f32(n); decReq.push(`Compensação: ${num(n)} Ω → ${hex(f32(n))}`); break;
        case 'falha': cmd = 133; dadosReq = [v === 'baixo' ? 1 : 0]; decReq.push(`Modo de falha: ${dadosReq[0]} = ${v === 'baixo' ? '≤ 3,6 mA' : '≥ 21,0 mA'}`); break;
        case 'saida': cmd = 134; dadosReq = [v === '20-4' ? 1 : 0]; decReq.push(`Saída: ${dadosReq[0]} = ${v === '20-4' ? '20…4 mA' : '4…20 mA'}`); break;
        case 'offset': cmd = 135; dadosReq = f32(n); decReq.push(`Offset: ${num(n)} → ${hex(f32(n))}`); break;
        default: cmd = 64;
      }
    } else {
      const n = Number(String(op.arg).replace(',', '.'));
      switch (op.nome) {
        case 'simular': { cmd = 40; const mA = op.arg === 'fim' || op.arg === null || op.arg === false ? 0 : n; dadosReq = f32(mA); decReq.push(mA === 0 ? 'Corrente 0,00 mA = sair do modo de corrente fixa' : `Corrente fixa pedida: ${num(mA)} mA → ${hex(f32(mA))}`); break; }
        case 'codigo': cmd = 136; dadosReq = [(n >> 8) & 255, n & 255]; decReq.push(`Código informado: ${n}`); break;
        case 'reset': cmd = 137; dadosReq = [(n >> 8) & 255, n & 255]; decReq.push(`Código informado: ${n}`); break;
        case 'zerarMinMax': cmd = 138; decReq.push('Sem dados'); break;
        default: cmd = 64;
      }
    }
    if (cmd >= 128) decReq.push('Comando específico do fabricante (número ilustrativo)');

    const endReq = curto ? [p.endereco & 0x0f] : [FABRICANTE & 0x3f, TIPO_DISP, ...this.idDisp()];     // bit 7 = 0: mestre secundário
    if (curto) decReq.unshift(`Endereço curto: polling ${p.endereco}, mestre secundário`);
    // 1º contato usa 20 preâmbulos (ainda não se sabe quantos o dispositivo exige); depois, 5
    const req = montarQuadro({ resposta: false, longo: !curto, pre: cmd === 0 ? 20 : 5, endereco: endReq, cmd, dados: dadosReq });
    const reg = { n: ++this.seq, cmd, nome: NOMES[cmd] || 'Comando ' + cmd, req: req.bytes, segReq: req.seg, decReq, resp: null, segResp: null, decResp: [], codigo: null, erro: null };

    // ---------- o dispositivo responde? ----------
    if (!tx.s.hart) {
      reg.erro = !tx.s.ligado ? 'Sem resposta: transmissor desligado' : tx.s.partida ? 'Sem resposta: transmissor inicializando' : 'Sem resposta: o laço precisa de pelo menos 250 Ω para o sinal HART aparecer';
      reg.decResp = ['Nenhum byte de volta. O mestre espera e desiste (tempo esgotado).'];
      this._guardar(reg);
      return { ok: false, erro: reg.erro };
    }

    // ---------- executa no transmissor e monta a RESPOSTA ----------
    let r = { ok: true }, dadosResp = [], dec = reg.decResp;
    if (op.tipo === 'escrever') r = tx.escrever(op.param, op.valor);
    else if (op.tipo === 'comando') r = tx.comando(op.nome, op.arg);
    const cod = r.ok ? 0 : (r.cod || 2);
    const s = tx.s, unR = UNIDADE[tx.unidadeTexto()] || 32;

    if (cod === 0) switch (cmd) {
      case 0: {
        dadosResp = [254, FABRICANTE, TIPO_DISP, 5, 5, 1, 1, 0x08, 0, ...this.idDisp()];
        dec.push('254: marcador de formato estendido', `Fabricante: ${FABRICANTE} (0x11) = Endress+Hauser`, `Tipo de dispositivo: 0x${TIPO_DISP.toString(16).toUpperCase()} (ilustrativo)`, 'Preâmbulos que o dispositivo exige: 5', 'Revisão dos comandos universais: 5', `Nº de identificação: ${hex(this.idDisp())}`, 'Daqui em diante o mestre usa o endereço longo (único no mundo)');
        this.identificado = true; break;
      }
      case 3: {
        dadosResp = [...f32(s.mA)]; dec.push(`Corrente do laço: ${hex(f32(s.mA))} = ${num(s.mA, 3)} mA`);
        if (s.pv != null) { dadosResp.push(unR, ...f32(s.pv)); dec.push(`Unidade da PV: ${unR} = ${NOME_UNIDADE[unR]}`, `PV: ${hex(f32(s.pv))} = ${num(s.pv)} ${NOME_UNIDADE[unR]} (ponto flutuante IEEE 754)`); }
        else { dadosResp.push(unR, 0x7f, 0xa0, 0, 0); dec.push('PV: 7F A0 00 00 = "não é um número" (sensor em falha)'); }
        break;
      }
      case 13: { const d = new Date(); dadosResp = [...compactar(p.tag, 8), ...compactar(p.descritor, 16), d.getDate(), d.getMonth() + 1, d.getFullYear() - 1900]; dec.push(`TAG: "${p.tag}" (6 bytes compactados)`, `Descritor: "${p.descritor}" (12 bytes)`, 'Data (3 bytes)'); break; }
      case 15: {
        dadosResp = [p.falha === 'baixo' ? 1 : 0, 0, unR, ...f32(p.fim), ...f32(p.inicio), ...f32(p.filtro), tx.bloqueado ? 1 : 0, FABRICANTE];
        dec.push(`Alarme: ${p.falha === 'baixo' ? '1 = baixo' : '0 = alto'}`, 'Função de transferência: 0 = linear', `Unidade: ${unR} = ${NOME_UNIDADE[unR]}`, `Fim da faixa: ${num(p.fim)}`, `Início da faixa: ${num(p.inicio)}`, `Amortecimento: ${num(p.filtro)} s`, `Proteção contra escrita: ${tx.bloqueado ? '1 = ativa' : '0 = não'}`);
        break;
      }
      case 40: dadosResp = f32(tx.sim.ativa ? tx.sim.mA : 0); dec.push(tx.sim.ativa ? `Corrente fixa aceita: ${num(tx.sim.mA)} mA` : 'Saída de volta ao normal (segue a PV)'); break;
      default: dadosResp = dadosReq.slice(); if (dadosResp.length) dec.push('O dispositivo devolve o valor que gravou (eco de confirmação)');
    }
    else dec.push('Comando recusado: a resposta vem sem dados');

    const est = this.estadoDispositivo();
    tx.partidaFria = false;                       // esse aviso só aparece na 1ª resposta depois de energizar
    const nomesEst = BITS_ESTADO.filter(([b]) => est & b).map(([, t]) => t);
    dec.unshift(`Código de resposta: ${cod} = ${nomeCodigo(cod, cmd)}`, `Estado do dispositivo: 0x${est.toString(16).toUpperCase().padStart(2, '0')}${nomesEst.length ? ' = ' + nomesEst.join(', ') : ' = sem avisos'}`);
    const resp = montarQuadro({ resposta: true, longo: !curto, pre: 5, endereco: endReq, cmd, dados: dadosResp, status: [cod, est] });
    reg.resp = resp.bytes; reg.segResp = resp.seg; reg.codigo = cod;
    if (!r.ok) reg.erro = r.erro;
    this._guardar(reg);
    return r;
  }

  _guardar(reg) { this.log.push(reg); if (this.log.length > 10) this.log.shift(); }
}

module.exports = { LinkHart, montarQuadro, compactar, NOMES };
