// Gera public/guia-vr.html (guia da realidade virtual). As tabelas dos pontos de observação são LIDAS de public/js/vr-pontos.js,
// para o guia nunca dizer uma coisa e o simulador fazer outra. Mudou um ponto ou um texto? Mexa aqui (ou no vr-pontos.js) e rode:
//   node tools/gerar-guia-vr.js
// As figuras ficam em public/guia/vr-*.jpg e saem do próprio simulador (tools/fotos-vr.js e tools/testar-vr-navegador.js).
'use strict';
const fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..');
const versao = JSON.parse(fs.readFileSync(path.join(raiz, 'package.json'), 'utf8')).version;
// o vr-pontos.js é um módulo do navegador: aqui ele é lido como texto e avaliado sem os "export"
const fonte = fs.readFileSync(path.join(raiz, 'public/js/vr-pontos.js'), 'utf8').replace(/^export /gm, '');
const { PONTOS, PISO, CAMPO_SCANNER } = new Function(fonte + '\nreturn { PONTOS, PISO, CAMPO_SCANNER };')();
const NOMES = { pickplace: '1 · Pick & Place (laboratório)', paletizacao: '2 · Paletização (fábrica)', maquina: '3 · Alimentação de máquina, CNC (fábrica)', visao: '4 · Seleção com Sistema de Visão (fábrica)', cola: '5 · Aplicação de cola (fábrica)' };
const m = (v) => String(v).replace('.', ',');
const onde = (p) => (p.segue ? 'acompanha a ponta da ferramenta do robô' : `${p.alt ? `do alto, olhos a ${m(p.alt)} m do piso · ` : ''}X ${m(p.pos[0])} m, Y ${m(p.pos[1])} m`);
const tabelas = Object.keys(PONTOS).map((id) => `
  <h3>${NOMES[id] || id}</h3>
  <table><tr><th style="width:44px">Nº</th><th>Ponto de observação</th><th>Onde a pessoa fica (em relação à base do robô)</th></tr>
${PONTOS[id].map((p, i) => `    <tr><td>${i + 1}</td><td>${p.nome}</td><td>${onde(p)}</td></tr>`).join('\n')}
  </table>`).join('\n');

