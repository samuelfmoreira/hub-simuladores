/**
 * =====================================================================
 *  TESTE SEM CODESYS: este programa faz o papel do CLP
 * =====================================================================
 *  - Servidor Modbus TCP (a célula 3D conecta nele, como conectaria no CLP)
 *  - Scanner EtherNet/IP do CV-X480 (assemblies 101/100, como o CLP faria)
 *  - Roda a lógica de referência (clp-logica.js), a mesma do GUIA.md
 *
 *  Uso:  node clp_teste.js [ip_do_cvx] [porta_modbus] [opções]
 *        node clp_teste.js                       CV-X em 127.0.0.1, Modbus na 502
 *        node clp_teste.js 192.168.100.25 502
 *  Opções:
 *    --sem-correcao   não manda X/Y/ângulo ao robô (para ver as peças tortas)
 *    --udp=2223       porta UDP local do scanner (padrão 2223)
 *
 *  Na célula: modo "CLP real", IP 127.0.0.1, porta igual à daqui, Conectar.
 *  No CV-X480: programa 048 CELULA_ROBO, modo Run.
 * =====================================================================
 */
"use strict";

const net = require("net");
const dgram = require("dgram");
const { ServidorModbus } = require("./modbus");
const { LogicaCLP } = require("./clp-logica");
const { BITS_MAQUINA, BITS_CLP, REGS_CLP } = require("./comum");

const args = process.argv.slice(2);
const pos = args.filter((a) => !a.startsWith("--"));
const IP_CVX = pos[0] || "127.0.0.1";
const PORTA_MODBUS = Number(pos[1]) || 502;
const SEM_CORRECAO = args.includes("--sem-correcao");
const PORTA_UDP = Number((args.find((a) => a.startsWith("--udp=")) || "").slice(6)) || 2223;
const BASE_COILS = 0, BASE_BITS = 0, BASE_INPUT = 10;       // iguais ao padrão da célula
const TAM = 496, RPI_MS = 10, CICLO_MS = 20;

