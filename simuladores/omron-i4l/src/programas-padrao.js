'use strict';
/**
 * Workspace de fábrica do simulador: os 9 programas do "ACE 4 Template Padrão V+" (Guia Rápido da Omron, módulo a.robot),
 * as variáveis do template e as locations ensinadas para a célula do simulador. Mais três exemplos curtos (b.exemplos).
 * Diferenças para o texto do guia: a linha marcada com "(simulador)" em rob.main e, em rob.variaveis, o bloco de
 * soft signals (2033 a 2041) ativo no lugar das entradas fiadas, porque aqui o CLP fala com o robô pela EtherNet/IP.
 */
const PROGRAMAS = [
['a.robot', `.PROGRAM rob.monitor()
; PROGRAMA QUE MONITORA O ESTADO GERAL DO ROBO
; ESTE PROGRAMA DEVE SER EXECUTADO NA TASK 5 COMO PRIMEIRA ACAO

; Chama o programa que inicializa as variaveis a serem utilizadas na aplicacao
        CALL rob.variaveis()
        SIGNAL o.sem.falhas

; Executa programa de gerenciamento de sinais na task 3
        IF NOT (TASK(1,3) == 4) THEN
            EXECUTE 3 rob.sinais()
        END

; Inicio do loop de monitoramento do estado do robo
        DO
    ; Se robo estiver em emergencia
            IF (STATE(4) BAND ^B100 == 4) THEN
                SIGNAL -o.sem.falhas, -o.ciclo.auto
                WAIT NOT (STATE(4) BAND ^B100 == 4)
                SIGNAL o.sem.falhas
            END

    ; Se a tarefa de movimentacao do robo nao estiver em execucao
            IF NOT (TASK(1,0) == 4) THEN
                SIGNAL -o.ciclo.auto
        ; Se o sinal de ciclo auto estiver ligado
                IF SIG(i.ciclo.auto) THEN
                    CALL rob.init()
                    DETACH ()
                    EXECUTE 0 rob.main()
                ELSE
        ; Se o sinal de ciclo auto estiver desligado
                    WAIT
                END
            END

            WAIT.EVENT , tempo.scan
        UNTIL FALSE
.END`],
['a.robot', `.PROGRAM rob.sinais()
; PROGRAMA QUE GERENCIA OS SINAIS TROCADOS COM O PLC E O SETUP DE PRODUTOS

;       SET frame = FRAME(frame.o,frame.x,frame.y,frame.c)
        DO
; ===========================================================================
    ; Setup de modelos
            modelo = BITS(i.setup.0,3)

            CASE modelo OF
              VALUE 1:      ; 100 / produto 1
                setup = 1
              VALUE 2:      ; 010 / produto 2
                setup = 2
              VALUE 3:      ; 110 / produto 3
                setup = 2
              VALUE 4:      ; 001 / produto 4
                setup = 3
              ANY
                setup = 1
            END
; ===========================================================================
    ; Sinal velocidade
            IF SIG(i.high.speed) THEN
                SPEED speed.high MONITOR
            ELSE
                SPEED speed.low MONITOR
            END
; ===========================================================================
    ; Sinal ZONA DO PLACE LIVRE
;           SET pos.robo.frm = INVERSE(frame):HERE
;           DECOMPOSE pos.robo[] = pos.robo.frm
            DECOMPOSE pos.robo[] = HERE
            robo.x = pos.robo[0]
            robo.y = pos.robo[1]
            robo.z = pos.robo[2]
            robo.rz = pos.robo[5]

            IF (robo.x > 220) THEN
                SIGNAL -o.place.free
            ELSE
                SIGNAL o.place.free
            END
; ===========================================================================
    ; Pulso sinal o.place.ok
            IF SIG(o.place.ok) THEN
                WAIT.EVENT , tempo.pulso
                SIGNAL -o.place.ok
            END
; ===========================================================================
            WAIT.EVENT , tempo.scan
        UNTIL FALSE
.END`],
['a.robot', `.PROGRAM rob.variaveis()
; PROGRAMA DE DECLARACAO DE VARIAVEIS

; Saidas Digitais
        o.open = -1
        o.close = 1
        o.sem.falhas = 2
        o.ciclo.auto = 3
        o.place.ok = 4
        o.place.free = 5

; Entradas Digitais (fiadas no conector XIO do robo)
        i.vacuo.ok = 1001
;       i.estop.ok = 1002
;       i.ciclo.auto = 1003
;       i.place.ok = 1004
;       i.place.free = 1005
;       i.high.speed = 1006
;       i.setup.0 = 1010
;       i.setup.1 = 1011
;       i.setup.2 = 1012

; Entradas softsignal (escritas pelo CLP pela rede EtherNet/IP;
; sem CLP, ligue e desligue pela janela Digital I/O do ACE)
        i.estop.ok = 2033       ; 1
        i.ciclo.auto = 2034     ; 2
        i.place.ok = 2035       ; 3
        i.place.free = 2036     ; 4
        i.high.speed = 2037     ; 5
        i.setup.0 = 2039        ; 7
        i.setup.1 = 2040        ; 8
        i.setup.2 = 2041        ; 9

        RETURN
.END`],
['a.robot', `.PROGRAM rob.init()
; PROGRAMA DE INICIALIZACAO DA LOGICA DE MOVIMENTACAO DO ROBO

        GLOBAL REAL rob.number, rob.run, o.open, o.close, i.open, i.close
        GLOBAL LOC grip.tool
        GLOBAL $sv.client_ip
        AUTO REAL tip

; Define o tip a ser utilizado a partir do editor do gripper do workspace
        tip = 1

; Inicializa as velocidades e aceleracoes do robo
        SPEED speed.high ALWAYS
        ACCEL acel.high, decel.high

; Le os sinais de IO usados para abrir/fechar a garra
; a partir do editor do gripper do workspace.
        o.open = VPARAMETER($sv.client_ip, -1, tip, 5511, rob.number-1)
        o.close = VPARAMETER($sv.client_ip, -1, tip, 5512, rob.number-1)
        i.open = VPARAMETER($sv.client_ip, -1, tip, 5514, rob.number-1)
        i.close = VPARAMETER($sv.client_ip, -1, tip, 5515, rob.number-1)

; Considera os offsets do gripper a partir do objeto "Gripper" do workspace
        SET grip.tool = VLOCATION($sv.client_ip, -1, tip, 1, 11000)
        TOOL grip.tool

; Energiza os servos do robo
        WHILE NOT SWITCH(POWER) DO
            TYPE "Pressione o botao hi-power piscante do front panel", /U1
            ENABLE POWER
            WAIT
            IF (NOT rob.run) THEN
                HALT
            END
        END

; Efetua a calibracao do robo
        IF PARAMETER(NOT.CALIBRATED) <> 0 THEN
            CALIBRATE
        END

        RETURN
.END`],
['a.robot', `.PROGRAM rob.move.safe()
; PROGRAMA QUE LEVA O ROBO, COM SEGURANCA, DA POSICAO ATUAL ATE A POSICAO INICIAL (HOME)

; Reduz a velocidade do robo durante a movimentacao ate a posicao home
        IF SIG(i.high.speed) THEN
            SPEED speed.low ALWAYS
        END

; Calcula a posicao atual do robo e define a altura segura de trabalho no eixo Z
        BREAK

        DECOMPOSE tmp[] = HERE
        DECOMPOSE pos[] = safe.loc
        SET z.up.loc = TRANS(tmp[0],tmp[1],pos[2],tmp[3],tmp[4],tmp[5])

; Se o robo estiver em alguma zona de risco, nao permite movimento do robo
        IF (tmp[0] > 220) AND NOT SIG(i.place.free) THEN        ; exemplo de zona de risco 1
            GOTO 10
        END
        IF (tmp[0] > 410) THEN        ; exemplo de zona de risco 2
            GOTO 10
        END

        IF CONFIG(0) == 0 THEN        ; config lefty
            GOTO 10
        END
        GOTO 20

 10     SIGNAL -o.sem.falhas
        TYPE "O ROBO ESTA EM UMA POSICAO DE RISCO."
        TYPE "MOVIMENTE MANUALMENTE O ROBO ATE UMA POSICAO MAIS SEGURA DE TRABALHO."
        ABORT 0

; Move o robo para a altura segura
 20     SIGNAL o.sem.falhas
        MOVE z.up.loc
        BREAK

; Executa desvios no robo para voltar para home de forma segura
        CASE CONFIG(0) OF
          VALUE 0:        ; LEFTY
            GOTO 10
          VALUE 1:        ; RIGHTY
            MOVES safe.loc
        END

; Movimenta robo para posicao segura
        MOVES safe.loc
        BREAK

; Se certifica de que o vacuo esta desligado
        TOOL grip.tool
        CALL rob.grip(TRUE)

; Habilita velocidade maxima para os movimentos subsequentes
        SPEED speed.high ALWAYS

        RETURN
.END`],
['a.robot', `.PROGRAM rob.main()
; PROGRAMA PRINCIPAL QUE GERENCIA A LOGICA DE MOVIMENTACAO DO ROBO

; Atribui o robo a task de movimentacao do robo
        ATTACH ()

; Chama o programa que inicializa as variaveis a serem utilizadas na aplicacao
        CALL rob.variaveis()

; Chama o programa que manda o robo para a posicao home
        CALL rob.move.safe()
        SIGNAL o.ciclo.auto        ; (simulador) informa ao PLC que o ciclo esta em execucao

; Loop principal do programa de movimentacao do robo
        WHILE SIG(i.ciclo.auto) DO
            CALL rob.pick()
            IF SIG(i.vacuo.ok) THEN
                CALL rob.place()
            END
        END

        CALL rob.move.safe()
.END`],
['a.robot', `.PROGRAM rob.pick()
; PROGRAMA RESPONSAVEL PELA LOGICA DA PEGA DA PECA

        AUTO LOC loc

; Desliga o vacuo
        CALL rob.grip(TRUE)

; Se aproxima e move ate a posicao de pega
        APPRO pick.loc, ap.pick
        MOVES pick.loc

; Atua o gripper e recua
        CALL rob.grip(FALSE)
        BREAK
        WAIT.EVENT , pc.delay
        DEPART ap.pick
        WAIT STATE(10) > 60

; Verifica se o vacuo foi gerado corretamente
        IF NOT SIG(i.vacuo.ok) THEN
            CALL rob.grip(TRUE)
        END

        RETURN
.END`],
['a.robot', `.PROGRAM rob.place()
; PROGRAMA RESPONSAVEL PELO MOVIMENTO DE DEPOSITO DA PECA

; Se aproxima da posicao de deposito de acordo com o produto selecionado
        APPROS place.loc[setup], ap.place

; Aguarda sinal do PLC autorizando o place no berco
        WAIT ((SIG(i.place.ok) AND SIG(i.place.free)) OR NOT SIG(i.ciclo.auto))

        IF SIG(i.ciclo.auto) THEN
; Move ate a posicao de place, de acordo com o produto selecionado
            MOVES place.loc[setup]
            BREAK
; Atua o gripper e recua
            CALL rob.grip(TRUE)
            WAIT.EVENT , pl.delay
            APPROS place.loc[setup], ap.place
            BREAK
; Liga sinal informando que a peca foi depositada no place
            SIGNAL o.place.ok
        ELSE        ; se o sinal i.ciclo.auto nao estiver ligado
; Descarta a peca manipulada
            MOVE descarte.loc
            BREAK
            CALL rob.grip(TRUE)
            WAIT.EVENT , pl.delay
        END

        RETURN
.END`],
['a.robot', `.PROGRAM rob.grip(open)
; PROGRAMA QUE GERENCIA O ACIONAMENTO DA GARRA DO ROBO

        GLOBAL REAL o.open, o.close, i.open, i.close
        AUTO REAL outputs[2], input
        AUTO REAL start.time, time.out, continue
        AUTO $text

        IF open THEN
            outputs[0] = o.open
            outputs[1] = o.open
            input = i.open
        ELSE
            outputs[0] = o.close
            outputs[1] = o.close
            input = i.close
        END

        start.time = TIMER(-3)
        time.out = 5
        SIGNAL outputs[0], outputs[1]

        RETURN
.END`],
['b.exemplos', `.PROGRAM ex.quadrado()
; EXEMPLO 1: quadrado de 80 mm em linha reta, em volta da posicao segura
; Execute na task 0 com o High Power ligado.

        AUTO i

        TOOL TRANS(0,0,60)        ; garra de vacuo de 60 mm
        SPEED 60 ALWAYS
        MOVE safe.loc
        BREAK
        FOR i = 1 TO 2
            MOVES SHIFT(safe.loc BY 40, 40, 0)
            MOVES SHIFT(safe.loc BY 40, -40, 0)
            MOVES SHIFT(safe.loc BY -40, -40, 0)
            MOVES SHIFT(safe.loc BY -40, 40, 0)
        END
        MOVES safe.loc
        BREAK
        TYPE "Quadrado concluido em ", HERE
.END`],
['b.exemplos', `.PROGRAM ex.pega.solta()
; EXEMPLO 2: pega a peca parada no batente da esteira e solta na pista 1 (uma vez)
; A peca precisa estar no ponto de pega (sensor B1 ligado).

        TOOL TRANS(0,0,60)
        SPEED 80 ALWAYS
        SIGNAL -1                 ; vacuo desligado
        APPRO pick.loc, 50
        MOVES pick.loc
        BREAK
        SIGNAL 1                  ; liga o vacuo
        WAIT SIG(1001)            ; espera o vacuostato
        DEPARTS 50
        APPRO place.loc[1], 50
        MOVES place.loc[1]
        BREAK
        SIGNAL -1
        WAIT.EVENT , 0.2
        DEPARTS 50
        MOVE safe.loc
        BREAK
        TYPE "Peca depositada"
.END`],
['b.exemplos', `.PROGRAM ex.ciclo.adept()
; EXEMPLO 3: mede o "ciclo Adept" (sobe 25, anda 305, desce 25 e volta)
; Use a velocidade de monitor em 100 e experimente o ACCEL.

        AUTO i, t0, n
        n = 10
        TOOL
        SPEED 100 ALWAYS
        ACCEL 250, 250
        COARSE ALWAYS
        SET a = TRANS(280,-152.5,100,0,180,180)
        SET b = SHIFT(a BY 0, 305, 0)
        MOVE a
        BREAK
        t0 = TIMER(-3)
        FOR i = 1 TO n
            MOVES SHIFT(a BY 0, 0, 25)
            MOVES SHIFT(b BY 0, 0, 25)
            MOVES b
            MOVES SHIFT(b BY 0, 0, 25)
            MOVES SHIFT(a BY 0, 0, 25)
            MOVES a
        END
        BREAK
        TYPE "Tempo medio de ciclo: ", /F6.3, (TIMER(-3)-t0)/n, " s"
        FINE ALWAYS
        ACCEL 100, 100
.END`],
];

const T = (x, y, z, r = 180) => ({ t: 'loc', v: [x, y, z, 0, 180, r] });
const VARIAVEIS = [
  // reais do template
  ['speed.high', 100], ['speed.low', 30], ['acel.high', 100], ['decel.high', 100], ['acel.low', 50], ['decel.low', 50],
  ['ap.pick', 50], ['ap.place', 50], ['pc.delay', 0.1], ['pl.delay', 0.1], ['tempo.pulso', 0.5], ['tempo.scan', 0.016],
  ['modelo', 0], ['setup', 1], ['rob.number', 1], ['rob.run', -1],
  ['$sv.client_ip', '192.168.250.10'],
  // locations ensinadas para a célula do simulador (ponta da garra de 60 mm)
  ['pick.loc', T(150, -230, 70)], ['place.loc[1]', T(290, -70, 70)], ['place.loc[2]', T(290, 0, 70)], ['place.loc[3]', T(290, 70, 70)],
  ['safe.loc', T(200, 0, 150)], ['descarte.loc', T(40, 250, 130)],
];
module.exports = { PROGRAMAS, VARIAVEIS };
