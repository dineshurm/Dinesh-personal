#!/bin/bash
# Start both backend and frontend dev server

ROOT="$(cd "$(dirname "$0")" && pwd)"

echo "Installing backend dependencies..."
cd "$ROOT/backend" && npm install

echo "Installing frontend dependencies..."
cd "$ROOT/frontend" && npm install

echo ""
echo "Starting WhatsApp Video Forwarder..."
echo "  Backend:  http://localhost:3001"
echo "  Frontend: http://localhost:5173"
echo ""

# Start backend in background
cd "$ROOT/backend" && node server.js &
BACKEND_PID=$!

# Start frontend dev server
cd "$ROOT/frontend" && npm run dev

# Kill backend when frontend exits
kill $BACKEND_PID 2>/dev/null
