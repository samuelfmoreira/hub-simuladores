/*
 * ============================================================================
 *  PROGRAMA DO ROBÔ (árvore de nós da PolyScope) e INTERPRETADOR
 * ============================================================================
 *  Nós suportados (equivalentes aos nós "Básicos" e "Avançados" da PolyScope):
 *    mover (MoveJ / MoveL) + ponto (Waypoint), espera (Wait), definir (Set),
 *    atribuicao (Assignment), laco (Loop), se (If/Else), popup (Popup),
 *    parar (Halt), comentario (Comment), pasta (Folder), script (linha URScript),
 *    carga (Set Payload)
 *
 *  O interpretador usa "geradores" do JavaScript: cada nó que consome tempo
 *  (movimento, espera) devolve o controle ao laço de 500 Hz do controlador.
 * ============================================================================
 */
'use strict';
const K = require('../public/js/cinematica.js');
const { compilar, avaliar } = require('./expressao.js');
const DEG = Math.PI / 180;

let _id = 1;
const novoId = () => 'n' + (_id++);
function garantirIds(nos) {
  for (const n of nos || []) {
    if (!n.id) n.id = novoId();
    else { const m = /^n(\d+)$/.exec(n.id); if (m) _id = Math.max(_id, +m[1] + 1); }
    garantirIds(n.filhos); garantirIds(n.senao);
  }
}

class Programa {
  constructor(robo) {
    this.robo = robo;
    this.arvore = { nome: '<sem nome>', loopSempre: true, filhos: [], variaveisIniciais: [] };
    this.estado = 'parado';      // 'parado' | 'executando' | 'pausado'
    this.noAtual = null;
    this.variaveis = {};
    this.gen = null;
    this.espera = null;
    this.terminouNaoProgramado = false;
    this.ciclos = 0;
    this.inicioExec = 0;
    this.tempoExec = 0;
    this.modbus = null;           // ligado depois pelo servidor (cliente Modbus)
    this._cache = new Map();
    this.kPausa = 1;
  }

  carregar(arvore) {
    if (this.estado !== 'parado') this.parar('Novo programa carregado');
    this.arvore = arvore;
    garantirIds(this.arvore.filhos);
    this.robo.registrar('info', `Programa "${arvore.nome}" carregado.`);
    this.robo.emit('programaAlterado');
  }

  resumo() {
    return {
      nome: this.arvore.nome, estado: this.estado, noAtual: this.noAtual,
      variaveis: this.variaveis, ciclos: this.ciclos,
      tempoExec: this.estado === 'executando' ? this.tempoExec + (Date.now() - this.inicioExec) / 1000 : this.tempoExec,
      terminouNaoProgramado: this.terminouNaoProgramado,
    };
  }

