# NELAVUDARI product continuity · 28 December 2026

PR #10, release/final-20261015 only. HOLD pilot and commercial release. No deploy, merge, external delivery, customer inference, live billing or hosted SQL. Re-read both branch heads before any integration. Never force push. Keep the parallel infrastructure branch separate.

## Recovery checkpoint

Product baseline 049a475b0ecb24fa9feb81c4c8766703d2328e71, then in order
- 20cc9b4195ac137f61698e75d4cefdc5336d668e — Book consecutive services across professionals, manage visits atomically and enforce leave and site supervision
- 1082e2954c80ad863b3d1a6e71a3acfc2b6918c7 — Extend salon operations, controlled proposals, directory discovery and ledger workflows with migration 15 and isolated checks
- acc4add86061f89be59efa7b99d91a53cfbf3dae — Protect private balances, handle review appeals, route maintenance to dedicated spares and test synthetic provider boundaries

Last product change was Dec 27 21:57 UTC. No later product changes visible at recovery. GitHub Actions 8 successful at acc4add (run IDs 52177598029, 52177598072, 52177598050, 52177592483, 52177592490, 52177592425, 52177592447, 52177592503). Production smoke checks the existing deployment only. PR text was still on the 13-step baseline.

Infrastructure from 681c72c023f31aa353d213bf96cc28884ed2b60b in order
- 9188d155bf46786550a7daa1c8bfe0b7dcf3854f — Rehearse 14 migrations on 20cc9b4 with age, add isolated schedules, SMTP and AI limits
- 6cadb505a53648744e1db02a4afdc0497280d2da — Rehearse every age checkpoint through administration on 1082e29, test renewal review, retry quarantine and packed endpoints
- 9e286356d19765acf860a5662db5edbf910f26ee — Rehearse portal rollout through step 16, protect scheduled variants and document commercial controls
- 792dd43922e83efdffad80ab4e2853ccc9b616a3 — Assert portal expiry before and after the retention tick for only the seeded customers
- 7c59d78a5d44bc2c9eced850727340b39f20fc1c — Isolate Brevo evidence and reconciliation, add private status views, receipts and offline staging checks
- acd0bd3d85dba7b54553da42d782aea17bb0ac24 — Rehearse encrypted ops and object restore, check guest grants, simulate durable notices and capacity

Infra Actions 52281895493 and 52281895538 succeeded. Use audit/isolated/migrations.py order 1–8 followed by product/extensions.sha256 order 9–16. Both extension manifests agree and all eight extension digests passed locally. No new scheduler or config. Do not replay old steps. Rehearse restore and permissions on a disposable target before any rollout.

## Next acceptance

See docs/commercial-acceptance.md and docs/launch/PILOT_HANDOFF.md. P0 verify invite-only login, isolation, recovery, release controls and actual device flow. P1 server/test-register.cjs has an offline processor and unlinked tax draft, no reconciled invoice journal. Directory has map links, no radius. Finish site zones, delegated access, pass self-service, resource pooling, supplier and commission accounting, recurrence and scheduler evidence. P2 compare campaign outcomes, multi-turn model quality and longitudinal impact. Keep model and SMTP off. Recheck Actions after each push and record the preceding code SHA here.

## Offline accounting milestone (parent 70ab8eee6c7daa547fb6c0c3cfbe3a0758b53360)

All sixteen pending SQL files compared byte-for-byte with acd0bd3. No migration or app dependency change. Run node --test audit/priority.test.cjs (12/12 locally). register(test tenant) binds sandbox decisions to multi-rate drafts, replays identical keys, rejects changed payloads, credits full originals once, and compares signed synthetic rows by key with a tax-group CSV. Memory only. Keep outside hosted builds. Still need durable numbering, partial multi-line credits, fiscal operator, external reconciliation and signed approval. Check this commit's Actions before promotion.

## Directory, booking race and operator milestone

