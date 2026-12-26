/* Bancada CFW500 - a MESA DE COMANDOS do óculos: as teclas da HMI do inversor e os ajustes da bancada dentro da realidade virtual.
 * Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela, e o que a
 * pessoa aperta de óculos é apertado aqui, de verdade (a bancada do óculos acompanha pelo mesmo caminho de sempre, js/vr-eco.js).
 * Script comum (esta tela é montada assim): o app.js traz o módulo do núcleo por import() e chama SIM.ligarMesaVR(modulo, {...}). */
(function (g) {
  'use strict';
  const SIM = g.SIM, $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked);
  SIM.ligarMesaVR = function (m, { banc, sala, br, monCor }) {
    const tecla = (t, txt, cor, w) => ({ id: 'k' + t, segura: `.tc[data-t=${t}]`, txt, cor, w });
    const leitura = () => { const inv = banc.inv, on = !!(inv && inv.vivo); return [on ? `Saída ${br(Math.abs(inv.fOut), 1)} Hz · ${br(banc.iLinha, 1)} A` : 'Inversor sem alimentação', `Motor ${br(banc.motor.rpm, 0)} rpm · carga ${Math.round(banc.motor.carga * 100)} %`]; };
    return m.ligarMesa({
      titulo: 'Bancada WEG CFW500', sala,
      paginas: [
        { nome: 'Inversor CFW500', col: 4, visor: leitura,
          itens: [
            tecla('esc', 'BACK / ESC'), tecla('up', '▲'), tecla('down', '▼'), tecla('enter', 'MENU / ENTER'),
            tecla('giro', '↻ Sentido'), tecla('locrem', 'LOC / REM'), tecla('jog', 'JOG', null, 2),
            tecla('i', 'I · Gira', 'verde', 2), tecla('o', 'O · Para', 'vermelho', 2),
          ] },
        { nome: 'Corrente de partida', col: 4,
          visor: () => { const r = banc.reg, a = r.rede, c = r.inv, k = a && c && a.fim && c.fim && c.pico > 0.05 ? a.pico / c.pico : 0;
            return ['Direta: ' + (monCor ? monCor.resumo('rede') : '—').slice(0, 84), 'Inversor: ' + (monCor ? monCor.resumo('inv') : '—').slice(0, 84), k >= 1.15 ? `Na partida direta o pico foi ${br(k, 1)} vezes maior.` : `Agora ${br(banc.iLinha, 1)} A · pico guardado ${br(r.pico, 1)} A`]; },
          itens: [
            { id: 'mcver', clique: '#btnCorrente', txt: 'Gráfico na tela do PC', val: () => (monCor && monCor.aberto ? 'aberto' : 'fechado'), on: () => !!(monCor && monCor.aberto), cor: 'azul', w: 2 },
            { id: 'mcpico', clique: () => { banc.reg.pico = 0; }, txt: 'Zerar o pico', w: 2 },
            { id: 'mclr', clique: () => banc.regLimpar('rede'), txt: 'Apagar a curva da direta', hab: () => !!banc.reg.rede, w: 2 },
            { id: 'mcli', clique: () => banc.regLimpar('inv'), txt: 'Apagar a curva do inversor', hab: () => !!banc.reg.inv, w: 2 },
          ] },
        { nome: 'Bancada', col: 4, visor: leitura,
          itens: [
            { id: 'carga', num: '#bCarga', txt: 'Carga no eixo', passo: 10, fmt: (v) => v + ' %', w: 2 },
            { id: 'volante', clique: '#bVolante', txt: 'Volante de inércia', val: () => (marcada('#bVolante')() ? 'acoplado' : 'solto'), on: marcada('#bVolante'), w: 2 },
            { id: 'travado', clique: '#bTravado', txt: 'Eixo travado', val: () => (marcada('#bTravado')() ? 'sim' : 'não'), on: marcada('#bTravado'), cor: 'vermelho', w: 2 },
            { id: 's1', clique: '#bS1', txt: 'Chave S1.1 (AI1)', val: () => (marcada('#bS1')() ? 'corrente' : 'tensão'), on: marcada('#bS1'), w: 2 },
          ] },
      ],
    });
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
