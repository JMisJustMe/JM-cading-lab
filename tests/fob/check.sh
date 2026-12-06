#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."
for inherited in tests/fob/archive/cp08/test*.mjs; do
  node "$inherited"
done
node --test tests/fob/production.test.mjs
