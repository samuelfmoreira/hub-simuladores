#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "=== Simulador Soft-Starter SSW-05 — instalação ==="
if ! command -v node >/dev/null 2>&1; then
  echo "[ERRO] Node.js não encontrado. Instale a versão LTS: https://nodejs.org"
  exit 1
fi
echo "Node.js $(node -v) encontrado. Instalando dependências..."
npm install --omit=dev
echo "Pronto. Use ./iniciar.sh para ligar o servidor."
