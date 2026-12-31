"""Early guards on the standalone extensions. DB execution remains mandatory."""
from pathlib import Path
import re
names=set()
for file in ('optional.sql','controls.sql','usage.sql','fair.sql','budget.sql','upgrade_v2.sql'):
    source=(Path(__file__).parent/file).read_text()
    if re.search(r'(?im)\b(?:as|end)\s+\$(?:;|\s*$)',source):
        raise ValueError(f'broken delimiter in {file}')
    for name in re.findall(r'(?im)^create\s+(?:unique\s+)?index\s+(\w+)',source):
        if name.lower() in names:raise ValueError(f'duplicate standalone index {name}')
        names.add(name.lower())
print('PASS standalone index and function delimiter guards',len(names))
