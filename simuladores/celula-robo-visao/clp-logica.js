/**
 * =====================================================================
 *  LÓGICA DE REFERÊNCIA DO CLP (a mesma do exemplo em ST do GUIA.md)
 * =====================================================================
 *  Usada em dois lugares:
 *   - no "CLP virtual" da célula (modo Demonstração);
 *   - no clp_teste.js, que faz o papel do CLP de verdade: servidor
 *     Modbus TCP para a célula e scanner EtherNet/IP para o CV-X480.
 *
 *  São duas sequências que conversam:
 *   passoLinha : esteira + câmera (traz a peça, para, dispara, lê)
 *   passoRobo  : robô + bandeja (pega com a correção do Sistema de Visão, paletiza)
 *  Assim a esteira já traz e inspeciona a próxima peça enquanto o robô
 *  ainda está levando a anterior.
 *
 *  Entradas : E (bits da máquina), V (sinais do CV-X: RUN, READY1, ACK1,
 *             ResultReady, OK, X, Y, ANG, temPosicao)
 *  Saídas   : S (bits para a máquina), RS (palavras), VO (TRG1, ResultAck)
 * =====================================================================
 */
"use strict";

const MM_POR_PIXEL = 0.25;       // calibração da câmera: 640 px = 160 mm
const CENTRO_X = 320, CENTRO_Y = 240;
const PECAS_POR_BANDEJA = 6;

class LogicaCLP {
  constructor() {
    this.S = {
      ESTEIRA_LIGA: false, ALIMENTADOR: false, ILUMINACAO: false, ROBO_HABILITA: false, ROBO_INICIAR: false,
      ROBO_RESET: false, BANDEJA_TROCAR: false, LAMP_VERDE: false, LAMP_AMARELA: false, LAMP_VERMELHA: false, SIRENE: false,
    };
    this.RS = { ROBO_POSICAO: 0, ROBO_CORR_X: 0, ROBO_CORR_Y: 0, ROBO_CORR_ANG: 0 };
    this.VO = { TRG1: false, ResultAck: false };
    this.passoLinha = 0; this.tLinha = 0;
    this.passoRobo = 0;
    this.contBandeja = 0;
    this.pedidoParada = false;
    this.habilitado = false;      // robô liberado: liga com o botão LIGA, cai com emergência ou porta
    this.s2Ant = false;
    this.visOk = false; this.visX = 0; this.visY = 0; this.visAng = 0;
    this.tNg = 0; this.tReset = 0; this.tPisca = 0;
    this.mensagem = "Parado: aperte LIGA";
    this.contOk = 0; this.contNg = 0;
  }

  _linha(p) { this.passoLinha = p; this.tLinha = 0; }

