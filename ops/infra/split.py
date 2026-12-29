"""Generate two independent offline trees. No deploy and no copying environment files."""
from pathlib import Path
import shutil,sys
def prepare(source,dest):
    dest.mkdir(mode=0o700)
    common=['ops/infra/deployment.mjs','server/notifications.cjs']
    for profile,functions,extra in [
        ('app',['owner-priority'],['ops/infra/fixture.mjs','audit/build-pilot.cjs','audit/netlify-stage.cjs','vercel.json','index.html','app.js','style.css','product-core.js','multi-industry-preview.js','server/owner-priority.mjs','server/product-runtime.cjs','server/pilot-adapters.cjs']),
        ('ops',['guest','status','brevo','webhook','health','dispatch','offers','campaigns','retention','renewals'],['ops/infra/guest_policy.mjs','ops/infra/gateway.mjs','ops/infra/reports.mjs','ops/infra/worker.mjs','ops/infra/edge.mjs','ops/infra/delivery.mjs','ops/infra/reconcile.mjs','server/notification-runtime.cjs','ops/infra/scheduler.mjs'])]:
        target=dest/profile
        for path in common+extra+['ops/infra/functions/'+name+'.mjs' for name in functions]:
            out=target/path
            out.parent.mkdir(parents=True,exist_ok=True)
            if (source/path).resolve()!=source/path: raise ValueError('linked input')
            shutil.copyfile(source/path,out)
        config=(source/'ops/infra/netlify.optional.toml').read_text()
        if profile=='ops':
            config=config.replace('  command = "node audit/netlify-stage.cjs"\n','')
            assert 'command =' not in config
            static=target/'pilot-dist'
            static.mkdir()
            (static/'404.html').write_text('Not found')
        (target/'netlify.toml').write_text(config)
if __name__=='__main__':
    if len(sys.argv)!=2: raise SystemExit('specify a new private destination')
    prepare(Path(__file__).resolve().parents[2],Path(sys.argv[1]))
