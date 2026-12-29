# NELAVUDARI · 2026-12-29 · HOLD

Recovered PR 10 c214a9c99818dc9edbed40588b6cf98a142b5615 (8 successful Actions runs) and infra d462299a07726f9fdb474c47f3e2cec5b67c3e69 (2 successful). No later commits at intake. Previous unpushed workspace unavailable. Verified all five changed files matched d1c174cc before substituting the exact product blobs. No product history or migration edits. Require both CI runs for this overlay. Follow the Dec 29 section in RUNBOOK.md. No provider traffic or release authorized.

## Monitoring, security and restore checkpoint

Overlay 6b2ff405b402957882fc70a824cba926728a4ec8 verified 21 identical SHA-256 files, Product regression 52620857699 green. Isolated 52620857685 still running at checkpoint. Trust only the final integrated run. Local Node 24 controls and mail tests 21/21 after fetching missing fixture. No hosted writes.

Use optional.sql then controls.sql only on a fresh isolated database. Health now requires nela_dashboard, a current snapshot, four distinct task names, no outstanding document action and recent success for explicitly enabled lanes (15/45/150/150 minutes for offers/campaigns/retention/renewals). Bootstrap enabled lanes first. NELA_PRUNE=approved is a separate opt-in within the existing health tick only. Saturated 5000-row cleanup signals P1. Stop nonessential traffic, inspect lag and capacity. On P0 isolation failure freeze intake, revoke access, preserve sanitized timestamps and notify the responsible controller without delay. On a missing pulse investigate via an independent channel. Never clear a delivery alarm by blindly replaying accepted, uncertain or dead documents. Preserve evidence and arrange alternate delivery where required.

Gateway groups IPv6 by /64 and mapped IPv4 by address. Monitor shared networks for false positives. Trusted runtime metadata only. New CI cases cover held work, dead letters, outstanding lease after restore and lockdown after recovery. waitlist_plan.sql runs only on a temporary copy. Any hosted indexes and grants need separate review.