  ciclo(dtMs, E, V) {
    const S = this.S, RS = this.RS, VO = this.VO;
    const seguranca = E.EMERGENCIA_OK && E.PORTA_FECHADA;
    const bordaS2 = E.S2_INSPECAO && !this.s2Ant;
    this.s2Ant = E.S2_INSPECAO;
    this.tLinha += dtMs;
    this.tPisca = (this.tPisca + dtMs) % 1000;
    this.tNg = Math.max(0, this.tNg - dtMs);
    this.tReset = Math.max(0, this.tReset - dtMs);

    // ---------- segurança e parada ----------
    if (!seguranca && this.passoLinha !== 0) {
      this._linha(0);
      VO.TRG1 = false; VO.ResultAck = false;
      this.mensagem = E.EMERGENCIA_OK ? "Porta aberta: célula parada" : "EMERGÊNCIA acionada";
    }
    if (!seguranca) this.habilitado = false;
    if (E.BT_DESLIGA) this.pedidoParada = true;

    // ---------- sequência da LINHA (esteira + câmera) ----------
    switch (this.passoLinha) {
      case 0:                                   // parado
        S.ESTEIRA_LIGA = false; S.ALIMENTADOR = false; S.ILUMINACAO = false;
        if (seguranca && /^(Porta|EMERG)/.test(this.mensagem)) this.mensagem = "Parado: aperte LIGA";
        if (E.BT_RESET && E.ROBO_FALHA) this.tReset = 500;
        if (E.BT_LIGA && seguranca && !E.ROBO_FALHA) {
          this.pedidoParada = false;
          this.habilitado = true;
          this._linha(E.S2_INSPECAO ? 20 : 10);  // peça já parada sob a câmera: inspeciona
        }
        break;

      case 10:                                  // traz a próxima peça
        S.ESTEIRA_LIGA = true; S.ALIMENTADOR = true;
        this.mensagem = "Esteira trazendo a peça";
        if (this.pedidoParada) { this._linha(0); this.mensagem = "Parado: aperte LIGA"; }
        else if (bordaS2) this._linha(20);
        break;

      case 20:                                  // para e espera a peça acomodar
        S.ESTEIRA_LIGA = false;
        this.mensagem = "Peça na câmera: aguardando parar";
        if (this.tLinha >= 400) this._linha(30);
        break;

      case 30:                                  // liga a luz e dispara quando a câmera está pronta
        S.ILUMINACAO = true;
        this.mensagem = "Aguardando o CV-X ficar pronto (READY1)";
        VO.ResultAck = !!V.ResultReady;       // resultado antigo pendurado: reconhece antes de disparar
        if (this.tLinha >= 120 && V.RUN && V.READY1 && !V.ResultReady) { VO.TRG1 = true; this._linha(31); }
        else if (this.tLinha >= 4000) { this._linha(95); }
        break;

      case 31:                                  // a câmera aceitou o trigger
        this.mensagem = "TRG1 enviado";
        if (V.ACK1) { VO.TRG1 = false; this._linha(32); }
        else if (this.tLinha >= 3000) { VO.TRG1 = false; this._linha(95); }
        break;

      case 32:                                  // resultado disponível: guarda e reconhece
        this.mensagem = "CV-X inspecionando";
        if (V.ResultReady) {
          this.visOk = !!V.OK;
          this.visX = V.X; this.visY = V.Y; this.visAng = V.ANG; this.visTemPos = V.temPosicao !== false;
          VO.ResultAck = true;
          this._linha(33);
        } else if (this.tLinha >= 6000) this._linha(95);
        break;

      case 33:                                  // a câmera baixou o Result ready
        if (!V.ResultReady) {
          VO.ResultAck = false;
          S.ILUMINACAO = false;
          if (this.visOk) { this.contOk++; this._linha(40); }
          else { this.contNg++; this.tNg = 1500; this._linha(10); this.mensagem = "Peça NG: segue para o refugo"; }
        }
        break;

      case 40:                                  // peça boa esperando o robô
        this.mensagem = "Peça OK: aguardando o robô";
        if (E.ROBO_FALHA) this._linha(90);
        else if (this.passoRobo === 0 && E.ROBO_PRONTO && E.BANDEJA_PRONTA) {
          // pixel -> milímetro: (medido - centro da imagem) x 0,25 ; registradores em décimos
          RS.ROBO_CORR_X = this.visTemPos ? Math.round((this.visX - CENTRO_X) * MM_POR_PIXEL * 10) : 0;
          RS.ROBO_CORR_Y = this.visTemPos ? Math.round((this.visY - CENTRO_Y) * MM_POR_PIXEL * 10) : 0;
          RS.ROBO_CORR_ANG = this.visTemPos ? Math.round(this.visAng * 10) : 0;
          RS.ROBO_POSICAO = this.contBandeja + 1;
          this.passoRobo = 10;
          this._linha(41);
        }
        break;

      case 41:                                  // espera o robô tirar a peça da esteira
        this.mensagem = "Robô pegando a peça";
        if (E.ROBO_FALHA) this._linha(90);
        else if (E.ROBO_VACUO_OK && E.ROBO_ZONA_LIVRE) this._linha(10);
        break;

      case 90:                                  // falha do robô: operador aperta RESET
        S.ESTEIRA_LIGA = false; S.ALIMENTADOR = false; S.ILUMINACAO = false;
        S.ROBO_INICIAR = false; this.passoRobo = 0;
        this.mensagem = "FALHA DO ROBÔ: verifique e aperte RESET";
        if (E.BT_RESET) this.tReset = 500;
        if (!E.ROBO_FALHA && this.tReset === 0) this._linha(10);      // a peça que sobrou segue para o refugo
        break;

      case 95:                                  // a câmera não respondeu
        S.ILUMINACAO = false; VO.TRG1 = false; VO.ResultAck = false;
        this.mensagem = "CV-X SEM RESPOSTA: confira se está em Run e aperte RESET";
        if (E.BT_RESET) this._linha(30);
        break;
    }

    // ---------- sequência do ROBÔ e da bandeja ----------
    switch (this.passoRobo) {
      case 10:                                  // os registradores já estão escritos: inicia
        S.ROBO_INICIAR = true;
        this.passoRobo = 11;
        break;
      case 11:
        if (E.ROBO_FIM_CICLO) { S.ROBO_INICIAR = false; this.contBandeja++; this.passoRobo = 12; }
        break;
      case 12:                                  // fim do handshake
        if (!E.ROBO_FIM_CICLO) this.passoRobo = this.contBandeja >= PECAS_POR_BANDEJA ? 20 : 0;
        break;
      case 20:                                  // bandeja cheia: pede a troca
        S.BANDEJA_TROCAR = true;
        if (!E.BANDEJA_PRONTA) this.passoRobo = 21;
        break;
      case 21:
        S.BANDEJA_TROCAR = false;
        if (E.BANDEJA_PRONTA) { this.contBandeja = 0; this.passoRobo = 0; }
        break;
    }

    // ---------- saídas gerais ----------
    const ligado = this.passoLinha !== 0;
    S.ROBO_HABILITA = this.habilitado;
    S.ROBO_RESET = this.tReset > 0;
    const pisca = this.tPisca < 500;
    S.LAMP_VERDE = ligado && this.passoLinha < 90;
    S.LAMP_AMARELA = (!ligado && seguranca) || (this.passoLinha === 95 && pisca);
    S.LAMP_VERMELHA = !seguranca || this.passoLinha === 90 || this.tNg > 0;
    S.SIRENE = this.passoLinha === 90 && this.tLinha < 2500;
    return { S, RS, VO };
  }
}

module.exports = { LogicaCLP, MM_POR_PIXEL, CENTRO_X, CENTRO_Y };
