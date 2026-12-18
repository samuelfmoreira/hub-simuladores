'use strict';
/**
 * Dados de catálogo dos robôs SCARA Omron i4L.
 * Fonte: i4L Robots User's Manual (Cat. No. I658-E-09) e datasheet R71I-E-01. Veja docs/fontes.md.
 * Unidades: mm, graus, mm/s, graus/s, kg, J.
 */
const VEL_MAX = [456, 456, 800, 6000];          // manual 2-2-1: J1, J2 graus/s; J3 mm/s; J4 graus/s

/* Não publicado pelo fabricante (valor de simulação, calibrado para o tempo de ciclo do catálogo dar ~0,54–0,57 s):
   aceleração por junta e velocidade/aceleração cartesianas a 100 %. O gráfico 4-2 do manual liga 100 % a 10 m/s². */
const ACEL_JUNTA_100 = [5200, 5200, 10000, 30000]; // graus/s², graus/s², mm/s², graus/s²
const VEL_CART_100 = 2400;                         // mm/s com SPEED 100 em movimento em linha reta
const ACEL_CART_100 = 10000;                       // mm/s² = 10 m/s² (manual 4-2: 100 % ↔ 10 m/s²)
const VEL_ROT_100 = 1800;                          // graus/s da ferramenta em linha reta
const VEL_MANUAL = 250;                            // mm/s no modo Manual (manual 4-3-1)

const MODELOS = {
  'i4-350L': {
    nome: 'i4-350L', codigo: 'RS4-2053002', alcance: 350, L1: 175, L2: 175, curso: 180,
    limJ1: 136, limJ2: 136, limJ4: 360, raioMin: 137, zTopo: 232.5, alturaCorpo: 590, peso: 15.1, energia: 73,
    ciclo: 0.57, pronto: [-44.42, 88.83, 10, 44.42], batentes: { j1: 109.5, j2: 124 },
  },
  'i4-450L': {
    nome: 'i4-450L', codigo: 'RS4-2054002', alcance: 450, L1: 275, L2: 175, curso: 180,
    limJ1: 136, limJ2: 148, limJ4: 360, raioMin: 156.5, zTopo: 242.5, alturaCorpo: 600, peso: 15.9, energia: 99,
    ciclo: 0.57, pronto: [-35.10, 99.72, 10, 64.50], batentes: { j1: 109.5, j2: 118 },
  },
  'i4-550L': {
    nome: 'i4-550L', codigo: 'RS4-2055002', alcance: 550, L1: 275, L2: 275, curso: 180,
    limJ1: 136, limJ2: 148, limJ4: 360, raioMin: 150, zTopo: 242.5, alturaCorpo: 600, peso: 16.4, energia: 161,
    ciclo: 0.54, pronto: [-50.48, 100.96, 10, 50.48], batentes: { j1: 109.5, j2: 118 },
  },
  'i4-550L-350Z': {
    nome: 'i4-550L (350 mm Z)', codigo: 'RS4-2055004', alcance: 550, L1: 275, L2: 275, curso: 350,
    limJ1: 136, limJ2: 148, limJ4: 360, raioMin: 150, zTopo: 242.5, alturaCorpo: 770, peso: 16.5, energia: 164,
    ciclo: 0.54, pronto: [-50.48, 100.96, 10, 50.48], batentes: { j1: 109.5, j2: 118 },
  },
};
const CARGA_MAX = 5.0, CARGA_NOMINAL = 2.0;       // kg (manual 2-2-1)
const REPETIBILIDADE = { xy: 0.01, z: 0.01, theta: 0.01 };
const FREIO_FORCA_N = 100;                        // o freio segura até 100 N com menos de 5 mm de descida (manual 4-6)
const IP_PADRAO = '192.168.250.100';              // IP de fábrica do robô (manual 1-2-4)
const VERSOES = { firmware: '6.102C', ace: '4.8.3', controlador: 'i4L-iCS Rev B' };

module.exports = { MODELOS, VEL_MAX, ACEL_JUNTA_100, VEL_CART_100, ACEL_CART_100, VEL_ROT_100, VEL_MANUAL,
  CARGA_MAX, CARGA_NOMINAL, REPETIBILIDADE, FREIO_FORCA_N, IP_PADRAO, VERSOES };
