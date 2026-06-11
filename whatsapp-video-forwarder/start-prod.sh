#!/bin/bash
# Production start: build frontend and serve via backend

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "Installing dependencies..."
cd "$ROOT/backend" && npm install
cd "$ROOT/frontend" && npm install

echo "Building frontend..."
cd "$ROOT/frontend" && npm run build

echo ""
echo "Starting backend on http://localhost:3001"
echo "Open http://localhost:3001 in your browser or on your phone (same Wi-Fi)."
echo ""

# Serve built frontend from backend
cd "$ROOT/backend" && FRONTEND_DIST="$ROOT/frontend/dist" node server.js
