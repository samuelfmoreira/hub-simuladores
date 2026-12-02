/**
 * =====================================================================
 *  MODELO DO SISTEMA DE VISÃO KEYENCE CV-X480 (conforme o EDS e o manual)
 * =====================================================================
 *
 *  ASSEMBLY 100 — ENTRADA DO CLP (T->O, o simulador produz)
 *  -------------------------------------------------------------------
 *   Byte 0   bit0 Command complete   bit1 Command error   bit2 Command ready
 *            bit3 Result ready       bit4 Result OR
 *   Byte 1   bit0..3 READY1..READY4
 *   Byte 2   bit0..3 ACK1..ACK4
 *   Byte 3   bit0 BUSY  bit1 ERROR  bit3 RUN
 *   Byte 4..11   Área de bits ("Tool Judge Value 0..63", manual 6-142)
 *   Byte 12..13  Error code (UINT)
 *   Byte 16..19  Total count (UDINT)
 *   Byte 20..23  Command result (UDINT)
 *   Byte 48..    Result Data 1, 2, ... (área de bytes, manual 6-142)
 *
 *  ASSEMBLY 101 — SAÍDA DO CLP (O->T, o simulador consome)
 *  -------------------------------------------------------------------
 *   Byte 0   bit0 Command request  bit3 Result ack  bit4 Error reset request
 *   Byte 1   bit0..3 TRG1..TRG4
 *   Byte 16..19 Command Number,  Byte 20..23 Parâmetro do comando
 *
 *  TIPOS DE PROGRAMA
 *   etiqueta / furos  programas 041 e 042 das aulas anteriores (mesmo mapa
 *                     de dados de sempre — o CLP das aulas continua valendo)
 *   geral             Program Setting (Generic): ferramentas de verdade
 *                     montadas na tela, processando a imagem (worker)
 *
 *  MODOS (manual 1-18)
 *   Execução (Run):  RUN = 1, aceita TRG1 do CLP e atualiza a saída.
 *   Configuração (Setup): RUN = 0, READY1 = 0, TRG1 do CLP é ignorado;
 *                    o botão Exec captura e mede só na tela.
 *
 *  SEQUÊNCIA DE UMA INSPEÇÃO (TRG1)
 *   TRG1 sobe  -> ACK1 = 1, READY1 = 0, BUSY = 1, Result ready = 0
 *   fim        -> dados e bits atualizados, Total count + 1,
 *                 BUSY = 0, READY1 = 1, Result ready = 1
 *   TRG1 desce -> ACK1 = 0;  Result ack sobe -> Result ready = 0
 * =====================================================================
 */

"use strict";

const path = require("path");
const { EventEmitter } = require("events");
const { Worker } = require("worker_threads");
const { TIPOS: TIPOS_ANTIGOS, TAMANHO_ASSEMBLY } = require("./programas");
const GERAL = require("./geral");
const CAT = require("./public/visao/vcat.js");
const VIMG = require("./public/visao/vimg.js");

const TIPOS = { ...TIPOS_ANTIGOS, geral: GERAL.TIPO_GERAL };
const TEMPO_CARGA_MS = 600;       // tempo de troca de programa (BUSY ligado)
const MAX_ARQUIVO = 60;           // imagens guardadas na faixa de imagens (image strip)
const MAX_ESTAT = 500;            // medições guardadas por item para a Estatística

const copia = (o) => JSON.parse(JSON.stringify(o));
const CENA_ANTIGA = { etiqueta: "qr", furos: "flange" };

class SimuladorCVX extends EventEmitter {
  constructor() {
    super();
    this.entrada = Buffer.alloc(TAMANHO_ASSEMBLY);   // assembly 100

    // Programas gravados na "câmera" (como no cartão SD do CV-X)
    this.programas = new Map();
    this._criar(41, "INSPECAO_ETIQUETA", "etiqueta");
    this._criar(42, "DISCO_FUROS", "furos");
    this._criar(43, "VALIDADE_LOTE", "geral", GERAL.demoEtiqueta());
    this._criar(44, "PLACA_PCB", "geral", GERAL.demoPlaca());
    this._criar(45, "BANDEJA_TAMPAS", "geral", GERAL.demoTampas());
    this._criar(46, "BLISTER", "geral", GERAL.demoBlister());
    this._criar(47, "FLANGE_MEDIDAS", "geral", GERAL.demoFlange());
    this._criar(48, "CELULA_ROBO", "geral", GERAL.demoCelula());
    this.prog = this.programas.get(43);

    // Peça na frente da câmera e falhas simuladas dos programas 041/042
    this.pecas = {};
    this.falhas = {};
    for (const [t, def] of Object.entries(TIPOS_ANTIGOS)) {
      this.pecas[t] = def.pecaPadrao();
      this.falhas[t] = def.falhasPadrao();
    }

    // "Mundo": o que está na frente da câmera nos programas genéricos
    this.mundo = {
      fonte: "cena", cena: "etiqueta", defeitos: {}, dados: {},
      variacao: { pos: 6, ang: 3 }, aleatorio: { ativo: false, pctNg: 30 },
      fotos: [], fotoAtual: null, fotoModo: "fixa",
    };

    // Ligação com a célula robótica 3D: enquanto ela manda a peça, a câmera vê o que está na esteira
    this.externo = null;
    this._externoAtivo = false;

    this.global = {
      autoDisparo: false, autoIntervaloMs: 3000,
      decimal: "fixo",            // EtherNet/IP > Ponto decimal: "fixo" (x1000) ou "flutuante"
      idioma: "pt",
      nomeControlador: "CV-X480",
      bibliotecaUsuario: [],      // caracteres registrados na biblioteca do OCR
    };
    this.modo = "execucao";
    this.historico = [];
    this.arquivo = [];
    this.estat = {};
    this.alterado = false;
    this._ultimoTrigger = null;
    this._seqTeste = 0;

    this.s = {
      busy: false, carregando: false, ready1: true, ack1: false, resultReady: false, resultOR: false,
      erro: false, run: true, cmdReady: true, cmdComplete: false, cmdError: false, cmdResult: 0,
      codigoErro: 0, totalCount: 0, contNg: 0, contOk: 0,
      bitsSaida: Buffer.alloc(8),
      progHoraMs: null, intervaloMs: null,
    };

    this.clp = { conectado: false, run: false, trg1: false, resultAck: false, errorReset: false, cmdRequest: false };
    this.ultimaLeitura = null;
    this._timerInspecao = null;
    this._timerCarga = null;
    this._timerAuto = null;
    this._worker = null;
    this._pedidos = new Map();
    this._seqPedido = 0;
    this._escreverStatus();
  }

