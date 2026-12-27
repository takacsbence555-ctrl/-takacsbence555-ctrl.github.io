"""Install only in disposable CI database and roll back all changes."""
from pathlib import Path
import subprocess
root=Path(__file__).resolve().parents[2]
src=(root/'ops/infra/optional.sql').read_text().rstrip()
test=(root/'ops/infra/optional.test.sql').read_text()
if not src.endswith('commit;') or not test.startswith('begin;') or not test.rstrip().endswith('rollback;'): raise RuntimeError()
subprocess.run(['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'exec','-T','db','psql','-X','-v','ON_ERROR_STOP=1','-U','postgres'],input=(src[:-7]+test[6:]).encode(),check=True)
print('PASS optional health ACLs, closed intake drift, atomic dispatch lease, daily reset and rollback')
subprocess.run(['python3','-B',str(root/'ops/infra/lanes.py')],check=True)
