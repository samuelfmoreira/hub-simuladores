// Motor da simulação dentro da página. O núcleo (src/nucleo.js: rede pneumática, circuito elétrico, CLP e processo)
// roda aqui no navegador, em passo fixo de 2 ms, sem servidor. Por isso o simulador é um arquivo .html só, que abre com
// dois cliques. O que o aluno fez (tubos, cabos, ajustes, programa Ladder) fica guardado neste navegador.
// Tudo que entra e sai do núcleo passa por cópia, para a tela nunca mexer direto nos dados dele.
import nucleoPkg from '../../src/nucleo.js';

const { Nucleo } = nucleoPkg;
const CHAVE = 'ep.bancada', LAYOUT = 'v1';          // mude LAYOUT quando o significado dos dados gravados mudar
const copia = (o) => JSON.parse(JSON.stringify(o));

function ler() { try { const d = JSON.parse(localStorage.getItem(CHAVE) || '{}'); if (d.__layout !== LAYOUT) return {}; delete d.__layout; return d; } catch (e) { return {}; } }
function gravarJa(obj) { try { localStorage.setItem(CHAVE, JSON.stringify(Object.assign({ __layout: LAYOUT }, obj))); } catch (e) { /* sem armazenamento: vale só enquanto a página estiver aberta */ } }
let timer = null;
function gravar(obj) { clearTimeout(timer); timer = setTimeout(() => gravarJa(obj), 400); }

const nucleo = new Nucleo({ salvos: ler(), aoGravar: gravar, log: () => {} });
const PASSO = 0.002; let ultimo = performance.now(), resto = 0;
function andar() {
  const agora = performance.now(); resto += Math.min((agora - ultimo) / 1000, 1); ultimo = agora;       // desenho lento não atrasa a simulação: recupera até 1 s; mais que isso (aba escondida), não "pula" a física
  while (resto >= PASSO) { nucleo.passo(PASSO); resto -= PASSO; }
}
setInterval(andar, 10);
window.addEventListener('pagehide', () => gravarJa(nucleo.paraGravar()));

export const motor = {
  fixos: () => copia(nucleo.fixos()),
  /** Foto da montagem (peças, lugares, tubos, cabos), para o desfazer. */
  foto: () => copia(nucleo.paraGravar()),
  estado: () => { andar(); return copia(nucleo.retrato()); },
  comando: (c) => {
    try {
      andar(); const r = copia(nucleo.comando(copia(c || {})));
      if (c && (c.cmd === 'botao' || c.cmd === 'manual') && c.v) for (let i = 0; i < 11; i++) nucleo.passo(PASSO);      // um toque rápido na botoeira sempre dura pelo menos uma varredura do CLP (20 ms), mesmo com o PC lento
      return r;
    } catch (e) { return { ok: false, msg: e.message }; }
  },
  programa: () => copia({ rev: nucleo.progRev, prog: nucleo.clp.prog }),
  /** Chama f com o estado 20 vezes por segundo. */
  aoEstado(f) { setInterval(() => { andar(); f(copia(nucleo.retrato())); }, 50); },
};