  // ---- atalhos do programa atual ----
  get def() { return TIPOS[this.prog.tipo]; }
  get config() { return this.prog.config; }
  get peca() { return this.pecas[this.prog.tipo]; }
  get falhasAtuais() { return this.falhas[this.prog.tipo] || []; }
  get geral() { return this.prog.tipo === "geral"; }

  ferramentasAtuais() {
    if (!this.geral) return this.def.ferramentas;
    return this.config.ferramentas.map((f) => ({ id: f.id, nome: f.nome.pt, nomeEn: f.nome.en, tipo: f.motor, chave: f.chave }));
  }

  _criar(numero, nome, tipo, config) {
    const p = { numero, nome, tipo, config: config ? copia(config) : TIPOS[tipo].configPadrao() };
    this.programas.set(numero, p);
    return p;
  }

  // -------------------------------------------------------------------
  // Gravação (cartão SD): o servidor guarda em data/
  // -------------------------------------------------------------------
  exportar() {
    return {
      versao: 3,
      programas: [...this.programas.values()],
      carregado: this.prog.numero,
      pecas: this.pecas,
      mundo: this.mundo,
      global: this.global,
    };
  }

  importar(d) {
    if (!d || !Array.isArray(d.programas) || !d.programas.length) return;
    this.programas = new Map();
    for (const p of d.programas) {
      if (!p || !TIPOS[p.tipo] || !Number.isInteger(p.numero)) continue;
      this.programas.set(p.numero, { numero: p.numero, nome: String(p.nome || "").slice(0, 24), tipo: p.tipo, config: p.config || TIPOS[p.tipo].configPadrao() });
    }
    if (!this.programas.size) this._criar(41, "INSPECAO_ETIQUETA", "etiqueta");
    // gravação de versão anterior à 1.2.0: acrescenta o programa da célula robótica
    if ((d.versao || 0) < 3 && !this.programas.has(48)) this._criar(48, "CELULA_ROBO", "geral", GERAL.demoCelula());
    this.prog = this.programas.get(d.carregado) || this.programas.values().next().value;
    if (d.pecas) for (const t of Object.keys(TIPOS_ANTIGOS)) if (d.pecas[t]) this.pecas[t] = TIPOS_ANTIGOS[t].normalizarPeca(d.pecas[t], this.pecas[t]);
    if (d.mundo) this.mundo = { ...this.mundo, ...d.mundo };
    if (d.global) this.global = { ...this.global, ...d.global, autoDisparo: false };
    this.alterado = false;
  }

  lerEntrada() {
    return this.entrada;
  }

  // -------------------------------------------------------------------
  // Saídas do CLP (assembly 101)
  // -------------------------------------------------------------------
  receberSaidas(buf, run) {
    const b0 = buf[0] || 0;
    const b1 = buf[1] || 0;
    const novo = {
      conectado: true,
      run,
      cmdRequest: (b0 & 0x01) !== 0,
      resultAck: (b0 & 0x08) !== 0,
      errorReset: (b0 & 0x10) !== 0,
      trg1: (b1 & 0x01) !== 0,
      cmdNumero: buf.length >= 20 ? buf.readUInt32LE(16) : 0,
      cmdParam: buf.length >= 24 ? buf.readUInt32LE(20) : 0,
    };
    const ant = this.clp;
    this.clp = novo;

    // Com o CLP em IDLE (PROGRAM/STOP) as saídas não são válidas
    if (run) {
      if (novo.trg1 && !ant.trg1) {
        if (this.modo === "programacao") {
          this.emit("log", "TRG1 do CLP ignorado: câmera em modo configuração (Setup)");
        } else {
          this.s.ack1 = true;
          this.emit("log", "TRG1 recebido do CLP");
          this.disparar("CLP (TRG1)");
        }
      }
      if (novo.resultAck && !ant.resultAck && this.s.resultReady) {
        this.s.resultReady = false;
        this.emit("log", "Result ack recebido: Result ready desligado");
      }
      if (novo.errorReset && !ant.errorReset && this.s.erro) {
        this.s.erro = false;
        this.s.codigoErro = 0;
        this.emit("log", "Error reset recebido");
      }
      if (novo.cmdRequest && !ant.cmdRequest) this._comando(novo.cmdNumero, novo.cmdParam);
    }
    if (!novo.trg1 && ant.trg1) this.s.ack1 = false;
    if (!novo.cmdRequest && ant.cmdRequest) {
      this.s.cmdComplete = false;
      this.s.cmdError = false;
    }

    const mudou = ["run", "cmdRequest", "resultAck", "errorReset", "trg1"].some((k) => novo[k] !== ant[k]) ||
      novo.conectado !== ant.conectado;
    if (mudou) {
      this._escreverStatus();
      this.emit("mudou");
    }
  }

  _comando(numero, param) {
    // A troca de programa é feita só pela tela da câmera
    this.s.cmdComplete = true;
    this.s.cmdError = true;
    this.s.cmdResult = 0;
    this.emit("log", `Comando ${numero} (parâmetro ${param}) do CLP recusado: a troca de programa é feita na própria câmera`);
    this._escreverStatus();
    this.emit("mudou");
  }

  clpDesconectou() {
    this.clp = { conectado: false, run: false, trg1: false, resultAck: false, errorReset: false, cmdRequest: false };
    this.s.ack1 = false;
    this.s.cmdComplete = false;
    this.s.cmdError = false;
    this._escreverStatus();
    this.emit("mudou");
  }

  _numero() {
    return String(this.prog.numero).padStart(3, "0");
  }

