// ============================================================================
//  clp-virtual.js — CLP de demonstração (botão "Ajuste rápido")
// ----------------------------------------------------------------------------
//  É um servidor Modbus TCP de verdade rodando em 127.0.0.1. O simulador
//  conecta nele exatamente como conectaria num CLP real — a troca de dados
//  passa pela rede, nada é "atalho". Serve para demonstrar o processo sem
//  precisar de CODESYS/MasterTool aberto.
//
//  A lógica abaixo é a mesma que o aluno deve programar no CLP dele:
//    1. converter 4...20 mA em °C (escala)
//    2. detectar falha do transmissor (NAMUR NE 43)
//    3. sequência de partida: bomba -> vazão ok -> queimador
//    4. controle PI de temperatura atuando na TV-101
// ============================================================================

const { ServidorModbus } = require('./modbus');

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

class ClpVirtual {
  constructor() {
    this.mb = new ServidorModbus(64);
    this.ativo = false;
    this.porta = 5502;
    // "IHM" do CLP virtual
    this.ligar = false;
    this.sp = 340;            // °C
    this.auto = true;
    this.manual = 20;         // % quando em manual
    this.kc = 0.25;           // %/°C
    this.ti = 70;             // s
    this.rampa = 1.0;         // °C/s — rampa de aquecimento do setpoint
    this.spEf = 0;            // setpoint efetivo (o que o PI está seguindo agora)
    this.emControle = false;
    // faixa do transmissor configurada "no programa do CLP"
    this.lrv = 0; this.urv = 400;
    // estado interno
    this.integral = 0;
    this.saida = 0;
    this.pv = 0;
    this.falhaTT = false;
    this.alarme = '';
    this.resetAte = 0;
    this.timer = null;
    this.acel = () => 1;      // o simulador informa a aceleração do tempo
  }

  async iniciar(porta = 5502, host = '127.0.0.1') {   // [HUB] aceita o endereço (127.0.0.200:502 no HUB)
    if (this.ativo) return;
    this.porta = porta; this.host = host;
    await this.mb.iniciar(porta, host);
    this.ativo = true;
    this.integral = 0;
    let antes = Date.now();
    const ciclo = () => {                 // "scan" de 100 ms
      if (!this.ativo) return;
      const agora = Date.now();
      this.scan(((agora - antes) / 1000) * this.acel());
      antes = agora;
      this.timer = setTimeout(ciclo, 100);
    };
    ciclo();
  }

  parar() {
    this.ativo = false;
    clearTimeout(this.timer);
    this.mb.parar();
    this.ligar = false;
  }

  pedirReset() { this.resetAte = Date.now() + 800; }   // pulso de 0,8 s no bit de reset

  scan(dt) {
    const e = this.mb.holding;            // o que o simulador escreveu (entradas do CLP)
    const uA = e[0];
    const vazao = e[2] / 10;
    const status = e[4];
    const bms = e[6];
    const trip = (status & 0x0004) !== 0;

    // 1) Escala 4...20 mA -> °C
    this.pv = this.lrv + ((uA - 4000) / 16000) * (this.urv - this.lrv);

    // 2) Falha do transmissor: corrente fora de 3,8...20,5 mA
    this.falhaTT = uA < 3700 || uA > 20600;

    // 3) Sequência
    let cmdBomba = false, cmdQueim = false;
    this.alarme = '';
    if (this.ligar) {
      cmdBomba = true;
      if (this.falhaTT) this.alarme = 'Falha do TT-101: queimador bloqueado';
      else if (trip) this.alarme = 'Forno em TRIP: aguardando reset';
      else if (vazao >= 30) cmdQueim = true;
    }

    // 4) Controle PI (só com chama acesa)
    if (cmdQueim && bms === 3) {
      // Rampa de aquecimento: o setpoint efetivo parte da temperatura atual e
      // sobe devagar até o setpoint pedido. Sem isso o PI abriria toda a válvula
      // na partida e, como o poço termométrico atrasa a leitura, o forno
      // passaria do ponto antes de o CLP "ver" (dá trip no TSHH).
      if (!this.emControle) { this.spEf = Math.min(this.pv, this.sp); this.emControle = true; }
      const passo = this.rampa * dt;
      this.spEf += clamp(this.sp - this.spEf, -passo, passo);
      if (this.auto) {
        const erro = this.spEf - this.pv;
        const p = this.kc * erro;
        // anti-windup: só integra se a saída não estiver saturada no mesmo sentido
        const semSat = (this.saida < 100 || erro < 0) && (this.saida > 0 || erro > 0);
        if (semSat) this.integral += ((this.kc * erro) / this.ti) * dt;
        this.integral = clamp(this.integral, 0, 100);
        this.saida = clamp(p + this.integral, 0, 100);
      } else {
        this.saida = clamp(this.manual, 0, 100);
        this.integral = this.saida;       // transferência suave manual -> automático
        this.spEf = this.pv;
      }
    } else {
      this.emControle = false;
      this.spEf = 0;                      // fora de controle não há setpoint ativo (some do gráfico)
      this.saida = 0;
      this.integral = 8;                  // parte perto do fogo mínimo
    }
    if (this.ligar && !this.falhaTT && this.pv > this.sp + 25) this.alarme = 'Temperatura alta (TAH)';

    // Saídas do CLP (o simulador lê com FC 04)
    const s = this.mb.input;
    const reset = Date.now() < this.resetAte;
    s[0] = (cmdBomba ? 1 : 0) | (cmdQueim ? 2 : 0) | (reset ? 4 : 0) | (this.alarme ? 8 : 0);
    s[1] = Math.round(this.saida * 10);
    s[2] = Math.round(this.spEf * 10);
    s[3] = (s[3] + 1) & 0xffff;
  }

  estado() {
    return {
      ativo: this.ativo, porta: this.porta, ligar: this.ligar, sp: this.sp, auto: this.auto,
      manual: this.manual, kc: this.kc, ti: this.ti, pv: this.pv, saida: this.saida, spEf: this.spEf, lrv: this.lrv, urv: this.urv,
      falhaTT: this.falhaTT, alarme: this.alarme, requisicoes: this.mb.requisicoes,
    };
  }
}

module.exports = { ClpVirtual };
