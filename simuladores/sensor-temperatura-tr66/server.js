// ============================================================================
//  Simulador Omnigrad S TR66 + Forno de carga H-101  —  servidor
// ----------------------------------------------------------------------------
//  Como rodar:   node server.js            (abre em http://localhost:3410)
//  Opções:       node server.js --http 3410 --clp 192.168.100.10:502
//
//  Sem dependências: usa só módulos que já vêm com o Node (http, net, fs).
//
//  [HUB] Ajustes para o HUB de Simuladores (marcados com [HUB] no código):
//    - porta padrão da tela 3410 (a 3070 já é de outro simulador do HUB); o HUB informa a porta em SIM_HTTP_PORT;
//    - a configuração do usuário fica em data/config.json (o "Restaurar original" do HUB apaga a pasta data/);
//    - IP pré-definido do CLP: 192.168.100.10 (o CODESYS na rede virtual do HUB);
//    - CLP virtual do Ajuste rápido em 127.0.0.200, porta 502 (reserva: 127.0.0.1:5502).
//
//  Papéis:
//    - este programa é CLIENTE Modbus TCP (mestre): ele conecta no CLP;
//    - o CLP (CODESYS, MasterTool...) é o SERVIDOR Modbus TCP (escravo).
//
//  Fontes de comando (quem manda na bomba, no queimador e na válvula):
//    'manual' -> os botões da própria tela (sem CLP)
//    'clp'    -> o CLP real, via Modbus TCP          (treinamento)
//    'demo'   -> o CLP virtual embutido, via Modbus  (ajuste rápido / demonstração)
// ============================================================================

const http = require('http');
const fs = require('fs');
const path = require('path');

const { TR66, PESCOCOS, POCOS, CONEXOES, MATERIAIS, CONFIG_PADRAO } = require('./src/tr66');
const { SENSORES } = require('./src/pt100');
const { TIPOS } = require('./src/tmt182');
const { LinkHart } = require('./src/hart-quadros');
const { Processo, PARAMS } = require('./src/processo');
const { ClienteModbus } = require('./src/modbus');
const { ClpVirtual } = require('./src/clp-virtual');
const { MAPA_ENTRADAS_CLP, MAPA_SAIDAS_CLP, montarRegistros, lerComandos } = require('./src/mapa-modbus');

const VERSAO = '1.3.1.2';   // [HUB] 1.3.1 + ajustes do HUB
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---- Argumentos de linha de comando ----------------------------------------
const args = process.argv.slice(2);
const arg = (nome, padrao) => { const i = args.indexOf(nome); return i >= 0 && args[i + 1] ? args[i + 1] : padrao; };
const PORTA_HTTP = parseInt(arg('--http', process.env.SIM_HTTP_PORT || '3410'), 10);

// ---- Configuração gravada em disco (config.json) ---------------------------
// [HUB] fica em data/ (pasta preservada ao atualizar e apagada pelo "Restaurar original"); um config.json antigo é levado para lá
const DIR_DADOS = path.join(__dirname, 'data');
const ARQ_CONFIG = path.join(DIR_DADOS, 'config.json');
try { const antigo = path.join(__dirname, 'config.json'); if (fs.existsSync(antigo) && !fs.existsSync(ARQ_CONFIG)) { fs.mkdirSync(DIR_DADOS, { recursive: true }); fs.renameSync(antigo, ARQ_CONFIG); } } catch (e) { /* segue com o padrão */ }
const config = {
  instrumento: { ...CONFIG_PADRAO },
  transmissor: {},     // parâmetros do TMT182 (vazio = como veio do pedido)
  laco: { ub: 24, r: 250 },
  modbus: {
    host: '192.168.100.10', porta: 502, unidade: 1,   // [HUB] IP do CODESYS na rede virtual do HUB
    baseEscrita: 0,      // 1º holding register que o simulador ESCREVE (FC 16)
    baseLeitura: 0,      // 1º registro que o simulador LÊ
    fcLeitura: 4,        // 4 = input registers (CODESYS %QW) | 3 = holding registers
    periodoMs: 200,
  },
};
try {
  const salvo = JSON.parse(fs.readFileSync(ARQ_CONFIG, 'utf8'));
  Object.assign(config.instrumento, salvo.instrumento || {});
  Object.assign(config.transmissor, salvo.transmissor || {});
  Object.assign(config.laco, salvo.laco || {});
  for (const k of ['lrv', 'urv', 'modoFalha']) delete config.instrumento[k];   // sobras da versão 1.0
  Object.assign(config.modbus, salvo.modbus || {});
} catch (e) { /* primeira execução: usa o padrão */ }
const clpArg = arg('--clp', null);
if (clpArg) { const [h, p] = clpArg.split(':'); config.modbus.host = h; if (p) config.modbus.porta = parseInt(p, 10); }
const MODBUS_DEMO = { host: '127.0.0.200', porta: 502,   /* [HUB] o Ajuste rápido atualiza host e porta com o endereço em que o CLP virtual abriu */ unidade: 1, baseEscrita: 0, baseLeitura: 0, fcLeitura: 4, periodoMs: 200 };
const salvarConfig = () => { try { if (typeof tx !== 'undefined') { config.transmissor = { ...tx.p }; config.laco = { ...tr66.laco }; } fs.mkdirSync(DIR_DADOS, { recursive: true }); fs.writeFileSync(ARQ_CONFIG, JSON.stringify(config, null, 2)); } catch (e) { /* pasta só leitura */ } };