  // -------------------------------------------------------------------
  // Programas (manual 1-23 e 1-54)
  // -------------------------------------------------------------------
  carregarPrograma(numero, origem, cb = () => {}) {
    const n = Number(numero);
    const p = this.programas.get(n);
    if (!p) return cb(`programa ${n} não existe`);
    if (this.s.busy || this.s.carregando) return cb("câmera ocupada (BUSY)");
    if (p === this.prog) {
      this.emit("log", `Conf. ${this._numero()} já está carregado`);
      return cb(null);
    }

    this.s.carregando = true;
    this.s.ready1 = false;
    this.s.resultReady = false;
    this.s.resultOR = false;
    this.s.bitsSaida = Buffer.alloc(8);
    this.entrada.fill(0, 24);
    this._escreverStatus();
    this.emit("log", `Carregando Conf. ${String(n).padStart(3, "0")} ${p.nome} (${origem})...`);
    this.emit("mudou");

    this._timerCarga = setTimeout(() => {
      this.prog = p;
      this.ultimaLeitura = null;
      this.estat = {};
      this.alterado = false;
      this.s.carregando = false;
      this.s.ready1 = this.s.run;
      this.s.progHoraMs = null;
      // troca de produto na linha: a cena acompanha o programa (só no simulador)
      if (p.tipo === "geral" && p.config.cenaSugerida && this.mundo.fonte === "cena") {
        this.mundo.cena = p.config.cenaSugerida;
        this.mundo.defeitos = {};
      }
      this._escreverStatus();
      this.emit("log", `Conf. ${this._numero()} ${p.nome} carregado: ${this.def.descricao}`);
      this.emit("programa", p);
      this.emit("gravar");
      this.emit("mudou");
      cb(null);
    }, TEMPO_CARGA_MS);
  }

  novoPrograma({ numero, nome, tipo, duplicar, origem }) {
    const n = Number(numero);
    if (!Number.isInteger(n) || n < 0 || n > 999) return "número inválido (0 a 999)";
    if (this.programas.has(n)) return `o programa ${n} já existe`;
    const nm = String(nome || "").trim().toUpperCase().slice(0, 24);
    if (!nm) return "informe o nome";
    const fonte = origem !== undefined ? this.programas.get(Number(origem)) : duplicar ? this.prog : null;
    if (fonte) this._criar(n, nm, fonte.tipo, fonte.config);
    else {
      const t = tipo || "geral";
      if (!TIPOS[t]) return "tipo de inspeção inválido";
      this._criar(n, nm, t);
    }
    this.emit("gravar");
    this.emit("mudou");
    return null;
  }

  excluirPrograma(numero) {
    const n = Number(numero);
    if (!this.programas.has(n)) return "programa não existe";
    if (this.prog.numero === n) return "não é possível excluir o programa carregado";
    this.programas.delete(n);
    this.emit("gravar");
    this.emit("mudou");
    return null;
  }

  definirPrograma({ numero, nome }) {
    const n = Number(numero);
    if (Number.isInteger(n) && n >= 0 && n <= 999 && n !== this.prog.numero) {
      if (this.programas.has(n)) {
        this.emit("log", `Número ${n} já usado por outro programa`);
      } else {
        this.programas.delete(this.prog.numero);
        this.prog.numero = n;
        this.programas.set(n, this.prog);
      }
    }
    if (typeof nome === "string" && nome.trim()) this.prog.nome = nome.trim().slice(0, 24).toUpperCase();
    this._marcar();
  }

  _marcar() {
    this.alterado = true;
    this.emit("mudou");
  }

  salvar() {
    this.alterado = false;
    this.emit("gravar");
    this.emit("log", `Conf. ${this._numero()} salvo`);
    this.emit("mudou");
  }

  // -------------------------------------------------------------------
  // Captura: monta a descrição da imagem que está na frente da câmera
  // -------------------------------------------------------------------
  capturar() {
    const semente = (Math.random() * 0xffffffff) >>> 0;
    const rnd = (a) => (Math.random() * 2 - 1) * a;
    const camera = this.geral ? { ...this.config.camera } : { obturador: "1/1000", sensibilidade: 1 };
    if (this.prog.tipo === "etiqueta") {
      const peca = this.peca, f = this.falhasAtuais;
      const fora = !!f[6];
      return {
        cena: "qr", semente, camera,
        pose: fora ? { dx: 110, dy: 60, ang: 12 } : { dx: rnd(3), dy: rnd(3), ang: rnd(1) },
        dados: { maior: peca.maior, menores: peca.menores, ocultos: f.slice(0, 6) },
      };
    }
    if (this.prog.tipo === "furos") {
      const p = this.peca;
      return {
        cena: "flange", semente, camera,
        pose: p.foraPosicao ? { dx: 150, dy: 70, ang: 0 } : { dx: rnd(2), dy: rnd(2), ang: rnd(3) },
        dados: { presente: p.presente, diamExt: p.diamExt, diamInt: p.diamInt, furos: p.furos },
      };
    }
    // Célula robótica 3D ligada: a peça, a posição e a iluminação vêm de lá
    if (this.externoAtivo()) {
      const e = this.externo;
      const luz = (camera.iluminacao === undefined ? 1 : camera.iluminacao) * e.luz;
      return {
        cena: e.cena, semente, camera: { ...camera, iluminacao: luz }, externo: true,
        pose: e.presente ? { ...e.pose } : { dx: 6000, dy: 0, ang: 0 },
        defeitos: e.presente ? { ...e.defeitos } : {}, dados: { ...e.dados },
      };
    }
    const m = this.mundo;
    if (m.fonte === "foto" && m.fotos.length) {
      let id = m.fotoAtual && m.fotos.some((f) => f.id === m.fotoAtual) ? m.fotoAtual : m.fotos[0].id;
      if (m.fotoModo === "sequencia") {
        const i = m.fotos.findIndex((f) => f.id === id);
        const prox = m.fotos[(i + 1) % m.fotos.length].id;
        m.fotoAtual = prox;
      }
      return { foto: id, camera };
    }
    let defeitos = { ...m.defeitos };
    if (m.aleatorio && m.aleatorio.ativo) {
      defeitos = {};
      const lista = (VIMG.CENAS[m.cena] || VIMG.CENAS.etiqueta).defeitos;
      if (lista.length && Math.random() * 100 < m.aleatorio.pctNg) defeitos[lista[Math.floor(Math.random() * lista.length)].id] = true;
    }
    const v = m.variacao || { pos: 0, ang: 0 };
    return { cena: m.cena, semente, camera, pose: { dx: rnd(v.pos), dy: rnd(v.pos), ang: rnd(v.ang) }, defeitos, dados: { ...m.dados } };
  }