- 70ab8eee6c7daa547fb6c0c3cfbe3a0758b53360 recorded recovery. Five runs passed and three were superseded during the next push. Infra 9e28635 had an expiry assertion failure (52178088111), repaired in 792dd43. Both infra manifests verified with sha256sum -c against product. Infra code and deployment settings stay untouched.
- 005594c1c39012e355177769e0efc2e4ee8de0ed added server/test-register.cjs register and audit/priority.test.cjs coverage. No live side effects.
- Local candidate passed 54 Node tests, 12 product and 4 branding checks. CI also runs jsdom, Chrome, mobile WebKit, isolation, SQL and recovery. Confirm all eight for the new head. The first local staging run was missing the unchanged multi-industry-preview.js file, resolved by fetching it at the pinned release.
- Local search scans at most ten 10-row pages. Only city, term, stars and page reach find_salons. Filter and sort before paging. See audit/ui.test.cjs for date-line and stale-slot fixtures, audit/browser/journeys.spec.cjs for mobile and desktop failure recovery. Remote availability cannot replace a different selected day. Model response size is capped and prompts screened before local reservation. These are limited safeguards. Never enable cloud customer inference.
- Next P0 recheck both heads, infra split and all runs, paid-service exclusions, restoration and login gates. P1 replace capped geographic lookup with indexed search, add combined cross-salon availability, independent unsubscribe and benefit changes, complete durable accounting and per-site zones. P2 validate model semantics, long-term outcomes and capacity gaps. No environment, dependencies, scheduler or SQL changes.
Accounting checkpoint 005594c1c39012e355177769e0efc2e4ee8de0ed passed 8/8 (52302157706, 52302157691, 52302157656, 52302157693, 52302157794, 52302166685, 52302166840, 52302166710). Signed owner 40 passed, 92 tables and 4 sequences restored on isolated data. Re-verify for the next candidate.

## Follow-up to 3104cd7eab68a4d3a53c6b0c37a5ba71588b9614

7/8 passed. Both isolated runs 52303530516 and 52303541399 passed. Browser run 52303530553 had 32 pass, two new radius journeys failed because salesEntry intercepted clicks. This follow-up hides the sales cover on directory and withdrawal links, restores it on directory close, adds a visible directory link and tests the actual root entry and return. Recheck push and PR Actions on the new SHA, including mobile WebKit. No mock of browser clicks.

Test register now supports partial line credits and signed two-person commission adjustments. Owner test POS compares synthetic statements in memory, totals tax groups and caps the refund field. See docs/commercial-acceptance.md for rounding conventions and scope. No live reconciliation. 55 local Node tests and a 500-case cumulative reversal sweep passed. Combined release files and infra acd0bd3 ops/infra plus its own isolated.yml passed offline check.sh (62 Node, 18 Python, 32 CI conditions, local STARTTLS, split builds, eight mock ops endpoints). No change to either workflow, scheduler, deployment, manifest or SQL. Do not copy test-register into hosted bundles.

Resume from the current product branch head. Verify the SHA and 5 push + 3 PR runs, see PR #10 for the exact latest links. Recheck infra before any write. P0 and commercial gates above remain open. No external actions authorized.

## Verified release code · 4702afe858582472a9ce9e3775468c03067d02b1

This is the latest tested application snapshot. This documentation commit only records evidence. Resolve the current branch and PR again before changes. HOLD both pilot and commercial release.

