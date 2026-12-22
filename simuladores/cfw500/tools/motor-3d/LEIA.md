# Como o motor 3D foi feito

O arquivo `public/assets/motor-inducao.glb` saiu do STEP enviado pelo professor Samuel
(`motor_inducao_gaiola_montado.step`, 46 peças, 3,2 MB). O STEP não vai no pacote.

Para gerar de novo (com o STEP em mãos):

1. Numa pasta de trabalho, fora do simulador: `npm install occt-import-js`
2. `node 1-ler-step.js motor_inducao_gaiola_montado.step motor.json 0.4 0.5`
   (lê o STEP com o OpenCascade e grava as malhas por peça; 0,4 mm e 0,5 rad são as tolerâncias)
3. `node 2-step-para-glb.js motor.json ../../public/assets/motor-inducao.glb`
   (junta as peças por material e por nó: `fixo`, `rotor`, `interno`, `rotor_interno`)

Resultado esperado: 46 peças lidas, 17 malhas, cerca de 57 mil triângulos, 2 MB.
Na cena (`public/js/esteira3d.js`, função `carregarMotor`), os nós `rotor*` giram e os `interno*`
só aparecem com o motor aberto (recurso da realidade virtual).