  // -------------------------------------------------------------------
  // Worker de inspeção (processamento de imagem fora da linha principal)
  // -------------------------------------------------------------------
  _inspecionar(config, desc) {
    if (this._semWorker) {
      // plano B: processa na linha principal (pode atrasar o I/O por alguns ms)
      return new Promise((res, rej) => setImmediate(() => {
        try { res(require("./inspecao-worker").inspecionar({ config, desc, biblioteca: this.global.bibliotecaUsuario })); } catch (e) { rej(e); }
      }));
    }
    if (!this._worker) {
      try { this._worker = new Worker(path.join(__dirname, "inspecao-worker.js")); } catch (e) {
        this._semWorker = true;
        this.emit("log", "Processamento de imagem sem worker_threads: " + e.message);
        return this._inspecionar(config, desc);
      }
      this._worker.on("message", (m) => {
        const p = this._pedidos.get(m.id);
        if (!p) return;
        this._pedidos.delete(m.id);
        if (m.erro) p.rej(new Error(m.erro)); else p.res(m.r);
      });
      this._worker.on("error", (e) => {
        this.emit("log", "ERRO no processamento de imagem: " + e.message);
        for (const p of this._pedidos.values()) p.rej(e);
        this._pedidos.clear();
        this._worker = null;
        this._semWorker = true;      // próximas inspeções sem worker
      });
    }
    const id = ++this._seqPedido;
    return new Promise((res, rej) => {
      this._pedidos.set(id, { res, rej });
      this._worker.postMessage({ id, config, desc, biblioteca: this.global.bibliotecaUsuario });
    });
  }

  // -------------------------------------------------------------------
  // Inspeção
  // -------------------------------------------------------------------
  disparar(origem, teste = false, descForcada = null) {
    if (this.modo === "programacao" && !teste) {
      this.emit("log", `Trigger de ${origem} ignorado: câmera em modo configuração (Setup)`);
      return;
    }
    if (this.s.busy || this.s.carregando) {
      if (!teste) {
        this.s.erro = true;
        this.s.codigoErro = 1;
        this.emit("log", `Trigger de ${origem} ignorado: câmera ocupada (ERROR ligado)`);
        this._escreverStatus();
        this.emit("mudou");
      }
      return;
    }

    const agora = Date.now();
    if (!teste) {
      this.s.intervaloMs = this._ultimoTrigger ? agora - this._ultimoTrigger : null;
      this._ultimoTrigger = agora;
    }
    this.s.busy = true;
    if (!teste) {
      this.s.ready1 = false;
      this.s.resultReady = false;
    }
    this._escreverStatus();
    this.emit("mudou");
    this.emit("log", teste ? "Medição de teste (modo configuração)" : `Inspeção iniciada (${origem})`);
    this.emit("disparo", { teste });

    const prog = this.prog;
    const desc = descForcada || this.capturar();

    if (prog.tipo !== "geral") {
      const tempo = this.config.tempoInspecaoMs * (0.97 + Math.random() * 0.06);
      this._timerInspecao = setTimeout(() => this._concluir(origem, teste, tempo, prog, desc), tempo);
      return;
    }
    const t0 = Date.now();
    const config = prog.config;
    this._inspecionar(config, desc).then((r) => {
      const tempo = Math.round((r.captura + r.resultados.reduce((a, x) => a + (x.tempoMs || 0), 0) + 1.2) * 10) / 10;
      const falta = Math.max(0, tempo - (Date.now() - t0));
      this._timerInspecao = setTimeout(() => this._concluirGeral(origem, teste, tempo, prog, desc, r), falta);
    }).catch((e) => {
      this.s.busy = false;
      this.s.ready1 = this.s.run;
      this.s.erro = !teste;
      this.s.codigoErro = teste ? 0 : 2;
      this.emit("log", "ERRO na inspeção: " + e.message.split("\n")[0]);
      this._escreverStatus();
      this.emit("mudou");
    });
  }

  _registrar(origem, teste, tempo, prog, desc, ok, resultados) {
    this.ultimaLeitura = {
      quando: Date.now(), origem, teste, ok, resultados, desc,
      programa: prog.numero, totalCount: this.s.totalCount, progHoraMs: this.s.progHoraMs,
    };
    this.historico.unshift({
      quando: this.ultimaLeitura.quando, ok, teste, programa: prog.numero,
      totalCount: this.s.totalCount, progHoraMs: this.s.progHoraMs,
    });
    this.historico.length = Math.min(this.historico.length, 30);
    const n = teste ? `T${++this._seqTeste}` : this.s.totalCount;
    this.arquivo.unshift({ n, quando: this.ultimaLeitura.quando, ok, teste, desc, programa: prog.numero });
    this.arquivo.length = Math.min(this.arquivo.length, MAX_ARQUIVO);
  }

  _concluir(origem, teste, tempo, prog, desc) {
    const def = TIPOS[prog.tipo];
    const peca = this.pecas[prog.tipo];
    const resultados = def.executar({ peca, falhas: this.falhas[prog.tipo], config: prog.config, tempo });
    const ok = resultados.every((r) => r.ok);

    if (!teste) {
      def.escreverDados(this.entrada, { resultados, peca, config: prog.config });
      this._contar(ok, resultados);
    }
    this.s.busy = false;
    this.s.progHoraMs = Math.round(tempo * 10) / 10;
    this._registrar(origem, teste, tempo, prog, desc, ok, resultados);

    this._escreverStatus();
    this.emit("log",
      (teste ? "Teste concluído: " : `Inspeção ${this.s.totalCount} concluída: `) +
      (ok ? "OK" : `NG (${def.resumoNg(resultados)})`));
    this.emit("inspecao", this.ultimaLeitura);
    this.emit("mudou");
  }

  _concluirGeral(origem, teste, tempo, prog, desc, r) {
    const ok = r.ok;
    const resultados = r.resultados;
    this.s.progHoraMs = tempo;
    if (!teste) {
      this._contar(ok, resultados);
      const porId = {};
      resultados.forEach((x) => { porId[x.id] = x; });
      GERAL.escreverDados(this.entrada, prog.config, this.global, {
        resultados: porId, ok, quando: Date.now(), progTime: tempo, interval: this.s.intervaloMs || 0,
        contagem: { total: this.s.totalCount, ok: this.s.contOk, ng: this.s.contNg }, execNo: prog.config.execucaoNo || 0,
      });
    }
    this.s.busy = false;
    this._estatistica(prog, resultados);
    this._registrar(origem, teste, tempo, prog, desc, ok, resultados);
    this._escreverStatus();
    const ngs = resultados.filter((x) => !x.ok && !x.pulada).map((x) => x.id + (x.erro ? ` (${x.erro})` : ""));
    this.emit("log", (teste ? "Teste concluído: " : `Inspeção ${this.s.totalCount} concluída: `) + (ok ? "OK" : `NG (${ngs.join(", ")})`));
    this.emit("inspecao", this.ultimaLeitura);
    this.emit("mudou");
  }

