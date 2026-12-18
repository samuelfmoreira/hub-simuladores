// MOVIMENTO LISO NO 3D
// O servidor manda o estado da fábrica 20 vezes por segundo; a tela desenha 60. Se cada quadro usasse a última amostra,
// tudo o que se mexe (AMR, robôs, peças na esteira, porta) andaria aos trancos de 50 ms, e a imagem "tremeria".
// Aqui o 3D é desenhado cerca de um décimo de segundo no passado, ENTRE duas amostras conhecidas, usando o relógio da
// simulação que vem em cada amostra (campo t). Assim o movimento não depende de a mensagem chegar na hora: com o
// computador ocupado as mensagens chegam em rajada, e mesmo assim cada quadro cai no lugar certo da trajetória.
//
// Só entram na conta os valores que mudam de forma contínua. Estados, contagens e luzes vêm da amostra anterior ao
// instante desenhado, para a cena inteira ser sempre a foto coerente de um mesmo momento.

const mix = (a, b, u) => a + (b - a) * u;
const limita = (v, a, b) => Math.max(a, Math.min(b, v));
function angulo(a, b, u) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; }

/** Peças na esteira e na calha: a lista perde o primeiro item quando uma peça sai e ganha um no fim quando outra entra. */
function listas(a, b, u, campo) {
  const va = (o) => (campo ? o[campo] : o);
  const anda = (x, y) => Math.abs(y - x) < 0.3;                        // a mesma peça anda pouco em 50 ms (as vizinhas ficam bem mais longe)
  let d = -1;
  if (b.length >= a.length && a.every((o, i) => anda(va(o), va(b[i])))) d = 0;                                                      // as mesmas (pode ter entrado uma no fim)
  else if (a.length && b.length >= a.length - 1 && a.slice(1).every((o, i) => anda(va(o), va(b[i])))) d = 1;                        // saiu a primeira
  if (d < 0) return null;
  return a.map((o, i) => { const j = i - d; const y = j >= 0 && j < b.length ? va(b[j]) : va(o); const x = mix(va(o), y, u); return campo ? Object.assign({}, o, { [campo]: x }) : x; });
}

/** A fábrica entre a amostra A e a amostra B (u de 0 a 1). Sem B, é a própria A. `pose` troca a pose do AMR (usado quando falta amostra). */
export function misturar(A, B, u, pose) {
  const a = A.amr, P = A.planta;
  if (!B) return { base: A, amr: pose ? Object.assign({}, a, pose) : a, planta: P };
  const b = B.amr, Q = B.planta, linha = P.linha, inj = P.inj, cel = P.cel;
  const amr = Object.assign({}, a, { x: mix(a.x, b.x, u), y: mix(a.y, b.y, u), th: angulo(a.th, b.th, u), lift: mix(a.lift, b.lift, u) });
  const prods = listas(linha.produtos, Q.linha.produtos, u, 'x'), pecas = listas(inj.pecas, Q.inj.pecas, u, null);
  // molde da injetora: ciclo de 0 a 1 que recomeça
  let mb = Q.inj.molde; if (mb < inj.molde - 0.5) mb += 1;
  let molde = Math.abs(mb - inj.molde) < 0.5 ? mix(inj.molde, mb, u) : inj.molde; if (molde >= 1) molde -= 1;
  // robô da célula: avanço p de 0 a 1 dentro de cada fase; na troca de fase, termina uma e começa a outra
  let fase = cel.fase, p = cel.p, troca = false;
  if (Q.cel.fase === cel.fase && Q.cel.p >= cel.p) p = mix(cel.p, Q.cel.p, u);
  else if (Q.cel.fase !== cel.fase && cel.fase !== 'casa' && Q.cel.fase !== 'casa') { const da = Math.max(0, 1 - cel.p), db = Math.max(0, Q.cel.p), s = u * (da + db); if (s <= da) p = cel.p + s; else { fase = Q.cel.fase; p = s - da; troca = true; } }
  const planta = Object.assign({}, P, {
    linha: prods ? Object.assign({}, linha, { produtos: prods }) : linha,
    inj: Object.assign({}, inj, { molde }, pecas ? { pecas } : null),
    cel: troca ? Object.assign({}, Q.cel, { fase, p }) : Object.assign({}, cel, { p }),
    porta: Object.assign({}, P.porta, { pos: mix(P.porta.pos, Q.porta.pos, u) }),
  });
  return { base: A, amr, planta };
}

