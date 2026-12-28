#!/usr/bin/env bash
# Start this fork on your own computer, at no cost. See docker-compose.free.yaml.
#
#   ./scripts/start_free.sh                  use a free Google AI Studio key
#   ./scripts/start_free.sh --local-models   also run open models on this computer
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

profile=()
case "${1:-}" in
    "") ;;
    --local-models) profile=(--profile local-models) ;;
    *) echo "Usage: $0 [--local-models]" >&2; exit 2 ;;
esac

docker info >/dev/null 2>&1 || { echo "Start Docker first, then run this again." >&2; exit 1; }
[ -f pipecat/pyproject.toml ] || git submodule update --init pipecat

# Signs the login sessions. Made once and kept on this computer.
if ! grep -qs '^OSS_JWT_SECRET=.' .env; then
    secret="$(od -An -N32 -tx1 /dev/urandom | tr -d ' \n')"
    (umask 077; printf '\nOSS_JWT_SECRET=%s\n' "$secret" >> .env)
fi

echo "Building and starting. The first time takes several minutes."
docker compose -f docker-compose.yaml -f docker-compose.free.yaml ${profile[@]+"${profile[@]}"} up -d --build

echo
echo "Open http://localhost:3010 and create your account."
if [ ${#profile[@]} -gt 0 ]; then
    echo "The local models download once (about 1.6 GB) before they appear in the app."
fi
echo "To stop: docker compose -f docker-compose.yaml -f docker-compose.free.yaml --profile local-models down"