  _contar(ok, resultados) {
    this._calcularBitsSaida(ok, resultados);
    this.s.resultOR = !ok;
    this.s.totalCount = (this.s.totalCount + 1) >>> 0;
    if (ok) this.s.contOk++; else this.s.contNg++;
    this.s.ready1 = true;
    this.s.resultReady = true;
  }

  _estatistica(prog, resultados) {
    if (prog !== this.prog) return;
    for (const r of resultados) {
      if (r.pulada || !r.valores) continue;
      for (const [k, v] of Object.entries(r.valores)) {
        if (typeof v !== "number") continue;
        const ch = `${r.id}.${k}`;
        const l = (this.estat[ch] = this.estat[ch] || []);
        l.push(v);
        if (l.length > MAX_ESTAT) l.shift();
      }
    }
  }

  /** Re-mede uma imagem da faixa de imagens com o programa atual (modo configuração) */
  remedir(desc) {
    if (!desc) return;
    this.disparar("faixa de imagens", true, desc);
  }

  // -------------------------------------------------------------------
  // Edição de programa genérico (ferramentas, referências, saídas)
  // -------------------------------------------------------------------
  _ferr(id) { return this.geral ? this.config.ferramentas.find((f) => f.id === id) : null; }

  _proximoId(min = 100) {
    const usados = new Set(this.config.ferramentas.map((f) => Number(f.id.slice(1))));
    let n = min;
    while (usados.has(n)) n++;
    return n <= 999 ? "T" + n : null;
  }

  adicionarFerramenta(chave, idPedido) {
    if (!this.geral) return { erro: "programa 041/042 não aceita ferramentas novas: crie um programa novo" };
    if (this.config.ferramentas.length >= 64) return { erro: "limite de ferramentas" };
    let id = idPedido ? "T" + String(Number(String(idPedido).replace(/\D/g, ""))).padStart(3, "0") : this._proximoId();
    if (!id || this._ferr(id)) id = this._proximoId(Number(String(id || "T100").slice(1)));
    const f = CAT.novaFerramenta(chave, id);
    if (!f) return { erro: "ferramenta não simulada" };
    if (!f.ajuste) {
      const aj = this.config.ferramentas.find((x) => x.ajuste);
      if (aj) f.ajustePos = aj.id;
    }
    this.config.ferramentas.push(f);
    this.config.ferramentas.sort((a, b) => a.id.localeCompare(b.id));
    this._marcar();
    return { id };
  }

  atualizarFerramenta(id, d) {
    const f = this._ferr(id);
    if (!f || !d) return;
    if (d.nome && typeof d.nome === "object") f.nome = { pt: String(d.nome.pt || f.nome.pt).slice(0, 40), en: String(d.nome.en || f.nome.en).slice(0, 40) };
    if (d.regiao && typeof d.regiao === "object" && d.regiao.tipo) f.regiao = d.regiao;
    if (d.cfg && typeof d.cfg === "object") f.cfg = d.cfg;
    if (d.ajustePos !== undefined) f.ajustePos = d.ajustePos && this._ferr(d.ajustePos) && d.ajustePos !== id ? d.ajustePos : null;
    if (d.execucao && typeof d.execucao === "object") f.execucao = d.execucao;
    if (typeof d.saidaJulg === "boolean") f.saidaJulg = d.saidaJulg;
    this._marcar();
  }

  excluirFerramenta(id) {
    if (!this._ferr(id)) return;
    const c = this.config;
    c.ferramentas = c.ferramentas.filter((f) => f.id !== id);
    c.ferramentas.forEach((f) => {
      if (f.ajustePos === id) f.ajustePos = null;
      if (f.execucao && f.execucao.ref === id) f.execucao = { modo: "sempre" };
    });
    c.saidas = c.saidas.filter((s) => s.item !== id);
    c.saidaBytes = c.saidaBytes.filter((s) => s.ferr !== id);
    this._marcar();
  }

  copiarFerramenta(id, novoId) {
    const f = this._ferr(id);
    if (!f) return null;
    let nid = novoId ? "T" + String(Number(String(novoId).replace(/\D/g, ""))).padStart(3, "0") : this._proximoId(Number(id.slice(1)) + 1);
    if (!nid || this._ferr(nid)) nid = this._proximoId();
    if (!nid) return null;
    const c = copia(f);
    c.id = nid;
    this.config.ferramentas.push(c);
    this.config.ferramentas.sort((a, b) => a.id.localeCompare(b.id));
    this._marcar();
    return nid;
  }

  renumerarFerramenta(id, novoId) {
    const f = this._ferr(id);
    const nid = "T" + String(Number(String(novoId).replace(/\D/g, ""))).padStart(3, "0");
    if (!f || !/^T\d{3}$/.test(nid) || Number(nid.slice(1)) > 999 || this._ferr(nid)) return "ID inválido ou já usado";
    const c = this.config;
    f.id = nid;
    c.ferramentas.forEach((x) => {
      if (x.ajustePos === id) x.ajustePos = nid;
      if (x.execucao && x.execucao.ref === id) x.execucao.ref = nid;
    });
    c.saidas.forEach((s) => { if (s.item === id) s.item = nid; });
    c.saidaBytes.forEach((s) => { if (s.ferr === id) s.ferr = nid; });
    c.ferramentas.sort((a, b) => a.id.localeCompare(b.id));
    this._marcar();
    return null;
  }

  registrarReferencia(n, desc) {
    if (!this.geral) return "programa 041/042 não usa imagem de referência";
    const k = Number(n);
    if (!Number.isInteger(k) || k < 0 || k > 899) return "número inválido (0 a 899)";
    const d = desc || (this.ultimaLeitura && this.ultimaLeitura.desc) || this.capturar();
    this.config.referencias[k] = copia(d);
    this._marcar();
    this.emit("log", `Imagem de referência ${k} registrada`);
    return null;
  }