// ---- Objetos da simulação ---------------------------------------------------
const proc = new Processo();
const tr66 = new TR66(config.instrumento, proc.campo.tAmb, config.transmissor, config.laco);
const tx = tr66.tx;                    // transmissor de cabeçote TMT182
const linkHart = new LinkHart(tx);     // registra os quadros HART de cada comando
const comunicador = { ligado: false }; // o comunicador de mão está com as garras no laço?
const clpVirtual = new ClpVirtual();
const mb = new ClienteModbus();
mb._opc = require('./src/modbus-opcional').criarEnderecosOpcionais((m) => { m = m.replace(/^\[HUB\] /, ''); rede.aviso = rede.aviso ? rede.aviso + ' ' + m : m; console.log('  ' + m); });   // [HUB] endereços opcionais

const sim = {
  tempo: 0,            // s de processo simulados
  acel: 1,             // aceleração do tempo (1, 2, 5 ou 10)
  fonte: 'manual',     // 'manual' | 'clp' | 'demo'
  manual: { bomba: false, queimador: false, reset: false, valvula: 0 },
};
clpVirtual.acel = () => sim.acel;

const rede = {
  desejada: false,     // o usuário pediu para ficar conectado
  ok: 0, erros: 0, errosSeguidos: 0, ultimoErro: '', ultimoCiclo: 0, cicloMs: 0,
  regsEscritos: [], regsLidos: [0, 0, 0, 0], batimento: 0,
  alvo: { host: '', porta: 0 },
};

// Histórico para o gráfico (1 ponto por segundo de processo, 15 min)
const historico = [];
let proxPonto = 0;

// ============================================================================
//  LAÇO DE SIMULAÇÃO — 10 vezes por segundo
// ============================================================================
const DT_SUB = 0.04;                 // passo interno (s). Pequeno para o tempo morto ficar exato.
let ultimoTick = Date.now();

function tick() {
  const agora = Date.now();
  const dtReal = clamp((agora - ultimoTick) / 1000, 0, 0.5);
  ultimoTick = agora;
  let resto = dtReal * sim.acel;

  // Quem comanda?
  if (sim.fonte === 'manual') {
    Object.assign(proc.cmd, sim.manual, { sirene: false, sp: 0 });
  } else if (!mb.conectado || rede.errosSeguidos >= 3) {
    // Falha segura: sem comunicação com o CLP, todos os comandos vão a zero.
    Object.assign(proc.cmd, { bomba: false, queimador: false, reset: false, sirene: false, valvula: 0, sp: 0 });
  }

  proc.diametro = tr66.cfg.tuboD / 1000;
  while (resto > 1e-9) {
    const dt = Math.min(DT_SUB, resto);
    proc.passo(dt);
    tr66.passo(dt, { tFluido: proc.tNoSensor, vel: proc.velocidade, tAmb: proc.campo.tAmb });
    sim.tempo += dt;
    resto -= dt;
    if (sim.tempo >= proxPonto) {
      proxPonto = Math.floor(sim.tempo) + 1;
      historico.push({
        t: Math.round(sim.tempo),
        real: +proc.tNoSensor.toFixed(2),
        med: tr66.s.tMedida == null ? null : +tr66.s.tMedida.toFixed(2),
        sp: proc.cmd.sp > 0 ? proc.cmd.sp : null,
        valv: +proc.valvPos.toFixed(1),
      });
      if (historico.length > 900) historico.shift();
    }
  }
}
setInterval(tick, 100);

