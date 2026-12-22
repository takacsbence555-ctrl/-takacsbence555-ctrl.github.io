import tempfile,subprocess
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
root=Path(__file__).resolve().parents[2]
with tempfile.TemporaryDirectory() as tmp:
    out=Path(tmp)/'dist'
    # Only synthetic URLs, never navigate to any provider in CI.
    script="""const config=Object.fromEntries(['IMPRINT','PRIVACY','TERMS','SUPPORT'].map(k=>['PILOT_'+k,'https://pilot-fixture.netlify.app/'+k]));
    require('./audit/netlify-stage.cjs').stage(process.argv[1],config)"""
    subprocess.run(['node','-e',script,str(out)],cwd=root,check=True)
    assert {p.name for p in out.iterdir()}=={'index.html','app.js','style.css','product-core.js','multi-industry-preview.js','_headers'}
    headers=[line.strip().split(': ',1) for line in (out/'_headers').read_text().splitlines()[1:]]
    class Handler(SimpleHTTPRequestHandler):
        def end_headers(self):
            for key,value in headers:self.send_header(key,value)
            super().end_headers()
        def log_message(self,*args):pass
    ThreadingHTTPServer(('127.0.0.1',4174),partial(Handler,directory=str(out))).serve_forever()
