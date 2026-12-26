"""Private, separately approved runner only. No shell, no plaintext staging."""
import hashlib, http.client, json, os, re, subprocess, sys, tempfile, uuid
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from datetime import datetime, timezone

DRIVE='www.googleapis.com'
ROOT='/drive/v3/files/'
def require(ok):
    if not ok: raise ValueError('gate closed')

def request(host, method, path, headers, body=None, raw=False):
    conn=http.client.HTTPSConnection(host, timeout=100)
    try:
        conn.request(method,path,body,headers)
        r=conn.getresponse()
        require(r.status in (200,201))
        if raw: return hashlib.file_digest(r,'sha256').hexdigest()
        if r.getheader('Location'): return r.getheader('Location')
        return json.loads(r.read())
    finally: conn.close()

def capture(env, dest):
    host=env['PGHOST']
    project=env['PROJECT']
    require(re.fullmatch('[a-z]{20}',project))
    require(host=='db.'+project+'.supabase.co' or
        (re.fullmatch(r'aws-\d+-eu-central-1\.pooler\.supabase\.com',host) and env['PGUSER'].endswith('.'+project)))
    user=env['PGUSER'].split('.')[0]
    require(user=='nela_backup' and env['PGUSER'] in (user,user+'.'+project))
    require(re.fullmatch(r'age1[a-z0-9]{58}',env['RECIPIENT']))
    require(hashlib.sha256(env['RECIPIENT'].encode()).hexdigest()==env['RECIPIENT_PIN'])
    pg=dict(PGHOST=host, PGPORT='5432',PGDATABASE='postgres',PGUSER=env['PGUSER'],
            PGSSLMODE='verify-full',PGSSLROOTCERT=env['PGSSLROOTCERT'],
            PGPASSWORD=env['PGPASSWORD'],PGCONNECT_TIMEOUT='15',
            PGOPTIONS='-c default_transaction_read_only=on')
    require(subprocess.check_output(['/usr/lib/postgresql/17/bin/pg_dump','--version']).startswith(b'pg_dump (PostgreSQL) 17.'))
    with subprocess.Popen(['/usr/lib/postgresql/17/bin/pg_dump','-w','-Fc','--serializable-deferrable','--lock-wait-timeout=5000'],
           env=pg,stdout=subprocess.PIPE,stderr=subprocess.DEVNULL) as p:
        try:
            subprocess.run(['/usr/bin/age','-r',env['RECIPIENT'],'-o',str(dest)],input=None,
                stdin=p.stdout,env={},stderr=subprocess.DEVNULL,check=True,timeout=900)
            require(p.wait(timeout=20)==0)
        finally:
            if p.poll() is None: p.kill()
    with dest.open('rb') as f: require(f.readline()==b'age-encryption.org/v1\n')

def private(meta):
    require(meta['ownedByMe'] is True and meta['shared'] is False and meta['trashed'] is False)

def upload(env,dest,call=request):
    folder=env['FOLDER']
    require(re.fullmatch('[a-zA-Z0-9_-]{10,150}',folder))
    data=urlencode(dict(client_id=env['CLIENT_ID'],client_secret=env['CLIENT_SECRET'],
        refresh_token=env['REFRESH_TOKEN'],grant_type='refresh_token'))
    token=call('oauth2.googleapis.com','POST','/token',{'Content-Type':'application/x-www-form-urlencoded'},data)
    require(token['scope'].split()==['https://www.googleapis.com/auth/drive.file'])
    headers={'Authorization':'Bearer '+token['access_token']}
    flags='ownedByMe,shared,trashed'
    meta=call(DRIVE,'GET',ROOT+folder+'?fields=mimeType,'+flags,headers)
    private(meta)
    require(meta['mimeType']=='application/vnd.google-apps.folder')
    size=dest.stat().st_size
    with dest.open('rb') as f: digest=hashlib.file_digest(f,'sha256').hexdigest()
    name=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex+'.age'
    url=call(DRIVE,'POST','/upload/drive/v3/files?uploadType=resumable',
        {**headers,'Content-Type':'application/json','X-Upload-Content-Length':str(size),
         'X-Upload-Content-Type':'application/octet-stream'},json.dumps(dict(name=name,parents=[folder])))
    u=urlsplit(url)
    require(u.scheme=='https' and u.netloc==DRIVE and u.path=='/upload/drive/v3/files' and u.query)
    with dest.open('rb') as f:
        obj=call(DRIVE,'PUT',u.path+'?'+u.query,{**headers,'Content-Length':str(size),'Content-Type':'application/octet-stream'},f)
    require(re.fullmatch('[a-zA-Z0-9_-]+',obj['id']))
    path=ROOT+obj['id']
    final=call(DRIVE,'GET',path+'?fields=parents,size,name,'+flags,headers)
    private(final)
    require(final['parents']==[folder] and final['name']==name and int(final['size'])==size)
    require(call(DRIVE,'GET',path+'?alt=media',headers,raw=True)==digest)
    return name,digest

def run(env):
    require(env.get('AUTHORIZATION')=='approved-private-run:'+env['PROJECT'])
    require(env.get('EXPORT_SCOPE')=='approved-logical-database')
    require(env.get('RECOVERY_VERIFIED_PIN')==env['RECIPIENT_PIN'] and len(env['RECIPIENT_PIN'])==64)
    require(env.get('PROCESSOR_REVIEW')=='approved-runner-and-store')
    require(env.get('ARCHIVE_VISIBILITY')=='private' and env.get('GITHUB_REF')=='refs/heads/main')
    pulse=env['PULSE']
    require(str(uuid.UUID(pulse))==pulse)
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as work:
        dest=Path(work)/'dump.age'
        capture(env,dest)
        receipt=upload(env,dest)
        print(*receipt,flush=True)
        request('hc-ping.com','POST','/'+pulse,{},b'',raw=True)

if __name__=='__main__':
    try: run(os.environ)
    except Exception: sys.exit('Archive or heartbeat failed. Check private inventory before retry.')