// ============================================================================
//  CICLO MODBUS — auto-agendado com setTimeout (um ciclo nunca atropela o outro)
//    1) FC 16: escreve as medições nos holding registers do CLP
//    2) FC 04 (ou 03): lê os comandos do CLP
// ============================================================================
async function cicloModbus() {
  // No modo demonstração o mapa é fixo; no CLP real vale o que foi configurado na tela.
  const cfg = sim.fonte === 'demo' ? MODBUS_DEMO : config.modbus;
  const t0 = Date.now();
  if (sim.fonte !== 'manual' && rede.desejada) {
    try {
      if (!mb.conectado) { rede.aviso = ''; await mb.conectar(rede.alvo.host, rede.alvo.porta, cfg.unidade); }
      rede.batimento = (rede.batimento + 1) & 0xffff;
      const regs = montarRegistros(proc.estado(), tr66.s, rede.batimento);
      await mb.escreverRegistros(cfg.baseEscrita, regs);
      const lidos = await mb.lerRegistros(cfg.fcLeitura, cfg.baseLeitura, MAPA_SAIDAS_CLP.length);
      rede.regsEscritos = regs;
      rede.regsLidos = lidos;
      Object.assign(proc.cmd, lerComandos(lidos));
      rede.ok++; rede.errosSeguidos = 0; rede.ultimoErro = '';
      rede.cicloMs = Date.now() - t0;
      rede.ultimoCiclo = Date.now();
    } catch (e) {
      rede.erros++; rede.errosSeguidos++; rede.ultimoErro = e.message;
      if (!mb.conectado) await new Promise((r) => setTimeout(r, 1500));   // espera antes de tentar reconectar
    }
  }
  setTimeout(cicloModbus, clamp(cfg.periodoMs, 50, 2000));
}
cicloModbus();

function conectarClp(host, porta) {
  mb.desconectar();
  rede.alvo = { host, porta };
  rede.ok = 0; rede.erros = 0; rede.errosSeguidos = 0; rede.ultimoErro = '';
  rede.desejada = true;
}
function desconectarClp() {
  rede.desejada = false;
  mb.desconectar();
  rede.regsLidos = [0, 0, 0, 0];
}

