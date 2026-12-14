#!/usr/bin/env bash
# Runs the browser smoke test (smoke.mjs) against a built studio image.
# The studio and a pinned Playwright image run side by side on a private
# Docker network; nothing is published on the host. Files go in and out with
# `docker cp`, not bind mounts, so this also works where the Docker daemon
# can't see the caller's paths (Cloud Build steps).
# Usage: playgrounds/vite-lite/smoke/smoke.sh <studio-image> [out-dir]   (needs docker)
set -euo pipefail

here=$(cd "$(dirname "$0")" && pwd)
image=${1:?usage: smoke.sh <studio-image> [out-dir]}
out=${2:-$PWD/smoke-out}

# One Playwright version for the npm package and the browser image: the exact
# devDependency in the studio's package.json.
version=$(sed -nE 's/^ *"playwright-core": *"([^"]*)".*/\1/p' "$here/../package.json")
if ! [[ $version =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "playwright-core must be an exact version in playgrounds/vite-lite/package.json (got '$version')" >&2
  exit 2
fi

# Random name for the container and network: several runs may share one Docker
# daemon (Cloud Build), and cleanup must only remove what this run created.
run=studio-smoke-$(od -An -N6 -tx1 /dev/urandom | tr -d ' \n')
cleanup() {
  docker rm -f "$run" "$run-browser" >/dev/null 2>&1 || true
  docker network rm "$run" >/dev/null 2>&1 || true
}
trap cleanup EXIT

mkdir -p "$out"
docker network create "$run" >/dev/null
docker run -d --name "$run" --network "$run" --network-alias studio "$image" >/dev/null

docker create --name "$run-browser" --init --shm-size=1g --network "$run" \
  "mcr.microsoft.com/playwright:v$version-noble" \
  bash -c "set -e
    mkdir -p /tmp/smoke /out && cp /tmp/smoke.mjs /tmp/smoke/
    npm install --no-save --no-audit --no-fund --prefix /tmp/smoke playwright-core@$version
    node /tmp/smoke/smoke.mjs http://studio:8080 /out" >/dev/null
docker cp "$here/smoke.mjs" "$run-browser:/tmp/smoke.mjs"
status=0
docker start -a "$run-browser" || status=$?
docker cp "$run-browser:/out/." "$out/" 2>/dev/null || true

if ((status != 0)); then
  echo "--- studio container log ---"
  docker logs "$run" 2>&1 | tail -50
fi
exit "$status"