const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Guia da realidade virtual: Simulador UR5e no óculos</title>
<style>
  :root { --azul: #0a6ebd; --esc: #1f2a33; --borda: #cfd4d8; --roxo: #5a3fc0; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: "Segoe UI", Roboto, Arial, sans-serif; color: #23282d; background: #eceeef; font-size: 15px; line-height: 1.5; }
  header { background: var(--esc); color: #fff; padding: 18px 28px; }
  header h1 { margin: 0; font-size: 24px; } header p { margin: 4px 0 0; color: #a9b8c5; }
  main { max-width: 1040px; margin: 0 auto; padding: 18px 20px 60px; }
  section { background: #fff; border: 1px solid var(--borda); border-radius: 8px; padding: 18px 22px; margin-bottom: 16px; }
  h2 { font-size: 20px; margin: 0 0 10px; color: var(--esc); border-bottom: 2px solid var(--roxo); padding-bottom: 5px; }
  h3 { font-size: 16px; margin: 16px 0 6px; }
  table { border-collapse: collapse; width: 100%; font-size: 13.5px; margin: 8px 0; }
  th, td { border: 1px solid #dfe3e6; padding: 5px 8px; text-align: left; vertical-align: top; } th { background: #f1f4f6; }
  code, .mono { font-family: Consolas, "Courier New", monospace; font-size: 13px; background: #f1f4f6; padding: 1px 5px; border-radius: 3px; }
  ol.passos { counter-reset: p; list-style: none; padding: 0; margin: 8px 0; }
  ol.passos > li { counter-increment: p; position: relative; padding: 6px 0 6px 44px; }
  ol.passos > li::before { content: counter(p); position: absolute; left: 0; top: 5px; width: 30px; height: 30px; border-radius: 50%; background: var(--roxo); color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; }
  .nota { background: #f3f7fb; border-left: 4px solid #1488d8; padding: 8px 12px; margin: 10px 0; font-size: 14px; }
  .aviso { background: #fff7e0; border-left: 4px solid #e0a800; padding: 8px 12px; margin: 10px 0; font-size: 14px; }
  .fig { margin: 12px 0; text-align: center; } .fig img { max-width: 100%; border: 1px solid #dfe3e6; border-radius: 6px; background: #fff; } .fig figcaption { font-size: 12.5px; color: #59626a; margin-top: 4px; }
  .indice a { display: inline-block; margin: 2px 14px 2px 0; color: #0a4f8a; }
  kbd { border: 1px solid #9aa3ab; border-radius: 4px; padding: 0 5px; background: #f7f8f9; font-size: 12.5px; }
  @media print { body { background: #fff; } section { border: none; page-break-inside: avoid; } header { background: #fff; color: #000; } header p { color: #333; } }
</style>
</head>
<body>
<header>
  <h1>Guia da realidade virtual</h1>
  <p>Simulador UR5e, versão ${versao} · ver a célula de dentro, com o celular num óculos tipo VR Box</p>
</header>
<main>
<section class="indice">
  <a href="#oque">1. O que é</a><a href="#precisa">2. O que precisa</a><a href="#entrar">3. Como entrar</a><a href="#olhar">4. Comandar pelo olhar</a><a href="#controle">5. Comandar pelo controle</a>
  <a href="#pontos">6. Pontos de observação</a><a href="#info">7. Painel, etiquetas e alcance</a><a href="#espelho">8. Espelho do óculos</a><a href="#problemas">9. Problemas comuns</a><a href="#aprox">10. O que é aproximação</a><a href="#instala">11. Portas e firewall</a>
</section>

<section id="oque">
  <h2>1. O que é</h2>
  <p>É mais um jeito de <b>ver</b> a célula. O aluno põe o celular num óculos de realidade virtual e passa a estar <b>dentro</b> do laboratório ou da fábrica, ao lado do robô. É a mesma célula da tela do computador, se mexendo ao vivo: o que o professor faz no pendant aparece no óculos na hora.</p>
  <div class="aviso"><b>O celular só observa.</b> Nada do que se faz de óculos comanda o robô, o programa ou a célula. De óculos a pessoa não vê o que está em volta dela; um toque sem querer não pode mexer na aula. Programar o pendant, ligar o CLP e o botão ⚡ Ajuste rápido continuam exatamente como eram, na tela do computador.</div>
  <figure class="fig"><img src="guia/vr-olhos.jpg" alt="Tela do celular dividida em dois olhos, mostrando a célula"><figcaption>O que aparece na tela do celular: uma imagem para cada olho. Dentro do óculos, as duas se juntam em uma só, com profundidade.</figcaption></figure>
</section>

<section id="precisa">
  <h2>2. O que precisa</h2>
  <table>
    <tr><th style="width:230px">Item</th><th>Observação</th></tr>
    <tr><td>Computador com o simulador</td><td>O mesmo de sempre, com o simulador aberto.</td></tr>
    <tr><td>Celular com giroscópio</td><td>Android (Chrome) ou iPhone (Safari). Quase todo celular atual tem giroscópio.</td></tr>
    <tr><td>Óculos tipo VR Box ou Cardboard</td><td>Aquele em que o celular vai encaixado na frente, deitado.</td></tr>
    <tr><td>Mesmo Wi-Fi</td><td>O celular e o computador precisam estar na mesma rede. Não precisa de internet.</td></tr>
    <tr><td>Controle Bluetooth</td><td><b>Opcional.</b> Sem controle, tudo se faz pelo olhar (seção 4).</td></tr>
  </table>
</section>

<section id="entrar">
  <h2>3. Como entrar</h2>
  <ol class="passos">
    <li>Na tela do simulador, na vista 3D, clique no botão roxo <b>Realidade virtual</b> (canto de cima, à direita). Abre uma janela com um QR Code.</li>
    <li>Na janela, escolha <b>como a pessoa vai comandar</b>: <b>Pelo olhar, sem controle</b> (é o padrão) ou <b>Pelo controle Bluetooth</b>. A escolha vai dentro do QR Code.</li>
    <li>No celular, abra a câmera, aponte para o <b>QR Code</b> e toque no endereço que aparecer.</li>
    <li>O celular vai avisar que <b>"a conexão não é particular"</b>. É esperado (veja a nota abaixo).
      <br><b>Android (Chrome):</b> toque em <b>Avançado</b> e depois em <b>Continuar</b> (ou "Ir para o site").
      <br><b>iPhone (Safari):</b> toque em <b>Mostrar detalhes</b> e depois em <b>visitar este site</b>.</li>
    <li>Abre a tela de preparo. Espere as duas primeiras luzes ficarem verdes (<b>Ligado ao simulador</b> e <b>Célula 3D carregada</b>).</li>
    <li>Toque em <b>Entrar com o óculos</b>. No iPhone, quando perguntar, permita o acesso a <b>Movimento e orientação</b>.</li>
    <li>Deite o celular e encaixe no óculos. Olhe em volta: a cena acompanha a cabeça.</li>
  </ol>
  <figure class="fig"><img src="guia/vr-janela.jpg" alt="Janela Realidade virtual no celular, com o QR Code"><figcaption>Janela do botão Realidade virtual. O endereço do seu computador será outro; se ele tiver mais de um, aparece uma lista para escolher (o do Wi-Fi costuma ser o primeiro).</figcaption></figure>
  <figure class="fig"><img src="guia/vr-preparo.jpg" alt="Tela de preparo no celular" style="max-width:640px"><figcaption>Tela de preparo no celular. A caixa "Mostrar o painel de informações" começa desmarcada: a primeira impressão é a cena limpa.</figcaption></figure>
  <div class="nota"><b>Por que aparece o aviso de segurança?</b> O giroscópio do celular só funciona em página segura (endereço que começa com <span class="mono">https</span>). Por isso o simulador abre uma segunda porta, a <span class="mono">8010</span>, com um certificado feito por ele mesmo, só para a sua rede. O celular não conhece esse certificado e avisa. O aviso aparece <b>uma vez por celular</b>; ele volta se o endereço do computador na rede mudar.</div>
  <p><b>Sem óculos também funciona:</b> o botão <b>Ver sem óculos</b> mostra a cena em tela cheia, e o celular vira uma "janela" que você move em volta. No computador, o link <b>Abrir a prévia neste computador</b> (na janela do QR Code) abre a mesma página: arraste para olhar e use as setas para andar.</p>
</section>

<section id="olhar">
  <h2>4. Comandar pelo olhar (sem controle)</h2>
  <ol class="passos">
    <li><b>Olhe para os seus pés.</b> Aparece um menu com seis botões e um pequeno anel branco, que é a sua mira.</li>
    <li>Leve o anel até um botão e <b>fique olhando por 1 segundo</b>. A barra verde do botão enche e a escolha é feita.</li>
    <li>Levante a cabeça: o menu some.</li>
  </ol>
  <table>
    <tr><th style="width:190px">Botão</th><th>O que faz</th></tr>
    <tr><td>Próximo ponto</td><td>Leva você ao próximo ponto de observação (seção 6). Depois do último, volta ao primeiro.</td></tr>
    <tr><td>Painel</td><td>Mostra ou oculta o painel de informações, que fica à sua <b>esquerda</b>.</td></tr>
    <tr><td>Andar / Parar</td><td>Você passa a andar para onde olha, em passo de gente (1,2 m/s). Para parar: olhe para os pés e escolha <b>Parar</b>.</td></tr>
    <tr><td>Recentrar</td><td>Vira o seu corpo de volta para a célula. Use se você girou na cadeira e ficou de costas.</td></tr>
    <tr><td>Etiquetas</td><td>Mostra ou oculta os nomes presos à cena (robô e painel elétrico).</td></tr>
    <tr><td>Alcance</td><td>Mostra ou oculta a esfera azul do alcance do robô (seção 7).</td></tr>
  </table>
  <figure class="fig"><img src="guia/vr-menu.jpg" alt="Menu do olhar, com seis botões"><figcaption>Menu do olhar. O meio do menu é um vão de propósito: só baixar a cabeça não escolhe nada.</figcaption></figure>
  <p><b>Tocar na tela</b> (tirando o celular do óculos) mostra três botões: <b>Próximo ponto</b>, <b>Recentrar</b> e <b>Sair</b>.</p>
</section>

<section id="controle">
  <h2>5. Comandar pelo controle Bluetooth (opcional)</h2>
  <p>Escolha <b>Pelo controle Bluetooth</b> na janela do QR Code (ou na tela de preparo do celular) <b>antes de entrar</b>. Com essa escolha, olhar para os pés não abre o menu.</p>
  <table>
    <tr><th style="width:230px">No controle</th><th>O que faz</th></tr>
    <tr><td>Joystick para frente e para trás</td><td>Anda na direção do olhar (1,4 m/s). Com o gatilho apertado, corre.</td></tr>
    <tr><td>Joystick para os lados</td><td>Gira o corpo em saltos de 30° (girar contínuo dá enjoo).</td></tr>
    <tr><td>Botão A</td><td>Próximo ponto de observação</td></tr>
    <tr><td>Botão B</td><td>Painel de informações</td></tr>
    <tr><td>Botão C</td><td>Alcance do robô</td></tr>
    <tr><td>Botão D</td><td>Recentrar</td></tr>
  </table>
  <div class="aviso"><b>Ainda não foi testado com um controle de verdade.</b> Esses controles baratos mudam muito de um modelo para outro, e a ordem dos botões pode ser diferente. Na tela de preparo, em <b>Ajustes do óculos e do controle</b>, aparece o que o controle está mandando: aperte um botão e veja. Se o seu controle mandar letras em vez de botões, marque <b>Meu controle manda letras (modo iCade)</b>. Se o controle não der sinal em 25 segundos, a própria cena avisa para voltar e escolher "Pelo olhar".</div>
  <p>Na prévia do computador, o teclado faz o papel do controle: <kbd>↑</kbd> <kbd>↓</kbd> andam, <kbd>←</kbd> <kbd>→</kbd> giram, <kbd>Enter</kbd> próximo ponto, <kbd>P</kbd> painel, <kbd>M</kbd> alcance, <kbd>R</kbd> recentrar, <kbd>E</kbd> etiquetas, <kbd>Esc</kbd> sair.</p>
</section>

<section id="pontos">
  <h2>6. Pontos de observação</h2>
  <p>Cada processo tem <b>7 pontos</b>, pensados como uma visita técnica: onde o instrutor pararia a turma. Você nasce sempre no ponto 1. Quando o professor troca o processo na tela do computador, o óculos troca junto e você volta ao ponto 1 do processo novo.</p>
  <p>Nas tabelas, <b>X</b> e <b>Y</b> são em metros a partir da base do robô, no mesmo sistema do pendant: X negativo é o lado das máquinas da linha; Y negativo é a frente da mesa, onde fica o operador.</p>
  <figure class="fig"><img src="guia/vr-planta-lab.jpg" alt="Planta do laboratório com os pontos numerados"><figcaption>Processo 1, laboratório, visto de cima (grade de 1 m). Em amarelo, os pontos; o traço laranja mostra para onde cada um olha. O meio círculo vermelho é o campo do scanner de segurança. O tracejado roxo é até onde dá para andar.</figcaption></figure>
  <figure class="fig"><img src="guia/vr-planta-fabrica.jpg" alt="Planta da fábrica com os pontos numerados"><figcaption>Processo 3, fábrica, visto de cima. O ponto 1 fica no corredor de pedestres (faixa verde).</figcaption></figure>
${tabelas}
  <figure class="fig"><img src="guia/vr-pontos.jpg" alt="Seis vistas dos pontos de observação"><figcaption>O que se vê em seis pontos do processo 2 (Paletização): 1 corredor, 2 painel do operador, 3 ao lado do robô, 4 entrada, 5 do alto, 6 carona na garra.</figcaption></figure>
  <p><b>Carona na garra:</b> você acompanha a ponta da ferramenta enquanto o robô trabalha. O movimento é suavizado para não enjoar. Se enjoar mesmo assim, troque de ponto.</p>
  <p><b>Andar:</b> a partir de qualquer ponto você pode sair andando. O limite é o piso do ambiente, com folga das paredes (laboratório: de X ${m(PISO.laboratorio.x0)} a ${m(PISO.laboratorio.x1)} m e de Y ${m(PISO.laboratorio.y0)} a ${m(PISO.laboratorio.y1)} m; fábrica: de X ${m(PISO.fabrica.x0)} a ${m(PISO.fabrica.x1)} m e de Y ${m(PISO.fabrica.y0)} a ${m(PISO.fabrica.y1)} m).</p>
</section>

<section id="info">
  <h2>7. Painel, etiquetas e alcance</h2>
  <h3>Painel de informações</h3>
  <p>Começa <b>oculto</b>. Ligue pelo menu do olhar (botão Painel), pelo botão B do controle ou pela caixa na tela de preparo. Ele fica à sua <b>esquerda</b>: olhando para a frente quase some; virando um pouco a cabeça, acende. Mostra, em tempo real:</p>
  <table>
    <tr><th style="width:230px">Linha</th><th>O que é</th></tr>
    <tr><td>Três etiquetas no alto</td><td>Controle <b>LOCAL</b> ou <b>REMOTO</b> · estado de segurança (NORMAL, SALVAGUARDA, PARADA PROTETIVA, EMERGÊNCIA…) · programa <b>EM CICLO</b>, PAUSADO ou PARADO</td></tr>
    <tr><td>Processo</td><td>O processo industrial selecionado</td></tr>
    <tr><td>Programa e ciclos</td><td>Nome do programa carregado no pendant e quantos ciclos já fez</td></tr>
    <tr><td>TCP X, Y, Z</td><td>Posição da ponta da ferramenta, em milímetros (a mesma da aba Mover)</td></tr>
    <tr><td>Garra e velocidade</td><td>Garra aberta ou fechada (ou bico de cola) · velocidade em % (controle deslizante do pendant, já com a redução de segurança)</td></tr>
    <tr><td>Missão</td><td>Os dois primeiros números da missão do exercício (peças entregues, quedas…)</td></tr>
    <tr><td>Avisos</td><td>Emergência, parada protetiva, salvaguarda, freedrive, modo simulação, falta de ligação com o simulador</td></tr>
  </table>
  <figure class="fig"><img src="guia/vr-painel.jpg" alt="Painel de informações dentro do óculos"><figcaption>Painel de informações, visto ao virar a cabeça para a esquerda (as duas metades são os dois olhos).</figcaption></figure>
  <h3>Etiquetas</h3>
  <p>Dois nomes presos à cena, sempre virados para você: <b>UR5e</b> (programa em ciclo, pausado ou parado, e peças produzidas) e o painel <b>QCC-01</b> (estado de segurança).</p>
  <h3>Alcance do robô</h3>
  <p>O botão <b>Alcance</b> mostra no ar uma <b>esfera azul de 850 mm</b> em volta da base: é o alcance nominal do UR5e, do manual. O círculo riscado no tampo mostra até onde a ponta do braço chega na altura da mesa. Serve para o aluno entender por que um ponto está "fora de alcance" antes de tentar programar.</p>
  <figure class="fig"><img src="guia/vr-alcance.jpg" alt="Esfera azul do alcance do robô"><figcaption>Alcance do UR5e visto do ponto "Ao lado do robô".</figcaption></figure>
  <h3>Campo do scanner de segurança</h3>
  <p>A célula é colaborativa, sem gradil: quem protege é o scanner a laser na frente da mesa, com o campo pintado no piso (meio círculo de ${m(CAMPO_SCANNER.r)} m). Se você <b>andar para dentro desse campo com o robô em ciclo</b>, aparece na sua frente o aviso <b>"Aqui o scanner pararia o robô real"</b>. É só um aviso para quem está de óculos: o simulador <b>não</b> para, porque o celular não comanda nada. Para ver a parada de salvaguarda de verdade, o professor marca <b>Scanner de segurança (salvaguarda)</b> na tela do computador.</p>
</section>

<section id="espelho">
  <h2>8. Espelho do óculos (a turma acompanha pelo projetor)</h2>
  <ol class="passos">
    <li>Assim que alguém entra em realidade virtual, aparece na vista 3D do computador o botão <b>Ver o que o óculos vê</b> (ao lado do botão Realidade virtual). Ele também está na janela do QR Code.</li>
    <li>Clique nele. A vista 3D passa a ser desenhada da cabeça de quem está de óculos, ao vivo.</li>
    <li>A faixa <b>Espelho do óculos</b>, no alto à esquerda, diz em que ponto a pessoa está, como ela comanda, se está andando, se o menu está aberto e se o alcance está visível.</li>
    <li>Com dois ou mais óculos, aparece na faixa uma lista para escolher qual mostrar.</li>
    <li>Para voltar: <b>Sair do espelho</b>, ou clique em qualquer botão de vista (Geral, Frente, Topo…).</li>
  </ol>
  <figure class="fig"><img src="guia/vr-espelho.jpg" alt="Tela do computador mostrando o que o óculos vê"><figcaption>Espelho ligado: a tela do computador mostra o que a pessoa de óculos está vendo.</figcaption></figure>
  <div class="nota">No espelho não aparecem o menu do olhar, o painel nem as etiquetas (eles existem só no celular); a faixa conta o que a pessoa está fazendo. Se o óculos parar de mandar sinal por 3 segundos (o celular bloqueou a tela, o Wi-Fi caiu), a faixa avisa e a câmera fica onde estava; quando o sinal volta, o espelho continua sozinho.</div>
</section>

<section id="problemas">
  <h2>9. Problemas comuns</h2>
  <table>
    <tr><th style="width:300px">O que acontece</th><th>O que fazer</th></tr>
    <tr><td>O celular não abre o endereço</td><td>1. Confira se o celular está no <b>mesmo Wi-Fi</b> do computador. 2. Na janela do QR Code, escolha <b>outro endereço</b> na lista (se houver). 3. No Windows, rode o arquivo <span class="mono">liberar-firewall-vr.bat</span> como administrador (seção 11). <b>Possível causa:</b> a rede da escola isola os aparelhos entre si; nesse caso, use um roteador próprio.</td></tr>
    <tr><td>Aparece "a conexão não é particular"</td><td>É esperado. Android: <b>Avançado</b> e <b>Continuar</b>. iPhone: <b>Mostrar detalhes</b> e <b>visitar este site</b>.</td></tr>
    <tr><td>Abre, mas a imagem não acompanha a cabeça</td><td>A página foi aberta por <span class="mono">http://</span> (endereço digitado à mão). Use o QR Code. No iPhone, permita <b>Movimento e orientação</b> quando perguntar.</td></tr>
    <tr><td>Vejo duas imagens que não se juntam</td><td>Na tela de preparo: <b>Ajustes do óculos e do controle</b> → <b>Distância entre as lentes</b>. Ajuste aos poucos e teste.</td></tr>
    <tr><td>A imagem está travando</td><td>Nos Ajustes, marque <b>Imagem leve</b> (tira o antisserrilhado e as sombras).</td></tr>
    <tr><td>A janela diz que a realidade virtual não iniciou</td><td>A porta 8010 está em uso por outro programa. A janela mostra o motivo. Feche o outro programa ou inicie o simulador com outra porta (seção 11).</td></tr>
    <tr><td>A luz "Ligado ao simulador" fica vermelha</td><td>O celular perdeu o Wi-Fi ou o simulador foi fechado. Confira os dois e recarregue a página.</td></tr>
    <tr><td>Fiquei de costas para a célula</td><td>Menu do olhar → <b>Recentrar</b> (ou toque na tela → Recentrar).</td></tr>
  </table>
</section>

<section id="aprox">
  <h2>10. O que é aproximação</h2>
  <ul>
    <li><b>Lentes:</b> não há correção da distorção das lentes, e o campo de visão é estimado pelo tamanho da tela do celular (há ajuste manual).</li>
    <li><b>A cabeça só gira.</b> Inclinar o corpo ou dar um passo de verdade não move a câmera; para se deslocar, use Andar ou os pontos de observação.</li>
    <li><b>Dá para atravessar as coisas.</b> Andando, a pessoa passa por dentro da mesa e das máquinas; a realidade virtual só limita o piso.</li>
    <li><b>Atraso da rede:</b> o óculos mostra o estado com o atraso do Wi-Fi. Não foi medido em rede real.</li>
    <li><b>Alcance:</b> a esfera de 850 mm é o alcance nominal do manual, centrada no eixo do ombro. Não mostra as regiões que o braço não alcança por causa das próprias juntas (por exemplo, a coluna logo acima e logo abaixo da base), nem o comprimento da garra.</li>
    <li><b>Campo do scanner:</b> o aviso usa o meio círculo pintado no piso. É uma representação do campo de proteção, não o campo configurado de um scanner real.</li>
    <li><b>Sem som.</b></li>
  </ul>
</section>

<section id="instala">
  <h2>11. Portas e firewall (para quem instala)</h2>
  <table>
    <tr><th style="width:150px">Porta</th><th>Para quê</th></tr>
    <tr><td>3010 (TCP)</td><td>Tela do simulador no computador (http). Continua igual.</td></tr>
    <tr><td>8010 (TCP)</td><td>Realidade virtual no celular (https). É sempre a porta da tela + 5000.</td></tr>
  </table>
  <ul>
    <li><b>Firewall do Windows:</b> na primeira vez que o simulador abre, o Windows pode perguntar se permite o acesso à rede: clique em <b>Permitir</b>, marcando <b>redes privadas</b>. Se o celular não abrir o endereço, clique com o botão direito em <span class="mono">liberar-firewall-vr.bat</span> (na pasta do simulador) e escolha <b>Executar como administrador</b>.</li>
    <li><b>Trocar a porta:</b> <span class="mono">node server.js --vr 8443</span>. <b>Desligar a realidade virtual:</b> <span class="mono">node server.js --sem-vr</span>.</li>
    <li><b>Certificado:</b> fica em <span class="mono">dados/vr-certificado.json</span>, feito pelo simulador na primeira vez (vale 397 dias). Cada computador tem o seu. Se apagar, o simulador faz outro e os celulares pedem o aviso de novo.</li>
    <li>Os protocolos do CLP (Modbus TCP 502 e 503, EtherNet/IP) <b>não mudaram</b>.</li>
  </ul>
</section>
</main>
</body>
</html>
`;
fs.writeFileSync(path.join(raiz, 'public/guia-vr.html'), html);
console.log(`public/guia-vr.html gerado (versão ${versao}; ${Object.keys(PONTOS).length} processos, ${Object.values(PONTOS).reduce((a, l) => a + l.length, 0)} pontos).`);