// ============================================================================
//  AÇÕES vindas da tela (POST /api/acao)
// ============================================================================
async function executar(a) {
  switch (a.tipo) {
    // ---- fonte de comando -------------------------------------------------
    case 'fonte': {
      if (a.valor === 'demo') return executar({ tipo: 'ajusteRapido' });
      if (!['manual', 'clp'].includes(a.valor)) throw new Error('fonte inválida');
      desconectarClp();
      if (clpVirtual.ativo) clpVirtual.parar();
      sim.fonte = a.valor;
      sim.manual = { bomba: false, queimador: false, reset: false, valvula: 0 };
      Object.assign(proc.cmd, { bomba: false, queimador: false, reset: false, sirene: false, valvula: 0, sp: 0 });
      break;
    }
    // ---- Ajuste rápido: sobe o CLP virtual, conecta e parte o forno -------
    case 'ajusteRapido': {
      desconectarClp();
      if (clpVirtual.ativo) clpVirtual.parar();
      sim.fonte = 'demo';
      // deixa tudo na condição de projeto e sem falhas, para a demonstração sair limpa
      proc.campoNominal();
      for (const k of ['ruptura', 'curto', 'borne', 'deriva', 'inserto', 'loop']) tr66.falhas[k] = false;
      // transmissor coerente com o inserto e com a escala do CLP virtual (0...400 °C)
      tx.bloqueado = false; tx.sim.ativa = false;
      Object.assign(tx.p, { tipo: 'Pt100', conexao: SENSORES[tr66.cfg.sensor].fios, unidade: 'C', inicio: 0, fim: 400, comp2f: 0, falha: 'alto', saida: '4-20', filtro: 0, offset: 0, endereco: 0 });
      Object.assign(tr66.laco, { ub: 24, r: 250 });
      clpVirtual.lrv = 0; clpVirtual.urv = 400;
      salvarConfig();
      // [HUB] Modbus sempre na 502, cada servidor no seu endereço: o CLP virtual abre em 127.0.0.200:502 (só neste PC).
      // Se o sistema recusar, volta para 127.0.0.1:5502, como no original.
      try { await clpVirtual.iniciar(502, '127.0.0.200'); MODBUS_DEMO.host = '127.0.0.200'; MODBUS_DEMO.porta = 502; }
      catch (e) {
        console.log(`  [CLP virtual] 127.0.0.200:502 indisponível (${e.code || e.message}); usando 127.0.0.1:5502`);
        try { clpVirtual.mb.parar(); } catch (_) { /* não abriu */ }
        await clpVirtual.iniciar(5502, '127.0.0.1'); MODBUS_DEMO.host = '127.0.0.1'; MODBUS_DEMO.porta = 5502;
      }
      clpVirtual.ligar = true; clpVirtual.auto = true;
      conectarClp(MODBUS_DEMO.host, MODBUS_DEMO.porta);
      break;
    }
    case 'conectar': {
      if (sim.fonte !== 'clp') throw new Error('Selecione "CLP real" primeiro');
      const m = config.modbus;
      if (a.host) m.host = String(a.host).trim();
      for (const k of ['porta', 'unidade', 'baseEscrita', 'baseLeitura', 'fcLeitura', 'periodoMs']) {
        if (a[k] !== undefined && Number.isFinite(+a[k])) m[k] = Math.round(+a[k]);
      }
      if (![3, 4].includes(m.fcLeitura)) m.fcLeitura = 4;
      salvarConfig();
      conectarClp(m.host, m.porta);
      break;
    }
    case 'desconectar': desconectarClp(); break;

    // ---- comando manual (só vale com fonte = manual) ----------------------
    case 'manual': {
      for (const k of ['bomba', 'queimador', 'reset']) if (a[k] !== undefined) sim.manual[k] = !!a[k];
      if (a.valvula !== undefined) sim.manual.valvula = clamp(+a.valvula || 0, 0, 100);
      break;
    }
    // ---- IHM do CLP virtual ------------------------------------------------
    case 'clpVirtual': {
      if (a.ligar !== undefined) clpVirtual.ligar = !!a.ligar;
      if (a.sp !== undefined) clpVirtual.sp = clamp(+a.sp || 0, 0, 400);
      if (a.auto !== undefined) clpVirtual.auto = !!a.auto;
      if (a.manual !== undefined) clpVirtual.manual = clamp(+a.manual || 0, 0, 100);
      if (a.kc !== undefined) clpVirtual.kc = clamp(+a.kc || 0, 0, 20);
      if (a.ti !== undefined) clpVirtual.ti = clamp(+a.ti || 1, 1, 3600);
      if (a.lrv !== undefined && Number.isFinite(+a.lrv)) clpVirtual.lrv = +a.lrv;
      if (a.urv !== undefined && Number.isFinite(+a.urv)) clpVirtual.urv = +a.urv;
      if (a.reset) clpVirtual.pedirReset();
      break;
    }
    // ---- painel de campo (distúrbios) --------------------------------------
    case 'campo': {
      const c = proc.campo;
      if (a.vazaoDem !== undefined) c.vazaoDem = clamp(+a.vazaoDem, 0, PARAMS.vazaoMax);
      if (a.tEntrada !== undefined) c.tEntrada = clamp(+a.tEntrada, 20, 250);
      if (a.pGas !== undefined) c.pGas = clamp(+a.pGas, 0, 4);
      if (a.tAmb !== undefined) c.tAmb = clamp(+a.tAmb, -20, 50);
      if (a.apagarChama) c.apagarChama = true;
      break;
    }
    case 'acel': sim.acel = [1, 2, 5, 10].includes(+a.valor) ? +a.valor : 1; break;

    // ---- configuração do TR66 ---------------------------------------------
    case 'instrumento': {
      const c = tr66.cfg;
      if (a.pescoco && PESCOCOS[a.pescoco]) c.pescoco = a.pescoco;
      if (a.material && MATERIAIS[a.material]) c.material = a.material;
      if (a.poco && POCOS[a.poco]) c.poco = String(a.poco);
      if (a.conexao && CONEXOES[a.conexao]) c.conexao = a.conexao;
      if (a.sensor && SENSORES[a.sensor]) c.sensor = String(a.sensor);
      if (a.U !== undefined) c.U = clamp(Math.round(+a.U) || 160, 50, 500);
      if (a.tuboD !== undefined) c.tuboD = clamp(Math.round(+a.tuboD) || 150, 80, 300);
      if (a.bocalH !== undefined) c.bocalH = clamp(Math.round(+a.bocalH) || 60, 20, 200);
      if (a.tag) c.tag = String(a.tag).slice(0, 12);
      Object.assign(config.instrumento, c);
      salvarConfig();
      break;
    }
    // ---- comunicador HART: fala com o transmissor TMT182 -------------------
    case 'hart': {
      // Ligar/desligar as garras do comunicador. Ao ligar ele se apresenta como um
      // mestre de verdade: comando 0 (quem é você?), 13 (TAG) e 15 (faixa e saída).
      if (a.op === 'ligar') {
        comunicador.ligado = !!a.on; linkHart.desligar();
        if (comunicador.ligado && linkHart.executar({ tipo: 'cmd', cmd: 0 }).ok !== false) { linkHart.executar({ tipo: 'cmd', cmd: 13 }); linkHart.executar({ tipo: 'cmd', cmd: 15 }); }
        break;
      }
      // Sem laço energizado ou sem os 250 Ω mínimos o instrumento não responde:
      // o quadro da pergunta sai, mas não volta nada (dá para ver no osciloscópio).
      const r = linkHart.executar(a.op === 'escrever' ? { tipo: 'escrever', param: a.param, valor: a.valor } : { tipo: 'comando', nome: a.nome, arg: a.arg });
      if (!r.ok) throw new Error(r.erro);
      salvarConfig();
      return r;
    }
    // ---- laço de corrente: fonte e carga ------------------------------------
    case 'laco': {
      if (a.ub !== undefined && Number.isFinite(+a.ub)) tr66.laco.ub = clamp(+a.ub, 0, 35);
      if (a.r !== undefined && Number.isFinite(+a.r)) tr66.laco.r = clamp(Math.round(+a.r), 0, 2000);
      salvarConfig();
      break;
    }
    case 'falha': {
      const f = tr66.falhas;
      for (const k of ['ruptura', 'curto', 'borne', 'deriva', 'inserto', 'loop']) if (a[k] !== undefined) f[k] = !!a[k];
      if (a.borneOhm !== undefined) f.borneOhm = clamp(+a.borneOhm || 0, 0, 20);
      if (a.derivaC !== undefined) f.derivaC = clamp(+a.derivaC || 0, -20, 20);
      break;
    }
    case 'reiniciar': {
      proc.campoNominal();
      proc.reiniciar();
      tr66.reiniciar(proc.campo.tEntrada, proc.campo.tAmb);
      for (const k of ['ruptura', 'curto', 'borne', 'deriva', 'inserto', 'loop']) tr66.falhas[k] = false;
      historico.length = 0; sim.tempo = 0; proxPonto = 0;
      break;
    }
    default: throw new Error('ação desconhecida: ' + a.tipo);
  }
}

