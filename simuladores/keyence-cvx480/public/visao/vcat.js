/**
 * =====================================================================
 *  CV-X SIMULADO — CATÁLOGO DE FERRAMENTAS (Tool Catalog do manual 1-28)
 * =====================================================================
 *  Cada entrada do catálogo aponta para um "motor" de vproc.js.
 *  motor: null = a ferramenta existe no CV-X real, aparece no catálogo,
 *  mas não está simulada (botão desabilitado com o aviso).
 *  Os nomes seguem o manual (inglês) e a tradução usada na tela em
 *  português.
 * =====================================================================
 */
(function (raiz, fabrica) {
  const m = fabrica();
  if (typeof module === "object" && module.exports) module.exports = m;
  else { raiz.CVXV = raiz.CVXV || {}; Object.assign(raiz.CVXV, m); }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const CATEGORIAS = [
    { id: "presenca", pt: "Presença/\nAusência", en: "Presence/\nAbsence", pergunta: { pt: "Qual característica é útil para julgar presença/ausência?", en: "What feature is useful for judging presence/absence?" } },
    { id: "falha", pt: "Detecção\nde falha", en: "Flaw Detection", pergunta: { pt: "Qual característica é útil para detectar a falha?", en: "What feature is useful for detecting the flaw?" } },
    { id: "alinhamento", pt: "Alinhamento", en: "Alignment", pergunta: { pt: "O que deve ser usado para detectar a posição?", en: "What should be used to detect the position?" } },
    { id: "medidas", pt: "Medidas e\ndimensões", en: "Measurements\n& Dimensions", pergunta: { pt: "O que você quer medir?", en: "What do you want to measure?" } },
    { id: "contagem", pt: "Contagem", en: "Count", pergunta: { pt: "O que você quer contar?", en: "What do you want to count?" } },
    { id: "id", pt: "ID e OCR/OCV", en: "ID & OCR/OCV", pergunta: { pt: "O que você quer ler?", en: "What do you want to read?" } },
    { id: "grafico", pt: "Exibição\ngráfica", en: "Graphic\nDisplay", pergunta: { pt: "O que você quer exibir?", en: "What do you want to display?" } },
    { id: "matematica", pt: "Operações\nmatemáticas", en: "Mathematical\nOperations", pergunta: { pt: "Ferramenta de cálculo", en: "Calculation tool" } },
    { id: "funcoes", pt: "Lista de\nfunções", en: "Function List", pergunta: { pt: "Selecione a função", en: "Select the function" } },
    { id: "ajuste", pt: "Ajuste de\nposição", en: "Position\nAdjustment", pergunta: { pt: "O que deve ser usado para o ajuste de posição?", en: "What should be used for position adjustment?" } },
  ];

  // Itens medidos de cada motor: chave, rótulos e casas decimais
  const ITENS = {
    area: [["area", "Área", "Area", 0]],
    blob: [["rotulos", "Rótulos", "Labels", 0], ["area", "Área", "Area", 0], ["cx", "Centro grav. X", "Center of Gravity X", 3], ["cy", "Centro grav. Y", "Center of Gravity Y", 3],
      ["circularidade", "Circularidade", "Roundness", 3], ["perimetro", "Perímetro", "Perimeter", 3], ["feretX", "Feret X", "Feret X", 0], ["feretY", "Feret Y", "Feret Y", 0], ["anguloMaior", "Ângulo maior", "Major Angle", 3]],
    padrao: [["qtd", "Contagem", "Count", 0], ["x", "Posição X", "Position X", 3], ["y", "Posição Y", "Position Y", 3], ["angulo", "Ângulo", "Angle", 3], ["match", "Match %", "Match %", 3]],
    bordaPos: [["qtd", "Contagem de bordas", "Edge Count", 0], ["x", "Posição X", "Position X", 3], ["y", "Posição Y", "Position Y", 3]],
    bordaLarg: [["largura", "Largura da borda", "Edge Width", 3], ["qtd", "Contagem de bordas", "Edge Count", 0], ["cx", "Ponto médio X", "Midpoint X", 3], ["cy", "Ponto médio Y", "Midpoint Y", 3]],
    bordaPasso: [["qtd", "Contagem de passos", "Pitch Count", 0], ["passoMax", "Passo máx.", "Pitch Max.", 3], ["passoMin", "Passo mín.", "Pitch Min.", 3], ["passoMedio", "Passo médio", "Pitch Avg.", 3]],
    intensidade: [["media", "Média", "Average", 3], ["desvio", "Desvio", "Deviation", 3], ["max", "Intensidade máx.", "Intensity Max.", 0], ["min", "Intensidade mín.", "Intensity Min.", 0]],
    corRGB: [["rMedia", "Média R", "R Average", 3], ["gMedia", "Média G", "G Average", 3], ["bMedia", "Média B", "B Average", 3], ["desvio", "Desvio", "Deviation", 3], ["intensidade", "Intensidade", "Intensity", 3]],
    corHSB: [["hMedia", "Média H", "H Average", 3], ["sMedia", "Média S", "S Average", 3], ["bMedia", "Média B", "B Average", 3], ["desvio", "Desvio", "Deviation", 3], ["intensidade", "Intensidade", "Intensity", 3]],
    ocr: [["texto", "String lida", "Detected String", -1], ["qtdCaracteres", "Nº de caracteres", "Character Count", 0], ["correlacao", "Correlação", "Correlation", 3], ["estabilidade", "Estabilidade", "Stability", 3], ["confere", "Confere c/ string", "String Match", 0]],
  };
  ITENS.shapetrax = ITENS.padrao;
  ITENS.cor = ITENS.corRGB;

  function itensDe(motor, cfg) {
    if (motor === "cor") return cfg && cfg.det && cfg.det.sistema === "HSB" ? ITENS.corHSB : ITENS.corRGB;
    return ITENS[motor] || [];
  }

  // Campos das "Condições de detecção" (a tela monta sozinha)
  const VARREDURA = [["dir", "→"], ["esq", "←"], ["baixo", "↓"], ["cima", "↑"]];
  const SENTIDO = [["claroEscuro", "Claro p/ escuro", "Light to Dark"], ["escuroClaro", "Escuro p/ claro", "Dark to Light"], ["ambos", "Ambos", "Both"]];
  const ORDEM_BLOB = [["Y>X", "Y>X:Cresc", "Y>X:Ascend"], ["X>Y", "X>Y:Cresc", "X>Y:Ascend"], ["X+", "X:Cresc", "X:Ascend"], ["X-", "X:Decresc", "X:Descend"], ["Y+", "Y:Cresc", "Y:Ascend"], ["Y-", "Y:Decresc", "Y:Descend"], ["A+", "Área:Cresc", "Area Ascend"], ["A-", "Área:Decresc", "Area Descend"], ["R+", "Circ.:Cresc", "Roundness Ascend"], ["R-", "Circ.:Decresc", "Roundness Descend"]];
  const ORDEM_PADRAO = [["Y>X", "Y>X:Cresc", "Y>X:Ascend"], ["X>Y", "X>Y:Cresc", "X>Y:Ascend"], ["X+", "X:Cresc", "X:Ascend"], ["X-", "X:Decresc", "X:Descend"], ["Y+", "Y:Cresc", "Y:Ascend"], ["Y-", "Y:Decresc", "Y:Descend"], ["M+", "Match%:Cresc", "Match%:Ascend"], ["M-", "Match%:Decresc", "Match%:Descend"]];
  const NIVEL = [[1, "Baixa", "Low"], [2, "Padrão", "Standard"], [3, "Alta", "High"]];

  const CAMPOS = {
    area: [{ k: "cor", t: "radio", op: [["branco", "Branco", "White"], ["preto", "Preto", "Black"]], pt: "Cor de detecção", en: "Detection Color" }],
    blob: [
      { k: "cor", t: "radio", op: [["branco", "Branco", "White"], ["preto", "Preto", "Black"]], pt: "Cor de detecção", en: "Detection Color" },
      { k: "qtdMax", t: "num", min: 1, max: 100, pt: "Contagem de detecção", en: "Detection Count" },
      { k: "areaMin", t: "num", min: 0, max: 307200, pt: "Filtro de área inferior", en: "Lower Area Filter" },
      { k: "preencher", t: "chk", pt: "Preencher furos", en: "Fill Holes" },
      { k: "bordaAtiva", t: "chk", pt: "Borda ativa", en: "Active Border" },
      { k: "ordem", t: "sel", op: ORDEM_BLOB, pt: "Ordem de detecção", en: "Detection Order" },
      { k: "rotulo", t: "num", min: 0, max: 99, pt: "Rótulo julgado", en: "Judged Label" },
    ],
    padrao: [
      { k: "faixaAng", t: "num", min: 0, max: 180, pt: "Faixa de ângulo (±)", en: "Angle Range (±)" },
      { k: "qtd", t: "num", min: 1, max: 99, pt: "Contagem de detecção", en: "Detection Count" },
      { k: "sensibilidade", t: "sel", op: NIVEL, pt: "Sensibilidade de busca", en: "Search Sensitivity" },
      { k: "precisao", t: "sel", op: NIVEL, pt: "Precisão", en: "Accuracy" },
      { k: "minMatch", t: "num", min: 0, max: 99, pt: "Match % mín.", en: "Min. Match %" },
      { k: "ordem", t: "sel", op: ORDEM_PADRAO, pt: "Ordem de detecção", en: "Detection Order" },
      { k: "rotulo", t: "num", min: 0, max: 98, pt: "Rótulo julgado", en: "Judged Label" },
    ],
    bordaPos: [
      { k: "varredura", t: "sel", op: VARREDURA.map(([a, b]) => [a, b, b]), pt: "Direção de varredura", en: "Scan Direction" },
      { k: "sentido", t: "sel", op: SENTIDO, pt: "Direção da borda", en: "Edge Direction" },
      { k: "sensibilidade", t: "num", min: 1, max: 99, pt: "Sensibilidade da borda (%)", en: "Edge Sensitivity (%)" },
      { k: "filtro", t: "num", min: 1, max: 30, pt: "Largura do filtro", en: "Edge Filter Width" },
      { k: "intensidadeMin", t: "num", min: 0, max: 255, pt: "Intensidade mín. da borda", en: "Lower Edge Intensity" },
      { k: "qtdMax", t: "num", min: 1, max: 99, pt: "Contagem máx. de bordas", en: "Max. Edge Count" },
      { k: "rotulo", t: "num", min: 0, max: 98, pt: "Rótulo julgado", en: "Judged Label" },
    ],
    bordaLarg: [
      { k: "modo", t: "sel", op: [["externa", "Vão externo", "Outer Gap"], ["interna", "Vão interno", "Inner Gap"], ["especificada", "Bordas especificadas", "Specified Edges"]], pt: "Modo", en: "Select Mode" },
      { k: "varredura", t: "sel", op: VARREDURA.map(([a, b]) => [a, b, b]), pt: "Direção de varredura", en: "Scan Direction" },
      { k: "sentido", t: "sel", op: SENTIDO, pt: "Direção da borda", en: "Edge Direction" },
      { k: "borda1", t: "num", min: 0, max: 98, pt: "Borda 1", en: "Edge 1" },
      { k: "borda2", t: "num", min: 0, max: 98, pt: "Borda 2", en: "Edge 2" },
      { k: "sensibilidade", t: "num", min: 1, max: 99, pt: "Sensibilidade da borda (%)", en: "Edge Sensitivity (%)" },
      { k: "filtro", t: "num", min: 1, max: 30, pt: "Largura do filtro", en: "Edge Filter Width" },
      { k: "intensidadeMin", t: "num", min: 0, max: 255, pt: "Intensidade mín. da borda", en: "Lower Edge Intensity" },
    ],
    bordaPasso: [
      { k: "modo", t: "sel", op: [["vao", "Passo do vão", "Gap Pitch"], ["centro", "Passo de centro", "Center Pitch"]], pt: "Modo", en: "Select Mode" },
      { k: "varredura", t: "sel", op: VARREDURA.map(([a, b]) => [a, b, b]), pt: "Direção de varredura", en: "Scan Direction" },
      { k: "primeira", t: "sel", op: SENTIDO.slice(0, 2), pt: "Primeira borda", en: "First Edge" },
      { k: "sensibilidade", t: "num", min: 1, max: 99, pt: "Sensibilidade da borda (%)", en: "Edge Sensitivity (%)" },
      { k: "filtro", t: "num", min: 1, max: 30, pt: "Largura do filtro", en: "Edge Filter Width" },
      { k: "intensidadeMin", t: "num", min: 0, max: 255, pt: "Intensidade mín. da borda", en: "Lower Edge Intensity" },
      { k: "qtdMax", t: "num", min: 1, max: 99, pt: "Contagem máx. de passos", en: "Max. Pitch Count" },
    ],
    intensidade: [],
    cor: [{ k: "sistema", t: "radio", op: [["RGB", "RGB", "RGB"], ["HSB", "HSB", "HSB"]], pt: "Sistema de cor", en: "Color System" }],
    ocr: [
      { k: "corFonte", t: "radio", op: [["preto", "Preto", "Black"], ["branco", "Branco", "White"]], pt: "Cor da fonte", en: "Font Color" },
      { k: "suavizacao", t: "num", min: 0, max: 6, pt: "Filtro de suavização", en: "Smoothing Filter" },
      { k: "corrMin", t: "num", min: 0, max: 100, pt: "Correlação mín.", en: "Correlation Lower Limit" },
      { k: "estabMin", t: "num", min: 0, max: 100, pt: "Estabilidade mín.", en: "Stability Lower Limit" },
      { k: "restringir", t: "txt", pt: "Restringir caracteres", en: "Restrict Detected Strings" },
    ],
  };
  CAMPOS.shapetrax = CAMPOS.padrao;
  const CAMPO_EIXO = { k: "eixo", t: "sel", op: [["xyt", "X, Y e θ", "X, Y and θ"], ["xy", "X e Y", "X and Y"], ["x", "Só X", "X only"], ["y", "Só Y", "Y only"]], pt: "Direção de ajuste", en: "Adjustment Direction" };

  // Regiões permitidas por motor
  const REGIOES = {
    area: ["ret", "retRot", "circ", "anel", "elipse"], blob: ["ret", "retRot", "circ", "anel", "elipse"],
    intensidade: ["ret", "retRot", "circ", "anel", "elipse"], cor: ["ret", "retRot", "circ", "anel", "elipse"],
    padrao: ["ret"], shapetrax: ["ret"], bordaPos: ["ret", "retRot"], bordaLarg: ["ret", "retRot"], bordaPasso: ["ret", "retRot"], ocr: ["ret", "retRot"],
  };
  // Motores com seção "Binário" (limiar LO/UP)
  const COM_BINARIO = new Set(["area", "blob"]);

  const DET_PADRAO = {
    area: { cor: "branco" },
    blob: { cor: "branco", qtdMax: 100, areaMin: 20, preencher: false, bordaAtiva: false, ordem: "Y>X", rotulo: 0 },
    padrao: { faixaAng: 15, qtd: 1, sensibilidade: 2, precisao: 2, minMatch: 60, ordem: "M-", rotulo: 0 },
    shapetrax: { faixaAng: 15, qtd: 1, sensibilidade: 2, precisao: 2, minMatch: 60, ordem: "M-", rotulo: 0 },
    bordaPos: { varredura: "dir", sentido: "ambos", sensibilidade: 50, filtro: 1, intensidadeMin: 10, qtdMax: 99, rotulo: 0 },
    bordaLarg: { modo: "externa", varredura: "dir", sentido: "ambos", borda1: 0, borda2: 1, sensibilidade: 50, filtro: 1, intensidadeMin: 10 },
    bordaPasso: { modo: "centro", varredura: "dir", primeira: "escuroClaro", sensibilidade: 30, filtro: 1, intensidadeMin: 10, qtdMax: 99 },
    intensidade: {},
    cor: { sistema: "RGB" },
    ocr: { corFonte: "preto", suavizacao: 1, corrMin: 70, estabMin: 5, restringir: "" },
  };

  // [chave, categoria, nome pt, nome en, motor, juiz padrão, extra]
  const L = [];
  const add = (cat, chave, pt, en, motor, extra = {}) => L.push({ cat, chave, pt, en, motor, ...extra });

  // Presença/Ausência (manual 2-2)
  add("presenca", "presQual", "Julgado c/ aprendizado de qualidade", "Judged with Quality Learning", null, { preferida: true });
  add("presenca", "presBW", "Julgado c/ área específica preto/branco", "Judged with Black/White-Specific Area", "area", { juiz: ["area"] });
  add("presenca", "presCor", "Julgado c/ área específica de cor", "Judged with Color-Specific Area", "area", { juiz: ["area"], extrair: { modo: "corBin", h: 120, s: 180, b: 160, tolH: 20, tolS: 80, tolB: 90 } });
  add("presenca", "presPadrao", "Julgado c/ corresp. de padrão (tons)", "Judged with Pattern Match (Shading)", "padrao", { juiz: ["match"] });
  add("presenca", "presPerfil", "Julgado c/ corresp. de padrão (perfil)", "Judged with Pattern Match (Profile)", "shapetrax", { juiz: ["match"] });
  add("presenca", "presTom", "Julgado c/ sombreamento", "Judged with Shading", "intensidade", { juiz: ["media", "desvio"] });
  add("presenca", "presComp", "Julgado c/ componente de cor", "Judged with Color Component", "cor", { juiz: ["rMedia", "gMedia", "bMedia"] });
  add("presenca", "presSort", "Classificação de cor", "Color Sorting", null);
  add("presenca", "presDist", "Julgado c/ distribuição de cor", "Judged with Color Distribution", null);
  // Detecção de falha (2-40)
  add("falha", "falhaQual", "Detectar falha c/ aprendizado", "Detect Flaw with Quality Learning", null, { preferida: true });
  add("falha", "falhaTotal", "Área total de defeito", "Total Defect Area", null);
  add("falha", "falhaCada", "Cada defeito", "Each Defect", null);
  add("falha", "falhaBW", "Área preto e branco", "Black & White Area", "area", { juiz: ["area"] });
  add("falha", "falhaFundo", "Contraste com o fundo", "Contrast with Background", null);
  add("falha", "falhaLinha", "Falha em uma linha", "Flaw on a Line", null);
  add("falha", "falhaAnel", "Falha em um anel", "Flaw on a Ring", null);
  add("falha", "falhaCurva", "Falha em uma curva", "Flaw on a Curve", null);
  // Alinhamento (2-83)
  add("alinhamento", "alPadrao", "Posição p/ padrão (tons)", "Pattern Match (Shading) Position", "padrao", { juiz: ["x", "y", "angulo", "match"] });
  add("alinhamento", "alPerfil", "Posição p/ padrão (perfil)", "Pattern Match (Profile) Position", "shapetrax", { juiz: ["x", "y", "angulo", "match"] });
  add("alinhamento", "alBorda", "Posição de borda", "Edge Position", "bordaPos", { juiz: ["x", "y"] });
  add("alinhamento", "alLinha", "Posição e ângulo de linha", "Position and Angle of Line", null);
  add("alinhamento", "alCirc", "Centro de círculo", "Center Position of Circle", null);
  add("alinhamento", "alInclin", "Inclinação de borda", "Edge Slope", null);
  add("alinhamento", "alPonta", "Posição da ponta", "Tip Position", null);
  add("alinhamento", "alCluster", "Posição de cluster", "Cluster Position", "blob", { juiz: ["cx", "cy"] });
  // Medidas e dimensões (2-124)
  add("medidas", "medLargura", "Medir largura", "Measure Width", "bordaLarg", { juiz: ["largura"] });
  add("medidas", "medPasso", "Medir passo", "Measure Pitch", "bordaPasso", { juiz: ["passoMax", "passoMin"] });
  add("medidas", "medDist", "Medir distância", "Measure Distance", null);
  add("medidas", "medLinha", "Linha/Ângulo", "Line/Angle", null);
  add("medidas", "medInter", "Interseção/Centro", "Intersection/Center", null);
  add("medidas", "medCirc", "Detectar círculo", "Detect Circle", null);
  add("medidas", "medPonto", "Detectar ponto", "Detect Point", null);
  // Contagem (2-201)
  add("contagem", "cntCluster", "Contagem de clusters", "Cluster Count", "blob", { juiz: ["rotulos"] });
  add("contagem", "cntBorda", "Contagem de bordas", "Edge Count", "bordaPos", { juiz: ["qtd"] });
  add("contagem", "cntPadrao", "Contagem p/ padrão (tons)", "Pattern Match (Shading) Count", "padrao", { juiz: ["qtd"], det: { qtd: 20 } });
  add("contagem", "cntPerfil", "Contagem p/ padrão (perfil)", "Pattern Match (Profile) Count", "shapetrax", { juiz: ["qtd"], det: { qtd: 20 } });
  add("contagem", "cntEscuro", "Contagem de clusters escuros/claros", "Dark or Bright Cluster Count", null);
  // ID e OCR (2-226)
  add("id", "idOcr", "Identificar caracteres (OCR)", "Identify Characters", "ocr", { juiz: ["texto", "correlacao", "estabilidade"] });
  add("id", "id1D", "Leitor de código 1D", "1D Code Reader", null);
  add("id", "id2D", "Leitor de Código 2D", "2D Code Reader", null);
  // Exibição gráfica e Operações matemáticas (não simuladas)
  add("grafico", "grLinha", "Exibição de linha", "Line Display", null);
  add("grafico", "grCirc", "Exibição de círculo", "Circle Display", null);
  add("grafico", "grPonto", "Exibição de ponto", "Point Display", null);
  add("grafico", "grEscala", "Exibição de escala", "Scale Display", null);
  add("matematica", "matCalc", "Cálculo", "Calculation", null);
  // Lista de funções (2-263)
  add("funcoes", "fnAuto", "Inspeção auto-aprendizado", "Auto-Teach Inspection", null);
  add("funcoes", "fnArea", "Área", "Area", "area", { juiz: ["area"] });
  add("funcoes", "fnPadrao", "Busca de padrão", "Pattern Search", "padrao", { juiz: ["qtd", "x", "y", "angulo", "match"] });
  add("funcoes", "fnST3", "ShapeTrax3(A)", "ShapeTrax3(A)", null);
  add("funcoes", "fnST2", "ShapeTrax2", "ShapeTrax2", "shapetrax", { juiz: ["qtd", "x", "y", "angulo", "match"] });
  add("funcoes", "fnPT", "PatternTrax", "PatternTrax", null);
  add("funcoes", "fnBordaPos", "Posição de borda", "Edge Position", "bordaPos", { juiz: ["qtd", "x", "y"] });
  add("funcoes", "fnBordaAng", "Ângulo de borda", "Edge Angle", null);
  add("funcoes", "fnBordaLarg", "Largura de borda", "Edge Width", "bordaLarg", { juiz: ["largura"] });
  add("funcoes", "fnBordaPasso", "Passo de borda", "Edge Pitch", "bordaPasso", { juiz: ["qtd", "passoMax", "passoMin"] });
  add("funcoes", "fnPares", "Pares de bordas", "Edge Pairs", null);
  add("funcoes", "fnDefeito", "Defeito", "Defect", null);
  add("funcoes", "fnBlob", "Blob", "Blob", "blob", { juiz: ["rotulos", "area"] });
  add("funcoes", "fnBlobCinza", "Blob em escala de cinza", "Grayscale Blob", null);
  add("funcoes", "fnPerfPos", "Posição de perfil", "Profile Position", null);
  add("funcoes", "fnPerfLarg", "Largura de perfil", "Profile Width", null);
  add("funcoes", "fnPerfDef", "Defeito de perfil", "Profile Defect", null);
  add("funcoes", "fnInt", "Intensidade", "Intensity", "intensidade", { juiz: ["media", "desvio"] });
  add("funcoes", "fnCor", "Detecção de cor", "Color Detection", "cor", { juiz: ["rMedia", "gMedia", "bMedia"] });
  add("funcoes", "fnGrupo", "Agrupamento de cor", "Color Grouping", null);
  add("funcoes", "fnOcr2", "OCR2", "OCR2", null);
  add("funcoes", "fnOcr", "OCR", "OCR", "ocr", { juiz: ["texto", "correlacao"] });
  add("funcoes", "fn1D", "Leitor de código 1D", "1D Code Reader", null);
  add("funcoes", "fn2D", "Leitor de Código 2D", "2D Code Reader", null);
  add("funcoes", "fnRegiao", "Gerador de região de imagem", "Image Region Generator", null);
  // Ajuste de posição (2-388)
  add("ajuste", "ajPadrao", "Ajuste de posição c/ padrão (tons)", "Position Adjustment with Pattern Match (Shading)", "padrao", { ajuste: true, juiz: ["match"] });
  add("ajuste", "ajPerfil", "Ajuste de posição c/ padrão (perfil)", "Position Adjustment with Pattern Match (Profile)", "shapetrax", { ajuste: true, juiz: ["match"] });
  add("ajuste", "ajBorda", "Ajuste de posição c/ borda", "Position Adjustment with Edge", "bordaPos", { ajuste: true, juiz: [] });
  add("ajuste", "ajLinha", "Ajuste c/ posição e ângulo de linha", "Position Adjustment with Line Position and Angle", null, { ajuste: true });
  add("ajuste", "ajCirc", "Ajuste no centro do círculo", "Position Adjustment at Center of Circle", null, { ajuste: true });
  add("ajuste", "ajCluster", "Ajuste c/ centro de gravidade de cluster", "Position Adjustment with Gravity Center of Cluster", null, { ajuste: true });

  const CATALOGO = {};
  L.forEach((e) => { CATALOGO[e.chave] = e; });

  /** Cria a configuração de uma ferramenta nova a partir do catálogo */
  function novaFerramenta(chave, id, W = 640, H = 480) {
    const e = CATALOGO[chave];
    if (!e || !e.motor) return null;
    const motor = e.motor;
    const det = { ...(DET_PADRAO[motor] || {}), ...(e.det || {}) };
    const juiz = {};
    (e.juiz || []).forEach((k) => { juiz[k] = { min: null, max: null }; });
    if (motor === "ocr") juiz.texto = { texto: "" };
    let regiao = { tipo: "ret", x: W / 2 - 100, y: H / 2 - 75, w: 200, h: 150 };
    if (motor.startsWith("borda")) regiao = { tipo: "ret", x: W / 2 - 100, y: H / 2 - 25, w: 200, h: 50 };
    if (motor === "ocr") regiao = { tipo: "ret", x: W / 2 - 120, y: H / 2 - 30, w: 240, h: 60 };
    const cfg = { det, juiz, extrair: e.extrair ? { ...e.extrair } : { modo: "cinza" }, realce: [], refImg: 0 };
    if (motor === "area" || motor === "blob") cfg.bin = { lo: 128, up: 255 };
    if (motor === "padrao" || motor === "shapetrax") {
      regiao = { tipo: "ret", x: 40, y: 40, w: W - 80, h: H - 80 };
      cfg.padrao = { x: W / 2 - 50, y: H / 2 - 50, w: 100, h: 100 };
    }
    if (e.ajuste) cfg.eixo = motor === "bordaPos" ? "x" : "xyt";
    return {
      id, chave, motor, nome: { pt: e.pt, en: e.en }, ajuste: !!e.ajuste,
      regiao, cfg, ajustePos: null, execucao: { modo: "sempre" }, saidaJulg: true,
    };
  }

  function camposDe(motor, ajuste) {
    const c = [...(CAMPOS[motor] || [])];
    if (ajuste) c.push(CAMPO_EIXO);
    return c;
  }

  return { CATEGORIAS, CATALOGO, LISTA_CATALOGO: L, ITENS, itensDe, CAMPOS, camposDe, REGIOES, COM_BINARIO, DET_PADRAO, novaFerramenta };
});
