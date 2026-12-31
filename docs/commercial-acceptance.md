# NELAVUDARI commercial acceptance, 28 December 2026

This register supersedes earlier product scope notes for the release branch only. Evidence targets describe checks to run against a pinned candidate, never proof of live acceptance. T, F and B are comparison lenses, not claims about plans, geographical availability or parity. N denotes a NELAVUDARI requirement.

- T [Treatwell calendar](https://www.treatwell.co.uk/partners/manage-your-calendar/) and [partner platform](https://www.treatwell.co.uk/partners/pricing/)
- F [Fresha waitlist](https://www.fresha.com/help-center/knowledge-base/calendar/259-set-up-and-manage-your-waitlist) and [benefits](https://www.fresha.com/help-center/knowledge-base/memberships-packages-and-gift-cards/101270-memberships-overview)
- B [Booksy features](https://biz.booksy.com/features) and [customer outreach](https://biz.booksy.com/en-gb/blog/your-back-to-business-101-checklist)

Official pages reviewed on 28 December for calendar and rota changes (T), online waitlist settings (F), and processing time and review display (B). Test these separately. No parity or regional availability conclusion.

| Lens | Acceptance check | Implementation and evidence target | Outstanding acceptance |
|---|---|---|---|
| T | Book a published service at a valid time | guest browser, site_availability, book_at_site | real configured salon |
| T | Move and cancel by private link | guest and signed owner journeys | device testing |
| T | Honour salon hours, absences and DST | calendar and SQL slot checks | individual site zones |
| T | Filter a combined week by location | salon_desk read, Calendar | drag interaction, heavy calendars |
| T | Repeat staff shifts and cap seats | owner_supply weekly, seats | recurring exceptions |
| T | Restrict staff to assigned sites | roster_access and staff_capacity, revoked user test | delegated editing |
| N | Restrict services and prices by branch | offering, SQL booked cents | external price feeds |
| N | Exclude room, chair and device overlaps | busy range constraint | dedicated spare in 16, open pool pending |
| T | Book consecutive services atomically | bundle RPC, 8 parts, owner form 3 | guest cart via visit_options, reserve_visit and manage_visit. Verify real calendar onboarding |
| F | Add and withdraw a waitlist request | private token and consent | online joining policy, delivery to real device |
| F | Hold first matching cancellation | offer_slot, waitlist_offer, single-use acceptance | outbound notice and continuous scheduler. Rotation runs on private link access |
| B | Record client activity and consent | CRM journeys and suppression tests | customer account portal |
| B | Prompt reminders and rebooking | simulation queue, retry tests | external scheduling and receipts |
| B | Segment new, regular and due visitors | business_tools campaign and process | unattended scheduling |
| B | Require approval and suppress revocations | audience trigger, isolated product.sql | delivery remains forbidden |
| B | Attribute completed value once per visit | campaign_report, 14 days after simulated contact | no causal or net profit inference |
| B | Moderate one verified-visit review | submit_review and opt-in salon_directory | independent moderation review |
| T | Discover salons and start checkout | ?view=directory, city, name, category, displayed rating on paged profiles, local radius over first 100 profiles | indexed geographic query |
| F | Redeem service packages and member units | benefit and redemption, optimistic versions | auto-renewal, shared plans |
| F | Issue points and gift credit | automatic visit points and owner-issued balances | settlement |
| B | Effective-dated commission and performance | 30-day completed value, share rules and offline two-party adjustments | durable payroll and refund adjustments |
| N | Track vendors, SKU and fractional materials | owner_supply, plan receipts and consumption | cross-site cost reconciliation |
| N | Receive partial orders, return or waste a lot | salon_desk stock movements | reconcile with external invoices |
| N | Count stock and exclude expired lots | lot_change, inventory drawer and close_count | independent audit |
| N | Compare FIFO and moving cost | lot balances, average, controlled fixture | ledger reconciliation and FX |
| N | Forecast replenishment | target, usage and supplier days | seasonality |
| B | Simulate deposit, no-show and refund | sandbox_sale, test-register | no card or bank operations |
| N | Change plan, decline, settle, cancel, resume | owner_sandbox, revision tests | proration, external lifecycle |
| B | Prepare invoices, returns and CSV | synthetic EUR events, offline register with signed-amount reconciliation and partial tax credits, Owner test statement window | integrate with fiscal provider |
| N | Compare prior aggregate answers | history, owner-priority and local model adapter | actual model evaluation |
| N | Require approval before business actions | decision log and simulation-only campaign approval | audited automatic execution |
| N | Deny cross-salon data access and prove recovery | isolated owner, migrations.py and recovery.py | full infra rehearsal on identical candidate |
| F | Stocktake and vendor credits | commercial_ops versioned count and return references | cross-site balance sheet |
| B | Prepare segmented outreach | stored templates and campaigns | external delivery and variant conversion rates |
| F | Delegate benefits | logged gift transfers and manual renewals | online changes and authenticated renewals |
| T | Discover salons | find_salons pages, coordinates, reviews and find_openings | embedded map and cross-salon availability |
| B | Reuse processing gaps in a long service | consecutive reservations only | processing intervals and overlap tests |
| T | Change team rota and breaks | site shifts, leave and site supervision | recurring exceptions and substitution |
| B | Display verified reviews | public ratings and moderated replies | photo rights and independent moderation |
| N | Restrict model context and responses | local prompt checks, bounded response, 24 synthetic choices plus abuse tests | multilingual adversarial evaluation, no guarantees from keyword checks |
| N | Assess business proposals | numeric history, forecasts and reversible draft | long-term attribution, live model acceptance |
| N | Adjust test invoices | linked credit documents and commission shares | payment reconciliation and fiscal validation |
| F | Guest balances and unsubscribe | private booking plus separate ten-minute one-use customer code | self-service redemption and standalone unsubscribe link |
| T | Resource downtime | maintenance blocks or dedicated same-kind spare within one site | unresolved holds, changing windows |
| B | Appeal hidden feedback | one appeal per completed visit, moderation trail | independent adjudication |
| B | Compare variants | template draft B, simulated audience counts, suppression | causal attribution |
| N | Scan stock code | keyboard input SKU focuses count only on unique match | scanner hardware |

## December 28 supplemental acceptance

| Official product evidence | NELA acceptance case | Remaining gate |
|---|---|---|
| [Treatwell scheduling](https://www.treatwell.co.uk/partners/manage-your-calendar/) | Handle breaks, leave, shifts and individual schedule exceptions. Step 17 checks gaps, folds and recurring shifts. | Personal calendar synchronization and conflict rules |
| Treatwell reminders | Confirm via more than one channel and schedule advance notice. | Consent, delivery, failure and actual sender evidence |
| [Fresha waitlist](https://www.fresha.com/help-center/knowledge-base/calendar/259-set-up-and-manage-your-waitlist) | Configure manual or automatic notification and choose queue priority. Existing first eligible policy only. | Value ranking, configurable priority, ties, multiple recipients and expiry race |
| [Booksy variants](https://biz.booksy.com/features) | Alternative prices and durations must be selectable only with qualified staff. | Per-variant resource and calendar validation |
| Booksy and Treatwell processing | Release inactive staff minutes while holding equipment and respecting other appointments. | Transactional overlap redesign and race tests |
| Booksy tips | Separate gratuities, rates and adjustments at checkout. | Durable ledger and fiscal review |
| NELA customer privacy | Independent stop key and session from two separate capabilities, paginated history, approval-only benefit requests. | Verified independent identity, account recovery and secure re-enrolment |

## Release contract

Apply the established eleven files unchanged, then product/salon.pending.sql and product/business.pending.sql and product/visits.pending.sql followed by product/administration.pending.sql and product/portal.pending.sql in that order. Pin product/extensions.sha256, never reapply prepared SQL over a partial install. Test production-equivalent order in a fresh clone. The browser onboarding fixture intentionally delays invitations and intake. Its directory and waitlist must fail closed until intake is installed. Preserve the separate infrastructure branch. Infrastructure acd0bd3 includes step 16. All sixteen files passed both manifests at recovery. Re-run the split against the latest release before promotion. The topic adapter ships inside server/owner-priority.mjs so the infrastructure split allowlist stays unchanged. Keep test-register.cjs out of the public bundle.

Before a release, pause writers and schedulers, retain a verified encrypted pre-change snapshot and manifest, rehearse restoring into a separate clean database, compare object counts, ACLs, invitation and tenant guards, and smoke-test both owner and guest roles. On failure keep traffic closed. Restore to a new target and reconcile post-snapshot writes before any authorized switch. Do not drop live tables. Checkpoints 16, 15, 14, 13, 12, 11, 10, 9, 8, 6 and 0 in migrations.py are disposable CMS restores. Run the independent age test on the populated synthetic database.

## Austria and external services

The test register cannot issue legal invoices or receipts. Before commercial POS enablement verify applicability, receipt contents, invoice numbering, tax treatment, refunds, signature device, FinanzOnline setup, DEP, start/annual receipts, outage procedure, immutable retention and independent reconciliation with a qualified operator. Keep the gate closed. [USP cash registers](https://www.usp.gv.at/services/suchen-und-finden/lexikon/registrierkassenpflicht.html) and [invoice guidance](https://www.usp.gv.at/themen/steuern-finanzen/umsatzsteuer-ueberblick/weitere-informationen-zur-umsatzsteuer/vorsteuerabzug-und-rechnung/kleinbetragsrechnungen.html).

Only static synthetic fixture input is allowed on the optional cloud path. [Workers AI pricing](https://developers.cloudflare.com/workers-ai/platform/pricing/) does not establish account eligibility, processor terms or a permanent zero price. Local analysis is opt-in. The hosted wrapper stays deterministic for tenant data. The browser sends the topic only. Model commentary is untrusted plain text. No automatic execution or customer contact.

Step 15 adds commercial_ops for owners plus anonymous find_salons, find_openings and report_review. Re-test those ACLs in the infra lane. No scheduler or hosting change. NELA_LOCAL_CHAT=enabled plus NELA_MODEL=local enables local loopback model testing only. Leave unset at deployment. No delivery or payment authority.

Step 16 follows 15. Pin product/extensions.sha256, test portal_admin (owner), portal_guest (anonymous or authenticated with booking capability), private portal_pass, moderation_log and maintenance. No new scheduler needed for enforcement. Expired passes are rejected by database time and replaced on issue. Purge expired rows via a privileged retention job before production. A/B counts use current eligible simulated recipients. Never use as delivery evidence. Keep the existing ops schedulers separate and off. Verify identity before sharing a balance code in person. No financial mutation via the guest capability.

Keep provider credentials outside the public bundle. Server providerChecks(env) is offline and returns only labels. For a synthetic preflight only, NELA_SMTP_CHECK=synthetic expects SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, SMTP_TLS=starttls-required, SMTP_LOGIN, SMTP_KEY and SMTP_FROM. Never install SMTP credentials on the app frontend. Configure Auth separately only on approval. The isolated ops mail_test.py exercises loopback TLS and fake credentials. See https://help.brevo.com/hc/en-us/articles/360001005870-SMTP-relay . CF_ACCOUNT and CF_AI_TOKEN are server-only. Leave CF_FREE_FIXTURE, NELA_MODEL and NELA_LOCAL_CHAT unset. Only a fixed synthetic payload is allowed with fixture policy, NELA_MODEL=fixture and CF_FREE_FIXTURE=yes. Run node --test audit/priority.test.cjs for the four-topic, 24-case deterministic output contract. This does not evaluate real model accuracy.

## Accounting fixture contract

The Owner test POS compares at most 200 visible EUR entries by document number and signed gross cents. Paste only synthetic rows, one TEST reference and integer cents per line separated by a semicolon. Duplicate IDs invalidate a statement. A visible match establishes neither completeness nor settlement. Refund forms show the outstanding amount from visible rows. SQL still enforces the full booking revision and refund ceiling.

In server/test-register.cjs register.post accepts quantities indexed by original line for a partial credit. Omitting quantities requests the entire original, so specify the remaining units after any partial credit. Each credit preserves the charge rates and calculates the difference of cumulative rounded tax per group. Commission is an optional synthetic gross-based pool in basis points. The assistant gets the rounded share, the primary gets the balance. Adjustments compare the remaining pool before and after each credit. These conventions need merchant approval and durable integration before payroll. No customer data or provider keys are needed.

## Marketplace distance acceptance · step 19
Default device-only distance scan retains its 100-profile ceiling. Explicit sharing invokes find_nearby with a bounded radius (0.1–500 km), indexed candidate boxes including the date line, exact spherical filtering and distance/name/id order. Ten displayed rows plus lookahead. Test synthetic hidden and expired profiles, poles, date line and page 11 in audit/isolated/product.sql. No provider tiles or geocoding. Still require real query-plan and latency measurements under concurrency. No parity claim.

## Local pin map and comparison
North-up distance diagram for up to ten visible results. No tile service or geocoding. Overlapping pins remain identifiable in the numbered list. Compare selected services for the same business calendar date across visible profiles that have services. At most two calls in flight per comparison. Invalidate output on edits. Keep provider errors separate from empty results. This is not global filtering by a common instant. Next test DST date boundaries, different location days and heavy concurrent demand.

## Booking and operator regression additions
Check UTC+14 labels against the ISO business date and preserve both clocks in the selected slot summary. First-available prioritizes catalog order. Up to four in-flight availability calls per refresh. Independent site-day navigation, overnight shifts and notification clocks are still open.

Run node --test audit/priority.test.cjs for the local multilingual screening corpus. Sixteen rejected questions, four normal questions reaching mocked authentication and eight unsafe completions falling back to rules. Includes EN, DE, HU, FR, ES and IT input cases. No external inference, no statistical claim about prompt injection resistance or model quality. Consequential actions still require separate approval.

## Step 20 · location calendar
Verify a site-local day across midnight preserves original staff, quote, site, business date and time at submission. One public request per employee for five business days, up to four workers. Cache hits are advisory. Booking still rechecks availability. Measure database cost separately, as the batch still computes up to five daily schedules. Group bookings and rescheduling require independent local-day acceptance.

## Step 21 · persistent sandbox allocations
Only synthetic EUR. New sandbox_sale documents snapshot the effective booking-day commission and split per charge. Gross-inclusive per-charge rounding, no-show excluded. Refunds reverse differences of rounded outstanding balances using the original snapshots. No retroactive guess for old rows. A charge posted before an assistant split retains its original allocation. This is not payroll or evidence of bank settlement. Keys are stable within the submitted form and scoped by business. Legacy clients still use booking revisions. Verify retry, changed-payload conflict, rollback, concurrent duplicate sessions and owner-only cursor pagination. Maximum 10,000 rows per local comparison, no uploaded statement. Separate page requests do not provide a database-wide snapshot. Bookings can cascade-delete the sandbox rows. Production records need a separate retention and immutable posting policy.

## 29 December · session and analysis follow-up

- F / N — See up to 100 active balances without a completed appointment, request eligible redemption only against completed visits. On backgrounding discard history and try logout, even if a response is pending. Exercise synthetic desktop and mobile, network failure, expiry, output escaping and keyboard focus. Still need autonomous recovery, real device and external identity verification.
- N — Expand local Operator input and output examples with 18 more cases. Pattern checks supplement authorization, quota and approval. No real model accuracy or adversarial completeness claim.
- T / N — Budget each calendar window as five availability evaluations. Compare scenarios in salon-costs.md. The gateway must still enforce weighted limits and prevent direct bypass.
- T / F / B — After comparing selected services, filter the current directory page without additional requests. Failed checks are counted separately. Edits invalidate the comparison and restore profiles. Pins remain a view of the entire result page. Global availability ranking is pending.

## 29 December · planning and private state

- N — Eight rolling weekly totals, most recent first. Suppress the weighted four-week estimate below four positive weeks. Display historical weekly baseline error for four holdouts separately. Compare the next 30 days of reservations and shift minutes as a prompt to review. Never infer availability or annual seasonality. No model call or new data source.
- N — Render Operator decision fields as text. Clear cached snapshots and drawer contents on sign-out. Ignore stale generations and late balance replies. Clear private codes on background or close. Confirm in actual device tests before accepting.
- N — 5,000 synthetic constant weekly histories. Test 10,000 synthetic ledger rows, 50 pages, exact local agreement, and rejection above the limit. No throughput guarantee.

## 30 December · authenticated customer pilot controls

- N / F — Test a non-demo catalog with ?view=booking&salon=demo-beauty&account=1&lang=de in isolated fixtures only. No account code in a URL. Customer account accepts an out-of-band verified challenge without an appointment. Device list reveals times and opaque device IDs only. Recovery requires confirmation, global logout revokes all history sessions and unused passes. No public challenge issuer. Provider proof and external delivery BLOCKED.
- N / T — DE/EN selection, booking headings and navigation, guest history, balance labels, requests and session controls. Real Safari, all remaining text, localized policies and owner workflows pending.
- N — Compare migration 22 and 27 guest signatures. Keep service-only issuance outside the guest allowlist. Check wrong purpose, salon mismatch, expiry, contact changes, revoke, replay and simultaneous exchange in isolated SQL.

## 30 December · purchasing and billing checks

- N — Supplier name summaries use the existing server suggestion after open orders. Round each line at thousandth-unit precision and aggregate cents exactly. Never place an order. Grouped labels are estimates, not payee identities. Untrusted values and duplicates suppress the summary.
- N — 5,000 synthetic items, 50 supplier labels, fractional quantities, markup and zero-cost warnings. Exact appointment scenarios, including totals over the Number safe integer range. Owner planning panels support lang=de. Broader owner localization is incomplete.
- N — Sandbox file-backed SQLite reopened after an interrupted insert. 20 clients across five businesses using one shared connection. Check same-key conflict, stale status, duplicate, price change and refund. No external service or launch approval.

## 31 December · customer changes

- N — Late reads cannot replace another drawer, cancellation issued once on repeat click, late strict policy survives move failure. German private links and cancellation summary.
- Browser — Synthetic Europe/Vienna spring change at 2030-03-31 01:30 UTC → 03:30. Delayed cancellation must leave subsequent drawer intact. See browser CI for result. Still require real iPhone Safari.