  // -------------------- Controle (Play / Pause / Stop) --------------------
  executar(origem = 'pendant') {
    const r = this.robo;
    if (this.estado === 'executando') return true;
    if (this.estado === 'pausado') {
      if (!r.pronto() || r.modoSeg === 5) { r.registrar('aviso', 'Não é possível retomar: robô não está pronto.'); return false; }
      this.estado = 'executando'; this.inicioExec = Date.now();
      r.registrar('info', `Programa retomado (${origem}).`);
      return true;
    }
    if (!r.pronto() && !r.modoSimulacao) {
      r.registrar('aviso', 'O robô não está pronto para executar o programa. Inicialize o robô (LIGAR e INICIAR).');
      if (origem === 'pendant') r.popup('aviso', 'Robô não está pronto', 'Inicialize o robô (botão no canto inferior esquerdo: LIGAR e depois INICIAR) antes de executar o programa.');
      return false;
    }
    if (r.modoSeg === 4) { r.popup('aviso', 'Modo de recuperação', 'Não é possível executar programas em modo de recuperação.'); return false; }
    if (!this.arvore.filhos.length) { r.registrar('aviso', 'Programa vazio.'); return false; }
    this.variaveis = {};
    for (const v of this.arvore.variaveisIniciais || []) {
      try { this.variaveis[v.nome] = this.avaliarExpr(v.expr); } catch (e) { /* ignora */ }
    }
    this.gen = this._executarPrograma();
    this.estado = 'executando';
    this.terminouNaoProgramado = false;
    this.inicioExec = Date.now();
    this.tempoExec = 0;
    this.espera = null;
    this.kPausa = 1;
    r.registrar('info', `Programa "${this.arvore.nome}" iniciado (${origem}).`);
    return true;
  }
  pausar(origem = 'pendant') {
    if (this.estado !== 'executando') return;
    this.estado = 'pausado';
    this.tempoExec += (Date.now() - this.inicioExec) / 1000;
    this.robo.registrar('info', `Programa pausado (${origem}).`);
  }
  parar(origem = 'pendant', naoProgramado = false) {
    if (this.estado === 'parado') return;
    if (this.estado === 'executando') this.tempoExec += (Date.now() - this.inicioExec) / 1000;
    this.estado = 'parado';
    this.gen = null;
    this.noAtual = null;
    this.espera = null;
    this.terminouNaoProgramado = !!naoProgramado;
    const m = this.robo.mov;
    if (m && (m.tipo === 'moveJ' || m.tipo === 'moveL')) this.robo.pararMovimento(0.3);
    this.robo.registrar(naoProgramado ? 'aviso' : 'info', `Programa parado (${origem}).`);
  }
  erroExecucao(msg) {
    this.robo.registrar('erro', 'Erro de execução: ' + msg, 'Programa');
    this.robo.popup('erro', 'Erro de execução', msg);
    this.parar('erro de execução', true);
  }

  // -------------------- Laço chamado pelo controlador --------------------
  passo(dt) {
    if (this.estado === 'pausado') { this.kPausa = Math.max(0, this.kPausa - dt * 5); return; }
    if (this.estado !== 'executando' || !this.gen) return;
    this.kPausa = Math.min(1, this.kPausa + dt * 5);
    // espera por movimento
    if (this.espera) {
      const e = this.espera;
      if (e.tipo === 'mov') {
        const m = this.robo.mov;
        if (m === e.mov && !m.concluido) return;
        if (!e.mov.concluido && e.refazer) {          // interrompido: replaneja até o mesmo alvo
          if (m && m.tipo === 'parada') return;       // espera terminar a desaceleração
          try { e.mov = e.refazer(); } catch (err) { this.erroExecucao(err.message); return; }
          if (!e.mov) { this.erroExecucao(this.robo.ultimoErroMov || 'Movimento rejeitado.'); return; }
          return;
        }
      } else if (e.tipo === 'tempo') {
        e.restante -= dt;
        if (e.restante > 0) return;
      } else if (e.tipo === 'expr') {
        let ok = false;
        try { ok = !!this.avaliarExpr(e.expr); } catch (err) { this.erroExecucao(err.message); return; }
        if (!ok) return;
      }
      this.espera = null;
    }
    let n = 0;
    while (this.estado === 'executando' && !this.espera && n < 100) {
      n++;
      let r;
      try { r = this.gen.next(); } catch (err) { this.erroExecucao(err.message); return; }
      if (r.done) {
        this.estado = 'parado'; this.gen = null; this.noAtual = null;
        this.tempoExec += (Date.now() - this.inicioExec) / 1000;
        this.robo.registrar('info', 'Programa concluído.');
        return;
      }
      if (r.value === 'tick') break;
      if (r.value) this.espera = r.value;
    }
  }

  *_executarPrograma() {
    do {
      yield* this._exec(this.arvore.filhos, null);
      this.ciclos++;
      yield 'tick';
    } while (this.arvore.loopSempre);
  }

  *_exec(nos, movPai) {
    for (const no of nos) {
      if (no.desabilitado) continue;
      this.noAtual = no.id;
      yield* this._execNo(no, movPai);
    }
  }

