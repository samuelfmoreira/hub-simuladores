'use strict';
/* Gancho para as ferramentas de foto e teste da realidade virtual. Ele entra só na cópia que o navegador de teste recebe (js/vr.js interceptado):
 * o simulador que vai para a sala não tem gancho nenhum. */
const GANCHO = `
  g.__vr = { cena, banc, rig, cabeca, cfg, uis, pf, mb, aj, pontos: () => PONTOS, olhar, entrar, sair, acao, irPonto, abrePainel, fechaPainel, abreMotor, fechaMotor, eco: () => eco,
    estado: () => ({ modo, comando: cfg.comando, id: meuId, sala: SALA, carregada, demo, sig: sigAtual, pontoAt, pontoLivre, temGiro, comPainel, comEtiquetas, andando, menu: menu.on, foco: menu.foco >= 0 ? menu.bt[menu.foco].id : '', fps,
      alvo: atual ? atual.chave : '', alvoTxt: atual && atual.rot ? atual.rot() : atual && atual.ui ? atual.ui.txt() : '', preso: preso ? preso.chave : '', tOlhar, painel: painel.visible, painelAmp: pf.g.visible ? pf.tipo : '', ajuste: aj.g.visible, motor: cena.motor.estado() }),
    giroFixo(v) { orientFixa = v; },
    /** aponta a cabeça para um ponto do mundo (só sem giroscópio) */
    mirarEm(x, y, z) { cabeca.getWorldPosition(vO); const d = new V3(x - vO.x, y - vO.y, z - vO.z).normalize(); olharYaw = Math.atan2(-d.x, -d.z) - rig.rotation.y; olharPitch = Math.asin(lim(d.y, -1, 1)); },
    mirarUI(b) { const p = b.m.getWorldPosition(new V3()); this.mirarEm(p.x, p.y, p.z); },
    parar(on) { parado = !!on; },
    /** avança n quadros de ms milissegundos; desenha só o último (o desenho por software é lento) */
    desenhar(n = 1, ms = 16) { tFalso = Math.max(tFalso, agoraQ, performance.now()); for (let i = 0; i < n; i++) { semDesenho = i < n - 1; tFalso += ms; passo(ms / 1000, tFalso); } semDesenho = false; } };
`;
/** contexto do Playwright: põe o gancho window.__vr na página do celular */
exports.poeGancho = (ctx) => ctx.route(/\/js\/vr\.js(\?.*)?$/, async (r) => { const q = await r.fetch(); let t = await q.text(); const m = '  let tFalso = performance.now();', i = t.lastIndexOf(m); if (i < 0) throw new Error('js/vr.js mudou: o ponto do gancho sumiu'); await r.fulfill({ response: q, body: t.slice(0, i) + m + GANCHO + t.slice(i + m.length) }); });
