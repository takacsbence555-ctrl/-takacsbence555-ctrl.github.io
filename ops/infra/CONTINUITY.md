# NELAVUDARI · 2026-12-30 · HOLD real customers

Recovered all 4950 lines of the 29 Dec handoff including the historical appendix. PR #10 c214a9c99818dc9edbed40588b6cf98a142b5615 passed 5 push and 3 PR runs. Actual infrastructure 848a3e91d14fd3e1a0fe9608b852dcf1d9f8ecd9 passed 52621919504 and 52621919412. Three commits ahead of d462299a07726f9fdb474c47f3e2cec5b67c3e69. No missing product delta at intake. No inferred credit for unpushed work. Keep the 21-step release.sha256 unchanged. No purchases, deploy, main merge, hosted migrations, live export, provider activation, external mail, founder secrets or customer data to AI. Read this section before the historical log.

## Isolated HTTP checkpoint

21/21 local hashes match. New loopback.py and loopback.mjs parse and compile. lanes.py now starts the existing PostgREST image on the locked disposable clone only. It tests a returning local user via GoTrue and Mailpit, a one-use link, anonymous and authenticated denials, and a calendar request through the guest handler with an injected loopback transport. No reachable hosted destination or provider credentials. Require the exact final Actions log before claiming PASS. The test is not a hosted browser or device test.

## Tenant usage checkpoint · follows 4c5087e4b6cf945cc2865009239f6b7464b05456

Fresh CI clone only, after controls.sql run ops/infra/usage.sql. Not a product migration. NELA_USAGE=approved selects the metered calendar wrapper after normal quota admission. NELA_USAGE_PRUNE=approved adds up to 5000 expired daily records to the existing health tick with saturation alert. Both default off. Never set before schema acceptance. Record booking inserts, email attempt increments and model slot increments transactionally. Reuse usage_day for document attempts and bytes. Use service-only nela_usage with a server-resolved business UUID and UTC date. For provider metrics submit only verified tenant daily cumulative counters to nela_usage_import. Retry with same value is safe. Lower values are rejected. Corrections require manual reconciliation. Never use public input as attribution or treat telemetry as billable facts. Unknown usage is missing, never zero. Meter expiry at 35 days applies only to usage_meter when explicitly enabled. Reconcile before expiry. Parser checks, 22 local Node checks passed. Require final CI for SQL and HTTP.

---

# NELAVUDARI · 2026-12-29 · HOLD

Recovered PR 10 c214a9c99818dc9edbed40588b6cf98a142b5615 (8 successful Actions runs) and infra d462299a07726f9fdb474c47f3e2cec5b67c3e69 (2 successful). No later commits at intake. Previous unpushed workspace unavailable. Verified all five changed files matched d1c174cc before substituting the exact product blobs. No product history or migration edits. Require both CI runs for this overlay. Follow the Dec 29 section in RUNBOOK.md. No provider traffic or release authorized.

## Monitoring, security and restore checkpoint

Overlay 6b2ff405b402957882fc70a824cba926728a4ec8 verified 21 identical SHA-256 files, Product regression 52620857699 green. Isolated 52620857685 still running at checkpoint. Trust only the final integrated run. Local Node 24 controls and mail tests 21/21 after fetching missing fixture. No hosted writes.

Use optional.sql then controls.sql only on a fresh isolated database. Health now requires nela_dashboard, a current snapshot, four distinct task names, no outstanding document action and recent success for explicitly enabled lanes (15/45/150/150 minutes for offers/campaigns/retention/renewals). Bootstrap enabled lanes first. NELA_PRUNE=approved is a separate opt-in within the existing health tick only. Saturated 5000-row cleanup signals P1. Stop nonessential traffic, inspect lag and capacity. On P0 isolation failure freeze intake, revoke access, preserve sanitized timestamps and notify the responsible controller without delay. On a missing pulse investigate via an independent channel. Never clear a delivery alarm by blindly replaying accepted, uncertain or dead documents. Preserve evidence and arrange alternate delivery where required.

Gateway groups IPv6 by /64 and mapped IPv4 by address. Monitor shared networks for false positives. Trusted runtime metadata only. New CI cases cover held work, dead letters, outstanding lease after restore and lockdown after recovery. waitlist_plan.sql runs only on a temporary copy. Any hosted indexes and grants need separate review.

## Commercial and monitoring checkpoint · parent 34fe4aa7e561a2c29ac460389d4038758b798ff5

Health requires gateway_locked=true for the 27 approved signatures. Any missing proof fails the pulse. P0 for direct grants. Freeze guest traffic and inspect role grants and deployment independently. Reapply the reviewed lockdown procedure to the recovered clone before reopening. Do not mix the legacy direct client with service-only SQL. Fresh staging only. Reconcile all outstanding and post-snapshot sends against provider evidence before any replay. No production cutover is approved. Local controls + mail 22/22, split package, private preview, 27 simulated guest calls and three negative paths passed. Require final-SHA Actions success, including the new SQL cases. A cancelled ancestor run is not proof.

Read-only hosted metadata on 2026-12-29: 70 logged migrations through 20261015230049. No-policy RLS 3, anon/authenticated definer warnings 10/27, password warning 1. Names consistent with docs/launch/ADVISOR_REVIEW.md. Inspect actual grants before release. No automated index drops. Two waitlist foreign keys need plan review. No hosted index applied. Health advisor returned zero findings, not an uptime guarantee.

Vercel project on Hobby (https://vercel.com/legal/terms section 4), exclude commercial use. Netlify Free permits commercial use within limits (https://www.netlify.com/platform/ and https://www.netlify.com/pricing/). Check both sites' pooled credits, terms, DPA, regions, processors and incident terms. No publication. No Resend domains observed. Default Supabase mail unsuitable for customers (https://supabase.com/docs/guides/auth/auth-smtp). Brevo free 300/day is a quota, not an SLA. No interchangeability with the Resend adapter. Use a verified domain, approved transactional provider, recipient suppression, delivery receipts and isolated auth tests.

Run node ops/infra/envelope.cjs for gateway scenarios with USD/EUR parity and 25% contingency. Base 1200 calls at 0.2 GB-s each, 0.15 GB web traffic, 270 messages per salon. Stress 2400 calls at 1 GB-s, 1 GB web, 540 messages. Shared compute assumptions unchanged. Quote above 20000 credits. No inference of throughput or guaranteed pricing. At 100 salons 0.78/1.11 EUR per salon, at 10 salons 5.68/6.84. No real billing, SMS, tax or support included.

Before customer intake identify business and controller, execute processor agreements and transfer review, define retention, data requests, incident contacts and recovery objectives. Austrian trade, imprint, direct marketing, distance contracts, consumer cancellation, invoicing and fiscal review remain open. No automatic release on CI success.
