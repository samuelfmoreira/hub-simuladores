#!/usr/bin/env bash
cd "$(dirname "$0")"
[ -d node_modules ] || ./instalar.sh
node server.js
