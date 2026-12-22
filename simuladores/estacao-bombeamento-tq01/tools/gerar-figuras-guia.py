# Desenha as figuras do guia a partir das séries de tools/gerar-figuras-guia.js.
# Uso: python3 tools/gerar-figuras-guia.py /tmp/series.json
import json, sys, os, matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
d = json.load(open(sys.argv[1]))
G = os.path.join(os.path.dirname(__file__), '..', 'guia')
plt.rcParams.update({'font.size': 10, 'axes.grid': True, 'grid.alpha': .3, 'figure.dpi': 110, 'axes.titlesize': 11})
AZ, VD, VM, AM, CZ = '#1b5e9e', '#2b8a45', '#c0392b', '#c98a00', '#5d666c'; W = 7.2
# partida
t, f, q, h, i = zip(*d['partida'])
fig, axs = plt.subplots(2, 2, figsize=(W, 4.8), sharex=True)
for ax, y, lab, col in zip(axs.flat, [f, q, h, i], ['frequência do inversor (Hz)', 'vazão de entrada no tanque (m³/h)', 'nível TQ-01 (m)', 'corrente do motor (A)'], [AM, AZ, VD, VM]):
    ax.plot(t, y, color=col, lw=2); ax.set_title(lab, fontsize=9.5); ax.axvline(5, color=CZ, lw=.8, ls=':')
axs[0, 0].annotate('Inv_Gira = 1\nRef_Bruto = 24575 (75 %)', xy=(5, 0), xytext=(7, 12), fontsize=7.5, color=CZ, arrowprops=dict(arrowstyle='->', color=CZ, lw=.8))
for ax in axs[1]: ax.set_xlabel('tempo (s)')
fig.suptitle('Partida: rampa de 2 s (P0100) até 45 Hz; a água só entra acima de ~28 Hz', fontsize=11)
fig.tight_layout(); fig.savefig(os.path.join(G, 'resposta-partida.png'), bbox_inches='tight'); plt.close(fig)
# degraus
t, pct, f, qin, qout, h = zip(*d['degraus']); t = [x / 60 for x in t]
fig, ax = plt.subplots(figsize=(W, 3.4)); ax2 = ax.twinx()
ax.plot(t, h, color=AZ, lw=2, label='nível (m)'); ax2.plot(t, pct, color=VD, lw=1.3, ls='--', label='velocidade (%)'); ax2.plot(t, qin, color=AM, lw=1.3, label='entrada (m³/h)'); ax2.plot(t, qout, color=CZ, lw=1.1, ls=':', label='consumo (m³/h)')
ax.set_xlabel('tempo (min)'); ax.set_ylabel('nível (m)'); ax2.set_ylabel('% · m³/h'); ax.set_ylim(0, 3.2); ax2.set_ylim(0, 110)
ax.set_title('Degraus de velocidade (40, 60, 75, 100, 0 %) com consumo em 60 %')
h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels(); ax.legend(h1 + h2, l1 + l2, loc='upper left', fontsize=8)
fig.tight_layout(); fig.savefig(os.path.join(G, 'resposta-degraus.png'), bbox_inches='tight'); plt.close(fig)
# liga-desliga com histerese
t, h, f, qin, qout = zip(*d['onoff']); t = [x / 60 for x in t]
fig, ax = plt.subplots(figsize=(W, 3.3)); ax2 = ax.twinx()
ax.plot(t, h, color=AZ, lw=2, label='nível (m)'); ax.axhline(1.6, color=AM, lw=1, ls='--'); ax.axhline(1.4, color=AM, lw=1, ls='--'); ax.axhline(1.5, color=VD, lw=.8, ls=':')
ax2.plot(t, f, color=VM, lw=1.1, label='inversor (Hz)')
ax.set_xlabel('tempo (min)'); ax.set_ylabel('nível (m)'); ax2.set_ylabel('Hz'); ax.set_ylim(1.2, 1.8); ax2.set_ylim(0, 66)
ax.text(0.2, 1.615, 'desliga: SP + 0,10 = 1,60 m', fontsize=8, color=AM); ax.text(0.2, 1.365, 'liga: SP − 0,10 = 1,40 m', fontsize=8, color=AM)
ax.set_title('Exercício 4 — liga-desliga com histerese ± 10 cm (velocidade 80 %, consumo 80 %)')
h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels(); ax.legend(h1 + h2, l1 + l2, loc='lower right', fontsize=8)
fig.tight_layout(); fig.savefig(os.path.join(G, 'exercicio4-onoff.png'), bbox_inches='tight'); plt.close(fig)
# vazão × frequência
f, q = zip(*d['qf'])
fig, ax = plt.subplots(figsize=(W, 3.2)); ax.plot(f, q, color=AZ, lw=2)
ax.axvspan(0, 27, color=VM, alpha=.07); ax.text(2, 15, 'abaixo de ~28 Hz a bomba\nnão vence a altura até o tanque', fontsize=8, color=VM)
for p in [60, 75, 100]:
    ff = p * 0.6; qq = [y for x, y in d['qf'] if x == round(ff)][0]; ax.plot([ff], [qq], 'o', color=VM)
    ax.annotate(f'{p} % → {ff:.0f} Hz → {qq:.1f} m³/h'.replace('.', ','), (ff, qq), textcoords='offset points', xytext=(-70, 8), fontsize=8)
ax.set_xlabel('frequência do inversor (Hz)'); ax.set_ylabel('vazão de entrada (m³/h)'); ax.set_title('Vazão da bomba × frequência (tanque em 1,5 m)'); ax.set_xlim(0, 62)
fig.tight_layout(); fig.savefig(os.path.join(G, 'vazao-frequencia.png'), bbox_inches='tight'); plt.close(fig)
print('figuras do guia geradas')
