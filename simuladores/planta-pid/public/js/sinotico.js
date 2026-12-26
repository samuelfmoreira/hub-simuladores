// Sinótico (fluxograma de processo e instrumentação) em SVG, ao vivo. Símbolos no espírito da ISA 5.1: círculo = instrumento, linha tracejada = sinal.
const br = (v, c = 1) => (Number(v) || 0).toFixed(c).replace('.', ',');
export function criarSinotico(host, { LACOS, aoClicar }) {
  const inst = (x, y, tag, un, id, ctl) => `<g class="inst ${ctl ? 'ctl' : ''}" data-id="${id}" transform="translate(${x},${y})"><circle r="23"/><line x1="-23" x2="23" y1="0" y2="0" stroke="#5d6f80" stroke-width="1"/><text class="tg" y="-6" text-anchor="middle" font-size="11">${tag.split('-')[0]}</text><text class="tg" y="14" text-anchor="middle" font-size="10">${tag.split('-')[1]}</text><text class="v" data-v="${id}" x="29" y="-2" font-size="15">—</text><text class="un" x="29" y="13" font-size="10">${un}</text></g>`;
  host.innerHTML = `<svg viewBox="0 0 1000 500" preserveAspectRatio="xMidYMid meet">
    <defs><linearGradient id="gAgua" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#5fb4f0"/><stop offset="1" stop-color="#2a6fb8"/></linearGradient></defs>
    <!-- tubulação -->
    <path class="tubo" data-t="q" d="M120 420 V452 H190"/><path class="tubo" data-t="q" d="M236 452 H270 V250 H700 V110 H770 V150"/>
    <path class="tubo" data-t="qs" d="M790 330 V452 H640"/><path class="tubo" data-t="qs" d="M520 452 H440 V444 M440 398 V340"/><path class="tubo" data-t="qs" d="M440 340 H300 M300 340 H150 V362"/>
    <path class="tubo seco" data-t="lad" d="M828 172 H900 V482 H60 V400"/>
    <!-- TQ-01 -->
    <rect x="70" y="360" width="100" height="62" rx="6" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><rect x="72" y="376" width="96" height="44" fill="url(#gAgua)" opacity=".8"/><text class="tg" x="120" y="350" text-anchor="middle" font-size="12">TQ-01</text><text class="v" data-v="t1" x="120" y="404" text-anchor="middle" font-size="13" fill="#fff">—</text>
    <!-- bomba -->
    <g transform="translate(213,452)"><circle r="23" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><path d="M-14 12 L0 -20 L14 12 Z" fill="none" stroke="#9fb3c6" stroke-width="2" data-g="rotor"/><text class="tg" y="42" text-anchor="middle" font-size="12">B-01</text><text class="v" data-v="hz" y="58" text-anchor="middle" font-size="13">—</text></g>
    <!-- inversor -->
    <g class="inst" data-id="SC" transform="translate(213,360)"><rect x="-30" y="-20" width="60" height="40" rx="5" fill="#0f161d" stroke="#9fb3c6" stroke-width="1.6"/><text class="tg" y="-3" text-anchor="middle" font-size="11">SC-01</text><text class="un" y="12" text-anchor="middle" font-size="9">CFW500</text></g><path class="sinal" data-s="SC" d="M213 380 V428"/>
    <!-- filtro e válvula de controle -->
    <path d="M318 240 l18 20 l-18 0 z" fill="none" stroke="#9fb3c6" stroke-width="1.6"/>
    <g transform="translate(600,250)"><path d="M-18 -11 L18 11 V-11 L-18 11 Z" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><path d="M0 0 V-22 M-15 -22 Q0 -40 15 -22 Z" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><text class="tg" y="30" text-anchor="middle" font-size="12">FV-01</text><text class="v" data-v="x" y="46" text-anchor="middle" font-size="13">—</text></g>
    <!-- TQ-02 -->
    <rect x="750" y="150" width="80" height="180" rx="5" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><rect data-g="nivel" x="752" y="328" width="76" height="0" fill="url(#gAgua)" opacity=".85"/><text class="tg" x="790" y="142" text-anchor="middle" font-size="12">TQ-02</text><text class="v" data-v="h" x="790" y="245" text-anchor="middle" font-size="15" fill="#fff">—</text>
    <g data-g="lsh"><circle cx="738" cy="172" r="5" fill="#27313c" stroke="#9fb3c6"/><text class="un" x="728" y="176" text-anchor="end" font-size="10">LSH</text></g><g data-g="lsl"><circle cx="738" cy="316" r="5" fill="#27313c" stroke="#9fb3c6"/><text class="un" x="728" y="320" text-anchor="end" font-size="10">LSL</text></g>
    <!-- HV-01 -->
    <g transform="translate(790,380)"><path d="M-11 -16 L11 16 H-11 L11 -16 Z" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><text class="tg" x="20" y="-2" font-size="12">HV-01</text><text class="v" data-v="hv" x="20" y="14" font-size="13">—</text></g>
    <!-- aquecedor -->
    <rect x="520" y="430" width="120" height="44" rx="20" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><path data-g="resist" d="M535 452 l10 -10 l10 20 l10 -20 l10 20 l10 -20 l10 20 l10 -20 l10 20 l10 -10" fill="none" stroke="#5a6672" stroke-width="2.5"/><text class="tg" x="580" y="424" text-anchor="middle" font-size="12">TQ-03</text><text class="v" data-v="pot" x="580" y="492" text-anchor="middle" font-size="13">—</text>
    <g class="inst" data-id="TY" transform="translate(580,380)"><rect x="-26" y="-16" width="52" height="32" rx="5" fill="#0f161d" stroke="#9fb3c6" stroke-width="1.6"/><text class="tg" y="4" text-anchor="middle" font-size="11">TY-01</text></g><path class="sinal" data-s="TYp" d="M580 396 V430"/>
    <!-- resfriador -->
    <g transform="translate(300,340)"><circle r="22" fill="#111a22" stroke="#9fb3c6" stroke-width="2"/><path data-g="vent" d="M0 0 L14 -9 M0 0 L-14 -9 M0 0 L0 16" stroke="#9fb3c6" stroke-width="3" stroke-linecap="round"/><text class="tg" y="-30" text-anchor="middle" font-size="12">E-01</text></g>
    <!-- instrumentos e controladores -->
    <path d="M330 250 V226 M470 250 V226 M840 190 H862 M840 300 H862 M440 380 V398" stroke="#9fb3c6" stroke-width="1.3"/>
    ${inst(330, 203, 'PT-01', 'bar', 'PT')}${inst(470, 203, 'FIT-01', 'L/min', 'FIT')}${inst(885, 190, 'LT-01', 'cm', 'LT1')}${inst(885, 300, 'LT-02', 'cm', 'LT2')}${inst(440, 421, 'TT-01', '°C', 'TT')}
    ${inst(330, 110, 'PIC-01', '%', 'PIC', 1)}${inst(470, 110, 'FIC-01', '%', 'FIC', 1)}${inst(640, 60, 'LIC-01', '%', 'LIC', 1)}${inst(700, 421, 'TIC-01', '%', 'TIC', 1)}
    <path class="sinal" d="M330 180 V133"/><path class="sinal" d="M470 180 V133"/><path class="sinal" d="M885 167 V60 H663"/><path class="sinal" d="M463 421 H500 V400 H660 V421 H677"/>
    <path class="sinal" data-s="PIC-SC" d="M307 110 H213 V340"/><path class="sinal" data-s="FIC-FV" d="M493 110 H600 V208"/><path class="sinal" data-s="FIC-SC" d="M470 87 V70 H190 V348"/>
    <path class="sinal" data-s="LIC-FV" d="M640 83 V160 H607 V208"/><path class="sinal" data-s="LIC-FIC" d="M617 60 H470 V87"/><path class="sinal" data-s="LIC-SC" d="M640 37 V24 H170 V356"/><path class="sinal" data-s="TIC-TY" d="M700 398 V380 H606"/>
    <text class="un" x="12" y="18" font-size="11" data-v="modo"></text>
  </svg>`;
  const q = (s) => host.querySelector(s), v = {}; for (const e of host.querySelectorAll('[data-v]')) v[e.dataset.v] = e;
  for (const g of host.querySelectorAll('.inst')) g.addEventListener('click', () => aoClicar(g.dataset.id));
  let ang = 0, angV = 0, tAnt = performance.now();
  function atualizar(R) {
    const agora = performance.now(), dt = Math.min(0.2, (agora - tAnt) / 1000); tAnt = agora;
    for (const k of ['PT', 'FIT', 'LT1', 'LT2', 'TT']) v[k].textContent = br(R.tx[k].pv, k === 'PT' ? 2 : 1);
    for (const id of Object.keys(LACOS)) { const l = R.lacos[id]; v[id].textContent = `${br(l.u, 0)} ${R.comando === 'clp' ? 'CLP' : l.modo}`; }
    v.t1.textContent = br(R.t1, 1) + ' °C'; v.hz.textContent = br(R.inv.f, 1) + ' Hz'; v.x.textContent = br(R.x, 0) + ' %'; v.h.textContent = br(R.h, 1) + ' cm'; v.hv.textContent = Math.round(R.hv) + ' %'; v.pot.textContent = br(R.pot, 1) + ' kW';
    v.modo.textContent = R.comando === 'clp' ? 'CLP da rede no comando' : 'Controladores internos no comando · clique num controlador para abrir o faceplate';
    const hN = Math.max(0, Math.min(1, R.h / 80)) * 176, n = q('[data-g=nivel]'); n.setAttribute('height', hN); n.setAttribute('y', 328 - hN);
    q('[data-g=lsh] circle').setAttribute('fill', R.lsh ? '#ffc21a' : '#27313c'); q('[data-g=lsl] circle').setAttribute('fill', R.lsl ? '#ffc21a' : '#27313c');
    q('[data-g=resist]').setAttribute('stroke', R.pot > 0.05 ? `rgb(255,${Math.round(150 - R.pot * 8)},40)` : '#5a6672');
    for (const p of host.querySelectorAll('.tubo')) { const k = p.dataset.t, on = k === 'q' ? R.q > 0.1 : k === 'qs' ? R.qs > 0.1 : R.qLadrao > 0.1; p.classList.toggle('seco', !on); }
    ang += dt * R.inv.rpm * 0.6; q('[data-g=rotor]').setAttribute('transform', `rotate(${ang % 360})`); if (R.vent) angV += dt * 500; q('[data-g=vent]').setAttribute('transform', `rotate(${angV % 360})`);
    const ativo = new Set(); if (R.comando !== 'clp') for (const [id, l] of Object.entries(R.lacos)) if (l.modo !== 'MAN') ativo.add(`${id}-${l.saida}`);
    for (const p of host.querySelectorAll('[data-s]')) { const k = p.dataset.s; p.classList.toggle('on', ativo.has(k) || (k === 'SC' && R.inv.rpm > 5) || (k === 'TYp' && R.pot > 0.05)); p.style.display = /-/.test(k) && !ativo.has(k) && !Object.entries(R.lacos).some(([id, l]) => `${id}-${l.saida}` === k) ? 'none' : ''; }
  }
  return { atualizar };
}
