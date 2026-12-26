#!/bin/bash
# copia de trabalho do projeto inteiro (os servidores NUNCA rodam na pasta do projeto): copia.sh [sim ...]  (sem nome = tudo)
P=/home/claude/projeto/HUB-Simuladores; W=/home/claude/wtudo/HUB-Simuladores; mkdir -p $W
rm -rf $W; mkdir -p $W; (cd $P; tar cf - --exclude=node_modules --exclude='./simuladores/*/data' --exclude='./simuladores/*/server/data' --exclude=./hub-config.json --exclude=./hub-assistente.json --exclude=./ia-local .) | tar xf - -C $W
ln -sfn /home/claude/teste30/HUB-Simuladores/hub/node_modules $W/hub/node_modules
for s in $W/simuladores/*/; do n=$(basename $s); [ -f $s/package.json ] || continue; d=$(node -p "Object.keys(require('$s/package.json').dependencies||{}).length"); [ "$d" = 0 ] && continue
  if [ ! -d /home/claude/nmsim/$n/node_modules ]; then o=$(ls -d /home/claude/teste*/HUB-Simuladores/simuladores/$n/node_modules 2>/dev/null | head -1); mkdir -p /home/claude/nmsim/$n
    if [ -n "$o" ] && [ -e "$o/." ]; then ln -sfn $(readlink -f $o) /home/claude/nmsim/$n/node_modules; else cp $s/package.json /home/claude/nmsim/$n/; (cd /home/claude/nmsim/$n && npm install --omit=dev --no-audit --no-fund >/dev/null 2>&1); fi; fi
  ln -sfn /home/claude/nmsim/$n/node_modules $s/node_modules; done
