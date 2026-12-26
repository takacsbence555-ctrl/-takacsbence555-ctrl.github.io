#!/bin/bash
set -euo pipefail
sha256sum -c ops/infra/{migrations,commerce}.sha256
python3 -B ops/infra/check_ci.py
(cd ops/infra && python3 -B -m unittest test_vault test_archive)
node ops/infra/evidence.test.cjs
node --test ops/infra/controls.test.mjs audit/{priority,notifications,notification-runtime,product-runtime}.test.cjs
