"""Only start a second PostgREST on the locked disposable clone. Never load a provider configuration."""
import re,subprocess,tempfile
from pathlib import Path
def run(name,account):
    if not re.fullmatch('qa_lanes_[0-9a-f]{32}',name): raise ValueError('fixture only')
    if not re.fullmatch(r'[0-9a-f-]{36}\|[0-9a-f-]{36}',account): raise ValueError('synthetic identity only')
    root=Path(__file__).resolve().parents[2]
    cmd=['docker','compose','-f',str(root/'audit/isolated/compose.yml'),'run','-d','--no-deps','--name',name,
        '-p','127.0.0.1:13001:3000','-e','PGRST_DB_URI=postgres://authenticator:ci-only-never-production@db:5432/'+name,'rest']
    subprocess.run(cmd,check=True,timeout=60)
    try:
        subprocess.run(['node',str(root/'ops/infra/loopback.mjs'),account.split('|')[0]],check=True,timeout=100)
        with tempfile.TemporaryDirectory() as stage:
            subprocess.run(['bash','ops/infra/edge-build.sh',stage+'/pkg'],cwd=root,check=True)
            subprocess.run(['docker','run','-i','--rm','--ipc=host','--network=host','-v',str(root)+':/work:ro',
                '-v',stage+'/pkg/app/pilot-dist:/site:ro','-w','/work','mcr.microsoft.com/playwright:v1.64.1-noble',
                'node','ops/infra/browser-locked.mjs'],input=account.encode(),check=True,timeout=160)
        subprocess.run(['node',str(root/'ops/infra/fleet.mjs')],check=True,timeout=260)
    finally:
        subprocess.run(['docker','rm','-f',name],check=True,timeout=30)