  excluirReferencia(n) {
    if (!this.geral) return;
    delete this.config.referencias[Number(n)];
    this._marcar();
  }

  definirCamera(c = {}) {
    if (!this.geral) return;
    const cam = this.config.camera;
    if (VIMG.OBTURADORES.includes(c.obturador)) cam.obturador = c.obturador;
    const num = (v, a, b) => typeof v === "number" && Number.isFinite(v) && v >= a && v <= b;
    if (num(c.sensibilidade, 1, 9.99)) cam.sensibilidade = Math.round(c.sensibilidade * 100) / 100;
    if (num(c.iluminacao, 0, 3)) cam.iluminacao = Math.round(c.iluminacao * 100) / 100;
    if (num(c.shift, -255, 255)) cam.shift = Math.round(c.shift);
    if (num(c.span, 0, 7.9)) cam.span = Math.round(c.span * 10) / 10;
    this._marcar();
  }

  definirSaidaBytes(lista, saidaPulada) {
    if (!this.geral || !Array.isArray(lista)) return;
    const ok = [];
    for (const it of lista.slice(0, 64)) {
      if (!it || !["medido", "julg", "var"].includes(it.tipo)) continue;
      if (it.tipo === "var" && !GERAL.VARIAVEIS[it.item]) continue;
      if (it.tipo !== "var" && it.ferr !== "STATUS" && !this._ferr(it.ferr)) continue;
      ok.push({ ativo: it.ativo !== false, tipo: it.tipo, ferr: it.ferr || "", item: it.item || "" });
    }
    this.config.saidaBytes = ok;
    if (saidaPulada === "zero" || saidaPulada === "nenhum") this.config.saidaPulada = saidaPulada;
    this._marcar();
  }

  definirExecucao(mapa) {
    if (!this.geral || !mapa) return;
    for (const [id, ex] of Object.entries(mapa)) {
      const f = this._ferr(id);
      if (!f || !ex) continue;
      if (ex.modo === "sempre" || ex.modo === "nunca") f.execucao = { modo: ex.modo };
      else if (ex.modo === "seguir" && this._ferr(ex.ref) && ex.ref !== id) f.execucao = { modo: "seguir", ref: ex.ref, quando: ex.quando === "NG" ? "NG" : "OK" };
      if (typeof ex.saidaJulg === "boolean") f.saidaJulg = ex.saidaJulg;
    }
    this._marcar();
  }

  // -------------------------------------------------------------------
  // Ligação com a célula robótica 3D (outro simulador do HUB)
  // -------------------------------------------------------------------
  /**
   * A célula informa, várias vezes por segundo, o que está sob a câmera:
   *   { origem, presente, cena, pose:{dx,dy,ang} (pixels e graus), defeitos, dados, luz (0..1) }
   * Sem notícia por 4 s, a câmera volta a usar a peça do Painel do simulador.
   */
  definirExterno(d = {}) {
    if (!d || d.ativo === false) { this.externo = null; this.conferirExterno(); return; }
    const num = (v, min, max) => (Number.isFinite(Number(v)) ? Math.max(min, Math.min(max, Number(v))) : 0);
    const p = d.pose || {};
    const defeitos = {};
    if (d.defeitos && typeof d.defeitos === "object") for (const [k, v] of Object.entries(d.defeitos)) if (v) defeitos[String(k).slice(0, 30)] = true;
    const dados = {};
    if (d.dados && typeof d.dados === "object") for (const k of ["validade", "lote"]) if (typeof d.dados[k] === "string" && d.dados[k].trim()) dados[k] = d.dados[k].toUpperCase().replace(/[^0-9A-Z/:.\- ]/g, "").slice(0, 14);
    this.externo = {
      t: Date.now(),
      origem: String(d.origem || "célula 3D").slice(0, 40),
      presente: d.presente !== false,
      cena: VIMG.CENAS[d.cena] && d.cena !== "qr" ? d.cena : this.mundo.cena,
      pose: { dx: num(p.dx, -2000, 2000), dy: num(p.dy, -2000, 2000), ang: num(p.ang, -180, 180) },
      defeitos, dados,
      luz: d.luz === undefined ? 1 : num(d.luz, 0, 2),
    };
    this.conferirExterno();
  }

  externoAtivo() {
    return !!(this.externo && this.geral && Date.now() - this.externo.t < 4000);
  }

  /** Avisa a tela quando a ligação começa ou cai (chamado também pelo servidor, 1 vez por segundo) */
  conferirExterno() {
    const ativo = !!(this.externo && Date.now() - this.externo.t < 4000);
    if (ativo === this._externoAtivo) return;
    this._externoAtivo = ativo;
    this.emit("log", ativo
      ? `Ligação com "${this.externo.origem}": a peça na frente da câmera agora vem da célula 3D`
      : "Ligação com a célula 3D encerrada: a peça volta a ser a do Painel do simulador");
    if (!ativo) this.externo = null;
    this.emit("mudou");
  }

  definirMundo(d = {}) {
    const m = this.mundo;
    if (d.fonte === "cena" || d.fonte === "foto") m.fonte = d.fonte;
    if (VIMG.CENAS[d.cena]) { if (d.cena !== m.cena) m.defeitos = {}; m.cena = d.cena; }
    if (d.defeitos && typeof d.defeitos === "object") {
      m.defeitos = {};
      for (const [k, v] of Object.entries(d.defeitos)) if (v) m.defeitos[k] = true;
    }
    if (d.variacao) {
      const p = Number(d.variacao.pos), a = Number(d.variacao.ang);
      if (Number.isFinite(p) && p >= 0 && p <= 60) m.variacao.pos = p;
      if (Number.isFinite(a) && a >= 0 && a <= 45) m.variacao.ang = a;
    }
    if (d.aleatorio) {
      m.aleatorio.ativo = !!d.aleatorio.ativo;
      const p = Number(d.aleatorio.pctNg);
      if (Number.isFinite(p) && p >= 0 && p <= 100) m.aleatorio.pctNg = p;
    }
    if (d.dados && typeof d.dados === "object") {
      m.dados = {};
      for (const k of ["validade", "lote"]) if (typeof d.dados[k] === "string" && d.dados[k].trim()) m.dados[k] = d.dados[k].toUpperCase().replace(/[^0-9A-Z/:.\- ]/g, "").slice(0, 14);
    }
    if (d.fotoModo === "fixa" || d.fotoModo === "sequencia") m.fotoModo = d.fotoModo;
    if (typeof d.fotoAtual === "string" && m.fotos.some((f) => f.id === d.fotoAtual)) m.fotoAtual = d.fotoAtual;
    this.emit("gravar");
    this.emit("mudou");
  }

