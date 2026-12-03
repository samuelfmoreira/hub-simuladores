/* Catálogo dos processos industriais disponíveis na célula. */
'use strict';
const lista = [require('./pickplace.js'), require('./paletizacao.js'), require('./maquina.js'), require('./visao.js'), require('./cola.js')];
const mapa = {};
for (const p of lista) mapa[p.id] = p;
module.exports = mapa;
