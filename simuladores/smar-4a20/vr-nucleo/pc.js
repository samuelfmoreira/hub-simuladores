// Núcleo da realidade virtual: o CANAL da tela do PC com os óculos.
// Igual para qualquer simulador do HUB (o mestre é um arquivo único). Sem dependências.
//
// Quase nunca se usa direto: quem descreve a mesa de comandos usa o comandos.js, que chama este arquivo.
//
//   const canal = ligarCanalPC({ sala: '', aoAcao(id, f) { ... }, aoContar(c) { ... } });
//   canal.publicar(mesa);        // manda a mesa aos óculos (só vai pela rede se mudou)
//
//   aoAcao(id, f)   o óculos acionou o item "id": f = "t" toque · "s" segura (chega de novo a cada 250 ms enquanto aperta) · "x" solta.
//                   Com id "*" e f "x": solte tudo (a ligação caiu ou a vez passou para outra aba).
//   aoContar(c)     { ligados, emVR, pc }: celulares ligados, de óculos, e comandados pelo PC
//   aoVez(minha)    com o simulador aberto em duas abas, só uma executa: a última aberta ou a última em que a pessoa clicou

export function ligarCanalPC({ sala = '', aoAcao = () => {}, aoContar = () => {}, aoVez = () => {} } = {}) {
  let ev = null, tVivo = 0, eu = 0, minhaVez = false, mesa = null, texto = '', enviado = '', indo = false, quero = false, tVolta = 0, fechado = false;
  const chama = (f, ...a) => { try { f(...a); } catch (e) { console.error('[vr] erro ao executar o comando do óculos:', e); } };

  async function manda() {                         // um envio de cada vez; o que mudar no meio vai no próximo
    if (indo || fechado || !eu || !mesa || (!minhaVez && !quero) || (texto === enviado && !quero)) return;
    indo = true; const t = texto, q = quero; quero = false; let certo = false;
    try {
      const r = await fetch('api/vr/mesa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sala, tela: eu, quero: q, m: mesa }) });
      const j = await r.json().catch(() => ({})); certo = !!j.ok;
      if (certo) enviado = t; else if (j.vez === false) passaVez(false);
    } catch (e) { /* sem rede: tenta de novo abaixo */ }
    indo = false;
    if (certo) { if (texto !== enviado || quero) manda(); } else if (minhaVez) { clearTimeout(tVolta); tVolta = setTimeout(manda, 1000); }
  }
  function passaVez(v) { if (v === minhaVez) return; minhaVez = v; if (!v) { enviado = ''; chama(aoAcao, '*', 'x'); } chama(aoVez, v); if (v) { enviado = ''; manda(); } }

  function liga() {
    if (fechado) return; tVivo = performance.now();
    try { ev = new EventSource('api/vr/fluxo?tela=1&sala=' + encodeURIComponent(sala)); } catch (e) { return; }
    const ouve = (nome, f) => ev.addEventListener(nome, (e) => { tVivo = performance.now(); let d = null; try { d = JSON.parse(e.data); } catch (_) { return; } f(d); });
    ouve('eu', (d) => { eu = d.tela; enviado = ''; });
    ouve('v', (d) => passaVez(!!d.sua));
    ouve('a', (d) => { if (minhaVez) chama(aoAcao, d.id, d.f); });
    ouve('o', (d) => chama(aoContar, d));
    ouve('p', () => {});                           // sinal de vida do servidor, a cada 4 s
    ev.onerror = () => {                           // caiu: nada fica apertado; o navegador reconecta sozinho (se desistir, tentamos nós)
      eu = 0; passaVez(false);
      if (ev && ev.readyState === 2) { ev = null; setTimeout(liga, 2000); }
    };
  }
  liga();
  const vigia = setInterval(() => { if (fechado || performance.now() - tVivo < 11000) return; if (ev) ev.close(); eu = 0; passaVez(false); liga(); }, 3000);   // ligação muda há 11 s: refaz
  // clicou nesta aba (ou voltou para ela): é ela que passa a executar
  const pedeVez = () => { if (!minhaVez && eu) { quero = true; manda(); } };
  window.addEventListener('focus', pedeVez); window.addEventListener('pointerdown', pedeVez, true);
  window.addEventListener('pagehide', () => { chama(aoAcao, '*', 'x'); });

  return {
    /** publica a mesa (objeto pronto para JSON). Só vai pela rede se mudou */
    publicar(m) { mesa = m; texto = JSON.stringify(m); manda(); },
    pedirVez: pedeVez, vez: () => minhaVez, ligado: () => !!eu,
    fechar() { fechado = true; clearInterval(vigia); clearTimeout(tVolta); if (ev) ev.close(); ev = null; eu = 0; passaVez(false); window.removeEventListener('focus', pedeVez); window.removeEventListener('pointerdown', pedeVez, true); },
  };
}