  adicionarFoto(id, nome) {
    this.mundo.fotos.push({ id, nome: String(nome || id).slice(0, 40) });
    if (this.mundo.fotos.length > 40) this.mundo.fotos.shift();
    this.mundo.fotoAtual = id;
    this.mundo.fonte = "foto";
    this.emit("gravar");
    this.emit("mudou");
  }

  removerFoto(id) {
    this.mundo.fotos = this.mundo.fotos.filter((f) => f.id !== id);
    if (this.mundo.fotoAtual === id) this.mundo.fotoAtual = this.mundo.fotos.length ? this.mundo.fotos[0].id : null;
    if (!this.mundo.fotos.length) this.mundo.fonte = "cena";
    this.emit("gravar");
    this.emit("mudou");
  }

  definirGlobal(d = {}) {
    const g = this.global;
    if (d.decimal === "fixo" || d.decimal === "flutuante") g.decimal = d.decimal;
    if (d.idioma === "pt" || d.idioma === "en") g.idioma = d.idioma;
    if (typeof d.nomeControlador === "string" && d.nomeControlador.trim()) g.nomeControlador = d.nomeControlador.trim().slice(0, 32);
    this.emit("gravar");
    this.emit("mudou");
  }

  registrarCaracteres(lista) {
    if (!Array.isArray(lista)) return 0;
    let n = 0;
    for (const it of lista) {
      if (!it || typeof it.c !== "string" || it.c.length !== 1 || !Array.isArray(it.vet) || it.vet.length !== 16 * 24) continue;
      this.global.bibliotecaUsuario.push({ c: it.c.toUpperCase(), vet: it.vet.map((v) => Math.round(v * 10) / 10), ativo: true });
      n++;
    }
    if (this.global.bibliotecaUsuario.length > 400) this.global.bibliotecaUsuario.splice(0, this.global.bibliotecaUsuario.length - 400);
    this.emit("gravar");
    this.emit("mudou");
    return n;
  }

  editarBiblioteca(acao, indice) {
    const b = this.global.bibliotecaUsuario;
    if (acao === "limpar") b.length = 0;
    else if (acao === "excluir" && b[indice]) b.splice(indice, 1);
    else if (acao === "alternar" && b[indice]) b[indice].ativo = !b[indice].ativo;
    this.emit("gravar");
    this.emit("mudou");
  }

  // -------------------------------------------------------------------
  // Peça, cenários e falhas dos programas 041/042 (painel do simulador)
  // -------------------------------------------------------------------
  definirPeca(dados = {}) {
    const t = this.prog.tipo;
    if (!TIPOS_ANTIGOS[t]) return;
    this.pecas[t] = TIPOS_ANTIGOS[t].normalizarPeca(dados, this.pecas[t]);
    this.emit("mudou");
  }

  aplicarCenario(id) {
    if (!TIPOS_ANTIGOS[this.prog.tipo]) return null;
    const c = this.def.cenarios[id];
    if (!c) return null;
    const r = c.gerar(this.peca);
    const descricao = r.descricao;
    delete r.descricao;
    this.pecas[this.prog.tipo] = r;
    this.falhas[this.prog.tipo] = this.def.falhasPadrao();
    this.emit("mudou");
    return descricao;
  }

  definirFalhas(lista) {
    if (!TIPOS_ANTIGOS[this.prog.tipo]) return;
    const n = this.def.falhasPadrao().length;
    this.falhas[this.prog.tipo] = Array.from({ length: n }, (_, i) => !!lista[i]);
    this.emit("mudou");
  }

  definirLimites(d) {
    if (!this.def.validarLimites) return;
    this.config.limites = this.def.validarLimites(d, this.config.limites);
    this._marcar();
  }

  // Bits dos bytes 4..11 conforme a tabela de atribuição de saída
  _calcularBitsSaida(totalOk, resultados) {
    const b = Buffer.alloc(8);
    for (const linha of this.config.saidas) {
      let okItem;
      if (linha.item === "STATUS") okItem = totalOk;
      else {
        const r = resultados.find((x) => x.id === linha.item);
        if (!r || r.pulada) continue;
        okItem = !!r.ok;
      }
      const liga = linha.tempo === "OK" ? okItem : !okItem;
      if (liga) b[linha.byte - 4] |= 1 << linha.bit;
    }
    this.s.bitsSaida = b;
  }

  definirSaidas(lista) {
    if (!Array.isArray(lista)) return;
    const itens = ["STATUS", ...this.ferramentasAtuais().map((f) => f.id)];
    const usadas = new Set();
    const novas = [];
    for (const l of lista.slice(0, 64)) {
      const byte = Number(l.byte);
      const bit = Number(l.bit);
      if (!Number.isInteger(byte) || byte < 4 || byte > 11) continue;
      if (!Number.isInteger(bit) || bit < 0 || bit > 7) continue;
      if (!itens.includes(l.item) || (l.tempo !== "OK" && l.tempo !== "NG")) continue;
      const end = byte * 8 + bit;
      if (usadas.has(end)) continue;
      usadas.add(end);
      novas.push({ byte, bit, item: l.item, tempo: l.tempo });
    }
    novas.sort((a, b) => a.byte * 8 + a.bit - (b.byte * 8 + b.bit));
    this.config.saidas = novas;
    const u = this.ultimaLeitura;
    if (u && !u.teste) this._calcularBitsSaida(u.ok, u.resultados);
    else this.s.bitsSaida = Buffer.alloc(8);
    this._escreverStatus();
    this._marcar();
  }

  definirModo(modo) {
    if (modo !== "execucao" && modo !== "programacao") return;
    if (modo === this.modo) return;
    this.modo = modo;
    this.s.run = modo === "execucao";
    this.s.ready1 = this.s.run && !this.s.busy && !this.s.carregando;
    if (!this.s.run) this.s.ack1 = false;
    this._escreverStatus();
    this.emit("log", modo === "execucao"
      ? "Modo execução (Run): RUN ligado, aceitando trigger do CLP"
      : "Modo configuração (Setup): RUN e READY desligados, trigger do CLP ignorado");
    this.emit("mudou");
  }

