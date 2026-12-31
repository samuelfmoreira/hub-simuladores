/* Laboratório de Acionamentos - a eletrônica dos instrumentos configuráveis. O VEGASON 61 (física do eco, parâmetros e módulo de ajuste de quatro teclas) e o
 * Smar LD301 (ajuste local com a chave magnética) são os mesmos dos simuladores do HUB do Samuel, trazidos para cá sem a parte de rede. O que é modelo didático
 * está dito em cada um. As fontes (manual 28775-EN e guia 51852-PT da VEGA; manuais LD301 e FY301 da Smar) estão em docs/fontes.md. */
(function (g) {
  'use strict';
  const SIM = g.SIM = g.SIM || {}, INST = SIM.INST = SIM.INST || {};

  // ================================================================ VEGASON 61
  {
    const SENSOR = { zonaMorta: 0.25, feixe: 11, frequencia: 70000, faixa: 5 };
    const GEO = { E: 3.0, nivelMax: 2.95, obsDist: 1.20, obsBorda: 0.07 };   // E: plano de referência do sensor até o fundo
    const TEMPO_SEM_ECO = 4;      // s sem eco válido até declarar E013
    const TEMPO_SIMULACAO = 600;  // a simulação da saída termina sozinha 10 min depois da última tecla (manual)
    const FUNDO_AD = 32767;       // 15 bits: 0–32767 = 4–20 mA
    const MODOS_FALHA = [         // a ordem interna é esta; o menu do aparelho mostra Hold value, 20.5 mA, 22 mA, < 3.6 mA
      { txt: '< 3,6 mA', mA: 3.55 },
      { txt: 'Manter valor', mA: null },
      { txt: '20,5 mA', mA: 20.5 },
      { txt: '22 mA', mA: 22 },
    ];
    const I_MIN = [3.8, 4], I_MAX = [20, 20.5];

    // menu: número do item no módulo de ajuste do aparelho. padrao: valor do simulador já comissionado para o TQ-01.
    // reset: valor depois de Service > Reset (tabela do manual); sem "reset" = o Reset não mexe. pref: não volta nas experiências da aula.
    const PARAMETROS = [
      { id: 'calMinPct', menu: '1.1', nome: 'Min. adjustment (%)', faz: 'Porcentagem do ponto de mínimo', min: 0, max: 100, padrao: 0, reset: 0, un: '%', dec: 2 },
      { id: 'calMin', menu: '1.1', nome: 'Min. adjustment (distância)', faz: 'Distância que corresponde à porcentagem de mínimo (tanque vazio)', min: 0, max: 5, padrao: 3.0, reset: 5, un: 'm(d)', dec: 3 },
      { id: 'calMaxPct', menu: '1.2', nome: 'Max. adjustment (%)', faz: 'Porcentagem do ponto de máximo', min: 0, max: 100, padrao: 100, reset: 100, un: '%', dec: 2 },
      { id: 'calMax', menu: '1.2', nome: 'Max. adjustment (distância)', faz: 'Distância que corresponde à porcentagem de máximo (tanque cheio)', min: 0, max: 5, padrao: 0.5, reset: 0, un: 'm(d)', dec: 3 },
      { id: 'meio', menu: '1.3', nome: 'Medium', faz: 'Tipo de produto (guardado; não muda a simulação)', min: 0, max: 3, padrao: 0, reset: 0, un: '', dec: 0, opcoes: ['Liquid', 'Solid: Powder/Dust', 'Solid: Granular/Pellets', 'Solid: Ballast/Pebbels'] },
      { id: 'forma', menu: '1.4', nome: 'Vessel form', faz: 'Forma do reservatório (guardado; não muda a simulação)', min: 0, max: 5, padrao: 0, un: '', dec: 0, opcoes: ['Storage tank', 'Stilling tube', 'Open vessel', 'Stirred vessel', 'Silo', 'Bunker'] },
      { id: 'atenuacao', menu: '1.5', nome: 'Damping', faz: 'Filtro da medição, em segundos', min: 0, max: 999, padrao: 0, reset: 0, un: 's', dec: 0 },
      { id: 'linearizacao', menu: '1.6', nome: 'Linearisation curve', faz: 'Converte nível em volume para tanque cilíndrico deitado ou esférico', min: 0, max: 2, padrao: 0, reset: 0, un: '', dec: 0, opcoes: ['Linear', 'Horiz. cylinder', 'Spherical tank'] },
      { id: 'valorExibido', menu: '2.1', nome: 'Displayed value', faz: 'O que o visor mostra na tela de medição', min: 0, max: 5, padrao: 4, reset: 1, un: '', dec: 0, opcoes: ['Height', 'Distance', 'Current', 'Scaled', 'Percent', 'Lin. percent'] },
      { id: 'unidadeEscala', menu: '2.2', nome: 'Display unit', faz: 'Unidade do valor escalonado', min: 0, max: 3, padrao: 0, un: '', dec: 0, opcoes: ['m³', 'l', 'm', ''] },
      { id: 'escala0', menu: '2.3', nome: 'Scaling 0 %', faz: 'Valor escalonado em 0 %', min: 0, max: 9999.9, padrao: 0, un: '', dec: 1 },
      { id: 'escala100', menu: '2.3', nome: 'Scaling 100 %', faz: 'Valor escalonado em 100 %', min: 0, max: 9999.9, padrao: 100, un: '', dec: 1 },
      { id: 'luz', menu: '2.4', nome: 'Backlight', faz: 'Iluminação do visor', min: 0, max: 1, padrao: 0, un: '', dec: 0, opcoes: ['Switched off', 'Switched on'], pref: true },
      { id: 'ajusteEstendido', menu: '4.2', nome: 'Extended setting', faz: 'Variação rápida de nível (> 1 m/min): menos média, resposta mais rápida e mais ruído', min: 0, max: 1, padrao: 0, un: '', dec: 0, opcoes: ['None', 'Quick level change'] },
      { id: 'caracteristica', menu: '4.3', nome: 'Current output: characteristic', faz: 'Sentido da saída', min: 0, max: 1, padrao: 0, reset: 0, un: '', dec: 0, opcoes: ['4-20 mA', '20-4 mA'] },
      { id: 'modoFalha', menu: '4.3', nome: 'Current output: failure mode', faz: 'Corrente de saída quando não há valor de medição', min: 0, max: 3, padrao: 0, reset: 0, un: '', dec: 0, opcoes: MODOS_FALHA.map((m) => m.txt) },
      { id: 'iMinSel', menu: '4.3', nome: 'Current output: min. current', faz: 'Corrente mínima em operação', min: 0, max: 1, padrao: 0, reset: 1, un: '', dec: 0, opcoes: ['3,8 mA', '4 mA'] },
      { id: 'iMaxSel', menu: '4.3', nome: 'Current output: max. current', faz: 'Corrente máxima em operação', min: 0, max: 1, padrao: 1, reset: 0, un: '', dec: 0, opcoes: ['20 mA', '20,5 mA'] },
      { id: 'idioma', menu: '4.7', nome: 'Idioma', faz: 'Idioma do visor: os textos em português seguem o guia rápido 51852-PT; os em inglês, o manual 28775-EN', min: 0, max: 1, padrao: 0, un: '', dec: 0, opcoes: ['Português', 'English'], pref: true },
      { id: 'sil', menu: '4.8', nome: 'SIL', faz: 'Com SIL ativado, os modos de falha Hold value e 20.5 mA e o Multidrop ficam bloqueados', min: 0, max: 1, padrao: 0, un: '', dec: 0, opcoes: ['Not activated', 'Activated'] },
      { id: 'hartMulti', menu: '4.9', nome: 'HART mode', faz: 'Multidrop fixa a saída em 4 mA: a medição só sai pelo HART', min: 0, max: 1, padrao: 0, un: '', dec: 0, opcoes: ['Standard', 'Multidrop'] },
      { id: 'correcaoTemp', menu: '—', nome: 'Correção de temperatura', faz: 'Didático: no aparelho real é fixa, sempre ligada (não existe no menu)', min: 0, max: 1, padrao: 1, un: '', dec: 0, opcoes: ['Desligada', 'Ligada'] },
    ];
    const MAPA = new Map(PARAMETROS.map((p) => [p.id, p]));
    const TAG_PADRAO = 'LT-01', TAG_RESET = 'Sensor';

    const PROCESSO = {      // campo: [mín, máx, inicial]
      nivel: [0, GEO.nivelMax, 1.0], vazao: [-1, 1, 0], temp: [-20, 80, 20], espuma: [0, 100, 0], obstaculo: [0, 1, 0], cabo: [0, 1, 0],
    };

    const lim = (v, a, b) => Math.min(b, Math.max(a, v));
    const velocidadeSom = (T) => 331.3 + 0.606 * T;
    const brutoDe = (mA) => Math.round(lim((mA - 4) / 16 * FUNDO_AD, -8192, FUNDO_AD));
    const limparTag = (t) => String(t == null ? '' : t).replace(/[^A-Za-z0-9 \-]/g, '').slice(0, 12).trimEnd();
    // curvas de linearização: nível em % -> volume em %
    function linearizar(curva, pct) {
      if (curva === 0) return pct;
      const h = lim(pct / 100, 0, 1);
      if (curva === 1) { const a = 1 - 2 * h; return (Math.acos(a) - a * Math.sqrt(1 - a * a)) / Math.PI * 100; }     // cilindro deitado
      return h * h * (3 - 2 * h) * 100;                                                                                // esfera
    }

    class Nucleo {
      constructor({ salvos = {}, aoGravar = () => {}, log = () => {} } = {}) {
        this.aoGravar = aoGravar; this.log = log;
        this.p = {}; this.tag = TAG_PADRAO; this.falsos = [];     // falsos: ecos gravados pela supressão de sinal falso [{ x, a }]
        for (const d of PARAMETROS) this.p[d.id] = d.padrao;
        for (const [k, v] of Object.entries(salvos || {})) if (MAPA.has(k)) this.p[k] = this.limitar(MAPA.get(k), v);
        if (salvos && typeof salvos.__tag === 'string') this.tag = limparTag(salvos.__tag);
        if (salvos && Array.isArray(salvos.__falsos)) this.falsos = salvos.__falsos.filter((f) => f && Number.isFinite(f.x) && Number.isFinite(f.a)).slice(0, 8).map((f) => ({ x: +f.x, a: +f.a }));
        this.proc = {};
        for (const [k, d] of Object.entries(PROCESSO)) this.proc[k] = d[2];
        const D0 = GEO.E - this.proc.nivel;
        this.m = { cReal: 343.42, cUsado: 343.42, ecos: [], sel: null, status: 'ok', erro: null, D: D0, semEco: 0, mA: 10.4, bruto: 13107, tof: 0, ecoFalso: false, pctNivel: 40, pct: 40, confiab: 0 };
        this.picos = { dMin: D0, dMax: D0, tMin: this.proc.temp, tMax: this.proc.temp };
        this.sim = { ativa: false, modo: 'pct', valor: 0, resta: 0 };      // Service > Simulation: saída forçada
        this.t = 0; this.semente = 12345;
        this.clp = null;              // últimas variáveis recebidas do CLP (null = sem retorno do CLP)
        this.passo(0.002);
        this.picos.dMin = this.picos.dMax = this.m.D;
      }

      limitar(d, v) {
        v = Number(v); if (!Number.isFinite(v)) v = d.padrao;
        const f = Math.pow(10, d.dec); v = Math.round(v * f) / f;
        return lim(v, d.min, d.max);
      }
      aleatorio() { this.semente = (this.semente * 16807) % 2147483647; return this.semente / 2147483647; }

      // limiar de detecção (dB) na distância x; a supressão de sinal falso sobe o limiar sobre cada eco gravado
      limiarBase(x) { return 34 - 3 * x; }
      limiar(x) {
        let th = this.limiarBase(x);
        for (const f of this.falsos) th += Math.max(0, f.a + 8 - this.limiarBase(f.x)) * Math.exp(-(((x - f.x) / 0.11) ** 2));
        return th;
      }

      // ---------------------------------------------------------------- física (passo fixo)
      passo(dt) {
        const pr = this.proc, m = this.m, p = this.p;
        this.t += dt;
        if (this.sim.ativa) { this.sim.resta -= dt; if (this.sim.resta <= 0) { this.sim.ativa = false; this.log('simulação da saída encerrada sozinha (10 min sem tecla)'); } }

        this.picos.tMin = Math.min(this.picos.tMin, pr.temp); this.picos.tMax = Math.max(this.picos.tMax, pr.temp);
        m.cReal = velocidadeSom(pr.temp);
        m.cUsado = p.correcaoTemp ? m.cReal : velocidadeSom(20);
        const k = m.cUsado / m.cReal;             // o sensor converte tempo em distância com a velocidade em que acredita
        const dReal = GEO.E - pr.nivel;

        // dois fios: cabo rompido tira a alimentação do transmissor
        if (pr.cabo) {
          m.ecos = []; m.sel = null; m.status = 'desligado'; m.erro = null; m.semEco = 0; m.ecoFalso = false; m.confiab = 0;
          m.mA = 0; m.bruto = brutoDe(0); m.tof = 0; this.sim.ativa = false;
          return;
        }

        const ecos = [];
        const aN = Math.min(100, 92 - 20 * Math.log10(Math.max(dReal, 0.05) / 0.25)) - pr.espuma * 0.55 - (pr.vazao !== 0 ? 4 : 0);
        for (let n = 1; n <= 3; n++) {
          const x = n * dReal * k;
          if (x < 3.48) ecos.push({ x, a: aN - (n - 1) * 18 - 20 * Math.log10(n), tipo: n === 1 ? 'nivel' : 'multiplo', n, dReal: n * dReal });
        }
        m.ecoFalso = false;
        if (pr.obstaculo && dReal > GEO.obsDist + 0.04) {
          const dentro = lim((GEO.obsDist * Math.tan(SENSOR.feixe / 2 * Math.PI / 180) - GEO.obsBorda) / 0.06, 0, 1);
          if (dentro > 0) { ecos.push({ x: GEO.obsDist * k, a: 30 + 30 * dentro, tipo: 'falso', n: 1, dReal: GEO.obsDist }); m.ecoFalso = true; }
        }
        ecos.sort((a, b) => a.x - b.x);
        m.ecos = ecos;

        // regra simplificada: primeiro eco acima do limiar, fora da zona morta
        const sel = ecos.find((o) => o.x >= SENSOR.zonaMorta && o.a > this.limiar(o.x)) || null;
        m.sel = sel;
        const spanPequeno = Math.abs(p.calMin - p.calMax) < 0.01 || Math.abs(p.calMaxPct - p.calMinPct) < 0.01;
        if (sel) {
          if (m.erro === 'E013' || m.semEco > 0) m.D = sel.x;
          m.semEco = 0;
          const rapido = p.ajusteEstendido === 1;
          const ruido = pr.vazao !== 0 ? (this.aleatorio() - 0.5) * (rapido ? 0.03 : 0.012) : 0;
          const tau = Math.max(rapido ? 0.06 : 0.25, p.atenuacao);
          m.D += (sel.x + ruido - m.D) * (1 - Math.exp(-dt / tau));
          m.tof = 2 * m.D / m.cUsado * 1000;
          m.status = sel.tipo === 'nivel' ? 'ok' : sel.tipo;      // 'ok' | 'falso' | 'multiplo'
          m.erro = null;
          m.confiab = Math.max(0, sel.a - this.limiarBase(sel.x));
          this.picos.dMin = Math.min(this.picos.dMin, m.D); this.picos.dMax = Math.max(this.picos.dMax, m.D);
        } else {
          m.semEco += dt; m.confiab = 0;
          if (m.semEco < TEMPO_SEM_ECO) { m.status = 'aguardando'; m.erro = null; } else { m.status = 'falha'; m.erro = 'E013'; }
        }
        if (spanPequeno) { m.status = 'falha'; m.erro = 'E017'; }

        // do nível à corrente: calibração (dois pontos), linearização, característica e limites
        const iMin = I_MIN[p.iMinSel], iMax = I_MAX[p.iMaxSel];
        const corrente = (pct) => lim(p.caracteristica ? 20 - 16 * pct / 100 : 4 + 16 * pct / 100, iMin, iMax);
        if (!spanPequeno) {
          m.pctNivel = p.calMinPct + (p.calMin - m.D) * (p.calMaxPct - p.calMinPct) / (p.calMin - p.calMax);
          m.pct = linearizar(p.linearizacao, m.pctNivel);
        }
        if (this.sim.ativa) m.mA = this.sim.modo === 'mA' ? lim(this.sim.valor, 3.6, 22) : corrente(this.sim.valor);
        else if (m.status !== 'falha') m.mA = corrente(m.pct);
        else if (MODOS_FALHA[p.modoFalha].mA !== null) m.mA = MODOS_FALHA[p.modoFalha].mA;
        if (p.hartMulti) m.mA = 4;                 // Multidrop: corrente fixa em 4 mA, mesmo em falha
        m.bruto = brutoDe(m.mA);
      }

      curvaDb(x) {
        const ruido = 12 + 1.6 * Math.sin(x * 47 + this.t * 13) + 1.2 * Math.sin(x * 113 - this.t * 7.3);
        const emissao = lim(100 - Math.max(0, x - 0.17) * 900, 0, 100);
        let pot = Math.pow(10, ruido / 10) + Math.pow(10, emissao / 10);
        for (const o of this.m.ecos) { const d = (x - o.x) / 0.04; pot += Math.pow(10, (o.a - 12 * d * d) / 10); }
        return Math.min(100, 10 * Math.log10(pot));
      }

      // grandezas derivadas, sempre calculadas do mesmo jeito (tela, testes e guia usam estas)
      nivelIndicado() { return GEO.E - this.m.D; }
      pctIndicado() { return this.m.pct; }
      escalado() { return this.p.escala0 + this.m.pct / 100 * (this.p.escala100 - this.p.escala0); }

      // ---------------------------------------------------------------- supressão de sinal falso (Service 4.1)
      // Grava como falsos todos os ecos que estão ANTES da distância informada. Distância grande demais grava o próprio nível.
      supressao(acao, dist) {
        if (acao === 'apagar') { this.falsos = []; this.log('supressão de sinal falso apagada'); this.aoGravar(); return { ok: true, n: 0 }; }
        const d = Number(dist);
        if (!Number.isFinite(d) || d <= 0 || d > SENSOR.faixa) return { ok: false, erro: 'distância até o produto inválida (0 a 5 m)' };
        if (this.m.status === 'desligado') return { ok: false, erro: 'transmissor sem alimentação' };
        const novos = this.m.ecos.filter((o) => o.x >= 0.15 && o.x < d - 0.12).map((o) => ({ x: Math.round(o.x * 1000) / 1000, a: Math.round(o.a * 10) / 10 }));
        if (acao === 'atualizar') { for (const f of novos) if (!this.falsos.some((g) => Math.abs(g.x - f.x) < 0.06)) this.falsos.push(f); }
        else this.falsos = novos;
        this.falsos = this.falsos.slice(0, 8);
        const pegouNivel = novos.some((f) => this.m.ecos.some((o) => o.tipo === 'nivel' && Math.abs(o.x - f.x) < 0.01));
        this.log(`supressão de sinal falso ${acao === 'atualizar' ? 'atualizada' : 'criada'} até ${d.toFixed(3)} m: ${this.falsos.length} eco(s) gravado(s)${pegouNivel ? ' — ATENÇÃO: o eco do nível entrou junto (distância grande demais)' : ''}`);
        this.aoGravar();
        return { ok: true, n: this.falsos.length, pegouNivel };
      }

      // ---------------------------------------------------------------- comandos da tela e do módulo de ajuste
      comando(c) {
        if (c.tipo === 'proc') {
          const d = PROCESSO[c.campo];
          if (!d) return { ok: false, erro: `campo de processo desconhecido: ${c.campo}` };
          let v = Number(c.v); if (!Number.isFinite(v)) return { ok: false, erro: 'valor inválido' };
          if (c.campo === 'vazao') v = Math.sign(v);
          if (c.campo === 'obstaculo' || c.campo === 'cabo') v = v ? 1 : 0;
          this.proc[c.campo] = lim(v, d[0], d[1]);
          if (c.campo === 'nivel') this.proc.vazao = 0;
          if (c.campo === 'cabo') this.log(v ? 'cabo do laço 4–20 mA rompido: transmissor sem alimentação, 0 mA no CLP' : 'cabo do laço 4–20 mA refeito');
          return { ok: true, v: this.proc[c.campo] };
        }
        if (c.tipo === 'param') {
          if (c.id === 'supressao') return this.supressao(Number(c.v) ? 'criar' : 'apagar', (GEO.E - this.proc.nivel) * this.m.cUsado / this.m.cReal);   // atalho da Bancada: usa a distância certa
          const d = MAPA.get(String(c.id));
          if (!d) return { ok: false, erro: `parâmetro desconhecido: ${c.id}` };
          const v = this.limitar(d, c.v);
          if (this.p.sil && d.id === 'modoFalha' && (v === 1 || v === 2)) return { ok: false, erro: 'bloqueado pelo SIL: use < 3.6 mA ou 22 mA' };
          if (this.p.sil && d.id === 'hartMulti' && v === 1) return { ok: false, erro: 'bloqueado pelo SIL' };
          this.p[d.id] = v;
          if (d.id === 'sil' && v === 1) { if (this.p.modoFalha === 1 || this.p.modoFalha === 2) this.p.modoFalha = 0; this.p.hartMulti = 0; }
          this.aoGravar();
          this.log(`${d.menu !== '—' ? d.menu + ' ' : ''}${d.nome} = ${d.opcoes ? d.opcoes[this.p[d.id]] : this.p[d.id].toFixed(d.dec) + (d.un ? ' ' + d.un : '')}`);
          return { ok: true, v: this.p[d.id] };
        }
        if (c.tipo === 'tag') { this.tag = limparTag(c.v) || TAG_RESET; this.aoGravar(); this.log(`1.7 Sensor-TAG = ${this.tag}`); return { ok: true, v: this.tag }; }
        if (c.tipo === 'supressao') return this.supressao(c.acao, c.dist);
        if (c.tipo === 'simular') {         // Service 4.4: força a saída de corrente para testar o laço e o CLP
          if (c.modo === 'parar') { if (this.sim.ativa) this.log('simulação da saída encerrada'); this.sim.ativa = false; return { ok: true }; }
          if (c.modo === 'manter') { if (this.sim.ativa) this.sim.resta = TEMPO_SIMULACAO; return { ok: true }; }
          if (this.m.status === 'desligado') return { ok: false, erro: 'transmissor sem alimentação' };
          const v = Number(c.v); if (!Number.isFinite(v)) return { ok: false, erro: 'valor inválido' };
          this.sim = c.modo === 'mA' ? { ativa: true, modo: 'mA', valor: lim(v, 3.6, 22), resta: TEMPO_SIMULACAO } : { ativa: true, modo: 'pct', valor: lim(v, -10, 110), resta: TEMPO_SIMULACAO };
          this.log(`simulação da saída: ${this.sim.modo === 'mA' ? this.sim.valor.toFixed(2) + ' mA' : this.sim.valor.toFixed(1) + ' %'}`);
          return { ok: true, v: this.sim.valor };
        }
        if (c.tipo === 'reset') {           // Service 4.5
          if (c.qual === 'picos') { this.picos = { dMin: this.m.D, dMax: this.m.D, tMin: this.proc.temp, tMax: this.proc.temp }; this.log('4.5 Reset: valores de pico'); return { ok: true }; }
          for (const d of PARAMETROS) if ('reset' in d) this.p[d.id] = d.reset;
          if (c.qual === 'fabrica') this.p.ajusteEstendido = 0;
          this.tag = TAG_RESET; this.m.semEco = 0;
          this.aoGravar(); this.log(`4.5 Reset (${c.qual === 'fabrica' ? 'default setting' : 'basic adjustment'}): calibração de volta a 0 % = 5,000 m e 100 % = 0,000 m. É preciso calibrar de novo`);
          return { ok: true };
        }
        if (c.tipo === 'cenario') {       // experiências da aula guiada e "Restaurar tudo": volta ao simulador comissionado
          for (const [k, d] of Object.entries(PROCESSO)) this.proc[k] = d[2];
          for (const d of PARAMETROS) if (!d.pref) this.p[d.id] = d.padrao;
          this.tag = TAG_PADRAO; this.falsos = []; this.sim.ativa = false;
          for (const [k, v] of Object.entries(c.proc || {})) if (PROCESSO[k]) this.proc[k] = lim(Number(v), PROCESSO[k][0], PROCESSO[k][1]);
          for (const [k, v] of Object.entries(c.par || {})) if (MAPA.has(k)) this.p[k] = this.limitar(MAPA.get(k), v);
          this.m.semEco = 0; this.m.erro = null; this.m.D = GEO.E - this.proc.nivel;
          this.picos = { dMin: this.m.D, dMax: this.m.D, tMin: this.proc.temp, tMax: this.proc.temp };
          this.aoGravar();
          return { ok: true };
        }
        return { ok: false, erro: `comando desconhecido: ${c.tipo}` };
      }

      // ---------------------------------------------------------------- retrato para a tela e gravação
      retrato() {
        const m = this.m, r3 = (v) => Math.round(v * 1000) / 1000, r1 = (v) => Math.round(v * 10) / 10;
        const curva = [], limiar = [];
        for (let i = 0; i <= 175; i++) { const x = i * 0.02; curva.push(r1(this.curvaDb(x))); limiar.push(r1(this.limiar(x))); }
        return {
          t: r3(this.t),
          proc: Object.assign({}, this.proc, { nivel: r3(this.proc.nivel) }),
          par: Object.assign({}, this.p, { supressao: this.falsos.length ? 1 : 0 }),
          tag: this.tag, falsos: this.falsos,
          med: {
            cReal: r3(m.cReal), cUsado: r3(m.cUsado), status: m.status, erro: m.erro, D: r3(m.D), L: r3(this.nivelIndicado()),
            pct: Math.round(m.pct * 100) / 100, pctNivel: Math.round(m.pctNivel * 100) / 100, altura: r3(this.p.calMin - m.D), escalado: r1(this.escalado()),
            mA: r3(m.mA), bruto: m.bruto, tof: r3(m.tof), semEco: r3(m.semEco), ecoFalso: m.ecoFalso, confiab: Math.round(m.confiab),
            sel: m.sel ? { x: r3(m.sel.x), a: r1(m.sel.a), tipo: m.sel.tipo, dReal: r3(m.sel.dReal) } : null,
            ecos: m.ecos.map((o) => ({ x: r3(o.x), a: r1(o.a), tipo: o.tipo, n: o.n })),
            modoFalha: MODOS_FALHA[this.p.modoFalha].txt,
            picos: { dMin: r3(this.picos.dMin), dMax: r3(this.picos.dMax), tMin: r1(this.picos.tMin), tMax: r1(this.picos.tMax) },
            sim: this.sim.ativa ? { modo: this.sim.modo, valor: this.sim.valor, resta: Math.ceil(this.sim.resta) } : null,
          },
          curva, limiar, clp: this.clp,
        };
      }
    }
    const MENUS = [
      { nome: ['Ajuste básico', 'Basic adjustment'], itens: [
        { tipo: 'cal', nome: ['Calibrar mín.', 'Min. adjustment'], pct: 'calMinPct', dist: 'calMin' },
        { tipo: 'cal', nome: ['Calibração Máx.', 'Max. adjustment'], pct: 'calMaxPct', dist: 'calMax' },
        { tipo: 'lista', nome: ['Produto', 'Medium'], par: 'meio', opcoes: [['Líquido', 'Liquid'], ['Sólido: pó/poeira', 'Solid: Powder/Dust'], ['Sólido: granulado', 'Solid: Granular/Pellets'], ['Sólido: brita/seixo', 'Solid: Ballast/Pebbels']] },
        { tipo: 'lista', nome: ['Forma do reservatório', 'Vessel form'], par: 'forma', opcoes: [['Tanque de armazenamento', 'Storage tank'], ['Tubo tranquilizador', 'Stilling tube'], ['Reservatório aberto', 'Open vessel'], ['Reservatório com agitador', 'Stirred vessel'], ['Silo', 'Silo'], ['Bunker', 'Bunker']] },
        { tipo: 'num', nome: ['Atenuação', 'Damping'], par: 'atenuacao', int: 3, dec: 0, un: 's' },
        { tipo: 'lista', nome: ['Curva de linearização', 'Linearisation curve'], par: 'linearizacao', opcoes: [['Linear', 'Linear'], ['Cilindro deitado', 'Horiz. cylinder'], ['Tanque esférico', 'Spherical tank']] },
        { tipo: 'tag', nome: ['TAG do sensor', 'Sensor-TAG'] },
      ] },
      { nome: ['Display', 'Display'], itens: [
        { tipo: 'lista', nome: ['Valor exibido', 'Displayed value'], par: 'valorExibido', opcoes: [['Altura', 'Height'], ['Distância', 'Distance'], ['Corrente', 'Current'], ['Escalado', 'Scaled'], ['Percentual', 'Percent'], ['Percentual lin.', 'Lin. percent']] },
        { tipo: 'lista', nome: ['Unidade de leitura', 'Display unit'], par: 'unidadeEscala', opcoes: [['Volume  m³', 'Volume  m³'], ['Volume  l', 'Volume  l'], ['Altura  m', 'Height  m'], ['Sem unidade', 'Without unit']] },
        { tipo: 'escala', nome: ['Escalação', 'Scaling'] },
        { tipo: 'lista', nome: ['Iluminação', 'Backlight'], par: 'luz', opcoes: [['Desligado', 'Switched off'], ['Ligado', 'Switched on']] },
      ] },
      { nome: ['Diagnóstico', 'Diagnostics'], itens: [
        { tipo: 'picos', nome: ['Indicador de valor de pico', 'Peak value indicator'] },
        { tipo: 'confiab', nome: ['Segurança de medição', 'Meas. reliability'] },
        { tipo: 'lista', nome: ['Seleção de curva', 'Curve selection'], local: 'curvaSel', opcoes: [['Curva do eco', 'Echo curve'], ['Curva de sinais falsos', 'False echo curve'], ['Curva de tendência', 'Trend curve']] },
        { tipo: 'curva', nome: ['Curva do eco', 'Echo curve'] },
      ] },
      { nome: ['Serviço', 'Service'], itens: [
        { tipo: 'supressao', nome: ['Supressão de sinais de interferência', 'False signal suppression'] },
        { tipo: 'lista', nome: ['Ajuste avançado', 'Extended setting'], par: 'ajusteEstendido', opcoes: [['Nenhum', 'None'], ['Variação rápida de nível', 'Quick level change']] },
        { tipo: 'corrente', nome: ['Saída de corrente', 'Current output'] },
        { tipo: 'simulacao', nome: ['Simulação', 'Simulation'] },
        { tipo: 'reset', nome: ['Reset', 'Reset'] },
        { tipo: 'fixo', nome: ['Unidade de calibração', 'Unit of measurement'], linhas: [['m(d) ▸', 'm(d) ▸']] },
        { tipo: 'lista', nome: ['Idioma', 'Language'], par: 'idioma', opcoes: [['Português', 'Português'], ['English', 'English']] },
        { tipo: 'lista', nome: ['SIL', 'SIL'], par: 'sil', opcoes: [['Não ativado', 'Not activated'], ['Ativado', 'Activated']] },
        { tipo: 'lista', nome: ['Modo operacional HART', 'HART mode'], par: 'hartMulti', opcoes: [['Padrão  Endereço 0', 'Standard  Address 0'], ['Multidrop', 'Multidrop']] },
        { tipo: 'nao', nome: ['Copiar dados do sensor', 'Copy sensor data'], pergunta: ['Copiar dados do sensor?', 'Copy sensor data?'] },
        { tipo: 'nao', nome: ['PIN', 'PIN'], pergunta: ['Ativar agora?', 'Enable?'] },
      ] },
      { nome: ['Info', 'Info'], itens: [
        { tipo: 'fixo', nome: ['Tipo de dispositivo', 'Instrument type'], linhas: [['VEGASON 61', 'VEGASON 61'], ['Número de série', 'Serial number'], ['12345678', '12345678']] },
        { tipo: 'fixo', nome: ['Data de calibração', 'Date of manufacture'], linhas: [['(simulador)', '(simulator)'], ['Versão do software', 'Software version'], ['3.50', '3.50']] },
        { tipo: 'fixo', nome: ['Última alteração através do PC', 'Last change using PC'], linhas: [['—', '—']] },
        { tipo: 'carac', nome: ['Características do sensor', 'Sensor characteristics'], pergunta: ['Exibir agora?', 'Display now?'] },
      ] },
    ];
    const FALHA = { opcoes: [['Manter valor', 'Hold value'], ['20.5 mA', '20.5 mA'], ['22 mA', '22 mA'], ['< 3.6 mA', '< 3.6 mA']], valores: [1, 2, 3, 0] };   // ordem do menu -> valor interno
    const CARAC = [['4-20 mA', '4-20 mA'], ['20-4 mA', '20-4 mA']], IMIN = [['3.8 mA', '3.8 mA'], ['4 mA', '4 mA']], IMAX = [['20 mA', '20 mA'], ['20.5 mA', '20.5 mA']];
    const UNIDADES = ['m³', 'l', 'm', ''];
    const X = {
      alterar: ['Alterar agora?', 'Change now?'], iniciarSim: ['Iniciar a simulação?', 'Start simulation?'], selReset: ['Selecionar reset?', 'Select reset?'],
      criar: ['Criar novo', 'Create new'], atualizar: ['Atualizar', 'Update'], apagar: ['Apagar', 'Delete'],
      distProduto: ['Distância até o produto', 'Sounded distance'], salvos: ['Sinais falsos salvos', 'False signals saved'], apagados: ['Sinais falsos apagados', 'False signals deleted'],
      pegouNivel: ['ATENÇÃO: o nível foi salvo como sinal falso', 'WARNING: level saved as false signal'],
      percentual: ['Percentual', 'Percent'], corrente: ['Corrente', 'Current'], simCurso: ['Simulação em curso', 'Simulation running'], escSair: ['[ESC] encerra', '[ESC] to stop'],
      rBasico: ['Reset', 'Reset'], rFabrica: ['Ajuste de fábrica', 'Default setting'], rPicos: ['Indicador de valor de pico', 'Peak value indicator'],
      resetAgora: ['Executar reset agora?', 'Reset now?'], resetFeito: ['Reset executado', 'Reset done'],
      nao: ['Não simulado', 'Not simulated'], semValor: ['Sem valor de medição', 'No measured value available'], spanPequeno: ['Faixa de calibração muito pequena', 'Adjustment span too small'],
      status: ['Status do dispositivo', 'Sensor status'], dMin: ['Distância mín.:', 'Distance min.:'], dMax: ['Distância máx.:', 'Distance max.:'], tMin: ['Tmín.:', 'T-min.:'], tMax: ['Tmáx.:', 'T-max.:'],
      carac: ['Curva característica:', 'Characteristics:'], modoFalha: ['Modo de falha:', 'Fail.mode:'], iMin: ['Corrente mín.:', 'Min. current:'], iMax: ['Corrente máx.:', 'Max. current:'],
      simulando: ['SIMULAÇÃO', 'SIMULATION'], multidrop: ['Multidrop: 4 mA fixos', 'Multidrop: fixed 4 mA'],
    };
    const CHARS = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-';
    const SESSENTA_MIN = 60 * 60 * 1000;

    function criarModulo({ enviar, estado, agora }) {
      const s = { tela: 'home', m: 0, i: 0, ed: null, fluxo: null, aviso: null, apres: 0, curvaSel: 0, tUlt: agora(), tManter: 0 };
      const E = () => estado();
      const L = () => (E().par.idioma ? 1 : 0);
      const t = (par) => par[L()];
      const f = (v, n) => Number(v).toFixed(n);
      const par = (id, v) => enviar({ tipo: 'param', id, v });
      const avisar = (...linhas) => { s.aviso = linhas; };
      const falhou = (r) => { if (r && r.ok === false) { avisar(r.erro || 'erro'); return true; } return false; };

      // ---------------------------------------------------------------- editores
      function edNum({ titulo, num, valor, int, dec, un, antes = [], depois = [], aoSalvar }) {
        const txt = Math.max(0, Number(valor) || 0).toFixed(dec).padStart(int + (dec ? dec + 1 : 0), '0');
        s.ed = { tipo: 'num', chars: txt.split(''), pos: 0, un, titulo, num, antes, depois, aoSalvar };
      }
      function edLista({ titulo, num, itens, sel, aoSalvar }) { s.ed = { tipo: 'lista', itens, sel: Math.max(0, sel), titulo, num, aoSalvar }; }
      function edTexto({ titulo, num, valor, aoSalvar }) { s.ed = { tipo: 'texto', chars: String(valor).toUpperCase().padEnd(12, ' ').slice(0, 12).split(''), pos: 0, titulo, num, aoSalvar }; }
      const digitos = (ed) => ed.chars.map((c, k) => (c === '.' ? -1 : k)).filter((k) => k >= 0);

      function teclaEdicao(k) {
        const ed = s.ed;
        if (k === 'esc') { s.ed = null; return; }                        // valor não confirmado com [OK] não é salvo
        if (ed.tipo === 'lista') {
          if (k === 'mais' || k === 'seta') ed.sel = (ed.sel + 1) % ed.itens.length;
          else if (k === 'ok') { s.ed = null; ed.aoSalvar(ed.sel); }
          return;
        }
        const pos = ed.tipo === 'num' ? digitos(ed) : ed.chars.map((_, k2) => k2);
        if (k === 'seta') ed.pos = (ed.pos + 1) % pos.length;
        else if (k === 'mais') {
          const ix = pos[ed.pos];
          if (ed.tipo === 'num') ed.chars[ix] = String((Number(ed.chars[ix]) + 1) % 10);
          else ed.chars[ix] = CHARS[(Math.max(0, CHARS.indexOf(ed.chars[ix])) + 1) % CHARS.length];
        } else if (k === 'ok') { s.ed = null; ed.aoSalvar(ed.tipo === 'num' ? parseFloat(ed.chars.join('')) : ed.chars.join('').trimEnd()); }
      }

      // ---------------------------------------------------------------- [OK] sobre um item do menu
      function abrir(it, num) {
        const P = E().par, titulo = t(it.nome);
        if (it.tipo === 'cal') {
          const linhaD = () => ({ t: `${f(E().par[it.dist], 3)} m(d)` }), linhaP = () => ({ t: `${f(E().par[it.pct], 2)} %` });
          edNum({ titulo, num, valor: P[it.pct], int: 3, dec: 2, un: '%', depois: [{ t: '=' }, linhaD()], aoSalvar: (v) => {
            if (falhou(par(it.pct, v))) return;
            edNum({ titulo, num, valor: E().par[it.dist], int: 1, dec: 3, un: 'm(d)', antes: [linhaP(), { t: '=' }], aoSalvar: (v2) => { falhou(par(it.dist, v2)); } });
          } });
        } else if (it.tipo === 'lista') {
          const atual = it.local ? s[it.local] : P[it.par];
          edLista({ titulo, num, itens: it.opcoes.map(t), sel: atual, aoSalvar: (ix) => { if (it.local) s[it.local] = ix; else falhou(par(it.par, ix)); } });
        } else if (it.tipo === 'num') edNum({ titulo, num, valor: P[it.par], int: it.int, dec: it.dec, un: it.un, aoSalvar: (v) => { falhou(par(it.par, v)); } });
        else if (it.tipo === 'tag') edTexto({ titulo, num, valor: E().tag, aoSalvar: (v) => { falhou(enviar({ tipo: 'tag', v })); } });
        else if (it.tipo === 'escala') {
          const un = UNIDADES[P.unidadeEscala];
          edNum({ titulo, num, valor: P.escala0, int: 4, dec: 1, un, antes: [{ t: '0 % =' }], aoSalvar: (v) => {
            if (falhou(par('escala0', v))) return;
            edNum({ titulo, num, valor: E().par.escala100, int: 4, dec: 1, un, antes: [{ t: '100 % =' }], aoSalvar: (v2) => { falhou(par('escala100', v2)); } });
          } });
        } else if (it.tipo === 'corrente') {
          const lista = (rot, opc, sel, salvar, prox) => edLista({ titulo: `${titulo} · ${t(rot)}`, num, itens: opc.map(t), sel, aoSalvar: (ix) => { if (falhou(salvar(ix))) return; if (prox) prox(); } });
          const falhas = FALHA.valores.map((v, k) => ({ v, k })).filter((o) => !(E().par.sil && (o.v === 1 || o.v === 2)));      // SIL bloqueia Manter valor e 20.5 mA
          lista(X.carac, CARAC, P.caracteristica, (ix) => par('caracteristica', ix), () =>
            edLista({ titulo: `${titulo} · ${t(X.modoFalha)}`, num, itens: falhas.map((o) => t(FALHA.opcoes[o.k])), sel: falhas.findIndex((o) => o.v === E().par.modoFalha), aoSalvar: (ix) => {
              if (falhou(par('modoFalha', falhas[ix].v))) return;
              lista(X.iMin, IMIN, E().par.iMinSel, (i2) => par('iMinSel', i2), () => lista(X.iMax, IMAX, E().par.iMaxSel, (i3) => par('iMaxSel', i3), null));
            } }));
        } else if (it.tipo === 'supressao') {
          edLista({ titulo, num, itens: [t(X.criar), t(X.atualizar), t(X.apagar)], sel: 0, aoSalvar: (ix) => {
            if (ix === 2) { if (!falhou(enviar({ tipo: 'supressao', acao: 'apagar' }))) avisar(t(X.apagados)); return; }
            edNum({ titulo, num, valor: E().med.D, int: 1, dec: 3, un: 'm(d)', antes: [{ t: t(X.distProduto), p: true }], aoSalvar: (v) => {
              const r = enviar({ tipo: 'supressao', acao: ix === 1 ? 'atualizar' : 'criar', dist: v });
              if (falhou(r)) return;
              if (r.pegouNivel) avisar(`${t(X.salvos)}: ${r.n}`, t(X.pegouNivel)); else avisar(`${t(X.salvos)}: ${r.n}`);
            } });
          } });
        } else if (it.tipo === 'simulacao') {
          edLista({ titulo, num, itens: [t(X.percentual), t(X.corrente)], sel: 0, aoSalvar: (ix) => {
            const mA = ix === 1;
            edNum({ titulo, num, valor: mA ? E().med.mA : Math.min(100, Math.max(0, E().med.pct)), int: mA ? 2 : 3, dec: mA ? 2 : 1, un: mA ? 'mA' : '%', aoSalvar: (v) => {
              if (!falhou(enviar({ tipo: 'simular', modo: mA ? 'mA' : 'pct', v }))) s.fluxo = { tipo: 'sim', titulo, num };
            } });
          } });
        } else if (it.tipo === 'reset') {
          edLista({ titulo, num, itens: [t(X.rBasico), t(X.rFabrica), t(X.rPicos)], sel: 0, aoSalvar: (ix) => {
            s.fluxo = { tipo: 'confirma', titulo, num, texto: [['Reset', 'Reset'], X.rFabrica, X.rPicos][ix], sim: () => { if (!falhou(enviar({ tipo: 'reset', qual: ['basico', 'fabrica', 'picos'][ix] }))) avisar(t(X.resetFeito)); } };
          } });
        } else if (it.tipo === 'carac') s.fluxo = { tipo: 'carac', titulo, num };
        else if (it.tipo === 'nao' || it.tipo === 'curva') avisar(t(X.nao));
        // 'picos', 'confiab' e 'fixo' só mostram
      }

      // ---------------------------------------------------------------- teclas: 'ok' | 'seta' | 'mais' | 'esc'
      function tecla(k) {
        s.tUlt = agora();
        if (E().med.status === 'desligado') return;                       // sem o laço, o módulo está apagado
        if (E().med.sim && agora() - s.tManter > 4000) { s.tManter = agora(); enviar({ tipo: 'simular', modo: 'manter' }); }   // a simulação conta 10 min desde a última tecla
        if (s.aviso) { s.aviso = null; return; }
        if (s.ed) return teclaEdicao(k);
        if (s.fluxo) {
          const fl = s.fluxo;
          if (fl.tipo === 'sim') { if (k === 'esc') { s.fluxo = null; enviar({ tipo: 'simular', modo: 'parar' }); } return; }
          if (fl.tipo === 'confirma') { s.fluxo = null; if (k === 'ok') fl.sim(); return; }
          s.fluxo = null; return;
        }
        if (s.tela === 'home') { if (k === 'ok') s.tela = 'menu'; else if (k === 'seta') s.apres = (s.apres + 1) % 2; return; }
        if (s.tela === 'menu') {
          if (k === 'seta') s.m = (s.m + 1) % MENUS.length; else if (k === 'ok') { s.tela = 'item'; s.i = 0; } else if (k === 'esc') s.tela = 'home';
          return;
        }
        const itens = MENUS[s.m].itens;
        if (k === 'esc') s.tela = 'menu';
        else if (k === 'seta') s.i = (s.i + 1) % itens.length;
        else if (k === 'ok') abrir(itens[s.i], `${s.m + 1}.${s.i + 1}`);
      }

      // ---------------------------------------------------------------- o valor da tela de medição
      function valorPrincipal() {
        const e = E(), m = e.med, P = e.par;
        if (m.status === 'desligado') return { apagado: true, valor: '', un: '' };
        if (m.status === 'falha') return { erro: m.erro, texto: t(m.erro === 'E017' ? X.spanPequeno : X.semValor), valor: m.erro, un: '' };
        const v = [[f(m.altura, 3), 'm'], [f(m.D, 3), 'm(d)'], [f(m.mA, 2), 'mA'], [f(m.escalado, 1), UNIDADES[P.unidadeEscala]], [f(m.pctNivel, 1), '%'], [f(m.pct, 1), '%']][P.valorExibido];
        return { valor: v[0], un: v[1], pct: m.pct, sim: !!m.sim };
      }

      // ---------------------------------------------------------------- o que o visor mostra agora
      function vista(it) {
        const e = E(), P = e.par, m = e.med, seta = (x) => `${x} ▸`;
        switch (it.tipo) {
          case 'cal': return [{ t: `${f(P[it.pct], 2)} %` }, { t: '=' }, { t: `${f(P[it.dist], 3)} m(d)` }, { t: `${f(m.D, 3)} m(d)`, p: true, d: true }];
          case 'lista': return [{ t: seta(t(it.opcoes[it.local ? s[it.local] : P[it.par]])) }];
          case 'num': return [{ t: `${f(P[it.par], it.dec)} ${it.un}`, g: true }];
          case 'tag': return [{ t: e.tag, g: true }];
          case 'escala': return [{ t: `0 % = ${f(P.escala0, 1)} ${UNIDADES[P.unidadeEscala]}` }, { t: `100 % = ${f(P.escala100, 1)} ${UNIDADES[P.unidadeEscala]}` }];
          case 'picos': return [{ t: `${t(X.dMin)} ${f(m.picos.dMin, 3)} m(d)`, p: true, e: true }, { t: `${t(X.dMax)} ${f(m.picos.dMax, 3)} m(d)`, p: true, e: true }, { t: `${t(X.tMin)} ${f(m.picos.tMin, 1)} °C`, p: true, e: true }, { t: `${t(X.tMax)} ${f(m.picos.tMax, 1)} °C`, p: true, e: true }];
          case 'confiab': return [{ t: `${m.confiab} dB`, g: true }, { t: t(X.status), p: true }, { t: m.erro || 'OK' }];
          case 'supressao': return [{ t: t(X.alterar) }];
          case 'corrente': return [{ t: `${t(X.carac)} ${t(CARAC[P.caracteristica])} ▸`, p: true, e: true }, { t: `${t(X.modoFalha)} ${t(FALHA.opcoes[FALHA.valores.indexOf(P.modoFalha)])} ▸`, p: true, e: true }, { t: `${t(X.iMin)} ${t(IMIN[P.iMinSel])} ▸`, p: true, e: true }, { t: `${t(X.iMax)} ${t(IMAX[P.iMaxSel])} ▸`, p: true, e: true }];
          case 'simulacao': return [{ t: t(X.iniciarSim) }];
          case 'reset': return [{ t: t(X.selReset) }];
          case 'fixo': return it.linhas.map((l) => ({ t: t(l) }));
          case 'nao': case 'carac': return [{ t: t(it.pergunta) }];
          default: return [];
        }
      }

      function tela() {
        const e = E(), m = e.med;
        if (m.status === 'desligado') { s.tela = 'home'; s.ed = null; s.fluxo = null; s.aviso = null; return { apagado: true, titulo: '', num: '', linhas: [] }; }
        if (s.tela !== 'home' && agora() - s.tUlt > SESSENTA_MIN) { s.tela = 'home'; s.ed = null; s.fluxo = null; s.aviso = null; }      // volta sozinho depois de 60 min
        if (s.fluxo && s.fluxo.tipo === 'sim' && !m.sim) s.fluxo = null;                                                                  // a simulação acabou sozinha
        const luz = !!e.par.luz;
        if (s.aviso) return { luz, titulo: '', num: '', linhas: s.aviso.map((x) => ({ t: x })) };
        if (s.ed) {
          const ed = s.ed;
          if (ed.tipo === 'lista') return { luz, titulo: ed.titulo, num: ed.num, lista: { itens: ed.itens, sel: ed.sel }, linhas: [] };
          const ix = (ed.tipo === 'num' ? digitos(ed) : ed.chars.map((_, k) => k))[ed.pos];
          return { luz, titulo: ed.titulo, num: ed.num, linhas: [...(ed.antes || []), { t: ed.chars.join('') + (ed.un ? ' ' + ed.un : ''), cur: ix, g: ed.tipo === 'texto' }, ...(ed.depois || [])] };
        }
        if (s.fluxo) {
          const fl = s.fluxo;
          if (fl.tipo === 'sim') return { luz, titulo: fl.titulo, num: fl.num, linhas: [{ t: t(X.simCurso), p: true }, { t: m.sim.modo === 'mA' ? `${f(m.sim.valor, 2)} mA` : `${f(m.sim.valor, 1)} %`, g: true }, { t: `${f(m.mA, 2)} mA · ${t(X.escSair)}`, p: true }] };
          if (fl.tipo === 'confirma') return { luz, titulo: fl.titulo, num: fl.num, linhas: [{ t: t(fl.texto), p: true }, { t: t(X.resetAgora) }] };
          return { luz, titulo: fl.titulo, num: fl.num, linhas: [['Conexão: G1½ PVDF', 'Process fitting: G1½ PVDF'], ['Vedação: EPDM', 'Seal: EPDM'], ['Faixa: 5 m', 'Measuring range: 5 m'], ['4…20 mA/HART 2 fios', '4…20 mA/HART two-wire'], ['Entrada: M20x1,5', 'Cable entry: M20x1.5']].map((l) => ({ t: t(l), p: true, e: true })) };
        }
        if (s.tela === 'home') {
          const v = valorPrincipal();
          if (v.erro) return { luz, titulo: e.tag, num: '', linhas: [{ t: v.erro, g: true, pisca: true }, { t: v.texto, p: true }] };
          const linhas = [{ t: `${v.valor} ${v.un}`.trim(), g: true }];
          if (m.sim) linhas.push({ t: t(X.simulando), p: true, pisca: true }); else if (e.par.hartMulti) linhas.push({ t: t(X.multidrop), p: true });
          return { luz, titulo: e.tag, num: '', linhas, barra: s.apres === 1 ? Math.min(1, Math.max(0, m.pct / 100)) : null };
        }
        if (s.tela === 'menu') return { luz, titulo: '', num: String(s.m + 1), lista: { itens: MENUS.map((x) => t(x.nome)), sel: s.m }, linhas: [] };
        const it = MENUS[s.m].itens[s.i], base = { luz, titulo: t(it.nome), num: `${s.m + 1}.${s.i + 1}` };
        if (it.tipo === 'curva') return Object.assign(base, { titulo: t(MENUS[2].itens[2].opcoes[s.curvaSel]), curva: ['eco', 'falso', 'tendencia'][s.curvaSel], linhas: s.curvaSel === 2 ? [{ t: t(X.nao) }] : [] });
        return Object.assign(base, { linhas: vista(it) });
      }

      return { tecla, tela, valorPrincipal, estadoInterno: s };
    }


    INST.Vega = Nucleo; INST.vegaModulo = criarModulo; INST.VEGA_PAR = PARAMETROS;
  }

  // ================================================================ Smar LD301
  {
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    // Ruído de medição com gerador próprio (mulberry32): o núcleo é determinístico e pode ser testado.
    let semente = 0x2F6E2B1;
    function aleatorio() { semente = (semente + 0x6D2B79F5) | 0; let t = Math.imul(semente ^ (semente >>> 15), 1 | semente); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function gauss() { return (aleatorio() + aleatorio() + aleatorio() + aleatorio() - 2) * 0.87; }

    // ------------------------------------------------------------ unidades
    // Pressão: fator a partir de mmH2O.  Temperatura: funções a partir de °C.
    const UN_PRESSAO = { mmH2O: 1, mH2O: 1e-3, inH2O: 0.0393701, kPa: 0.00980665, mbar: 0.0980665, bar: 9.80665e-5, psi: 0.00142233, 'kgf/cm2': 1e-4 };
    const UN_TEMP = {
      '°C': { de: c => c, para: v => v },
      '°F': { de: c => c * 1.8 + 32, para: v => (v - 32) / 1.8 },
      K: { de: c => c + 273.15, para: v => v - 273.15 },
    };

    /** Formata um número para o LCD de 4½ dígitos (máx. ±19999). */
    function fmtLcd(v, casas = 2) {
      if (v == null || !Number.isFinite(v)) return '----';
      let c = casas;
      while (c > 0 && Math.abs(v) * 10 ** c >= 19999.5) c--;
      if (Math.abs(v) >= 19999.5) return v > 0 ? 'OFL' : '-OFL';
      return v.toFixed(c);
    }

    // ============================================================ AJUSTE LOCAL
    /**
     * Máquina de estados do ajuste local com chave magnética.
     *   Z — entra na árvore e PERCORRE as opções do ramo atual;
     *   S — ATUA na opção mostrada (entra no ramo, incrementa, grava…).
     * Tipos de item: menu · op (grava e volta) · acao · valor (▲ ▼ SAVE ESC) · esc · quit
     */
    class AjusteLocal {
      constructor(raizFn) { this.raizFn = raizFn; this.sair(); }

      sair() { this.ativo = false; this.pilha = []; this.flash = null; this.ocioso = 0; }
      get quadro() { return this.pilha[this.pilha.length - 1]; }
      abrir(itens, extra = {}) { this.pilha.push({ itens, i: 0, ...extra }); }
      piscar(txt) { this.flash = { txt, t: 1.3 }; }

      tick(dt) {
        if (this.flash && (this.flash.t -= dt) <= 0) this.flash = null;
        if (this.ativo && (this.ocioso += dt) > 90) this.sair();     // sem chave por 90 s: volta à monitoração
      }

      Z() {
        this.ocioso = 0;
        if (!this.ativo) { this.ativo = true; this.pilha = []; this.abrir(this.raizFn()); return; }
        const q = this.quadro;
        q.i = (q.i + 1) % q.itens.length;
        q.rep = 0;
      }

      S(repetido = false) {
        if (!this.ativo) return;
        this.ocioso = 0;
        const q = this.quadro, it = q.itens[q.i];
        switch (it.t) {
          case 'menu': {
            const itens = it.itens();
            this.abrir(itens);
            const atual = itens.findIndex(x => x.atual);
            if (atual >= 0) this.quadro.i = atual;
            break;
          }
          case 'esc': this.pilha.pop(); if (!this.pilha.length) this.sair(); break;
          case 'quit': this.sair(); break;
          case 'acao': this.piscar(it.fn() || 'DONE'); break;
          case 'op': it.fn(); this.pilha.pop(); this.piscar('SAVED'); break;
          case 'valor':
            this.abrir([
              { t: 'inc', r: it.r, seta: 'cima' }, { t: 'dec', r: it.r, seta: 'baixo' },
              { t: 'save', r: 'SAVE' }, { t: 'esc', r: 'ESC' },
            ], { tmp: it.get(), val: it });
            break;
          case 'inc': case 'dec': {
            q.rep = repetido ? (q.rep || 0) + 1 : 0;                        // chave mantida no orifício: acelera
            const mult = q.rep > 25 ? 50 : q.rep > 8 ? 10 : 1;
            q.tmp = clamp(q.tmp + (it.t === 'inc' ? 1 : -1) * q.val.passo * mult, q.val.min, q.val.max);
            q.tmp = Math.round(q.tmp / q.val.passo) * q.val.passo;
            break;
          }
          case 'save': { const erro = q.val.set(q.tmp); this.pilha.pop(); this.piscar(erro || 'SAVED'); break; }
        }
      }

      /** O que o LCD mostra enquanto o ajuste local está ativo. */
      tela() {
        if (this.flash) return { num: '', alfa: this.flash.txt, menu: true };
        if (!this.ativo) return null;
        const q = this.quadro, it = q.itens[q.i];
        const num = q.val ? fmtLcd(q.tmp, q.val.casas ?? 1) : (it.num ? it.num() : '');
        return { num, alfa: it.r, seta: it.seta || null, menu: true, repetir: it.t === 'inc' || it.t === 'dec' };
      }
    }

    /**
     * CHAVE MAGNÉTICA — comportamento do instrumento real: a chave é COLOCADA no orifício e fica lá.
     *   Ajuste local COMPLETO: em Z as opções vão passando sozinhas; tire a chave na opção desejada e
     *                          coloque em S para atuar. Em ▲/▼, S mantido incrementa cada vez mais rápido.
     *   Ajuste local SIMPLES (jumper de fábrica): Z por ~2 s = zero com referência; S por ~2 s = span com referência.
     *   Proteção de escrita (jumper): nada é alterado.
     * Os tempos (1,4 s por opção; 2 s no ajuste simples) são aproximados.
     */
    const ChaveMagnetica = {
      modoLocal() { return this.protecaoEscrita ? 'protegido' : (this.ajusteLocal || 'completo'); },
      colocarChave(c) {
        this.chave = (c === 'Z' || c === 'S') ? c : null;
        this.tChave = 0; this.nChave = 0; this.feitoSimples = false;
        if (!this.chave || !this.ligado) return;
        if (this.modoLocal() === 'completo') { if (this.chave === 'Z') this.menu.Z(); else this.menu.S(false); }
      },
      tickChave(dt) {
        if (!this.chave || !this.ligado) return;
        this.tChave += dt;
        const modo = this.modoLocal();
        if (modo === 'completo') {
          if (this.chave === 'Z') { if (this.tChave >= 1.4) { this.tChave = 0; this.menu.Z(); } }
          else if (this.menu.tela()?.repetir && this.tChave >= (this.nChave === 0 ? 0.6 : this.nChave > 5 ? 0.08 : 0.2)) { this.tChave = 0; this.nChave++; this.menu.S(true); }
        } else if (!this.feitoSimples && this.tChave >= (modo === 'simples' ? 2 : 0.4)) {
          this.feitoSimples = true;
          this.menu.piscar(modo === 'simples' && this.ajusteSimples ? this.ajusteSimples(this.chave) : modo === 'protegido' ? 'PROT' : 'LOCK');
        }
      },
    };

    const ESC = { t: 'esc', r: 'ESC' };
    /** Ramo de escolha: lista as opções; S grava a opção mostrada. */
    function escolha(r, opcoes, get, set, rotulo = o => String(o)) {
      return { t: 'menu', r, itens: () => [...opcoes.map(o => ({ t: 'op', r: rotulo(o), atual: get() === o, fn: () => set(o) })), ESC] };
    }

    // ============================================================ BASE DOS TRANSMISSORES
    class Transmissor {
      constructor(fixo, cfgFabrica, cfgComissionado) {
        Object.assign(this, fixo);
        this.cfgFabrica = cfgFabrica;
        this.cfgComissionado = cfgComissionado;
        this.CAMPOS = Object.keys(cfgFabrica);
        Object.assign(this, cfgComissionado);
        this.falha = null;          // falha injetada pelo instrutor
        this.simul = null;          // corrente fixa do teste de malha (SIMUL)
        this.pv = 0; this.pct = 0; this.out = 0; this.mA = 4;
        this.ligado = true; this.sat = false; this.sfail = false;
        this.relogio = 0;
        this.menu = new AjusteLocal(() => this.arvore());
      }

      exportar() { return Object.fromEntries(this.CAMPOS.map(k => [k, this[k]])); }
      importar(c) { for (const k of this.CAMPOS) if (c && c[k] !== undefined) this[k] = c[k]; }
      fabrica() { Object.assign(this, this.cfgFabrica); this.simul = null; this.chave = null; this.menu.sair(); }
      comissionar() { Object.assign(this, this.cfgComissionado); this.simul = null; this.falha = null; this.chave = null; this.menu.sair(); }

      /** Converte % da faixa em corrente, aplicando NE43. */
      corrente(out) {
        let mA = 4 + 0.16 * out;
        this.sat = mA < 3.8 || mA > 20.5;
        mA = clamp(mA, 3.8, 20.5);                               // saturação
        if (this.sfail) mA = this.falhaAlta ? 21.0 : 3.6;        // alarme de falha
        if (this.simul != null) mA = this.simul;                 // teste de malha
        // limitação de carga: fonte − carga de 250 Ω precisa deixar 12 V nos bornes do transmissor
        this.vFonte = this.falha === 'fonte' ? 14 : 24;
        const iMax = Math.max((this.vFonte - 12) / 250 * 1000, 0);
        this.limitado = mA > iMax;
        return this.limitado ? iMax : mA;
      }

      validarFaixa(lrv, urv) {
        if (lrv < this.lrl || lrv > this.url || urv < this.lrl || urv > this.url) return 'LIMIT';
        if (Math.abs(urv - lrv) < this.spanMin) return 'SPAN';
        return null;
      }
      setLrv(v) { const e = this.validarFaixa(v, this.urv); if (!e) this.lrv = v; return e; }
      setUrv(v) { const e = this.validarFaixa(this.lrv, v); if (!e) this.urv = v; return e; }

      /** ZERO com referência: o valor aplicado agora passa a ser 4 mA; o span é mantido. */
      zeroComReferencia() {
        const span = this.urv - this.lrv;
        const lrv = this.pv, urv = Math.min(lrv + span, this.url);
        const e = this.validarFaixa(lrv, urv);
        if (e) return e;
        this.lrv = lrv; this.urv = urv;
        return 'DONE';
      }
      /** SPAN com referência: o valor aplicado agora passa a ser 20 mA. */
      spanComReferencia() { return this.setUrv(this.pv) || 'DONE'; }
      /** Ajuste local simples: Z = zero, S = span (sempre com referência). */
      ajusteSimples(chave) { const r = chave === 'Z' ? this.zeroComReferencia() : this.spanComReferencia(); return r === 'DONE' ? (chave === 'Z' ? 'ZERO' : 'SPAN') : r; }

      /** Configuração vinda do configurador: os jumpers são de hardware; o resto respeita a proteção de escrita. */
      configurarSeguro(campo, valor) {
        if (campo === 'ajusteLocal') { if (!['simples', 'completo', 'desabilitado'].includes(valor)) return 'JUMPER'; this.ajusteLocal = valor; this.menu.sair(); return null; }
        if (campo === 'protecaoEscrita') { this.protecaoEscrita = !!valor; this.menu.sair(); return null; }
        if (this.protecaoEscrita) return 'PROT';
        return this.configurar(campo, valor);
      }

      ramoSimul() {
        return {
          t: 'menu', r: 'SIMUL', itens: () => [
            ...[4, 8, 12, 16, 20].map(v => ({ t: 'acao', r: 'mA', num: () => fmtLcd(v, 2), fn: () => { this.simul = v; return 'FIX'; } })),
            { t: 'op', r: 'OFF', fn: () => { this.simul = null; } }, ESC,
          ],
        };
      }

      /** Tela do LCD: alterna LCD_1 e LCD_2 a cada 3 s; mensagens de diagnóstico têm prioridade. */
      tela() {
        if (!this.ligado) return { num: '', alfa: '', apagado: true };
        const m = this.menu.tela();
        if (m) return m;
        const qual = (this.lcd2 !== 'NONE' && Math.floor(this.relogio / 3) % 2) ? this.lcd2 : this.lcd1;
        const [valor, casas, alfa] = this.variavel(qual);
        const t = { num: fmtLcd(valor, casas), alfa, fix: this.simul != null };
        const pisca = Math.floor(this.relogio * 1.5) % 2;
        if (this.sfail && pisca) t.alfa = this.msgFalha;
        else if (this.sat && pisca) t.alfa = 'SAT';
        return t;
      }

      resumo() {
        return {
          tag: this.tag, tipo: this.tipo, modelo: this.modelo, desc: this.desc,
          mA: this.mA, pct: this.pct, out: this.out, pv: this.pv, ligado: this.ligado,
          sat: this.sat, sfail: this.sfail, falha: this.falha, simul: this.simul,
          lcd: this.tela(), cfg: this.exportar(), lim: { lrl: this.lrl, url: this.url, spanMin: this.spanMin },
          chave: this.chave || null, modoLocal: this.modoLocal(), limitado: !!this.limitado,
          // o que o multímetro mede: fonte 24 Vcc, carga de 250 Ω no cartão do CLP
          malha: { vFonte: this.vFonte || 24, rCarga: 250, vCarga: this.mA * 0.25,
            vBornes: this.falha === 'fio' ? 0 : this.falha === 'invertido' ? -(this.vFonte || 24) : (this.vFonte || 24) - this.mA * 0.25 },
        };
      }
    }

    // ============================================================ LD301 — pressão / nível / vazão
    class LD301 extends Transmissor {
      constructor(fixo, fab, com) { super({ tipo: 'LD301', msgFalha: 'SFAIL', ...fixo }, fab, com); }

      fator() { return UN_PRESSAO[this.unidade] || 1; }

      /** Função de transferência: % da pressão → % da saída. */
      funcao(pct) {
        const x = clamp(pct, -2, 110);
        if (this.func === 'LINEAR') return x;
        if (x <= 0) return 0;
        const y = this.func === 'SQR' ? 10 * Math.sqrt(x) : this.func === 'SQR3' ? 0.1 * Math.sqrt(x ** 3) : 0.001 * Math.sqrt(x ** 5);
        return (this.func === 'SQR' && y < this.corte) ? 0 : y;      // corte de baixa vazão
      }

      /** @param {number} dt @param {number} x pressão aplicada ao sensor (mmH2O) @param {number} dtReal */
      step(dt, x, dtReal) {
        this.relogio += dtReal; this.menu.tick(dtReal); this.tickChave(dtReal);
        if (this.falha === 'fio' || this.falha === 'invertido') { this.ligado = false; this.mA = 0; this.menu.sair(); return; }   // malha aberta ou polaridade invertida (protegido): sem corrente
        this.ligado = true;
        let s = x;
        if (this.falha === 'entupido') { if (this._preso == null) this._preso = x; s = this._preso; } else this._preso = null;
        if (this.falha === 'deriva') s += this.url * 0.012;          // deriva de zero do sensor
        s += gauss() * this.ruido * (1 + Math.abs(x) / this.url * 4);
        s -= this.trimZero;                                          // correção do ZTRIM
        s = clamp(s, this.lrl * 1.1, this.url * 1.1);
        const tau = this.damp + 0.1;                                 // + resposta intrínseca do sensor
        this.pv += (s - this.pv) * (1 - Math.exp(-dt / tau));
        this.pct = (this.pv - this.lrv) / (this.urv - this.lrv) * 100;
        this.out = this.funcao(this.pct);
        this.sfail = this.falha === 'sensor';
        this.mA = this.corrente(this.out);
      }

      variavel(v) {
        switch (v) {
          case 'ImA': return [this.mA, 2, 'mA'];
          case 'OUT%': return [this.out, 1, '%'];
          case 'PV%': return [this.pct, 1, 'PV%'];
          case 'PV': if (this.pvUser) return [this.out / 100 * this.pvUser.max, 2, this.pvUser.un]; // unidade do usuário
          // sem unidade do usuário, PV = pressão
          default: return [this.pv * this.fator(), 2, this.unidade.slice(0, 5)];
        }
      }

      arvore() {
        const f = () => this.fator();
        const passo = () => (this.unidade === 'mmH2O' ? 1 : this.unidade === 'inH2O' || this.unidade === 'mbar' ? 0.1 : 0.01);
        const casas = () => (this.unidade === 'mmH2O' ? 0 : this.unidade === 'bar' || this.unidade === 'kgf/cm2' || this.unidade === 'psi' ? 3 : 2);
        const vars = ['PV', 'PV%', 'OUT%', 'PRES', 'ImA'];
        const faixa = (r, get, set) => ({
          t: 'valor', r, num: () => fmtLcd(get() * f(), casas()), get: () => get() * f(), set: v => set(v / f()),
          passo: passo(), min: this.lrl * f(), max: this.url * f(), casas: casas(),
        });
        return [
          this.ramoSimul(),
          {
            t: 'menu', r: 'CONF', itens: () => [
              escolha('LCD_1', vars, () => this.lcd1, v => { this.lcd1 = v; }),
              escolha('LCD_2', [...vars, 'NONE'], () => this.lcd2, v => { this.lcd2 = v; }),
              {
                t: 'menu', r: 'RANGE', itens: () => [
                  escolha('UNIT', Object.keys(UN_PRESSAO), () => this.unidade, v => { this.unidade = v; }, u => u.slice(0, 5)),
                  { t: 'acao', r: 'ZERO', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.zeroComReferencia() },
                  { t: 'acao', r: 'SPAN', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.spanComReferencia() },
                  faixa('LRV', () => this.lrv, v => this.setLrv(v)),
                  faixa('URV', () => this.urv, v => this.setUrv(v)),
                  { t: 'valor', r: 'DAMP', num: () => fmtLcd(this.damp, 1), get: () => this.damp, set: v => { this.damp = v; }, passo: 0.1, min: 0, max: 128, casas: 1 },
                  ESC,
                ],
              },
              escolha('FUNCT', ['LINEAR', 'SQR', 'SQR3', 'SQR5'], () => this.func, v => { this.func = v; }),
              ESC,
            ],
          },
          { t: 'menu', r: 'TRIM', itens: () => [{ t: 'acao', r: 'ZTRIM', num: () => fmtLcd(this.pv * f(), casas()), fn: () => this.ztrim() }, ESC] },
          { t: 'quit', r: 'QUIT' },
        ];
      }

      /** ZTRIM: zera a leitura do sensor (só faça com pressão ZERO aplicada). */
      ztrim() { this.trimZero += this.pv; this.pv = 0; return 'DONE'; }

      configurar(campo, valor) {
        const n = Number(valor);
        switch (campo) {
          case 'lrv': return this.setLrv(n / this.fator());
          case 'urv': return this.setUrv(n / this.fator());
          case 'damp': if (!(n >= 0 && n <= 128)) return 'LIMIT'; this.damp = n; return null;
          case 'unidade': if (!UN_PRESSAO[valor]) return 'UNIT'; this.unidade = valor; return null;
          case 'func': if (!['LINEAR', 'SQR', 'SQR3', 'SQR5'].includes(valor)) return 'FUNCT'; this.func = valor; return null;
          case 'lcd1': case 'lcd2': this[campo] = valor; return null;
          case 'falhaAlta': this.falhaAlta = !!valor; return null;
          case 'simul': this.simul = valor === null || valor === '' ? null : clamp(n, 3.6, 21); return null;
          case 'ztrim': this.ztrim(); return null;
          case 'zero': { const r = this.zeroComReferencia(); return r === 'DONE' ? null : r; }
          case 'span': { const r = this.spanComReferencia(); return r === 'DONE' ? null : r; }
          default: return 'CAMPO';
        }
      }

      resumo() {
        const r = super.resumo();
        r.fator = this.fator(); r.unidades = Object.keys(UN_PRESSAO); r.pvUser = this.pvUser || null;
        r.funcoes = ['LINEAR', 'SQR', 'SQR3', 'SQR5']; r.vars = ['PV', 'PV%', 'OUT%', 'PRES', 'ImA'];
        r.falhas = [['fio', 'Fio da malha rompido'], ['invertido', 'Polaridade invertida'], ['fonte', 'Fonte da malha fraca (14 V)'], ['sensor', 'Falha do sensor (SFAIL)'], ['deriva', 'Deriva de zero'], ['entupido', 'Tomada de impulso entupida']];
        return r;
      }
    }


    Object.assign(LD301.prototype, ChaveMagnetica);
    INST.LD301 = LD301; INST.UN_PRESSAO = UN_PRESSAO;
  }
  if (typeof module !== 'undefined') module.exports = SIM;
})(typeof globalThis !== 'undefined' ? globalThis : this);