All eight GitHub runs succeeded. Links refer to this code SHA, not any subsequent commit.
- [Production smoke 52304913845](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304913845) success
- [Security and release guards 52304913854](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304913854) success
- [Product regression 52304913828](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304913828) success
- [Browser regression 52304913818](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304913818) success
- [Isolated owner and recovery 52304913869](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304913869) success
- [Security and release guards 52304924190](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304924190) success
- [Product regression 52304924186](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304924186) success
- [Isolated owner and recovery 52304924166](https://github.com/takacsbence555-ctrl/-takacsbence555-ctrl.github.io/actions/runs/52304924166) success

- 12 product checks, 4 brand checks, 65 UI tests and 55 Node tests. Security scan 135 files. Guest browser 34 passed including the two previously blocked directory interactions. Signed owner 40 passed. This is Chromium and emulated mobile WebKit, not physical Safari.
- Local Auth and Mailpit verified rejection of unknown and expired invitations, consumed invitation and returning OTP. 12 concurrent connections contended for 3 daily reservations. One campaign approval transition in 12 concurrent attempts. Age recovery verified 92 synthetic tables and 4 sequences. CMS checkpoint restores 16/15/14/13/12/11/10/9/8/6/0. Production smoke observes old main only.
- Sequence 1–6 in audit/ is definer-paths, owner-atomic-hours, notification-adapter, workspace, erasure, invitations. In product/ continue 7–16 with operations, intake, commerce, simulation, stock-integrity, salon, business, visits, administration and portal. Each name ends in .pending.sql. Run both infrastructure manifests against the pinned product. No hosted change or new step.
- Next developer task: introduce a scoped site-zone design covering availability, bookings, grouped moves and staff leave across DST, with a forward-only migration if required. Coordinate any new step with infra manifests, grants, fixture order, recovery and split tests before rollout. Then close the P1/P2 items above. Treat legal, fiscal, hosting, device and real-provider acceptance as separate blocked gates. Do not recover secrets from chat or private storage.

## Site clock milestone · 28 December · parent a69c2f27c069fde45487d800aa8c6d5e17724c7f

Verified product baseline 8/8 and infra acd0bd3d85dba7b54553da42d782aea17bb0ac24 2/2. All original 16 SQL files verified. Append step 17 after portal. Digest:
06ab01aa84e94c5f90419983dde67afc474ef713ecc5db99fd61db62cc715d88  product/site-clock.pending.sql

Owner Operations accepts site_zone with optimistic version and rejects ambiguous zone abbreviations or scheduled changes. Shift and weekly inputs use the selected site, leave accepts a site reference. UTC instants are preserved. Group moves use the anchor site. Single and grouped availability retain legacy business-day keys with additional siteLocal and siteZone. Business working hours and date navigation remain salon-based. Full site-only navigation, notification times and overnight processing gaps remain open. Local 55 Node tests passed. Check Actions for migration restore 17 to 16, stale versions and DST rollback.

Infrastructure coordination: preserve 1–16 and append this digest to ops/infra/commerce.sha256 in the separate lane. Extend rehearsal, checkpoint and private helper ACL tests, plus allowlisted owner operation site_zone. No new public endpoint, scheduler or env. HOLD all deployment until both manifests agree. Later entries supersede older snapshots.

## Customer and cost checkpoint · December 28

5d08b44617ff6edc1f74f5abe60b26a5f189f689 passed all eight runs (52309697258, 52309697275, 52309697235, 52309697278, 52309697307, 52309706206, 52309706222, 52309706204). Step 17 validated in isolation.

Append 18 after 17. d0a0303b70ca34efd0af8385ffbdf130a3d29391d93651dca81cea74c77c13cf  product/customer-access.pending.sql
Short history session requires a private booking and one-use salon pass. Redemption requests require explicit owner action. Independent 90-day opt-out link replaces the prior link on reissue. No outbound delivery, payment or independent customer identity. Local 56 Node tests passed. Check PR #10 and both Actions events for final SHA and results. Costs and assumptions in docs/salon-costs.md. No paid plan enabled.
Infra acd0bd3 still pins 16. In its own lane add 17 and 18, restore checkpoints, private table and trigger ACLs, owner-only customer_desk(jsonb), customer_access(jsonb) guest capability limits, link expiry cleanup and session revocation tests. Keep all activation on HOLD. Pending work includes independent recovery, reversal and deletion review, DST coverage across the full guest day, indexed marketplace, persistent financial adjustments and AI evaluations. No step 19 committed.

## Indexed discovery · December 28
fe219c033d7932f8cb5b34612d220e4a4b3a0a8e passed 8/8 (push 52352478907, 52352478938, 52352478916, 52352478955, 52352478822 and PR 52352491067, 52352491100, 52352491062).
Append product/nearby.pending.sql after 18 (91de910f6285fc85973e676b10af336e37cf33ac5526be936f56d37ec3b9087d). Local checks 56 Node + 12 product + 4 branding and 19 checksums. Confirm GitHub Actions for the commit including this entry. Test 5000 synthetic listings only inside a rollback. Infrastructure acd0bd3 still needs steps 17–19 in order, checkpoint restores, find_nearby(jsonb) guest policy, request throttling, no body logging and index build timing. No extension, scheduler or env change. Do not enable hosted traffic. Still need map and cross-salon availability, site-day and account coverage.

## Pin map, comparison and privacy
Release after ebed80da29bf0158de526f3a6083c5c490e57378. Local pin diagram, compare opening times on one page, stale-result suppression, history pagehide cleanup and late login disposal. Logout is best effort during navigation. Server expiry remains mandatory. Added expiry and email-change regressions and a 26-signature guest ACL test based on infrastructure acd0bd3. product/base.sha256 pins the first eight in execution order. Append product/extensions.sha256 in file order. Rehearsal checks coverage and sequence. No step 20 here. Confirm current SHA and CI in PR #10 before continuing.
Infra follow-up in separate lane only. Add customer_access to capability and find_nearby to browse. Strictly enforce rate limits before any public exposure, include link retention, exercise restore through step 19 and retest old sessions. No changes to provider credentials, billing, hosting or delivery. Both launches remain on hold.
ebed80da29bf0158de526f3a6083c5c490e57378 passed 8/8. Push 52357894839, 52357894821, 52357894806, 52357894889, 52357894803 and PR 52357905615, 52357905529, 52357905532. Confirmed 34 browser and 40 owner journeys, 94 synthetic tables and 4 sequences, CMS restore checkpoint 19. Local 200000-point deterministic spherical envelope exercise passed. No hosted performance evidence.

## Calendar and Operator regression checkpoint
3683fa148354af2a20cf1c360d76a634a032868c introduced comparison, maps and guest ACL checks. Regression runs 52359398306 and 52359407376 failed on an incorrect test expectation for the separator between time and professional. Corrected the expected text and retained the HTML safety assertion. Browser 52359398281 passed.
Follow-up adds UTC+14 calendar protection, two clocks for site selections and drafts, stale option rejection, four concurrent requests per availability refresh, local AI input and output checks with 28 multilingual cases. Local 57 Node, 12 product, 4 brand checks. Combined scratch packaging with the infrastructure commerce manifest extended only in a temporary copy passed 64 Node and 18 Python tests, 32 CI condition cases, loopback SMTP and 11 mock calls. This does not synchronize infra or validate all combined SQL migrations. No new migration, dependency or environment variable.
Use PR #10 head_sha and its push and pull_request Actions as the authoritative SHA and final results for this entry. Continue with site-local day navigation, cross-day absences, notifications, customer recovery, durable refund allocations and the 19-step infrastructure rehearsal. HOLD both launches.
3683fa1 isolated 52359398192 and 52359407422 and guards 52359398222 and 52359407310 plus smoke 52359398228 passed, overall 6/8.

## 29 December 2026 · Calendar window
Verified release 69978e5d67a68b08bb0b66458a45b4a37a124526 8/8 and infrastructure acd0bd3d85dba7b54553da42d782aea17bb0ac24 2/2. PR #10 tracks subsequent SHAs and CI. Append step 20 product/calendar-window.pending.sql (6e726fa5d59282fabd2d2c697d3a43060494a3b66b421146b113a9efe1bb8006) after nearby. New guest invoker calendar_window(text,text,text,date,boolean) uses existing site_availability for five days per staff. Local date mode filters by siteLocal and keeps businessDay for locked writes. Cache only positive public slots in memory for five seconds, up to 32 entries. Legacy catalog keeps the old path. Local 57 Node + 12 product + 4 branding checks and all 20 checksums passed.
Infrastructure still needs 17–20, restore rehearsal, ACL and rate policy. Limit calendar_window by five availability units, not one, before activation. No new dependency, env or scheduled service. Pending overnight shifts, multi-service date navigation, individual rescheduling, notification clocks, automatic reassignment, ledger settlement and account lifecycle. HOLD both launches.

## 29 December · synthetic accounting
1a74504cebc0e8f56c5d2587aebf2a4a7a8d4d18 introduced step 20. Regression 52492370456 and 52492381989 exposed a mock catalog sending a string instead of the required boolean site_booking. Corrected the mock, keeping strict production checks.
Step 21 product/sandbox-allocation.pending.sql SHA256 883b2f0085ce44095787313ef0e03ea43eeb7cf404b8490022cf9c4d74800d15. Existing sandbox ledger now snapshots commission splits and original-rate refund corrections, returns the stored document, serializes keyed replays and supports owner-only sandbox_page(timestamptz,uuid). Add 21 after 20 in the infra lane, no public guest permission for sandbox_page. Rehearse restore and include the new indexes and trigger. No provider, dependency, scheduler or env change. Local 401-row pagination, scope, duplicate and CSV safety tests passed, plus 57 Node, 12 core and 4 brand. Verify PR #10 for the SHA and final workflow results. No paid settlement, fiscal service or RKSV claim. See commercial acceptance for rounding assumptions and limits. Next migrate independent customer sessions and identity recovery, processing intervals, durable job contracts and provider-neutral approval audit. Pilot and commercial HOLD.
Calendar CI final 6/8. Passed push 52492370472, 52492370518, 52492370640, 52492370484 and PR 52492381721, 52492381841 including isolated migration 20. Both failed regression runs above require green reruns on the accounting commit.

## 29 December 2026 · private wallet, directory and readiness checks

Accounting 82ac4abe84188c3923a6d9599064d010294fde0d fixed both product regressions. Hosted read-only smoke 52493671761 first had four HTTP 522 responses and passed on retry. Do not equate that result with a deployed candidate.
Private history clears on background, timeout or drawer changes, with best-effort revocation and server-side expiry. Display balances without a completed visit. Compare a directory page, then filter only profiles with openings without another request. Added desktop/mobile mocked wallet checks, local AI safety and capacity cases. No dependency, service, secret or migration change. See PR #10 for final SHA and run links after CI.
Infrastructure moved to ae5bfe5259eb934a5d78fb9ceac320fc6325423a during development. Its 20-step manifest and guest lists agree through calendar_window, weighted as five units in optional gateway SQL. Regression 52493067282 used the earlier calendar fixture. Use node audit/compare-infra.cjs /path/to/infra-checkout from product. Append step 21 to commerce.sha256 and release.sha256 in the infra lane, carry the fixed test, rehearse recovery and reconcile with any later infra changes. No guest grant for sandbox_page. Temporary combined packaging with aligned manifests passed 67 Node, 18 Python and 32 CI conditions, without a combined DB rehearsal. Product local 59 Node plus 12 product and four branding tests. No activation.
Next priority remains verified customer identity and recovery, shared gateway and full combined recovery, processing intervals and automatic substitution, cross-page discovery, durable workflow leases and ledger settlement. Keep both launches on hold.
Accounting final 8/8. Push 52493671854, 52493671816, 52493671761 (retry), 52493671872, 52493671809 and PR 52493681992, 52493682108, 52493682048. Confirmed synthetic recovery through 21, 12 retries for one cent produced one document. Infra ae5bfe5 isolated 52493067219 passed, regression failed as above.

## 29 December · resumed checkpoint and planning

Release d1c174cc7a4332a0d1b36ebd275f4655d1c75e92 includes the wallet lifecycle, directory filter, cost model, drift check and extended multilingual cases. Infra d462299a07726f9fdb474c47f3e2cec5b67c3e69 adopted that version. Verified all 17 shared changed files against GitHub and all 21 ordered checksums. No guest signature difference. Supersedes the earlier missing step 21 note. A scratch combination without manifest edits passed 70 Node and 18 Python tests, 32 CI cases, 27 routed guest calls and three denials. Verify the isolated recovery logs separately.

Next release change adds planningReview, defensive Operator output encoding, request invalidation, drawer and balance cleanup. Positive-week threshold four is a conservative product assumption. See commercial-acceptance.md. Offline tests include 5000 series and 10000 rows. No new SQL, scheduler, provider, environment variable or dependency. Retain the shared queues, service-only gateway and restore work on infra. Repeat split packaging with the exact release and infrastructure commits before any integration. The PR #10 top section records the SHA of this entry and linked CI. HOLD real customers. Priority is verified identity and recovery, shared staging safeguards, restore evidence, capacity, financial retention and audited automation.
d1c174cc final 8/8. Push 52586527651, 52586527662, 52586527759, 52586527623, 52586527973 and PR 52586538780, 52586538943, 52586538714. Planning local checks passed 61 Node, 12 product, 4 branding and combined scratch 72 Node, 18 Python.

## 30 December 2026 · verified-contact session contract

Both full handoffs reviewed including historical appendix. Verified c214a9c99818dc9edbed40588b6cf98a142b5615 (8/8) and 09ce50a22475aa0fe0b83a988dcb6e15d4b200cb (2/2). Infra later advanced to 1ac2962d732721521ea65d393d32fb63234425bf with locked booking and GoTrue tests. Existing 21 checksums agreed.
Append 22 product/customer-sessions.pending.sql c644a7b92b6e21f674ff81486f127881d631c973992ea5329f9b0f0b41108e65 only in isolation. Infra needs commerce.sha256 and release.sha256 append, checkpoint 22, access and retention rehearsal, guest lockdown and restored session invalidation. Do not expose issue_customer_challenge via guest gateway. Only a trusted backend after independent mailbox AND salon relationship verification may call it. No provider, external delivery, signup or public issuance endpoint enabled. Existing customer_access signature and original guest flow remain. New login and recover bind to salon and single-use code. Five minutes to redeem, up to five ten-minute sessions. Recovery and logout_all clear independent sessions, history and unused portal pass. Marketing stop links and booking capabilities are separate. SHA256 22/22, Python syntax, product and brand passed locally. PR #10 carries current SHA and CI links. HOLD both launches until identity proof, real device tests and infrastructure integration are verified.

## 30 December · customer UI

8abf651d63274c08a4ec2feb273ad8324b835b5a saved migration 22. Infra 272711fa969f415f3a8d44e514783656199dc7d0 now contains 22 and proposed retention and recovery protections. The manifests and 27 guest signatures match. CI for both changes queued at this checkpoint, do not assume pass. Current PR #10 lists results. Local JSDOM 75 passed, static guard passed. Combined scratch 75 Node, six edge tests, 18 Python, 32 CI conditions, two 27-call route drills and 40000 synthetic acknowledgements passed. Chromium binary unavailable locally.
Isolated account entry via ?view=booking&salon=demo-beauty&account=1&lang=de, German and English controls, neutral errors, per-device and global sign-out. No code in links or browser storage. Never activate before protected contact verification and isolated acceptance. Keep main, external mail, real payments, production SQL and model calls untouched. No new dependency or public activation.

## 30 December · exact estimates and serialized subscription simulation

0f86bfb5e92e36916ac7315518838c3672c0abd9 added German booking and opt-in account UI. GitHub Actions for 8abf651 and 0f86bfb remained queued or superseded during the runner backlog. Never count them as passed. PR #10 has latest hashes and run links.
Fixed overlapping BEGIN on one SQLite connection with a per-connection write chain. Indexed lookups replace loading the complete ledger on each event. Replays with changed state, amount, customer or revision fail. Refund checks original amount. Sandbox only. Added exact owner planning, supplier summary and tests. Local npm test passed 12 product, 4 brand, 77 UI and 63 Node. Static guard passed. No new SQL, deployment, secrets, dependency or scheduler changes.
Parallel f4c4e5f88f640e351fd78584dc96f9170c101952 includes product 0f86bfb. Combined temporary check failed on stale dashboard success fixture in ops/infra/inbox.test.mjs. Only in temporary copy added gateway_locked:true,documents_action:0,documents_ready:0. Passed 77 Node + 6 edge + 7 resilience, 18 Python, 32 CI conditions and two guest route checks. Keep gateway checks strict. Recheck infra before changing anything. Confirm real CI, 22-step restore, all-device revocation, expired challenges and tenant isolation first. Real pilot HOLD and commercial NO-GO.

## 31 December · recovered local changes, milestone A

Recovered the 30 Dec 22:57–23:00 CET scratch delta by comparing each affected file to GitHub 0f86bfb5e92e36916ac7315518838c3672c0abd9 (8/8 successful, superseding queued notes above). No proof of further unsaved changes. Infrastructure 591fa5112e1a5df7e9328341c0728f6d3c7e0e06 now 2/2 successful, including corrected dashboard fixture. Exact 22 migration hashes and guest ACL agree. Local 12 product, 4 branding, 77 UI and 63 Node checks passed after restoring missing fixture files. No schema, auth, gateway or external changes. Verify this commit with git log -1 --grep='Recover supplier estimates' and query both push and PR checks before integration. Next verify race handling and DE guest management, then rerun locked scenarios on the combined candidate. HOLD private intake and NO-GO public or paid.

## 31 December · milestone B · booking manager

A = a8bbb50187d7086689c83a61eaf426bbe3d80a40. Six successful workflows including browser when checked, two isolated jobs still running. B = git log -1 --grep='Serialize guest changes'. Current infra 591fa5112e1a5df7e9328341c0728f6d3c7e0e06. Changes confined to client, tests and docs. Single appointment cancellation and move share a per-token in-memory guard, late reads and cancellations respect the active drawer. Preserve late strict-policy locks. DE labels, status and private link language. No distributed idempotency claim.
Local product 12 + brand 4 + JSDOM 81 + Node 63 passed. Two scratch pilot packages with latest infra route.mjs and gateway.mjs, injected synthetic backend, 27 methods plus unknown method and denied quota per package passed. No hosted checks by this fixture. New desktop and touch browser case needs CI. Next check group operation failure recovery, full owner localization, verified-contact issuance, and combined DB under locked gateway. Never promote on these results.

Pre-push refresh · infra moved to f9edd8187c0d5047f619b2fa181a433e51964270. Includes private issuer and workload tests. No changes to guest policy, route, gateway, SQL manifest or guest ACL in this delta. Do not copy issuer into public client. Recheck its standalone isolation job.
