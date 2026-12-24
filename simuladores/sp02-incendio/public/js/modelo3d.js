// Qual 3D o aluno quer ver: "realista" (o atual) ou "tradicional" (o das primeiras aulas gravadas).
// Só o desenho 3D muda. Processo, CLP, painel, telas e exercícios são os mesmos, porque rodam fora da cena.
// O simulador SEMPRE abre no realista. O tradicional é opcional: vale só enquanto a janela estiver aberta (sessionStorage),
// inclusive se a página for recarregada; ao fechar e abrir de novo, volta ao realista. ?modelo=tradicional no endereço também funciona.
const CHAVE = 'sim.modelo3d.';
const VALIDOS = ['realista', 'tradicional'];

export function lerModelo(sim) {
  try { localStorage.removeItem(CHAVE + sim); } catch { /* sem armazenamento */ }   // a 1ª versão guardava a escolha para sempre
  const pedido = new URLSearchParams(location.search).get('modelo');
  if (VALIDOS.includes(pedido)) { try { sessionStorage.setItem(CHAVE + sim, pedido); } catch { /* sem armazenamento */ } return pedido; }
  try { const g = sessionStorage.getItem(CHAVE + sim); if (VALIDOS.includes(g)) return g; } catch { /* sem armazenamento */ }
  return 'realista';
}

/** liga os dois botões (elemento com id="modelo3d") e devolve o modelo em uso */
export function ligarModelo(sim) {
  const atual = lerModelo(sim), caixa = document.getElementById('modelo3d');
  document.body.classList.toggle('m3d-tradicional', atual === 'tradicional');   // o tradicional não tem realidade virtual
  caixa?.querySelectorAll('[data-modelo]').forEach((b) => {
    const meu = b.dataset.modelo === atual; b.setAttribute('aria-pressed', String(meu)); b.classList.toggle('ativo', meu);
    b.addEventListener('click', () => {
      if (meu) return;
      const u = new URL(location.href);
      try { sessionStorage.setItem(CHAVE + sim, b.dataset.modelo); u.searchParams.delete('modelo'); } catch { u.searchParams.set('modelo', b.dataset.modelo); }
      if (u.href === location.href) location.reload(); else location.replace(u);  // recarrega só a tela: o processo segue rodando no servidor
    });
  });
  return atual;
}
