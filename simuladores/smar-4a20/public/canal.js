/**
 * CANAL COM O SERVIDOR — sem biblioteca:
 *   servidor → tela : Server-Sent Events em /eventos (estado a 10 Hz, registro de eventos, configuração)
 *   tela → servidor : POST /comando  { evento, dados }  →  resposta JSON
 * A interface imita on()/emit() para o resto da tela ficar simples.
 */
export function criarCanal() {
  const ouvintes = {};
  const avisar = (ev, d) => (ouvintes[ev] || []).forEach(f => f(d));
  const fonte = new EventSource('/eventos');
  for (const ev of ['estado', 'log', 'config_update', 'status_update', 'v']) fonte.addEventListener(ev, m => avisar(ev, JSON.parse(m.data)));
  fonte.onerror = () => avisar('disconnect');
  return {
    on(ev, f) { (ouvintes[ev] ||= []).push(f); },
    emit(evento, dados, resposta) {
      if (typeof dados === 'function') { resposta = dados; dados = undefined; }
      fetch('/comando', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ evento, dados }) })
        .then(r => r.json()).then(r => resposta?.(r))
        .catch(() => resposta?.({ ok: false, erro: 'servidor fora do ar', erros: ['Servidor do simulador fora do ar.'] }));
    },
  };
}