  definirConfig(c = {}) {
    const n = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
    if (n(c.offsetDados, 24, TAMANHO_ASSEMBLY - 4)) { this.config.offsetDados = c.offsetDados; this._marcar(); }
    if (!this.geral && n(c.tempoInspecaoMs, 20, 10000)) this.config.tempoInspecaoMs = c.tempoInspecaoMs;
    if (typeof c.falhaZera === "boolean" && !this.geral) this.config.falhaZera = c.falhaZera;
    if ((c.formato === "DINT" || c.formato === "REAL") && this.config.formato) this.config.formato = c.formato;
    if (n(c.autoIntervaloMs, 300, 60000)) this.global.autoIntervaloMs = c.autoIntervaloMs;
    if (typeof c.autoDisparo === "boolean") this.global.autoDisparo = c.autoDisparo;

    clearInterval(this._timerAuto);
    if (this.global.autoDisparo) {
      this._timerAuto = setInterval(() => {
        if (this.modo === "execucao") this.disparar("automático");
      }, this.global.autoIntervaloMs);
    }
    this.emit("mudou");
  }

  destruir() {
    clearTimeout(this._timerInspecao);
    clearTimeout(this._timerCarga);
    clearInterval(this._timerAuto);
    if (this._worker) this._worker.terminate();
    this._worker = null;
    this.removeAllListeners();
  }

  zerarContagem() {
    this.s.totalCount = 0;
    this.s.contNg = 0;
    this.s.contOk = 0;
    this.estat = {};
    this._escreverStatus();
    this.emit("mudou");
  }

  // -------------------------------------------------------------------
  // Bits de status no assembly 100
  // -------------------------------------------------------------------
  _escreverStatus() {
    const s = this.s;
    const e = this.entrada;
    e[0] = (s.cmdComplete ? 0x01 : 0) | (s.cmdError ? 0x02 : 0) | (s.cmdReady && !s.carregando ? 0x04 : 0) |
      (s.resultReady ? 0x08 : 0) | (s.resultOR ? 0x10 : 0);
    e[1] = s.run && s.ready1 && !s.carregando ? 0x01 : 0;
    e[2] = s.ack1 ? 0x01 : 0;
    e[3] = (s.busy || s.carregando ? 0x01 : 0) | (s.erro ? 0x02 : 0) | (s.run ? 0x08 : 0);
    e.fill(0, 4, 12);
    s.bitsSaida.copy(e, 4);
    e.writeUInt16LE(s.codigoErro, 12);
    e.writeUInt32LE(s.totalCount, 16);
    e.writeUInt32LE(s.cmdResult, 20);
  }

  mapaAtual() {
    return this.geral ? GERAL.mapa(this.config, this.global) : this.def.mapa(this.config);
  }

  bytesNecessarios() {
    const m = this.mapaAtual();
    return m[m.length - 1].byteFinal + 1;
  }

  // Erros de configuração (botão "Lista de erros" do manual 1-6)
  errosConfig() {
    if (!this.geral) return [];
    const e = [];
    const refs = this.config.referencias || {};
    for (const f of this.config.ferramentas) {
      const n = (f.cfg && f.cfg.refImg) ?? 0;
      if ((f.motor === "padrao" || f.motor === "shapetrax" || f.ajuste) && !refs[n]) e.push({ id: f.id, pt: `${f.id}: imagem de referência ${n} não registrada`, en: `${f.id}: reference image ${n} not registered` });
      if (f.ajustePos && !this._ferr(f.ajustePos)) e.push({ id: f.id, pt: `${f.id}: ajuste de posição ${f.ajustePos} não existe`, en: `${f.id}: position adjustment ${f.ajustePos} does not exist` });
    }
    return e;
  }

  estado() {
    const def = this.def;
    const antigo = !!TIPOS_ANTIGOS[this.prog.tipo];
    return {
      tipo: this.prog.tipo,
      descricaoTipo: def.descricao,
      programa: { numero: this.prog.numero, nome: this.prog.nome },
      programas: [...this.programas.values()]
        .sort((a, b) => a.numero - b.numero)
        .map((p) => ({ numero: p.numero, nome: p.nome, tipo: p.tipo, descricao: TIPOS[p.tipo].descricao })),
      tipos: Object.values(TIPOS).map((t) => ({ tipo: t.tipo, descricao: t.descricao })),
      ferramentas: this.ferramentasAtuais(),
      configGeral: this.geral ? this.config : null,
      cenarios: antigo ? Object.entries(def.cenarios).map(([id, c]) => ({ id, rotulo: c.rotulo })) : [],
      nomesFalha: def.nomesFalha,
      peca: antigo ? this.peca : null,
      falhas: this.falhasAtuais,
      mundo: this.mundo,
      externo: this._externoAtivo && this.externo ? { origem: this.externo.origem, presente: this.externo.presente, cena: this.externo.cena, compativel: !!this.geral } : null,
      cenas: Object.entries(VIMG.CENAS).filter(([k]) => k !== "qr").map(([k, c]) => ({ id: k, nome: c.nome, defeitos: c.defeitos })),
      bitsSaida: [...this.s.bitsSaida],
      modo: this.modo,
      alterado: this.alterado,
      historico: this.historico,
      arquivo: this.arquivo.map((a) => ({ n: a.n, quando: a.quando, ok: a.ok, teste: a.teste, desc: a.desc, programa: a.programa })),
      config: { ...this.config, ...this.global, ferramentas: undefined, referencias: undefined, bibliotecaUsuario: undefined },
      global: { ...this.global, bibliotecaUsuario: undefined, qtdBiblioteca: this.global.bibliotecaUsuario.length },
      biblioteca: this.global.bibliotecaUsuario.map((b) => ({ c: b.c, ativo: b.ativo })),
      sinais: { ...this.s, bitsSaida: undefined },
      clp: this.clp,
      ultimaLeitura: this.ultimaLeitura,
      mapa: this.mapaAtual(),
      bytesNecessarios: this.bytesNecessarios(),
      erros: this.errosConfig(),
    };
  }

  estatistica() {
    return this.estat;
  }

  bibliotecaCompleta() {
    return this.global.bibliotecaUsuario;
  }
}

module.exports = { SimuladorCVX, TIPOS };
