#!/usr/bin/env bash
set -euo pipefail

# The image's remoteUser ("node") cannot write the pnpm shim into /usr/local/bin.
sudo corepack enable
pnpm install --frozen-lockfile
pnpm setup:python
pnpm setup:db
pnpm exec playwright install --with-deps chromium
(cd backend && ./gradlew --quiet dependencies > /dev/null)
