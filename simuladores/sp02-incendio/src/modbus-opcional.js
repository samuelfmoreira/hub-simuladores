'use strict';
/**
 * [HUB] Endereços Modbus opcionais.
 *
 * O CLP (servidor Modbus) pode ter MENOS coils, discrete inputs ou registradores do que o simulador usa:
 * o aluno cria só os endereços de que o programa dele precisa. Quando o CLP responde com a exceção 2
 * (endereço ilegal) ou 3 (valor ilegal), o simulador descobre, uma vez, quantos endereços existem naquela
 * tabela (busca binária) e passa a trocar só esses. Os sinais que ficaram de fora valem 0/falso na leitura
 * e não são escritos. O simulador segue funcionando, sem derrubar a conexão.
 * O limite é guardado por tabela E endereço inicial do bloco (o CLP pode ter áreas que não começam no 0).
 * O que foi descoberto vale até a próxima conexão (zerar()).
 */
const TABELA = { 1: 'coils', 5: 'coils', 15: 'coils', 2: 'discrete inputs', 3: 'holding registers', 6: 'holding registers', 16: 'holding registers', 4: 'input registers' };
const enderecoIlegal = (e) => !!e && (e.modbusCode === 2 || e.modbusCode === 3
  || /exce[çc][ãa]o( modbus)?\s*(2|3)\b|endere[çc]o ilegal|illegal data (address|value)|endere[çc]o n[ãa]o existe/i.test(String((e && e.message) || e)));

function criarEnderecosOpcionais(log = (m) => console.log(m)) {
  let limite = {}, ausentes = {}, avisados = new Set();
  const avisar = (txt) => { if (avisados.has(txt)) return; avisados.add(txt); try { log(txt); } catch (_) { /* sem log */ } };
  function zerar() { limite = {}; ausentes = {}; avisados = new Set(); }

  /**
   * fc: função Modbus; endereco e quantidade: o pedido completo;
   * enviar(endereco, quantidade): faz o pedido de verdade (com a quantidade reduzida, se preciso) e devolve
   * o vetor lido (leituras) ou qualquer coisa (escritas). Leituras voltam sempre com o tamanho pedido.
   */
  async function executar(fc, endereco, quantidade, enviar) {
    const tab = TABELA[fc] || `FC${fc}`;
    const leitura = fc >= 1 && fc <= 4;
    const vazio = fc <= 2 ? false : 0;
    const completar = (r, q) => {
      if (!leitura) return r;
      const v = Array.isArray(r) ? r.slice(0, q) : [];
      while (v.length < quantidade) v.push(vazio);
      return v;
    };
    const aus = ausentes[tab] || (ausentes[tab] = new Set());
    // um endereço só (FC05/FC06 ou leitura de 1)
    if (quantidade <= 1 || fc === 5 || fc === 6) {
      if (aus.has(endereco)) return completar(null, 0);
      try { return completar(await enviar(endereco, 1), 1); } catch (e) {
        if (!enderecoIlegal(e)) throw e;
        aus.add(endereco);
        avisar(`[HUB] O CLP não tem o endereço ${endereco} em ${tab}: esse sinal fica sem troca e o simulador segue funcionando.`);
        return completar(null, 0);
      }
    }
    // bloco: corta no limite já conhecido para este início
    const chave = `${tab}@${endereco}`;
    let q = quantidade;
    if (limite[chave] !== undefined) q = Math.max(0, Math.min(quantidade, limite[chave] - endereco));
    if (q === 0) return completar(null, 0);
    try { return completar(await enviar(endereco, q), q); } catch (e) {
      if (!enderecoIlegal(e)) throw e;
      let lo = 0, hi = q - 1;                       // q não passou: procura o maior tamanho que o CLP aceita
      while (lo < hi) {
        const m = Math.ceil((lo + hi) / 2);
        try { await enviar(endereco, m); lo = m; } catch (e2) { if (!enderecoIlegal(e2)) throw e2; hi = m - 1; }
      }
      limite[chave] = endereco + lo;
      avisar(lo
        ? `[HUB] O CLP não tem todos os ${tab} que o simulador usa (${endereco} a ${endereco + quantidade - 1}): existem só até o ${endereco + lo - 1}. Os sinais do ${endereco + lo} em diante ficam sem troca e o simulador segue funcionando.`
        : `[HUB] O CLP não tem ${tab} a partir do endereço ${endereco}: esses sinais ficam sem troca e o simulador segue funcionando.`);
      return completar(lo ? await enviar(endereco, lo) : null, lo);
    }
  }
  /** true se o endereço ficou de fora (o CLP não tem): leituras dele voltam sempre 0/falso. */
  function semTroca(fc, inicio, endereco) {
    const tab = TABELA[fc] || `FC${fc}`;
    if (ausentes[tab] && ausentes[tab].has(endereco)) return true;
    const lim = limite[`${tab}@${inicio}`];
    return lim !== undefined && endereco >= lim;
  }
  const estado = () => ({ limite: { ...limite }, ausentes: Object.fromEntries(Object.entries(ausentes).map(([k, s]) => [k, [...s]])) });
  return { executar, zerar, estado, semTroca };
}

module.exports = { criarEnderecosOpcionais, enderecoIlegal };
