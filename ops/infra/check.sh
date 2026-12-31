#!/bin/bash
set -euo pipefail
cmp audit/isolated/guest-access.sql ops/infra/guest_acl.sql
cat product/base.sha256 product/extensions.sha256 | cmp - ops/infra/release.sha256
sort product/base.sha256 | cmp - <(sort ops/infra/migrations.sha256)
cmp product/extensions.sha256 ops/infra/commerce.sha256
diff -u <(find audit product -name "*.pending.sql" | LC_ALL=C sort) <(awk "{print \$2}" ops/infra/{migrations,commerce}.sha256 | LC_ALL=C sort)
sha256sum -c ops/infra/{migrations,commerce}.sha256
python3 -B ops/infra/check_ci.py
python3 -B ops/infra/sql_preflight.py
python3 -B ops/infra/mail_test.py
(cd ops/infra && python3 -B -m unittest test_vault test_archive test_archive_watch)
node ops/infra/evidence.test.cjs
node --test ops/infra/mail_drill.test.mjs ops/infra/inbox.test.mjs ops/infra/controls.test.mjs audit/{priority,notifications,notification-runtime,product-runtime}.test.cjs
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
python3 -B ops/infra/split.py "$tmp/sites"
test ! -e "$tmp/sites/app/ops/infra/scheduler.mjs"
test ! -e "$tmp/sites/ops/server/owner-priority.mjs"
test ! -e "$tmp/sites/ops/app.js"
for fn in "$tmp"/sites/*/ops/infra/functions/*.mjs; do node "$fn"; done
(cd "$tmp/sites/app" && PILOT_TERMS=https://pilot.example.org/terms PILOT_PRIVACY=https://pilot.example.org/privacy PILOT_IMPRINT=https://pilot.example.org/imprint PILOT_SUPPORT=https://pilot.example.org/support node audit/netlify-stage.cjs && test "$(ls -A pilot-dist |wc -l)" = 6 && node --check pilot-dist/app.js)
echo 'PASS isolated site packages and offline pilot build'
node ops/infra/package_test.mjs "$tmp/sites"
node ops/infra/preview.mjs "$tmp/sites/app/pilot-dist" --test
python3 -B ops/infra/capacity.py
node ops/infra/route.mjs "$tmp/sites/app/pilot-dist" https://ops-qa.netlify.app
node --check "$tmp/sites/app/pilot-dist/app.js"
grep -q 'ops-qa.netlify.app/api/guest' "$tmp/sites/app/pilot-dist/app.js"
node "$tmp/sites/ops/ops/infra/worker.mjs"
node ops/infra/economics.cjs >/dev/null
node ops/infra/cache.mjs "$tmp/sites/app/pilot-dist"
grep -Eq 'href="style-[0-9a-f]{64}.css"' "$tmp/sites/app/pilot-dist/index.html"
test "$(grep -c immutable "$tmp/sites/app/pilot-dist/_headers")" = 1
node "$tmp/sites/ops/ops/infra/delivery.mjs"
node "$tmp/sites/ops/ops/infra/edge.mjs"
node ops/infra/routed.test.mjs "$tmp/sites/app/pilot-dist"

node ops/infra/envelope.cjs
node ops/infra/founder.cjs >/dev/null
node --test ops/infra/attribute.test.cjs ops/infra/edge-runtime.test.mjs
bash ops/infra/edge-build.sh "$tmp/cloud"
node ops/infra/wake.test.mjs

node ops/infra/net-at.cjs >/dev/null
node --test ops/infra/close.test.cjs ops/infra/resilience.test.mjs ops/infra/provider-day.test.cjs

node --test ops/infra/issuer.test.mjs
