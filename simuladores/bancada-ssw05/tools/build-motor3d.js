/* Converte o modelo STEP do motor em malha compacta para a vista 3D.
   Gera public/js/motor3d-data.js (window.SSW_MOTOR3D), que vai embutido no HTML offline e no .exe.
   Só é preciso rodar de novo se o arquivo STEP do motor mudar.
   Uso: node tools/build-motor3d.js caminho/do/motor.step
   (precisa do occt-import-js: npm install, uma vez) */
const fs = require('fs'), path = require('path');
const SRC = process.argv[2];
if (!SRC) { console.error('Informe o arquivo STEP: node tools/build-motor3d.js motor.step'); process.exit(1); }
const DEST = path.join(__dirname, '..', 'public', 'js', 'motor3d-data.js');

/* peça (prefixo do nome no STEP) → [material, gira com o eixo?]
   Materiais "…Shell" são a parte de fora, que fica transparente no modo "Motor por dentro". */
const PARTS = {
  '01': ['blueShell', 0], '02': ['core', 0], '03': ['copper', 0], '04': ['cage', 1], '05': ['core', 1],
  '06': ['steel', 1], '07': ['dsteel', 1], '08': ['steel', 0], '09': ['steel', 0], '10': ['blueShell', 0],
  '11': ['black', 1], '12': ['dsteel', 1], '13': ['dsteel', 0], '14': ['blueShell', 0], '15': ['dsteel', 0],
  '16': ['blackShell', 0], '17': ['dsteel', 0], '18': ['black', 1], '19': ['dsteel', 0], '20': ['blueShell', 0],
  '21': ['dsteel', 0], '22': ['board', 0], '23': ['brass', 0], '24': ['black', 0], '25': ['blueShell', 0],
  '26': ['dsteel', 0], '27': ['gland', 0], '28': ['plate', 0]
};

(async () => {
  const occt = await require('occt-import-js')();
  const r = occt.ReadStepFile(fs.readFileSync(SRC), { linearUnit: 'millimeter', linearDeflectionType: 'absolute_value', linearDeflection: 0.6, angularDeflection: 0.5 });
  if (!r.success) throw new Error('não consegui ler o STEP');
  const groups = {}, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
  let tris = 0;
  r.meshes.forEach(m => {
    const def = PARTS[(m.name || '').slice(0, 2)];
    if (!def) { console.warn('peça sem material definido (ignorada):', m.name); return; }
    const key = def[0] + '|' + def[1];
    const g = groups[key] || (groups[key] = { m: def[0], r: def[1], pos: [], idx: [], map: new Map() });
    /* O STEP repete os vértices em cada face. Aqui juntamos os que estão na mesma posição (arquivo bem menor);
       as quinas vivas são recriadas na vista 3D pelo ângulo entre as faces (creasedGeometry no view3d.js). */
    const p = m.attributes.position.array, ix = m.index.array, remap = [];
    for (let v = 0; v < p.length / 3; v++) {
      const k = m.name + '|' + [0, 1, 2].map(a => Math.round(p[v * 3 + a] * 50)).join(',');
      let id = g.map.get(k);
      if (id === undefined) { id = g.pos.length / 3; g.map.set(k, id); for (let a = 0; a < 3; a++) { const c = p[v * 3 + a]; g.pos.push(c); if (c < mn[a]) mn[a] = c; if (c > mx[a]) mx[a] = c; } }
      remap.push(id);
    }
    for (let k = 0; k < ix.length; k += 3) { const a = remap[ix[k]], b = remap[ix[k + 1]], c = remap[ix[k + 2]]; if (a !== b && b !== c && a !== c) { g.idx.push(a, b, c); tris++; } }
  });
  const b64 = ta => Buffer.from(ta.buffer, ta.byteOffset, ta.byteLength).toString('base64');
  const out = Object.values(groups).map(g => {
    const q = new Uint16Array(g.pos.length);
    for (let k = 0; k < g.pos.length; k++) { const a = k % 3; q[k] = Math.round((g.pos[k] - mn[a]) / (mx[a] - mn[a]) * 65535); }
    const big = g.pos.length / 3 > 65535;
    return { m: g.m, r: g.r, w: big ? 4 : 2, p: b64(q), i: b64(big ? new Uint32Array(g.idx) : new Uint16Array(g.idx)) };
  });
  const data = { src: path.basename(SRC), min: mn.map(v => +v.toFixed(3)), max: mx.map(v => +v.toFixed(3)), g: out };
  fs.writeFileSync(DEST, '/* Gerado por tools/build-motor3d.js — não edite à mão. Malha do motor (mm; eixo ao longo de X, caixa de ligação em +Z). */\nwindow.SSW_MOTOR3D = ' + JSON.stringify(data) + ';\n');
  console.log(out.map((g, k) => `   ${g.m}${g.r ? ' (gira)' : ''}: ${Object.values(groups)[k].pos.length / 3} vértices`).join('\n'));
  console.log(`OK: ${path.relative(path.join(__dirname, '..'), DEST)} — ${(fs.statSync(DEST).size / 1024).toFixed(0)} kB, ${tris} triângulos, ${out.length} grupos`);
  console.log('   caixa (mm):', data.min.join(', '), '→', data.max.join(', '));
})().catch(e => { console.error(e); process.exit(1); });
