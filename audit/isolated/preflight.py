"""Validate the read-only preflight on the disposable CI schema, never production."""
import json,pathlib,subprocess
root=pathlib.Path(__file__).resolve().parents[2]
r=subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1','-At'],input=(root/'audit/release-preflight.sql').read_bytes(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,check=True)
x=json.loads(r.stdout)
for key in ['public_tables_rls','hours_are_local_time','booking_exclusion_present','workspace_present','draft_writes_restricted','weekly_migration_present','notification_migration_present','anonymous_owner_rpc_denied']:assert x[key] is True,key
for key in ['anonymous_table_grants','dangerous_authenticated_grants']:assert x[key]==0,key
assert x['missing_functions']==[],x['missing_functions']
print('PASS read-only schema preflight: required signatures, RLS, client grants, local-time type, booking exclusion and candidate migrations')

# Install product scheduling after the baseline checks, in disposable Compose only.
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/operations.pending.sql').read_bytes(),check=True)

# Also exercise the independent supply extension before invitation enforcement for UI onboarding.
# The clone rehearsal installs this same file AFTER all eight, including intake.
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/commerce.pending.sql').read_bytes(),check=True)

# Defer only receipt triggers until the invitation journey installs intake.
fixture='\n'.join(line for line in (root/'product/simulation.pending.sql').read_text().splitlines() if ' on kavelyq_private.withdrawals ' not in line)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=fixture.encode(),check=True)

subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/salon.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/business.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/visits.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/administration.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/portal.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/site-clock.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/customer-access.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/nearby.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/calendar-window.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/sandbox-allocation.pending.sql').read_bytes(),check=True)
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-U','postgres','-v','ON_ERROR_STOP=1'],input=(root/'product/customer-sessions.pending.sql').read_bytes(),check=True)
