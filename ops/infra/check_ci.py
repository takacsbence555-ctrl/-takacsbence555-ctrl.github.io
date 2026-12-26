"""Static prerequisite matrix, including the observed failing browser path."""
from itertools import product
from pathlib import Path
import re
flow=(Path(__file__).resolve().parents[2]/'.github/workflows/isolated.yml').read_text()
def condition(command):
    step=next(piece for piece in flow.split('      - name: ') if command in piece)
    return re.search(r'if: \$\{\{ (.*?) \}\}',step).group(1)
def enabled(command,cancelled,status):
    parts=condition(command).split(' && ')
    assert parts.pop(0)=='!cancelled()'
    return not cancelled and all(status[re.fullmatch(r"steps\.(\w+)\.outcome == 'success'",x).group(1)] for x in parts)
assert flow.index('id: baseline')<flow.index('npx playwright')<flow.index('id: invitation')<flow.index('id: age')
for cancel,base,browser,invite,age in product([True,False],repeat=5):
    state=dict(baseline=base,browser=browser,invitation=base and invite,age=age)
    assert enabled('isolated/invitation.py',cancel,state)==(not cancel and base)
    assert enabled('isolated/recovery.py',cancel,state)==(not cancel and base and invite and age)
assert 'continue-on-error: true' not in flow
print('PASS 32 CI condition combinations')
