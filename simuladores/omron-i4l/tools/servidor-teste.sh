#!/bin/sh
# sobe o simulador para testes locais (porta de tela 3461, Modbus 15020, EtherNet/IP em 127.0.0.1) e grava o PID
cd "$(dirname "$0")/.."
GANCHO=1 SIM_IP=127.0.0.1 SIM_MODBUS=15020 SIM_HTTP_PORT=3461 node server.js > /tmp/i4l-srv.log 2>&1 &
echo $! > /tmp/i4l-srv.pid