// ---------------------------------------------------------------------
// Scanner EtherNet/IP mínimo (classe 1, ponto a ponto)
// ---------------------------------------------------------------------
class ScannerEIP {
  constructor(ip) {
    this.ip = ip; this.saida = Buffer.alloc(TAM); this.entrada = null; this.online = false;
    this.sessao = 0; this.seq = 0; this.encSeq = 0; this.ultima = 0;
  }
  _encap(cmd, dados) {
    const h = Buffer.alloc(24);
    h.writeUInt16LE(cmd, 0); h.writeUInt16LE(dados.length, 2); h.writeUInt32LE(this.sessao, 4);
    return Buffer.concat([h, dados]);
  }
  static cpf(itens) {
    const p = [Buffer.alloc(2)]; p[0].writeUInt16LE(itens.length, 0);
    for (const [tipo, dados] of itens) { const h = Buffer.alloc(4); h.writeUInt16LE(tipo, 0); h.writeUInt16LE(dados.length, 2); p.push(h, dados); }
    return Buffer.concat(p);
  }
  static lerCpf(buf, ini) {
    const itens = []; const n = buf.readUInt16LE(ini); let o = ini + 2;
    for (let i = 0; i < n; i++) { const tipo = buf.readUInt16LE(o), len = buf.readUInt16LE(o + 2); itens.push({ tipo, dados: buf.subarray(o + 4, o + 4 + len) }); o += 4 + len; }
    return itens;
  }
  async abrir() {
    const tcp = net.connect({ port: 44818, host: this.ip });
    this.tcp = tcp;
    await new Promise((res, rej) => { tcp.once("connect", res); tcp.once("error", rej); });
    let ac = Buffer.alloc(0), pend = null;
    tcp.on("data", (d) => {
      ac = Buffer.concat([ac, d]);
      while (ac.length >= 24 && ac.length >= 24 + ac.readUInt16LE(2)) {
        const t = 24 + ac.readUInt16LE(2), pac = ac.subarray(0, t); ac = ac.subarray(t);
        if (pend) { const p = pend; pend = null; p(pac); }
      }
    });
    tcp.on("close", () => { this.online = false; });
    tcp.on("error", () => { this.online = false; });
    const pedir = (pac) => new Promise((res) => { pend = res; tcp.write(pac); });
    const rs = await pedir(this._encap(0x65, Buffer.from([1, 0, 0, 0])));
    this.sessao = rs.readUInt32LE(4);
    this.udp = dgram.createSocket({ type: "udp4", reuseAddr: true });
    await new Promise((r) => this.udp.bind(PORTA_UDP, r));
    const caminho = Buffer.from([0x20, 0x04, 0x24, 0x01, 0x2c, 0x65, 0x2c, 0x64]);
    const fo = Buffer.alloc(36);
    fo[0] = 0x0a; fo[1] = 0x0e;
    fo.writeUInt32LE(0x5000 + ((Math.random() * 0xfff) | 0), 6);
    fo.writeUInt16LE((Math.random() * 0xffff) >>> 0, 10);
    fo.writeUInt16LE(0x0186, 12);
    fo.writeUInt32LE((Math.random() * 0xffffffff) >>> 0, 14);
    fo[18] = 2;
    fo.writeUInt32LE(RPI_MS * 1000, 22); fo.writeUInt16LE(0x4800 | (TAM + 6), 26);
    fo.writeUInt32LE(RPI_MS * 1000, 28); fo.writeUInt16LE(0x4800 | (TAM + 2), 32);
    fo[34] = 0x01; fo[35] = caminho.length / 2;
    const mr = Buffer.concat([Buffer.from([0x54, 0x02, 0x20, 0x06, 0x24, 0x01]), fo, caminho]);
    const sock = Buffer.alloc(16); sock.writeUInt16BE(2, 0); sock.writeUInt16BE(PORTA_UDP, 2);
    const r = await pedir(this._encap(0x6f, Buffer.concat([Buffer.alloc(6), ScannerEIP.cpf([[0, Buffer.alloc(0)], [0xb2, mr], [0x8001, sock]])])));
    const itens = ScannerEIP.lerCpf(r.subarray(24), 6);
    const resp = itens.find((i) => i.tipo === 0xb2).dados;
    if (resp[2] !== 0) throw new Error(`Forward_Open recusado (status 0x${resp[2].toString(16)})`);
    const o2t = resp.readUInt32LE(4);
    const so = itens.find((i) => i.tipo === 0x8000);
    const portaO2T = so ? so.dados.readUInt16BE(2) : 2222;
    this.udp.on("message", (m) => {
      const d = ScannerEIP.lerCpf(m, 0).find((i) => i.tipo === 0xb1);
      if (d) { this.entrada = Buffer.from(d.dados.subarray(2)); this.ultima = Date.now(); this.online = true; }
    });
    this.timer = setInterval(() => {
      const end = Buffer.alloc(8); end.writeUInt32LE(o2t, 0); end.writeUInt32LE(++this.encSeq, 4);
      const cab = Buffer.alloc(6); cab.writeUInt16LE(++this.seq & 0xffff, 0); cab.writeUInt32LE(1, 2);     // RUN
      this.udp.send(ScannerEIP.cpf([[0x8002, end], [0xb1, Buffer.concat([cab, this.saida])]]), portaO2T, this.ip);
      if (Date.now() - this.ultima > 1500) this.online = false;
    }, RPI_MS);
  }
  /** Sinais do assembly 100 com os nomes usados na lógica */
  sinais() {
    const e = this.entrada;
    if (!e || !this.online) return { RUN: false, READY1: false, ACK1: false, ResultReady: false, OK: false, X: 0, Y: 0, ANG: 0, temPosicao: false };
    return {
      ResultReady: (e[0] & 0x08) !== 0, READY1: (e[1] & 0x01) !== 0, ACK1: (e[2] & 0x01) !== 0,
      BUSY: (e[3] & 0x01) !== 0, ERRO: (e[3] & 0x02) !== 0, RUN: (e[3] & 0x08) !== 0,
      OK: (e[4] & 0x02) !== 0 && (e[4] & 0x01) === 0,
      X: e.readInt32LE(48) / 1000, Y: e.readInt32LE(52) / 1000, ANG: e.readInt32LE(56) / 1000,
      temPosicao: !SEM_CORRECAO,
    };
  }
  escrever(VO) {
    this.saida[1] = VO.TRG1 ? this.saida[1] | 0x01 : this.saida[1] & ~0x01;
    this.saida[0] = VO.ResultAck ? this.saida[0] | 0x08 : this.saida[0] & ~0x08;
  }
}