  *_execNo(no, movPai) {
    const r = this.robo;
    switch (no.tipo) {
      case 'mover': {
        yield* this._exec(no.filhos || [], no);
        break;
      }
      case 'ponto': {
        const pai = movPai || { modo: 'J', vel: 60, acel: 80 };
        const usaJ = pai.modo === 'J';
        const vel = no.vel != null ? no.vel : pai.vel;
        const acel = no.acel != null ? no.acel : pai.acel;
        let poseVar = null;
        if (no.variavel) {
          poseVar = this.avaliarExpr(no.expr);
          if (!Array.isArray(poseVar) || poseVar.length !== 6 || poseVar.some(v => typeof v !== 'number' || isNaN(v))) throw new Error(`Ponto variável "${no.nome}": a expressão "${no.expr}" não resultou em uma pose p[x, y, z, rx, ry, rz].`);
        }
        const planejar = () => {
          if (poseVar) {
            if (!usaJ) return r.moverL(poseVar, vel / 1000, acel / 1000);
            const ik = K.inversa(poseVar, r.modoSimulacao ? r.qSim : r.q, r.tcpOffset);
            if (!ik.ok) throw new Error(`Ponto variável "${no.nome}" inalcançável.`);
            return r.moverJ(ik.q, vel * DEG, acel * DEG);
          }
          if (usaJ) {
            let alvo = no.q;
            if (!alvo && no.pose) {
              const ik = K.inversa(no.pose, r.q, r.tcpOffset);
              if (!ik.ok) throw new Error(`Ponto "${no.nome}" inalcançável.`);
              alvo = ik.q;
            }
            return r.moverJ(alvo, vel * DEG, acel * DEG);
          }
          let pose = no.pose;
          if (!pose && no.q) pose = K.direta(no.q, r.tcpOffset).pose;
          return r.moverL(pose, vel / 1000, acel / 1000);
        };
        const m = planejar();
        if (!m) throw new Error(r.ultimoErroMov || 'Movimento rejeitado.');
        // 'refazer': se o movimento for interrompido (pausa, salvaguarda), ao retomar
        // o controlador replaneja até o MESMO alvo, como o UR faz.
        yield { tipo: 'mov', mov: m, refazer: planejar };
        break;
      }
      case 'espera': {
        if (no.modo === 'tempo') yield { tipo: 'tempo', restante: Number(no.tempo) || 0 };
        else if (no.modo === 'expr' || no.modo === 'entrada') {
          const expr = this._compilar(no.expr);
          if (!this.avaliarExpr(expr)) yield { tipo: 'expr', expr };
        }
        break;
      }
      case 'definir': {
        const v = this.avaliarExpr(no.valor);
        this.escreverSinal(no.saida, v);
        if (no.pulso && Number(no.pulso) > 0) {
          yield { tipo: 'tempo', restante: Number(no.pulso) };
          this.escreverSinal(no.saida, typeof v === 'boolean' ? !v : 0);
        }
        break;
      }
      case 'atribuicao': {
        this.variaveis[no.var] = this.avaliarExpr(no.expr);
        break;
      }
      case 'laco': {
        let i = 0;
        for (;;) {
          if (no.modo === 'vezes' && i >= (Number(no.n) || 0)) break;
          if (no.modo === 'expr' && !this.avaliarExpr(no.expr)) break;
          if (no.contador) this.variaveis[no.contador] = i;
          yield* this._exec(no.filhos || [], movPai);
          i++;
          yield 'tick';
        }
        break;
      }
      case 'se': {
        if (this.avaliarExpr(no.expr)) yield* this._exec(no.filhos || [], movPai);
        else if (no.senao) yield* this._exec(no.senao, movPai);
        break;
      }
      case 'popup': {
        const tipo = no.nivel || 'info';
        let fechado = false;
        r.popup(tipo === 'erro' ? 'erro' : tipo === 'aviso' ? 'aviso' : 'info', 'Mensagem do programa', no.msg || '', no.parar ? ['Parar programa'] : ['Continuar', 'Parar programa'], (b) => {
          fechado = true;
          if (b === 'Parar programa') this.parar('popup');
          else if (this.estado === 'pausado') this.executar('popup');
        });
        if (no.parar) { this.parar('Popup com parada'); return; }
        this.pausar('popup');
        // aguarda o operador responder (o programa fica pausado)
        while (!fechado) yield 'tick';
        break;
      }
      case 'parar': {
        r.registrar('info', 'Nó "Parar" (Halt) executado.');
        this.parar('nó Parar');
        yield 'tick';
        break;
      }
      case 'pasta': yield* this._exec(no.filhos || [], movPai); break;
      case 'comentario': break;
      case 'script': {
        for (const linha of String(no.codigo || '').split('\n')) {
          const l = linha.trim();
          if (!l || l.startsWith('#')) continue;
          const m = /^([A-Za-z_]\w*)\s*=\s*(.+)$/.exec(l);
          if (m && !l.includes('==')) this.variaveis[m[1]] = this.avaliarExpr(m[2]);
          else this.avaliarExpr(l);
        }
        break;
      }
      case 'carga': {
        r.payload = { massa: Number(no.massa) || 0, cog: no.cog || [0, 0, 0] };
        r.registrar('info', `Carga definida: ${r.payload.massa} kg.`);
        break;
      }
      default: break;
    }
  }

