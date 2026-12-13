#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 22.13+ or 24 LTS is required. Download from https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "First-time setup: Installing packages..."
  npm install
fi

if [ ! -f "dist/server/index.js" ] || [ ! -f "dist/public/index.html" ]; then
  echo "Building application..."
  npm run build
fi

if [ ! -f ".env" ]; then
  cat > .env << 'EOF'
PORT=3000
DATA_DIR=./data
DEMO_MODE=false
EOF
fi

echo "Starting ZRNG GYM at http://localhost:3000 ..."
(sleep 2 && (open "http://localhost:3000" >/dev/null 2>&1 || xdg-open "http://localhost:3000" >/dev/null 2>&1 || true)) &
node dist/server/index.js

