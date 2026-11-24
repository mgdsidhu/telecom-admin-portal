#!/usr/bin/env bash
set -euo pipefail

corepack enable
pnpm install --frozen-lockfile
pnpm setup:python
pnpm setup:db
pnpm exec playwright install --with-deps chromium
(cd backend && ./gradlew --quiet dependencies > /dev/null)