// ---------------------------------------------------------------------
async function main() {
  const mb = new ServidorModbus(256);
  try { await mb.ouvir(PORTA_MODBUS); } catch (e) {
    console.error(`Não abriu a porta ${PORTA_MODBUS} do Modbus (${e.code || e.message}). Há outro CLP (CODESYS) rodando neste PC? Use outra porta: node clp_teste.js ${IP_CVX} 5502`);
    process.exit(1);
  }
  console.log(`CLP de teste: servidor Modbus TCP na porta ${PORTA_MODBUS} (ID qualquer).`);
  console.log(`Na célula 3D: modo "CLP real", IP 127.0.0.1, porta ${PORTA_MODBUS}, Conectar. Depois aperte LIGA.`);

  const cvx = new ScannerEIP(IP_CVX);
  try { await cvx.abrir(); console.log(`EtherNet/IP: conexão de I/O aberta com o CV-X480 em ${IP_CVX} (RPI ${RPI_MS} ms).`); }
  catch (e) { console.error(`EtherNet/IP: não conectou ao CV-X480 em ${IP_CVX} (${e.message}). Abra o CV-X480 e rode de novo.`); process.exit(1); }
  if (SEM_CORRECAO) console.log("Opção --sem-correcao: o robô NÃO recebe X/Y/ângulo da câmera.");

  const clp = new LogicaCLP();
  let msg = "", passoAnt = -1;
  setInterval(() => {
    const E = {};
    BITS_MAQUINA.forEach((b, i) => { E[b.nome] = mb.coils[BASE_COILS + i]; });
    const V = cvx.sinais();
    const { S, RS, VO } = clp.ciclo(CICLO_MS, E, V);
    BITS_CLP.forEach((b, i) => { mb.entradas[BASE_BITS + i] = !!S[b.nome]; });
    REGS_CLP.forEach((r, i) => { mb.input[BASE_INPUT + i] = RS[r.nome] & 0xffff; });
    cvx.escrever(VO);
    if (clp.passoLinha !== passoAnt) {
      if (clp.passoLinha === 40 || (passoAnt === 33 && clp.passoLinha === 10)) {
        console.log(clp.visOk
          ? `Inspeção OK   X ${clp.visX.toFixed(1)} px  Y ${clp.visY.toFixed(1)} px  ângulo ${clp.visAng.toFixed(2)}°  ->  robô: X ${((clp.visX - 320) * 0.25).toFixed(1)} mm  Y ${((clp.visY - 240) * 0.25).toFixed(1)} mm`
          : "Inspeção NG   peça segue para o refugo");
      }
      passoAnt = clp.passoLinha;
    }
    if (clp.mensagem !== msg && /FALHA|SEM RESPOSTA|EMERG|Porta/.test(clp.mensagem)) console.log(clp.mensagem);
    msg = clp.mensagem;
  }, CICLO_MS);

  let ligada = false;
  setInterval(() => { const tem = mb.clientes.size > 0; if (tem !== ligada) { ligada = tem; console.log(tem ? "Modbus: a célula conectou." : "Modbus: a célula desconectou."); } }, 500);
}

main();
