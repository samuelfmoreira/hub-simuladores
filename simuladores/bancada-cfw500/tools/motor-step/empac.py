import pickle, json, base64, numpy as np
ps = pickle.load(open('/tmp/motor_malha.pkl', 'rb')); ESC = 32767 / 260.0; blob = bytearray(); meta = []
for p in ps:
    V = np.round(p['V'] * ESC).astype('<i2'); I = p['I'].astype('<u2'); assert len(V) < 65536 and np.abs(p['V']).max() < 260
    while len(blob) % 2: blob.append(0)
    o = len(blob); blob += V.tobytes(); oi = len(blob); blob += I.tobytes()
    meta.append(dict(n=p['nome'], k=p['k'], c=[round(float(x), 3) for x in (p['cor'] or (0.5, 0.5, 0.5))], d=p['off'], o=o, nv=len(V), oi=oi, nt=len(I)))
js = "/* Bancada CFW500 - modelo CAD do motor de indução de gaiola (28 peças, 46 corpos), convertido dos arquivos STEP\n * motor_inducao_gaiola_montado.step e ..._explodido.step. Posições em milímetros, eixo do motor em X e Z para cima.\n * Gerado por tools/converter-motor-step.py: vértices em Int16 (x escala), triângulos em Uint16, tudo em base64. */\n(function (g) { 'use strict'; const SIM = g.SIM = g.SIM || {};\n  SIM.MOTORCAD = { escala: %r, pecas: %s,\n    b64: '%s' };\n})(typeof globalThis !== 'undefined' ? globalThis : this);\n" % (ESC, json.dumps(meta, ensure_ascii=False, separators=(',', ':')), base64.b64encode(bytes(blob)).decode())
open('/home/claude/bancada-cfw500/public/js/motorcad.js', 'w', encoding='utf-8').write(js); print('motorcad.js', len(js) // 1024, 'kB · corpos', len(meta), '· bytes', len(blob))
