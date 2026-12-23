#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

PORT="${PORT:-3000}"
PIN="${NEURAL_FORGE_PIN:-}"
NO_OPEN=""

while [[ $# -gt 0 ]]; do
  case "$1" in
    --port) PORT="$2"; shift 2 ;;
    --pin) PIN="$2"; shift 2 ;;
    --no-open) NO_OPEN="--no-open"; shift ;;
    *) shift ;;
  esac
done

echo ""
echo "=== Neural Forge: Station Nexus (macOS / Linux LAN Launcher) ==="

if ! command -v node >/dev/null 2>&1; then
  echo "ERROR: Node.js (>= 25.7) is required. Install from https://nodejs.org/"
  exit 1
fi

echo "Node.js version: $(node -v)"

run_pkg() {
  if command -v pnpm >/dev/null 2>&1; then
    pnpm "$@"
  elif command -v corepack >/dev/null 2>&1; then
    corepack pnpm "$@"
  elif command -v npm >/dev/null 2>&1; then
    npm "$@"
  else
    echo "ERROR: No package manager found."
    exit 1
  fi
}

if [[ ! -d "node_modules" ]]; then
  echo "Installing dependencies..."
  run_pkg install
fi

if [[ ! -f "dist/client/index.html" || ! -f "dist/server/server/index.js" ]]; then
  echo "Building client and server..."
  run_pkg run build
fi

echo ""
echo "Tip: Allow incoming TCP port $PORT on your local Wi-Fi firewall only (macOS Firewall / ufw)."
echo ""

EXTRA=()
if [[ -n "$PIN" ]]; then EXTRA+=(--pin "$PIN"); fi
if [[ -n "$NO_OPEN" ]]; then EXTRA+=(--no-open); fi

if [[ -f "dist/server/server/index.js" ]]; then
  exec node dist/server/server/index.js --port "$PORT" "${EXTRA[@]}"
else
  exec node --import tsx server/index.ts --port "$PORT" "${EXTRA[@]}"
fi