// ============================================================================
//  ESTADO enviado para a tela (5 vezes por segundo, por Server-Sent Events)
// ============================================================================
function estado() {
  return {
    versao: VERSAO,
    tempo: sim.tempo, acel: sim.acel, fonte: sim.fonte, manual: sim.manual,
    proc: proc.estado(),
    tr: tr66.s,
    cfg: tr66.cfg, geo: tr66.geometria(), codigo: tr66.codigoPedido(), falhas: tr66.falhas,
    tx: { p: tx.p, s: tx.s, ...tx.info() }, laco: tr66.laco,
    hart: { ligado: comunicador.ligado, log: linkHart.log },
    rede: {
      conectado: mb.conectado, desejada: rede.desejada, alvo: rede.alvo,
      ok: rede.ok, erros: rede.erros, ultimoErro: rede.ultimoErro, aviso: rede.aviso || '', cicloMs: rede.cicloMs,
      regsEscritos: rede.regsEscritos, regsLidos: rede.regsLidos,
      cfg: sim.fonte === 'demo' ? MODBUS_DEMO : config.modbus,
    },
    clp: clpVirtual.estado(),
    ponto: historico[historico.length - 1] || null,
  };
}

// ============================================================================
//  SERVIDOR HTTP
// ============================================================================
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.json': 'application/json' };
const PUBLICO = path.join(__dirname, 'public');
const clientesSSE = new Set();