  // Procura um ponto de passagem pelo nome em toda a árvore (inclusive em nós suprimidos)
  acharPonto(nome, nos) {
    if (nos === undefined) nos = this.arvore.filhos;
    for (const n of nos || []) {
      if (n.tipo === 'ponto' && n.nome === nome && !n.variavel) return n;
      const r = this.acharPonto(nome, n.filhos || []) || this.acharPonto(nome, n.senao || []);
      if (r) return r;
    }
    return null;
  }

  // -------------------- Expressões e sinais --------------------
  _compilar(txt) {
    if (typeof txt !== 'string') return txt;
    if (!this._cache.has(txt)) this._cache.set(txt, compilar(txt));
    return this._cache.get(txt);
  }
  avaliarExpr(expr) {
    if (expr === undefined || expr === null || expr === '') return undefined;
    const arv = typeof expr === 'object' ? expr : this._compilar(String(expr));
    return avaliar(arv, this._contexto());
  }

  _contexto() {
    const r = this.robo, io = r.io, rg = r.reg;
    const self = this;
    const ai = (a) => (a.dom === 'V' ? a.v : a.v / 1000);
    const nomeParaSinal = (nome) => {
      for (const [id, n] of Object.entries(io.nomes)) if (n === nome) return id;
      return null;
    };
    return {
      variavel(nome) {
        if (nome in self.variaveis) return self.variaveis[nome];
        const id = nomeParaSinal(nome);
        if (id) return self.lerSinal(id);
        if (self.modbus && self.modbus.temSinal(nome)) return self.modbus.valor(nome);
        if (nome === 'pi') return Math.PI;
        // Todo ponto ensinado vira variável: <nome>_p (pose do TCP) e <nome>_q (juntas), como na PolyScope
        const mp = /^(.+)_(p|q)$/.exec(nome);
        if (mp) {
          const pt = self.acharPonto(mp[1]);
          if (pt) {
            if (mp[2] === 'q' && pt.q) return pt.q.slice();
            if (mp[2] === 'p') return (pt.pose || K.direta(pt.q, r.tcpOffset).pose).slice();
          }
        }
        throw new Error(`Variável ou sinal desconhecido: "${nome}"`);
      },
      indexado(nome, i) {
        switch (nome) {
          case 'digital_in': return io.di[i]; case 'digital_out': return io.do[i];
          case 'configurable_in': return io.ci[i]; case 'configurable_out': return io.co[i];
          case 'tool_in': return io.tdi[i]; case 'tool_out': return io.tdo[i];
          case 'analog_in': return ai(io.ai[i]); case 'analog_out': return ai(io.ao[i]);
          case 'tool_analog_in': return ai(io.tai[i]);
        }
        const v = this.variavel(nome);
        return v[i];
      },
      funcao(nome, a) {
        switch (nome) {
          case 'get_standard_digital_in': return io.di[a[0]];
          case 'get_standard_digital_out': return io.do[a[0]];
          case 'get_configurable_digital_in': return io.ci[a[0]];
          case 'get_configurable_digital_out': return io.co[a[0]];
          case 'get_tool_digital_in': return io.tdi[a[0]];
          case 'get_tool_digital_out': return io.tdo[a[0]];
          case 'get_standard_analog_in': return ai(io.ai[a[0]]);
          case 'get_standard_analog_out': return ai(io.ao[a[0]]);
          case 'get_tool_analog_in': return ai(io.tai[a[0]]);
          case 'read_input_boolean_register': return rg.inBool[a[0]];
          case 'read_input_integer_register': return rg.inInt[a[0]];
          case 'read_input_float_register': return rg.inFloat[a[0]];
          case 'read_output_boolean_register': return rg.outBool[a[0]];
          case 'read_output_integer_register': return rg.outInt[a[0]];
          case 'read_output_float_register': return rg.outFloat[a[0]];
          case 'read_port_register': return rg.porta[a[0] - 128] ?? 0;
          case 'write_port_register': if (a[0] >= 128 && a[0] <= 255) rg.porta[a[0] - 128] = (Number(a[1]) & 0xffff); return;
          case 'read_port_bit': return self.robo.modbusServidor ? self.robo.modbusServidor.lerBit(a[0]) : false;
          case 'write_port_bit': if (self.robo.modbusServidor) self.robo.modbusServidor.escreverBit(a[0], !!a[1]); return;
          case 'set_standard_digital_out': r.setSaida('do', a[0], a[1]); return;
          case 'set_configurable_digital_out': r.setSaida('co', a[0], a[1]); return;
          case 'set_tool_digital_out': r.setSaida('tdo', a[0], a[1]); return;
          case 'set_standard_analog_out': { const ao = io.ao[a[0]]; r.setAnalogica(a[0], ao.dom === 'V' ? a[1] * 10 : 4 + a[1] * 16); return; }
          case 'set_tool_voltage': io.tensaoFerramenta = [0, 12, 24].includes(a[0]) ? a[0] : io.tensaoFerramenta; return;
          case 'write_output_boolean_register': rg.outBool[a[0]] = !!a[1]; return;
          case 'write_output_integer_register': rg.outInt[a[0]] = Math.trunc(a[1]) | 0; return;
          case 'write_output_float_register': rg.outFloat[a[0]] = Number(a[1]); return;
          case 'modbus_get_signal_status': return self.modbus ? self.modbus.valor(a[0]) : 0;
          case 'modbus_set_output_signal': if (self.modbus) self.modbus.definir(a[0], !!a[1]); return;
          case 'modbus_set_output_register': if (self.modbus) self.modbus.definir(a[0], Number(a[1])); return;
          case 'get_actual_tcp_pose': return r.poseTcp().slice();
          case 'pose_add': { // posições somadas, rotações compostas (URScript)
            const R = K.matParaRotvec(mul3(K.rotvecParaMat(a[0][3], a[0][4], a[0][5]), K.rotvecParaMat(a[1][3], a[1][4], a[1][5])));
            return [a[0][0] + a[1][0], a[0][1] + a[1][1], a[0][2] + a[1][2], R[0], R[1], R[2]];
          }
          case 'pose_sub': return [a[0][0] - a[1][0], a[0][1] - a[1][1], a[0][2] - a[1][2], a[0][3], a[0][4], a[0][5]];
          case 'pose_trans': return K.poseTrans(a[0], a[1]);
          case 'pose_dist': return Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1], a[0][2] - a[1][2]);
          case 'length': return a[0].length;
          case 'get_actual_joint_positions': return r.q.slice();
          case 'textmsg': r.registrar('info', a.map(String).join(''), 'Programa'); return;
          case 'popup': r.popup('info', 'Mensagem do programa', String(a[0])); return;
          case 'sqrt': return Math.sqrt(a[0]); case 'abs': return Math.abs(a[0]);
          case 'sin': return Math.sin(a[0]); case 'cos': return Math.cos(a[0]); case 'tan': return Math.tan(a[0]);
          case 'floor': return Math.floor(a[0]); case 'ceil': return Math.ceil(a[0]); case 'round': return Math.round(a[0]);
          case 'd2r': return a[0] * DEG; case 'r2d': return a[0] / DEG;
          case 'norm': return Array.isArray(a[0]) ? Math.hypot(...a[0]) : Math.abs(a[0]);
          case 'to_str': case 'str': return String(a[0]);
          case 'integer_to_binary_list': return Array.from({ length: 32 }, (_, i) => !!((a[0] >> i) & 1));
          case 'binary_list_to_integer': return a[0].reduce((acc, b, i) => acc | ((b ? 1 : 0) << i), 0);
        }
        throw new Error(`Função desconhecida: ${nome}()`);
      },
    };
  }

  // Lê um sinal pelo identificador interno (di0, do3, bin2, iin0, fin0, mb:Nome ...)
  lerSinal(id) {
    const r = this.robo, io = r.io, rg = r.reg;
    const m = /^([a-z]+)(\d+)$/.exec(id);
    if (id.startsWith('mb:')) return this.modbus ? this.modbus.valor(id.slice(3)) : 0;
    if (!m) return undefined;
    const i = +m[2];
    switch (m[1]) {
      case 'di': return io.di[i]; case 'do': return io.do[i];
      case 'ci': return io.ci[i]; case 'co': return io.co[i];
      case 'tdi': return io.tdi[i]; case 'tdo': return io.tdo[i];
      case 'ai': return io.ai[i].dom === 'V' ? io.ai[i].v : io.ai[i].v / 1000;
      case 'ao': return io.ao[i].dom === 'V' ? io.ao[i].v : io.ao[i].v / 1000;
      case 'bin': return rg.inBool[i]; case 'bout': return rg.outBool[i];
      case 'iin': return rg.inInt[i]; case 'iout': return rg.outInt[i];
      case 'fin': return rg.inFloat[i]; case 'fout': return rg.outFloat[i];
      case 'porta': return rg.porta[i - 128];
    }
    return undefined;
  }
  // Escreve um sinal (nó "Definir")
  escreverSinal(id, v) {
    const r = this.robo, rg = r.reg;
    if (!id) return;
    if (id.startsWith('mb:')) { if (this.modbus) this.modbus.definir(id.slice(3), v); return; }
    const m = /^([a-z]+)(\d+)$/.exec(id);
    if (!m) throw new Error('Sinal inválido: ' + id);
    const i = +m[2];
    switch (m[1]) {
      case 'do': case 'co': case 'tdo': r.setSaida(m[1], i, !!v); break;
      case 'ao': r.setAnalogica(i, Number(v)); break;
      case 'bout': rg.outBool[i] = !!v; break;
      case 'iout': rg.outInt[i] = Math.trunc(Number(v)) | 0; break;
      case 'fout': rg.outFloat[i] = Number(v); break;
      case 'porta': rg.porta[i - 128] = Number(v) & 0xffff; break;
      default: throw new Error('Sinal não pode ser escrito: ' + id);
    }
  }
}

function mul3(A, B) { const C = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C.push(A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]); return C; }

// ----------------------------------------------------------------------------
//  Programa de exemplo: "Pick & Place com CLP" (usa a célula 3D)
// ----------------------------------------------------------------------------
function programaExemplo(robo) { return robo.celula.solucao(); }

module.exports = { Programa, programaExemplo, novoId, garantirIds };
