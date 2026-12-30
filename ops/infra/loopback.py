"""Only start a second PostgREST on the locked disposable clone. Never load a provider configuration."""
import re,subprocess
from pathlib import Path
def run(name):
    if not re.fullmatch('qa_lanes_[0-9a-f]{32}',name): raise ValueError('fixture only')
    root=Path(__file__).resolve().parents[2]
    cmd=['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'run','-d','--no-deps','--name',name,
        '-p','127.0.0.1:13001:3000','-e','PGRST_DB_URI=postgres://authenticator:ci-only-never-production@db:5432/'+name,'rest']
    subprocess.run(cmd,check=True,timeout=60)
    try:
        subprocess.run(['node',str(root/'ops/infra/loopback.mjs')],check=True,timeout=100)
    finally:
        subprocess.run(['docker','rm','-f',name],check=True,timeout=30)
