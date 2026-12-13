#!/usr/bin/env bash
# Starts the chat server and the demo pages together. Ctrl+C stops both.
set -euo pipefail
cd "$(dirname "$0")"

SERVER_PORT=${PORT:-8787}
export PORT=$SERVER_PORT
DEMO_PORT=${DEMO_PORT:-5173}

# Settings: create .env from the example the first time (mock mode, so it runs without a key).
if [ ! -f .env ]; then
  sed 's/^LLM_BACKEND=.*/LLM_BACKEND=mock/' .env.example > .env
  echo "Created poc/.env in mock mode (no AI). Edit it to use your API key."
fi

# Install packages the first time.
[ -d server/node_modules ] || (echo "Installing server packages…" && cd server && npm install --silent)
[ -d demo/node_modules ] || (echo "Installing demo packages…" && cd demo && npm install --silent)

# Stop early if something is already using the ports (for example, an earlier run).
for port in $SERVER_PORT $DEMO_PORT; do
  if ss -ltn 2>/dev/null | grep -q ":$port\b"; then
    echo "Port $port is already in use. Stop the other process (or close its terminal) and try again."
    exit 1
  fi
done

# Each server runs in its own process group, so stopping it also stops npm's node child.
set -m
pids=()
cleanup() {
  trap - INT TERM EXIT
  echo; echo "Stopping…"
  for pid in "${pids[@]}"; do kill -TERM -- "-$pid" 2>/dev/null || true; done
  wait 2>/dev/null || true
}
trap cleanup INT TERM EXIT

(cd server && npm start) &
pids+=($!)

# Wait up to 10 s for the server; if it exits (e.g. missing API key), stop here with its message.
for _ in $(seq 1 50); do
  if ! kill -0 "${pids[0]}" 2>/dev/null; then echo "The chat server didn't start (see the message above)."; exit 1; fi
  ss -ltn 2>/dev/null | grep -q ":$SERVER_PORT\b" && break
  sleep 0.2
done

(cd demo && npm run dev -- --port $DEMO_PORT --strictPort) &
pids+=($!)

for _ in $(seq 1 50); do
  if ! kill -0 "${pids[1]}" 2>/dev/null; then echo "The demo pages didn't start (see the message above)."; exit 1; fi
  ss -ltn 2>/dev/null | grep -q ":$DEMO_PORT\b" && break
  sleep 0.2
done

echo
echo "  Article page:  http://localhost:$DEMO_PORT/?page=article"
echo "  Home page:     http://localhost:$DEMO_PORT/?page=home"
echo "  Press Ctrl+C to stop both."
echo

# If either one stops, stop the other too.
wait -n
