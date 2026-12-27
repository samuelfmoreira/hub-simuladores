'use strict';
// Planta piloto de controle PID — CLP VIRTUAL DE DEMONSTRAÇÃO.
// Faz o papel do CLP do aluno, pelos mesmos caminhos da rede:
//   - servidor Modbus TCP (porta 502 num endereço de loopback só dele; se o sistema recusar, 127.0.0.1 numa porta alternativa): o simulador
//     grava as medições nos Holding Registers e lê as saídas nos Input Registers, exatamente como faz com um CLP de verdade;
//   - scanner EtherNet/IP: abre a conexão de I/O com o inversor CFW500 (palavra de controle e referência de velocidade).
// O programa é o do arquivo docs/PRG_PID.st, com a cascata de nível ligada: PIC-01 pelo inversor, LIC-01 → FIC-01 pela válvula e TIC-01 pelo aquecedor.
const { criarServidor } = require('./modbus');
const { ScannerEIP } = require('./eip/scanner');
const lim = (v, a, b) => Math.max(a, Math.min(b, v));

/** o mesmo FB_PID_SIMPLES do PRG_PID.st */
function fbPid() {
  let i = 0, d = 0, pvAnt = 0, mv = 0;
  return (o) => { const pvp = 100 * (o.PV - o.LO) / (o.HI - o.LO), spp = 100 * (o.SP - o.LO) / (o.HI - o.LO), e = o.DIRETA ? pvp - spp : spp - pvp, p = o.KC * e;
    if (!o.AUTO) { mv = lim(o.MAN, 0, 100); i = mv - p; d = 0; }
    else { if (o.TD > 0) { const u = (o.DIRETA ? 1 : -1) * o.KC * o.TD * (pvp - pvAnt) / o.DT; d += (u - d) * o.DT / (o.TD / 8 + o.DT); } else d = 0;
      const u = p + i + d; if (o.TI > 0 && !((u >= 100 && e > 0) || (u <= 0 && e < 0))) i += o.KC * e * o.DT / o.TI; mv = lim(p + i + d, 0, 100); }
    pvAnt = pvp; return mv; };
}

