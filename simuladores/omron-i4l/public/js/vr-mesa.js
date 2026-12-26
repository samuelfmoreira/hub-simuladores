// [i4L] A MESA DE COMANDOS do óculos: o painel do CLP da célula e os comandos do robô, dentro da realidade virtual.
// Só DESCREVE a mesa para o núcleo do HUB (vr-nucleo/comandos.js): cada item aponta para o botão que já existe nesta tela.
import { ligarMesa, texto, tem } from '../vr-nucleo/comandos.js';
const $ = (s) => document.querySelector(s), marcada = (s) => () => !!($(s) && $(s).checked);

export function ligarMesaI4L() {
  return ligarMesa({
    titulo: 'Robô SCARA Omron i4L',
    paginas: [
      { nome: 'Célula', col: 4,
        visor: () => [[texto('#stOnline')(), texto('#stCtl')()].filter(Boolean).join(' · '), texto('#stMsg')()],
        itens: [
          { id: 's1', segura: '#celS1', txt: 'Partida', val: 'S1', cor: 'verde' },
          { id: 's2', segura: '#celS2', txt: 'Parada', val: 'S2', cor: 'vermelho' },
          { id: 's3', segura: '#celS3', txt: 'Reset', val: 'S3', cor: 'azul' },
          { id: 's0', clique: '#celS0', txt: 'Emergência', val: 'S0', cor: 'vermelho', on: tem('#celS0.travado, #celS0.on, #celS0.ativa') },
          { id: 'p1', clique: '#celSel [data-v="1"]', txt: 'Produto 1', on: tem('#celSel [data-v="1"].ativa') },
          { id: 'p2', clique: '#celSel [data-v="2"]', txt: 'Produto 2', on: tem('#celSel [data-v="2"].ativa') },
          { id: 'p3', clique: '#celSel [data-v="3"]', txt: 'Produto 3', on: tem('#celSel [data-v="3"].ativa') },
          { id: 'porta', clique: '#celPorta', txt: texto('#celPorta', 'Porta') },
          { id: 'clp', clique: '#celDemo', txt: 'CLP virtual', val: () => (marcada('#celDemo')() ? 'ligado' : 'desligado'), on: marcada('#celDemo'), w: 2 },
          { id: 'alim', clique: '#celAlim', txt: 'Chegam peças', val: () => (marcada('#celAlim')() ? 'sim' : 'não'), on: marcada('#celAlim') },
          { id: 'rei', clique: '#celReiniciar', txt: 'Reiniciar a célula', cor: 'cinza' },
        ] },
      { nome: 'Robô', col: 4,
        visor: () => [[texto('#stOnline')(), texto('#stCtl')()].filter(Boolean).join(' · '), texto('#stMsg')()],
        itens: [
          { id: 'on', clique: '#tscOn', txt: 'Online' },
          { id: 'off', clique: '#tscOff', txt: 'Offline' },
          { id: 'hp', clique: '#tscPower', txt: 'Robot Power', val: texto('#tscPower span'), cor: 'verde', w: 2 },
          { id: 'fphp', clique: '#vfpPower', txt: 'HIGH POWER', val: 'Front Panel', cor: 'branco', w: 2 },
          { id: 'fpes', clique: '#vfpEstop', txt: 'E-STOP', val: 'Front Panel', cor: 'vermelho', w: 2 },
          { id: 'vel', num: '#tscVelR', txt: 'Monitor Speed', passo: 10, fmt: (v) => v + ' %', w: 2 },
        ] },
    ],
  });
}
