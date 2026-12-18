/** Gancho de teste: só é servido quando o simulador sobe com GANCHO=1 (tools/servidor-teste.sh). Não vai para a tela normal. */
export function liga(o) { window.__sim = { cena: o.cena, cmd: o.cmd, abreDoc: o.abreDoc, get S() { return o.estado(); } }; }
