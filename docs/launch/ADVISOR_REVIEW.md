# 22 December 2026 · Supabase hosted security review

Metadata only. No customer records or live mutations. IDs A and U below are local row numbers for anon and authenticated respectively. Both IDs on a row represent two separate findings. The advisor does not certify tenant isolation. Re-run after release because new RPCs will change the list.

- [rls_enabled_no_policy (3)](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy)
- [anon_security_definer_function_executable (10)](https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable)
- [authenticated_security_definer_function_executable (27)](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable)

## RLS with no policies

- communication_delivery · provider state. Keep private, no browser policy.
- demo_businesses · internal demo classification. Keep read access through filtered catalog.
- public_booking_rate_limits · contact throttling. No client reads or resets.

RLS on. No SELECT, INSERT, UPDATE or DELETE privileges for either client role on any of these tables. Intentional denial. Do not add blanket policies.

## SECURITY DEFINER

Each row checked against hosted routine definitions. P means search_path public, E means explicitly empty. API roles cannot create in public but have TEMP. definer-paths.pending.sql places pg_catalog first and pg_temp last for 19 exposed P routines and nine related legacy routines. It does not silence intended grants. Review trusted schema writers and existing accounts before migration. App controls alone cannot limit direct RPC calls.

- U1 / A1 · cancel_public_booking · P · Row lock on matching manage token, future cancellable states only. Late cancellations recorded, not charged.
- U2 · create_owner_business · P · Authenticated subject, rejects existing membership. Legacy onboarding entry. Require restricted Auth and review existing unassigned accounts.
- U3 · create_owner_business_industry_v2 · E · Subject checked, industry enumeration, delegates to v2. Intended setup entry for invited accounts.
- U4 · create_owner_business_v2 · E · Subject, timezone and currency validation, delegates creation. Retain for compatibility, not a signup gate.
- U5 / A2 · create_public_booking_local_v2 · P · Converts business local time and delegates v2. Active business, contact, rate and slot checks. Contact throttling is not identity proof.
- U6 / A3 · get_public_availability · P · Active business plus scoped staff and service. Public appointment times by design, monitor scraping.
- U7 / A4 · get_public_booking_catalog · P · Live slug, active service and staff projection. Confirm owner approves public address, prices and policy links.
- U8 / A5 · get_public_booking_manage · P · Token-bound booking projection. Private bearer link. Protect shared devices and old query links.
- U9 / A6 · get_public_branding · E · Active slug branding. Publish only salon-approved assets.
- U10 / A7 · get_public_manage_availability · P · Matching pending/confirmed token and enabled business. Available slots only.
- U11 / A8 · join_public_waitlist · E · Live request with scoped selection, consent and rate checks. A contact address alone does not establish identity.
- U12 · owner_add_service · P · Owner helper, scoped membership, duration and price. Keep tenant denial tests.
- U13 · owner_add_staff · P · Owner helper and member scope. Staff names may become public.
- U14 · owner_add_time_off · P · Owner helper and scoped staff. Keep free text free of personal details.
- U15 · owner_approve_business_action · E · Scoped prepared row lock, current consent or waiting permission, no delivery. Do not equate approval with sending.
- U16 · owner_communication_status · E · Owner gate for operational status. Never return credentials.
- U17 · owner_delete_customer_data · E · Management check on customer business. Existing routine left booking notes and legacy consent. Pending fix and restored-DB test. Check related copies manually.
- U18 · owner_remove_time_off · P · Owner helper and scoped staff join. Check schedule after removal.
- U19 · owner_set_staff_service · P · Owner helper, staff and service membership. Preserve cross-tenant negatives.
- U20 · owner_set_working_hours · P · Owner helper, scoped employee and day. Weekly atomic update adds a separate route.
- U21 · owner_setup_snapshot · P · Subject membership and management role. Private setup snapshot.
- U22 · owner_subscription_snapshot · P · Subject membership and management role. Subscription read only, no payment entitlement.
- U23 · owner_update_business_settings · P · Owner helper, membership, policy bounds. Approve public URLs and zero deposits before opening.
- U24 · owner_update_service · P · Owner helper, scoped service ID. Verify appointment price snapshots.
- U25 · owner_update_staff · P · Owner helper, scoped staff ID. Verify existing appointments before deactivating.
- U26 / A9 · reschedule_public_booking_local · P · Token-derived timezone then underlying reschedule checks. Protect link and validate slot availability.
- U27 / A10 · withdraw_public_waitlist · E · Only the matching waiting token, withdraws permission. Never include in ticket logs.

## Auth

- [Leaked password protection disabled](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection). Open. Magic-link UI is not evidence that every password route is disabled. Inventory existing identities and enabled providers in the dashboard. Restrict signup, avoid passwords, require MFA on administrative accounts and validate recovery. Check plan availability before relying on password screening. Do not upgrade automatically.

Residual issues include public availability enumeration, bearer link forwarding, existing authenticated users outside invitation controls, customer duplicates and shared waitlist contact matches. Never erase solely on the basis of an unverified email. Confirm pending visits, alternate contact matches and legal holds first. Review restored suppression lists before reconnecting delivery.