const servidor = http.createServer((req, res) => {
  const url = req.url.split('?')[0];

  if (url === '/api/eventos') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(estado())}\n\n`);
    clientesSSE.add(res);
    req.on('close', () => clientesSSE.delete(res));
    return;
  }
  if (url === '/api/catalogo') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify({
      pescocos: PESCOCOS, pocos: POCOS, conexoes: CONEXOES, materiais: MATERIAIS, sensores: SENSORES, tiposTx: TIPOS,
      processo: PARAMS, mapaEntradas: MAPA_ENTRADAS_CLP, mapaSaidas: MAPA_SAIDAS_CLP,
    }));
  }
  if (url === '/api/historico') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify(historico));
  }
  if (url === '/api/estado') {
    res.writeHead(200, { 'Content-Type': MIME['.json'] });
    return res.end(JSON.stringify(estado()));
  }
  if (url === '/api/acao' && req.method === 'POST') {
    let corpo = '';
    req.on('data', (d) => { corpo += d; if (corpo.length > 1e5) req.destroy(); });
    req.on('end', async () => {
      try {
        const r = await executar(JSON.parse(corpo || '{}'));
        res.writeHead(200, { 'Content-Type': MIME['.json'] });
        res.end(JSON.stringify({ ok: true, ...(r || {}) }));
      } catch (e) {
        res.writeHead(400, { 'Content-Type': MIME['.json'] });
        res.end(JSON.stringify({ ok: false, erro: e.message }));
      }
    });
    return;
  }

  // arquivos estáticos da pasta public/
  const rel = url === '/' ? 'index.html' : decodeURIComponent(url).replace(/^\/+/, '');
  const arq = path.join(PUBLICO, rel);
  if (!arq.startsWith(PUBLICO)) { res.writeHead(403); return res.end(); }
  fs.readFile(arq, (erro, dados) => {
    if (erro) { res.writeHead(404); return res.end('Não encontrado'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(arq)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(dados);
  });
});

setInterval(() => {
  if (!clientesSSE.size) return;
  const msg = `data: ${JSON.stringify(estado())}\n\n`;
  for (const c of clientesSSE) c.write(msg);
}, 200);

// Comunicador ligado: como os de verdade, ele fica perguntando a corrente e a PV
// (comando 3) uma vez por segundo para manter a tela atualizada.
setInterval(() => {
  if (!comunicador.ligado) return;
  if (!clientesSSE.size) { comunicador.ligado = false; return; }     // ninguém com a tela aberta
  if (!linkHart.identificado) { if (linkHart.executar({ tipo: 'cmd', cmd: 0 }).ok === false) return; }
  linkHart.executar({ tipo: 'cmd', cmd: 3 });
}, 1000);

servidor.listen(PORTA_HTTP, () => {
  console.log('');
  console.log(`  Sensor de temperatura PT100 TR66 (Omnigrad S) + Forno H-101   v${VERSAO}${process.env.HUB === '1' ? '   (iniciado pelo HUB)' : ''}`);
  console.log(`  Tela:  http://localhost:${PORTA_HTTP}`);
  console.log(`  Papel: cliente Modbus TCP (conecta no CLP em ${config.modbus.host}:${config.modbus.porta})`);
  console.log('  Ctrl+C para encerrar.');
  console.log('');
});

module.exports = { executar, estado };   // usado pelos testes
