"""CI only. Fetch versioned binary without install scripts, mount only the explicit module graph.
Run the test entry point without network or credentials. No Wrangler, account or deploy."""
from pathlib import Path
import tempfile,subprocess,shutil
root=Path(__file__).resolve().parents[2]
modules=['ops/infra/'+p+'.mjs' for p in ('worker-smoke','edge-runtime','worker','gateway','guest_policy',
         'reports','edge','scheduler','functions/brevo','deployment')]
modules+=['server/notification-runtime.cjs','server/notifications.cjs']
def prepare(dest):
    entries=[]
    for i,name in enumerate(modules):
        assert (root/name).resolve()==root/name
        shutil.copyfile(root/name,dest/str(i))
        kind='commonJsModule' if name.endswith('.cjs') else 'esModule'
        entries.append(f'(name = "{name}", {kind} = embed "{i}")')
    (dest/'test.capnp').write_text('using Workerd = import "/workerd/workerd.capnp";\n'
        'const config :Workerd.Config = (services = [(name = "main", worker = ('
        'compatibilityDate = "2026-09-01", compatibilityFlags = ["nodejs_compat"], modules = ['
        +',\n'.join(entries)+']))]);\n')
if __name__=='__main__':
    with tempfile.TemporaryDirectory() as tmp:
        dest=Path(tmp)/'isolate'
        dest.mkdir()
        prepare(dest)
        subprocess.run(['npm','pack','--ignore-scripts','--silent','@cloudflare/workerd-linux-64@1.20261223.1'],
                       cwd=tmp,check=True,timeout=90)
        with (dest/'workerd').open('xb') as f:
            subprocess.run(['tar','-xOf',str(next(Path(tmp).glob('*.tgz'))),'package/bin/workerd'],stdout=f,check=True)
        (dest/'workerd').chmod(0o755)
        subprocess.run(['docker','run','--rm','--network=none','--read-only','--cap-drop=ALL','--user','65534:65534',
                        '--security-opt=no-new-privileges','-v',str(dest)+':/qa:ro','-w','/qa',
                        'mcr.microsoft.com/playwright:v1.64.1-noble','/qa/workerd','test','test.capnp'],check=True,timeout=60)