function criarClpDemo({ log = () => {}, tempo = () => 1, drive = () => null, hostEip = () => null }) {
  let srv = null, end = null, scn = null, eip = 'desligado', tmr = null, tentar = 0;
  const op = { bomba: true, autoFIC: true, autoPIC: true, autoLIC: true, autoTIC: true, spVazao: 10, spPressao: 1.2, spNivel: 40, spTemp: 40, manValvula: 58, manBomba: 85, manAquec: 0 };
  let FIC = fbPid(), PIC = fbPid(), LIC = fbPid(), TIC = fbPid(); const v = { vazao: 0, pressao: 0, nivel: 0, temp: 0, fic: 0, pic: 0, lic: 0, tic: 0, spVazao: 10 };
  function ciclo() {                                                  // tarefa cíclica de 100 ms (o tempo acelerado do simulador entra no DT)
    if (!srv) return; const hr = srv.hr, ir = srv.ir, DT = 0.1 * tempo();
    // com o tempo do simulador acelerado, a tarefa de 100 ms vale DT maior: as malhas rápidas são amansadas para não oscilar (um CLP de verdade não acompanha o tempo acelerado)
    const lento = (KC, TI) => (DT > TI / 3 ? { KC: KC * 0.45, TI: 3 * DT } : { KC, TI });
    v.vazao = hr[0] / 100; v.pressao = hr[1] / 1000; v.nivel = hr[2] / 10; v.temp = hr[4] / 100; const termico = hr[10] !== 0;
    v.lic = LIC({ PV: v.nivel, SP: op.spNivel, LO: 0, HI: 80, KC: 6, TI: 120, TD: 0, DT, AUTO: op.autoLIC, MAN: 100 * op.spVazao / 25 }); v.spVazao = op.autoLIC ? v.lic * 25 / 100 : op.spVazao;
    v.fic = FIC({ PV: v.vazao, SP: v.spVazao, LO: 0, HI: 25, ...lento(0.6, 1.5), TD: 0, DT, AUTO: op.autoFIC, MAN: op.manValvula }); ir[0] = Math.round(v.fic * 100);
    v.pic = PIC({ PV: v.pressao, SP: op.spPressao, LO: 0, HI: 4, ...lento(0.8, 0.6), TD: 0, DT, AUTO: op.autoPIC, MAN: op.manBomba });
    v.tic = TIC({ PV: v.temp, SP: op.spTemp, LO: 0, HI: 100, KC: 4.3, TI: 32, TD: 0, DT, AUTO: op.autoTIC && !termico, MAN: op.manAquec }); ir[1] = Math.round(v.tic * 100);
    const ctl = op.bomba ? 0x17 : 0x16, ref = Math.round(v.pic * 0.6 * 8192 / 60);
    if (scn && scn.conn) { scn.saidas[0] = ctl; scn.saidas[1] = ref; }
    else if (eip === 'direto') { const d = drive(); if (d) { d.escrever(684, ctl, 'net'); d.escrever(685, ref, 'net'); } }
    if (eip === 'caiu' && Date.now() > tentar) ligarScanner();
  }
  async function ligarScanner() {
    const host = hostEip(); if (!host) { eip = 'direto'; return; }                   // sem o adapter EtherNet/IP (teste): entrega as palavras direto ao inversor
    tentar = Date.now() + 3000; eip = 'conectando'; const s = new ScannerEIP({ host, portaIOLocal: 2223 }); scn = s;
    s.on('erro', () => {}); s.on('timeout', () => { if (scn === s) cair('sem resposta do inversor'); }); s.on('desconectado', () => { if (scn === s && eip === 'conectado') cair('conexão encerrada'); });
    try { await s.conectar(); await s.forwardOpen({ rpi: 20, palavrasSaida: 2, palavrasEntrada: 2 }); if (scn !== s) { s.fechar().catch(() => {}); return; } eip = 'conectado'; log(`CLP virtual: conexão EtherNet/IP aberta com o inversor em ${host} (RPI 20 ms).`); }
    catch (e) { if (scn === s) cair(e.message); }
  }
  function cair(m) { const s = scn; scn = null; if (s) { try { s.pararIO(); s.sock.destroy(); } catch (e) { /* segue */ } } if (eip !== 'caiu') log('CLP virtual: EtherNet/IP com o inversor falhou (' + m + '). Tentando de novo.'); eip = 'caiu'; tentar = Date.now() + 3000; }
  async function ligar() {
    if (srv) return end;
    FIC = fbPid(); PIC = fbPid(); LIC = fbPid(); TIC = fbPid();
    for (const [host, porta] of [['127.0.0.90', 502], ['127.0.0.1', 15020], ['127.0.0.1', 0]]) {
      const s = criarServidor({ holding: 20, input: 4 });
      try { const a = await s.escutar(porta, host); srv = s; end = { host, porta: a.port }; break; } catch (e) { try { await s.fechar(); } catch (e2) { /* segue */ } }
    }
    if (!srv) throw new Error('não consegui abrir o servidor Modbus do CLP virtual');
    log(`CLP virtual de demonstração ligado: Modbus TCP em ${end.host}:${end.porta}${end.porta !== 502 ? ' (a 502 não estava livre neste computador)' : ''}.`);
    tmr = setInterval(ciclo, 100); ligarScanner(); return end;
  }
  async function desligar() {
    if (!srv) return; clearInterval(tmr); tmr = null; const s = srv, c = scn; srv = null; scn = null; end = null; eip = 'desligado';
    if (c) { try { c.saidas[0] = 0x16; await c.fechar(); } catch (e) { /* segue */ } } try { await s.fechar(); } catch (e) { /* segue */ }
    log('CLP virtual de demonstração desligado.');
  }
  function operar(c) { for (const k of ['bomba', 'autoFIC', 'autoPIC', 'autoLIC', 'autoTIC']) if (typeof c[k] === 'boolean') op[k] = c[k];
    for (const [k, a, b] of [['spVazao', 0, 25], ['spPressao', 0, 4], ['spNivel', 0, 80], ['spTemp', 0, 90], ['manValvula', 0, 100], ['manBomba', 0, 100], ['manAquec', 0, 100]]) if (c[k] != null && Number.isFinite(Number(c[k]))) op[k] = lim(Number(c[k]), a, b); return { ok: true }; }
  const r2 = (x) => Math.round(x * 100) / 100;
  const situacao = () => ({ ligado: !!srv, end, eip, op: { ...op }, v: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, r2(x)])) });
  return { ligar, desligar, operar, situacao, ligado: () => !!srv };
}
module.exports = { criarClpDemo };
