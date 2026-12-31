/* Área do aluno: a página de início (os dois laboratórios, com os módulos no mostruário) e a página de cada aula. A bancada abre na mesma página, sem recarregar.
 * Endereços: #c-direta abre a bancada na aula; #aula-c-direta abre a página da aula; #livre, #comandos e #acionamentos abrem o uso livre, sem aula. */
(function (g) {
  'use strict';
  const SIM = g.SIM, Q = SIM.curso, $ = (s) => document.querySelector(s), ini = $('#inicio'), app = $('#app'), molde = app.innerHTML, L = ['comandos', 'acionamentos'], esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const rico = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '$1'), le = (k) => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (_) { return {}; } }, grava = (k, v) => { try { localStorage.setItem(k, v); } catch (_) { /* sem armazenamento */ } };
  const GRUPO = 'https://chat.whatsapp.com/LcM02kuBM629vnN9H9ZkHa', CAPA = 'img/capa.jpg', PROF = 'img/professor.jpg';
  // cada módulo: [plaqueta, largura no mostruário, foto, o que se faz, o que tem]
  const VIT = {
    comandos: { frase: 'Do primeiro volt à partida compensadora, com proteção, painel, segurança de máquinas e diagnóstico de defeitos.', m: [
      ['X1', 7, 'img/mc1.jpg', 'Meça a rede da bancada, ligue cargas em série e em paralelo e confira a lei de Ohm no visor.', 'Multímetro, resistores, lâmpada e a chave geral da bancada.'],
      ['P2', 5, 'img/mc2.jpg', 'Veja a senoide, meça a defasagem do indutor e do capacitor e corrija o fator de potência.', 'Osciloscópio Minipa MO-1102E, indutor, capacitor e multimedidor.'],
      ['L123', 4, 'img/mc3.jpg', 'Estrela, triângulo, neutro rompido e sequência de fases, medidos por você.', 'Cargas trifásicas, osciloscópio e motor.'],
      ['Q1', 4, 'img/mc4.jpg', 'Contatora com selo, disjuntor, DR, relé térmico e relé de tempo, um de cada vez.', 'WEG CWB9, MDW, RDW, RW27 e MPW40.'],
      ['M1', 4, 'img/mc5.jpg', 'Feche o motor em 220 e 380 V, capture a partida e abra a carcaça para ver por dentro.', 'Motor W22 de 1 cv com seis pontas e motor monofásico.'],
      ['K1', 6, 'img/mc6.jpg', 'Monte da partida direta à compensadora: reversora, estrela-triângulo, sequencial e Dahlander.', 'Contatoras, relé estrela-triângulo, autotransformador, boia e fim de curso.'],
      ['QC', 6, 'img/mc7.jpg', 'Leia o diagrama, siga o circuito no painel e ache quatro defeitos com o multímetro.', 'Painel elétrico em 3D, diagrama de força e de comando e defeito sorteado.'],
      ['KT1', 4, 'img/mc8.jpg', 'Regule tempo, falta de fase, tensão e nível na frente do relé.', 'WEG RTW, RPW, RPW-SS e RNW.'],
      ['S0', 4, 'img/mc9.jpg', 'Ligue o relé de segurança em dois canais e provoque o defeito que ele tem que pegar.', 'WEG CP-D, CS-D e CPLS-D, cortina de luz e chaves SICK.'],
      ['P1', 4, 'img/mc10.jpg', 'Aprenda o que cada posição da chave faz e quando o instrumento engana.', 'Minipa ET-2517A, ET-3367C e MFA-862.'],
      ['CLP1', 6, 'img/mc11.jpg', 'Leve os botões para as entradas, as contatoras para as saídas e escreva o Ladder: selo, reversão e estrela-triângulo.', 'SIMATIC S7-1200 CPU 1214C, editor Ladder com monitoração e sensores SICK.'],
      ['TQ1', 8, 'img/mc12.jpg', 'Oito plantas em 3D, do comando com boias ao forno com PT100: ligue, instale os sensores, programe e ponha para produzir.', 'VEGASON 61, Smar LD301, TR66, robôs, prensa, inversor, soft-starter e CLP.']] },
    acionamentos: { frase: 'A soft-starter SSW-05 e o inversor CFW500 com os bornes, os parâmetros e as falhas de verdade.', m: [
      ['M1', 7, 'img/ma1.jpg', 'O mesmo motor partindo direto, pela soft-starter e pelo inversor. Compare as três correntes.', 'Gráfico de partida ao vivo e osciloscópio.'],
      ['SS1', 5, 'img/ma2.jpg', 'Ajuste pedestal e rampa nos trimpots, use os relés e leia as falhas nos LEDs.', 'WEG SSW-05 Plus, contatora e botoeiras.'],
      ['A1', 6, 'img/ma3.jpg', 'Energize, grave a placa do motor e comande pelas teclas da frente.', 'WEG CFW500 com o plug-in de bornes.'],
      ['DI1', 6, 'img/ma4.jpg', 'Partida por borne, potenciômetro, três fios, multispeed, emergência e 4 a 20 mA.', 'Entradas e saídas digitais e analógicas do CFW500.'],
      ['PWM', 5, 'img/ma5.jpg', 'Veja o PWM, a relação V/f, as harmônicas da entrada e o link DC subindo.', 'Osciloscópio, multímetro true RMS e alicate.'],
      ['PRJ', 7, 'img/ma6.jpg', 'By-pass, reversão com soft-starter, bomba com nível, painel e diagnóstico.', 'Projetos completos, da ligação ao painel.']] },
  };
  const LIVRE = [['comandos', '', 'Uso livre: comandos elétricos', 'Escolha os componentes, ligue os cabos e energize'], ['acionamentos', '', 'Uso livre: inversor e soft-starter', 'Inversor e soft-starter prontos para receber os cabos'], ['comandos', '#btnVitrine', 'Componentes de perto', 'Cada componente sozinho, com os bornes e os ajustes'], ['comandos', '#btnPecas', 'Motor por dentro', 'Vista explodida, corte e campo no entreferro'], ['comandos', '#btnCampo', 'Campo girante', 'Fases, polos, escorregamento e conjugado'], ['comandos', '#telas [data-t=osc]', 'Osciloscópio', 'Minipa MO-1102E em tela cheia, com as ponteiras']];
  const TIPO = { ler: 'Leia', fios: 'Ligue', tira: 'Mude a ligação', acao: 'Faça', med: 'Meça', osc: 'Veja na tela', per: 'Responda', conta: 'Calcule' };
  const CT = '<svg class="ct" viewBox="0 0 74 30" aria-hidden="true"><path d="M0 20h26M48 20h26"/><path class="m" d="M48 20H25"/></svg>', LED = '<svg class="led" viewBox="0 0 20 20" aria-hidden="true"><circle class="aro" cx="10" cy="10" r="8.4"/><circle class="luz" cx="10" cy="10" r="5"/></svg>';
  let viva = null, ouvintes = [], tempos = [], aberto = null;
  const feitas = (k) => le(`acionamentos/v1/${k}/feitas`), passo = (k) => le(`acionamentos/v1/${k}/passo`), labDe = (id) => L.find((k) => SIM.CURSOS[k].aulas.some((a) => a.id === id));
  const aula0 = (k) => { const C = SIM.CURSOS[k], f = feitas(k), p = passo(k); return C.aulas.find((a) => p[a.id] > 0 && !f[a.id]) || C.aulas.find((a) => !f[a.id]) || C.aulas[0]; };
  const escada = (k, A, f, esta) => `<div class="escada">${A.map((a) => `<button data-ver-aula="${a.id}" class="${f[a.id] ? 'feita' : ''}${a.id === esta ? ' esta' : ''}"${a.id === esta ? ' aria-current="true"' : ''}>${CT}<span><b>${esc(a.t)}</b><small>${esc(a.s)}</small></span><i>${a.min} min</i></button>`).join('')}</div>`;
  const labLivre = () => { let k = ''; try { k = localStorage.getItem('lab/livre'); } catch (_) { /* sem armazenamento */ } return L.includes(k) ? k : L[0]; };
  const plaqueta = (t) => `<span class="plaqueta">${t}</span>`;

  function modulo(k, m, i) {
    const C = SIM.CURSOS[k], v = VIT[k].m[i], A = C.aulas.filter((a) => a.m === i), f = feitas(k), n = A.filter((a) => f[a.id]).length, on = aberto === k + i;
    return `<article class="modulo l${v[1]}${on ? ' aberto' : ''}" id="mod-${k}-${i + 1}"><button class="abre" data-mod="${k}${i}" aria-expanded="${on}"><span class="foto" style="background-image:url(${v[2]})">${plaqueta(v[0])}</span><span class="nome">${esc(m[0])}</span><span class="resumo">${esc(v[3])}</span><span class="andamento">${A.map((a) => `<span class="${f[a.id] ? 'feita' : ''}">${LED}</span>`).join('')}<em>${n ? `${n} de ${A.length} aulas feitas` : `${A.length} aulas`}</em></span></button>${on ? `<div class="dentro"><p class="tem">${esc(v[4])}</p><h3>Aulas na bancada</h3>${escada(k, A, f)}</div>` : ''}</article>`;
  }
  const mostruario = (k) => SIM.CURSOS[k].modulos.map((m, i) => modulo(k, m, i)).join('');
  /** andamento e o botão de zerar as atividades: pergunta antes, deixa escolher o laboratório e permite desfazer. A montagem da bancada livre e as preferências não são apagadas */
  const tem = (k) => Object.keys(feitas(k)).length + Object.values(passo(k)).filter((n) => n > 0).length > 0, CHAVES = (k) => [`acionamentos/v1/${k}/feitas`, `acionamentos/v1/${k}/passo`]; let volta = null;
  function zera(modo) {
    const C = L.filter(tem), nf = L.reduce((s, k) => s + SIM.CURSOS[k].aulas.filter((a) => feitas(k)[a.id]).length, 0), nt = L.reduce((s, k) => s + SIM.CURSOS[k].aulas.length, 0);
    if (modo === 'feito') return '<span>Atividades zeradas.</span><button data-zera="desfaz">Desfazer</button>'; if (!C.length) return '';
    if (modo !== 'pede') return `<span>${nf} de ${nt} aulas feitas</span><button data-zera="pede">Zerar atividades</button>`;
    return `<p><b>Zerar as atividades?</b> As aulas feitas e o passo em que você parou voltam ao começo. A montagem do uso livre continua guardada.</p>${C.length > 1 ? C.map((k) => `<button data-zera="${k}">Só ${esc(SIM.CURSOS[k].curto)}</button>`).join('') : ''}<button class="sim" data-zera="tudo">${C.length > 1 ? 'Zerar tudo' : 'Zerar'}</button><button data-zera="nao">Cancelar</button>`;
  }
  function fazZera(q) {
    if (q === 'pede' || q === 'nao') { $('#zera').innerHTML = zera(q); const f = $('#zera button'); if (f) f.focus(); return; }
    if (q === 'desfaz') { for (const [k, v] of volta || []) if (v !== null) grava(k, v); volta = null; }
    else { const ks = q === 'tudo' ? L : [q], U = le('acionamentos/v1/ultimo'), T = ks.flatMap(CHAVES).concat(ks.includes(U.lab) ? ['acionamentos/v1/ultimo'] : []); try { volta = T.map((k) => [k, localStorage.getItem(k)]); T.forEach((k) => localStorage.removeItem(k)); } catch (_) { volta = null; } }
    const y = ini.scrollTop; aberto = null; desenha(); ini.scrollTop = y; if (q !== 'desfaz') $('#zera').innerHTML = zera('feito'); const f = $('#zera button'); if (f) f.focus({ preventScroll: true });
  }
  function desenha(foca) {
    const U = le('acionamentos/v1/ultimo'), uL = U.lab && SIM.CURSOS[U.lab] ? U.lab : null, aU = uL && SIM.CURSOS[uL].aulas.find((a) => a.id === U.aula), px = aU ? (feitas(uL)[aU.id] ? aula0(uL) : aU) : aula0('comandos'), pL = aU ? uL : 'comandos';
    ini.innerHTML = `<header class="topo-i"><div class="capa" style="background-image:url(${CAPA})"></div><div class="topo-in"><h1>${SIM.MARCA}</h1><p class="frase">Bancada elétrica em 3D para aprender fazendo</p><p class="lema">Ligue os cabos, energize, meça e parta o motor. O borne certo acende em amarelo e você vai fazendo.</p>
      <div class="comecar"><button class="principal" data-lab="${pL}" data-aula="${px.id}">${aU ? 'Continuar' : 'Começar a primeira aula'}${aU ? `<small>${esc(px.t)}</small>` : ''}</button><button class="uso-l" data-lab="${labLivre()}">Uso livre da bancada<small>Sem aula: monte o que quiser</small></button>${L.map((k) => `<button data-ir="lab-${k}">${esc(SIM.CURSOS[k].curto)}</button>`).join('')}</div><p class="autor">Criado pelo <button data-ir="professor">professor Samuel Moreira</button></p><div class="zera" id="zera" aria-live="polite">${zera()}</div></div></header>
      <main>${L.map((k) => { const C = SIM.CURSOS[k]; return `<section class="lab" id="lab-${k}"><div class="abertura"><h2>${esc(C.nome)}</h2><p>${esc(VIT[k].frase)} São ${C.modulos.length} módulos e ${C.aulas.length} aulas conferidas na bancada.</p></div><div class="mostruario">${mostruario(k)}</div></section>`; }).join('')}</main>
      <section class="livre-i"><div class="livre-in"><div><h2>Praticar por conta própria</h2><p>Sem roteiro: monte o que quiser, energize e meça. A sua montagem também vira painel elétrico e diagrama, e fica guardada neste navegador.</p></div><div class="livre-lista">${LIVRE.map((x) => `<button data-lab="${x[0]}" data-acao="${esc(x[1])}"><b>${x[2]}</b><small>${x[3]}</small></button>`).join('')}</div></div></section>
      <section class="professor" id="professor"><div class="foto-prof"><img src="${PROF}" width="896" height="1036" alt="Professor Samuel Moreira, de terno azul e braços cruzados" loading="lazy"></div><div class="quem"><h2>Professor Samuel Moreira</h2><p class="anos">Mais de 15 anos na indústria e mais de 10 em sala de aula.</p><p>Eu criei este laboratório para você treinar o que o painel cobra de verdade: ler o diagrama, ligar a contatora, ajustar o térmico, parametrizar o inversor e achar o defeito.</p><ul><li>Coordenador de engenharia na indústria</li><li>Professor do SENAI</li><li>Professor de curso superior de engenharia</li></ul></div></section>
      <footer class="suporte-i"><div><h2>Precisa de ajuda?</h2><p>Simulador para estudo. Na instalação real siga a NR-10, o manual do fabricante e o projeto.</p></div><a href="${GRUPO}" target="_blank" rel="noopener"><small>Grupo no WhatsApp</small><b>Automação e IA</b></a></footer>`;
    if (foca) { const e = document.getElementById(foca); if (e) e.scrollIntoView(); } else ini.scrollTop = 0;
  }
  /** abre ou fecha um módulo no lugar, sem redesenhar a página */
  function abreModulo(id) {
    const k = L.find((x) => id.startsWith(x)), i = +id.slice(k.length), antes = aberto; aberto = antes === id ? null : id;
    for (const x of L) if (x === k || (antes && antes.startsWith(x))) $('#lab-' + x + ' .mostruario').innerHTML = mostruario(x);
    const e = $(`#mod-${k}-${i + 1}`); if (e) { e.scrollIntoView({ block: aberto ? 'start' : 'nearest' }); e.querySelector('.abre').focus({ preventScroll: true }); }
  }

  /** a montagem pronta da aula, para mostrar o diagrama e a lista de aparelhos antes de começar */
  function pronta(a) {
    const b = new SIM.Bancada({ pecas: 'X1 |' }); b.arranjo(a.pecas, a.rede || 220); if (a.base) Q.liga(b, a.base); if (a.ini) a.ini(b); const tit = [];
    for (const p of a.pas) { const q = p.k === 'per' && p.q ? p.q : p.t, s = typeof q === 'function' ? q(b) : q; tit.push(s.length > 110 ? s.slice(0, s.lastIndexOf(' ', 100)) + '…' : s); if (p.k === 'fios') Q.liga(b, p.f); if (p.k === 'tira') Q.tira(b, p.f); if (p.prep) p.prep(b); }
    b.avanca(0.05); const nomes = [...new Set(b.comps.filter((c) => c.tipo !== 'rede').map((c) => (SIM.TIPOS[c.tipo].nome || c.tipo).replace(/,.*$/, '').replace(/ \(.*\)$/, '')))]; let d = null; try { d = b.fios.length > 2 ? SIM.desenhaDiagrama(b, { titulo: a.t }) : null; } catch (_) { d = null; } return { tit, nomes, svg: d ? d.svg : '' };
  }
  function pagina(id) {
    const k = labDe(id), C = SIM.CURSOS[k], a = C.aulas.find((x) => x.id === id), f = feitas(k), p = passo(k)[id] || 0, A = C.aulas.filter((x) => x.m === a.m), v = VIT[k].m[a.m]; let R = { tit: [], nomes: [], svg: '' }; try { R = pronta(a); } catch (e) { console.error(e); }
    app.hidden = true; ini.hidden = false; document.title = `${a.t} · ${C.curto}`; marca('#aula-' + id); aberto = k + a.m;
    ini.innerHTML = `<div class="aula-i"><div class="aula-barra"><button data-ir-inicio="mod-${k}-${a.m + 1}">‹ Início</button><span>${SIM.MARCA_MOTOR}${esc(C.curto)}, módulo ${a.m + 1}: ${esc(C.modulos[a.m][0])}</span></div>
      <div class="aula-in"><button class="tela-i" data-lab="${k}" data-aula="${id}" style="background-image:url(${v[2]})" aria-label="Abrir a aula na bancada">${plaqueta(v[0])}<span class="partir"><i></i>${p ? `Continuar do passo ${p + 1}` : f[id] ? 'Fazer de novo' : 'Abrir na bancada'}</span></button>
      <div class="aula-txt"><h1>${esc(a.t)}</h1><p class="aula-d">${esc(a.s)}</p><div class="comecar"><button class="principal" data-lab="${k}" data-aula="${id}">${p ? `Continuar do passo ${p + 1}` : f[id] ? 'Fazer de novo' : 'Começar a aula'}</button>${p ? `<button data-lab="${k}" data-aula="${id}" data-zero="1">Recomeçar do passo 1</button>` : ''}</div>
        <h2>O que você vai fazer</h2><ol class="passos">${a.pas.map((q, i) => `<li class="${i < p || f[id] ? 'feita' : ''}">${LED}<span><small>${TIPO[q.k]}</small>${rico(R.tit[i] || '')}</span></li>`).join('')}</ol>
        ${R.svg ? `<h2>O que você vai montar</h2><div class="folha" tabindex="0" role="img" aria-label="Diagrama da montagem pronta">${R.svg}</div>` : ''}
        ${R.nomes.length ? `<h2>Na bancada desta aula</h2><ul class="usa">${R.nomes.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${f[id] && a.res ? `<h2>Guarde</h2><ul class="guarde">${a.res.map((r) => `<li>${rico(r)}</li>`).join('')}</ul>` : ''}</div>
      <aside><h2>${esc(C.modulos[a.m][0])}</h2>${escada(k, A, f, id)}</aside></div></div>`; ini.scrollTop = 0; const h = ini.querySelector('.aula-txt h1'); h.tabIndex = -1; h.focus({ preventScroll: true });
  }

  // enquanto a bancada está aberta, guarda o que ela pendurou na janela para soltar tudo ao voltar
  const põe = g.addEventListener, poeI = g.setInterval;
  function abrir(lab, aula, acao) {
    if (!SIM.CURSOS[lab]) return; fechar(); ini.hidden = true; ini.innerHTML = ''; app.hidden = false; app.innerHTML = molde; g.addEventListener = function (t, f, o) { ouvintes.push([t, f, o]); return põe.call(g, t, f, o); }; g.setInterval = function (f, t) { const i = poeI.call(g, f, t); tempos.push(i); return i; };
    try { viva = SIM.abrirBancada({ lab, aula, voltar: () => { const at = SIM.aula && SIM.aula.atual, C = SIM.CURSOS[lab]; fechar(); if (at) { aberto = lab + at.m; inicio(`mod-${lab}-${C.aulas.find((a) => a.id === at.id).m + 1}`); } else inicio(); } }); SIM.tela = viva; } catch (e) { g.addEventListener = põe; g.setInterval = poeI; app.innerHTML = `<div class="in-erro"><b>A bancada não abriu neste dispositivo.</b><p>Ela precisa de WebGL, que faz o desenho em 3D. Ligue a aceleração de vídeo do navegador ou abra em outro dispositivo.</p><button class="botao" onclick="location.reload()">Tentar de novo</button><small>${esc(e.message)}</small></div>`; console.error(e); return; }
    if (aula) grava('acionamentos/v1/ultimo', JSON.stringify({ lab, aula })); else marca('#livre'); if (aula) marca('#' + aula); if (acao) { const b = $(acao); if (b) b.click(); }
  }
  function fechar() { if (!viva) return; const c = Array.from(app.querySelectorAll('canvas')); viva.fim(); viva = null; g.addEventListener = põe; g.setInterval = poeI; for (const [t, f, o] of ouvintes) g.removeEventListener(t, f, o); for (const i of tempos) clearInterval(i); ouvintes = []; tempos = []; for (const x of c) { const gl = x.getContext && (x.dataset.gl ? x.getContext('webgl2') : null); const e = gl && gl.getExtension('WEBGL_lose_context'); if (e) e.loseContext(); } app.innerHTML = ''; document.body.className = ''; }
  const marca = (h) => { try { history.replaceState(null, '', location.pathname + location.search + h); } catch (_) { /* dentro de moldura */ } };
  function inicio(foca) { app.hidden = true; ini.hidden = false; document.title = 'Laboratório de Comandos e Acionamentos'; marca(''); desenha(foca); }
  ini.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset; if (d.zera) return fazZera(d.zera); if (d.ir) return document.getElementById(d.ir).scrollIntoView({ behavior: 'smooth' }); if (d.mod) return abreModulo(d.mod); if (d.verAula) return b.classList.contains('esta') ? null : pagina(d.verAula); if (d.irInicio) return inicio(d.irInicio); if (d.lab) { if (d.zero) { const q = passo(d.lab); delete q[d.aula]; grava(`acionamentos/v1/${d.lab}/passo`, JSON.stringify(q)); } abrir(d.lab, d.aula || '', d.acao || ''); } });
  SIM.marcaEnd = marca;
  SIM.guardaUltimo = (lab, aula) => { grava('acionamentos/v1/ultimo', JSON.stringify({ lab, aula })); marca(`#${aula}`); };
  const h = decodeURIComponent(location.hash.slice(1)) || (/[?&]rv=/.test(location.search) ? 'livre' : ''), pg = h.startsWith('aula-') && labDe(h.slice(5)) ? h.slice(5) : '', H = h.split('/'), lab = H[0] === 'livre' ? labLivre() : SIM.CURSOS[H[0]] ? H[0] : labDe(H[0]);
  // no HUB o cartão abre direto na bancada, no uso livre, sem a página de início nem as aulas (elas fazem parte do curso). Com ?curso=1 volta a página de início
  SIM.DIRETO = !new URLSearchParams(location.search).has('curso'); if (SIM.DIRETO) abrir('comandos', ''); else if (pg) pagina(pg); else if (lab) abrir(lab, H[1] || (lab === H[0] || H[0] === 'livre' ? '' : H[0])); else inicio();
})(typeof globalThis !== 'undefined' ? globalThis : this);