export function criarInterpolador({ atrasoMin = 0.085, atrasoMax = 0.3, extraMax = 0.15 } = {}) {
  let fila = [], desl = null, deslUso = 0, desvio = 0, atraso = atrasoMin, chegou = 0, ultAgora = 0;

  /** Chega uma amostra do servidor. agora = relógio da tela, em segundos. */
  function amostra(S, agora) {
    if (!S || typeof S.t !== 'number') return;
    const ult = fila[fila.length - 1];
    if (ult && S.t === ult.t) { fila[fila.length - 1] = S; return; }
    const d = S.t - agora;                                              // relógio da simulação menos o relógio da tela
    if (desl === null || Math.abs(d - desl) > 0.4 || (ult && S.t < ult.t)) { fila = [S]; desl = deslUso = d; desvio = 0; atraso = atrasoMin; chegou = agora; return; }      // começo, ou a simulação foi reiniciada
    const k = 1 - Math.exp(-limita(agora - chegou, 0.001, 1) / 1.0); chegou = agora;
    desl += (d - desl) * k; desvio += (Math.abs(d - desl) - desvio) * k / 3;
    fila.push(S); if (fila.length > 48) fila.shift();
  }

  // os acertos de relógio entram aos poucos (no máximo alguns por cento da velocidade), para nunca virar um tranco na imagem
  function acerta(agora) {
    const passo = limita(agora - ultAgora, 0, 0.1); ultAgora = agora;
    const e1 = desl - deslUso; deslUso += Math.sign(e1) * Math.min(Math.abs(e1), limita(Math.abs(e1) * 0.5, 0.002, 0.05) * passo);
    const alvo = limita(0.06 + 3 * desvio, atrasoMin, atrasoMax), e2 = alvo - atraso;          // mensagens em rajada pedem mais folga
    if (Math.abs(e2) > 0.012) atraso += Math.sign(e2) * Math.min(Math.abs(e2), (e2 > 0 ? 0.03 : 0.005) * passo);
    return agora + deslUso - atraso;
  }

  /** A fábrica como estava no instante desenhado. Devolve null antes da primeira amostra. */
  function em(agora) {
    if (!fila.length) return null;
    const tr = acerta(agora), ult = fila[fila.length - 1];
    if (tr >= ult.t) {                                                  // faltou amostra: segue um pouco pela velocidade e espera
      const e = Math.min(extraMax, tr - ult.t), a = ult.amr;
      return misturar(ult, null, 0, { x: a.x + a.v * Math.cos(a.th) * e, y: a.y + a.v * Math.sin(a.th) * e, th: a.th + a.w * e });
    }
    let i = fila.length - 2; while (i > 0 && fila[i].t > tr) i--;
    if (i < 0 || tr <= fila[i].t) return misturar(fila[Math.max(0, i)], null, 0);
    return misturar(fila[i], fila[i + 1], (tr - fila[i].t) / (fila[i + 1].t - fila[i].t));
  }

  return { amostra, em, atraso: () => atraso, tamanho: () => fila.length,
    // para os testes: o instante da simulação que está sendo desenhado e se faltou amostra
    instante: (agora) => (fila.length ? Math.min(agora + deslUso - atraso, fila[fila.length - 1].t + extraMax) : 0), faltou: (agora) => !!fila.length && agora + deslUso - atraso > fila[fila.length - 1].t };
}
