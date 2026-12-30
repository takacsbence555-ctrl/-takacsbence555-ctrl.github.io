#!/bin/bash
# Scratch-only alternative package. Never create routes, projects or upload content.
set -euo pipefail
out=${1:?new-directory-required}
python3 -B ops/infra/split.py "$out"
mkdir -p "$out/app/functions/api"
cp ops/infra/pages-owner.mjs "$out/app/functions/api/owner-priority.js"
printf '%s\n' '{"type":"module"}' > "$out/app/functions/package.json"
cp ops/infra/edge-runtime.mjs "$out/ops/ops/infra/"
(cd "$out/app" && PILOT_TERMS=https://pilot.example.org/terms PILOT_PRIVACY=https://pilot.example.org/privacy PILOT_IMPRINT=https://pilot.example.org/imprint PILOT_SUPPORT=https://pilot.example.org/support node audit/netlify-stage.cjs)
node ops/infra/route.mjs "$out/app/pilot-dist" https://ops-qa.unit.workers.dev
node ops/infra/cache.mjs "$out/app/pilot-dist"
node "$out/app/functions/api/owner-priority.js"
node "$out/ops/ops/infra/edge-runtime.mjs"
test ! -e "$out/app/ops/infra/scheduler.mjs"
test ! -e "$out/ops/server/owner-priority.mjs"
grep -q 'ops-qa.unit.workers.dev' "$out/app/pilot-dist/_headers"
node ops/infra/routed.test.mjs "$out/app/pilot-dist" edge
