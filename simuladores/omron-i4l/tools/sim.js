'use strict';
/** utilitário de teste: roda o núcleo por um tempo, com um passo fixo de 2 ms */
const { Nucleo } = require('../src/nucleo');
function novo(salvos) { const n = new Nucleo({ salvos: salvos || {}, log: () => {} }); n.roda = (s) => { for (let i = 0, k = Math.round(s / 0.002); i < k; i++) n.passo(0.002); return n; }; return n; }
module.exports = { novo };
