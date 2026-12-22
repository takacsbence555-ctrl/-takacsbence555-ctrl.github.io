# NELAVUDARI | First Austrian salon

Release candidate only. No live processing authorised. Keep the existing technical IDs, storage namespace and provider URLs. No public sign-up campaign, payments, marketing, autonomous approvals or third-party AI. The operator uses local rules and signed-in RPCs. Goals, scenarios, stock and planning locations use the pending workspace migration. Each salon has a single booking calendar and access boundary. Location labels organize inventory and scenarios only. See [the release procedure](PILOT_RELEASE.md) for all four database changes and rollback criteria.

## Before onboarding

1. Record operator, salon controller, named authorised owner, approved support channel, availability and incident escalation contact. Complete LEGAL_DRAFTS.md, sign pilot and processing terms, document retention, approved providers, transfer safeguards and deletion process. Publish approved HTTPS notices before booking. Never treat a link to this draft as consent.
2. Confirm commercial host eligibility. [Vercel Hobby](https://vercel.com/docs/plans/hobby) is personal only. For [Netlify Free](https://www.netlify.com/platform/) use a clean checkout and run `node audit/build-pilot.cjs`. Publish only pilot-dist after approval. No server routes or scheduler are included. Check response headers, quota alerts, access logs and DPA. Authorise only exact callback URLs in Supabase. Test an external owner login privately before enabling salon access. Static hosting alone does not restrict signup.
3. Check [Supabase limits](https://supabase.com/pricing), restore evidence and [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp). Require invite-only access with pre-provisioned owner, test that uninvited accounts cannot enrol. Review leaked-password settings and restrict password use. Do not rely on default SMTP for salon mail. Use an existing authorised SMTP service or a verified domain in [Resend](https://resend.com/docs/dashboard/domains/introduction). No secrets in the browser or tickets.
4. Follow AGE_BACKUP_RECOVERY.md and APPROVAL_SEQUENCE.md for separate recovery, backup, migration and release gates. Stop if a restore or access check fails. Verify atomic hours, notification adapter, workspace and invitation guard in order. Keep worker, scheduler and outbound mail off. Never use hosted records as test fixtures.

## First appointment rehearsal

- Confirm the salon's own contact and fallback appointment book. Set Europe/Vienna, EUR, address, opening hours, cancellation rules, support contact and policy links. Add one professional and one service with price, duration and assignment. Verify closed days and time off.
- In an isolated workspace use a synthetic guest. On desktop and physical Safari verify initial login and reused link denial, capacity, time zone, booking, owner calendar, CRM, reschedule, cancellation and slot reopening. Verify sign-out, then reopen on a shared device. Confirm no other tenant's data appears.
- Record build SHA, environment, test IDs, local times, expected and actual outcomes. Keep private links out of screenshots. Require salon sign-off and a rollback contact. For manual mode the salon confirms changes directly and checks the diary before each shift. Do not promise automated reminders.
- At exit disable access, settle outstanding bookings, return authorised records through an agreed secure channel, apply approved deletion and backup expiry, and document completion.

## Support and incidents

Use the approved support channel only. Record time, tenant reference, role, device, build, symptom and impact. Never request customer lists, tokens, private keys or login links. Verify a requester through the salon contact before changing access. Route rights requests to the controller and track deadlines.
- Cross-salon visibility, suspected breach or lost bookings: immediately suspend affected intake, switch to the salon diary, preserve minimal evidence, notify the controller without undue delay, assess regulatory obligations and document containment. Do not restore over production. Reconcile appointments and obtain controller approval before resuming.
- Sign-in or delivery outage: check provider status, callback allowlist, quotas and queue counts. Confirm a booking in the calendar before retrying. No bulk retries. Keep customers informed through the salon.
- Other defects: reproduce with synthetic records, add a regression, review a branch fix, verify with the reporter and record closure. Review failures, capacity, restore currency and support backlog daily during pilot.
