/**
 * =====================================================================
 *  LIGAÇÃO COM O SIMULADOR KEYENCE CV-X480 (outro cartão do HUB)
 * =====================================================================
 *  Não é um protocolo industrial: é o "mundo físico" dos simuladores.
 *  A célula avisa ao CV-X o que está sob a câmera (peça, posição em
 *  pixels, ângulo, defeito e iluminação) e o CV-X fotografa exatamente
 *  isso quando recebe o trigger do CLP por EtherNet/IP.
 *
 *  De volta, a célula recebe o estado do CV-X (programa, modo, último
 *  resultado) só para mostrar na tela e no monitor 3D. Quem decide o que
 *  fazer com o resultado é o CLP, pelos dados do EtherNet/IP.
 * =====================================================================
 */
"use strict";

const { io } = require("socket.io-client");
const EventEmitter = require("events");

const CENA_DE_TIPO = { furos: null, etiqueta: null };     // programas 041/042 não usam a peça da célula

class LigacaoCVX extends EventEmitter {
  constructor() {
    super();
    this.sock = null;
    this.url = "";
    this.conectado = false;
    this.estado = null;            // estado.sessao do CV-X (câmera 1)
    this.ultimaQuando = 0;
    this._ultimoEnvio = "";
    this._tEnvio = 0;
  }

  ligar(url) {
    this.desligar();
    this.url = url;
    const s = io(url, { reconnectionDelay: 1500, reconnectionDelayMax: 4000, timeout: 3000, transports: ["websocket", "polling"] });
    this.sock = s;
    s.on("connect", () => { this.conectado = true; this._ultimoEnvio = ""; this.emit("mudou", "CV-X480 ligado em " + url); });
    s.on("disconnect", () => { this.conectado = false; this.estado = null; this.emit("mudou", "CV-X480 desligou"); });
    s.on("connect_error", () => { if (this.conectado) { this.conectado = false; this.estado = null; this.emit("mudou", "CV-X480 desligou"); } });
    s.on("estado", (g) => {
      if (!g || !g.sessao) { this.estado = null; return; }
      const antes = this.estado;
      this.estado = g.sessao;
      const u = g.sessao.ultimaLeitura;
      if (u && u.quando !== this.ultimaQuando) {
        const primeira = this.ultimaQuando === 0 && !antes;
        this.ultimaQuando = u.quando;
        if (!primeira) this.emit("inspecao", u);
      }
      if (!antes || antes.programa.numero !== g.sessao.programa.numero || antes.modo !== g.sessao.modo) this.emit("mudou");
    });
    s.on("flash", () => this.emit("flash"));
  }

  desligar() {
    if (this.sock) {
      try { this.sock.emit("mundo_externo", { ativo: false }); } catch (_) { /* já caiu */ }
      const s = this.sock;
      this.sock = null;
      setTimeout(() => s.close(), 50);
    }
    this.conectado = false;
    this.estado = null;
  }

  /** Versão do CV-X sabe receber a peça da célula? (1.2.0 em diante informa "externo" no estado) */
  get compativel() { return !!(this.estado && "externo" in this.estado); }
  get generico() { return !!(this.estado && this.estado.tipo === "geral"); }
  get emRun() { return !!(this.estado && this.estado.modo === "execucao"); }

  /** Produto da linha conforme o programa carregado na câmera */
  get cenaDoPrograma() {
    const e = this.estado;
    if (!e || e.tipo !== "geral" || !e.configGeral) return null;
    return e.configGeral.cenaSugerida || null;
  }

  /** Chamado a cada passo: manda só quando muda, e ao menos 1 vez por segundo (sinal de vida) */
  enviarMundo(d, agoraMs) {
    if (!this.conectado || !this.sock) return;
    const chave = JSON.stringify(d);
    if (chave === this._ultimoEnvio && agoraMs - this._tEnvio < 1000) return;
    if (chave !== this._ultimoEnvio && agoraMs - this._tEnvio < 40) return;       // no máximo 25 por segundo
    this._ultimoEnvio = chave; this._tEnvio = agoraMs;
    this.sock.emit("mundo_externo", { origem: "Célula robótica 3D", ...d });
  }

  /**
   * Botão "Demonstração pronta": deixa o CV-X pronto sem ninguém tocar nele (programa da célula e modo Run).
   * Devolve um texto dizendo o que foi feito.
   */
  prepararDemo(numero = 48) {
    if (!this.conectado || !this.sock || !this.estado) return "CV-X480 não encontrado";
    if (!this.compativel) return "CV-X480 anterior à versão 1.2.0";
    const feito = [];
    if (this.estado.programa.numero !== numero) { this.sock.emit("carregar_programa", numero); feito.push(`programa ${String(numero).padStart(3, "0")} carregado`); }
    if (this.estado.modo !== "execucao") { this.sock.emit("set_modo", "execucao"); feito.push("modo Run"); }
    return "CV-X480: " + (feito.length ? feito.join(" e ") : "já estava no programa 048 em Run");
  }

  /** Só no modo Demonstração: o CLP virtual não fala EtherNet/IP, então pede o disparo por aqui */
  disparar() { if (this.conectado && this.sock) this.sock.emit("disparar", false); }

  resumo() {
    const e = this.estado;
    return {
      url: this.url, conectado: this.conectado, compativel: this.compativel,
      programa: e ? `${String(e.programa.numero).padStart(3, "0")} ${e.programa.nome}` : "",
      tipo: e ? e.tipo : "", modo: e ? e.modo : "",
      clp: !!(e && e.clp && e.clp.conectado),
      cena: this.cenaDoPrograma,
    };
  }
}

module.exports = { LigacaoCVX, CENA_DE_TIPO };
