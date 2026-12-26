"""Private operator-owned Linux vault. No Drive, Actions or network callbacks."""
from pathlib import Path
import tempfile,hashlib,os,shutil,uuid,sys
from datetime import datetime, timezone
from archive import require,capture

def publish(env,root,producer=capture,check_mount=os.path.ismount):
    require(env.get('AUTHORIZATION')=='approved-local-vault:'+env['PROJECT'])
    require(env.get('RECOVERY_VERIFIED_PIN')==env['RECIPIENT_PIN'] and len(env['RECIPIENT_PIN'])==64)
    require(env.get('EXPORT_SCOPE')=='approved-logical-database')
    require(root.is_absolute() and root.resolve()==root and root!=Path('/') and check_mount(root))
    require(root.stat().st_uid==os.getuid() and root.stat().st_mode & 0o077==0)
    require((root/'.vault-id').read_text().strip()==str(uuid.UUID(env['VAULT_ID'])))
    require(shutil.disk_usage(root).free>=2*1024**3)
    name=datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ')+'-'+uuid.uuid4().hex+'.age'
    def digest(p):
        with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
    with tempfile.TemporaryDirectory(dir=root) as w:
        tmp=Path(w)/'partial'
        producer(env,tmp)
        require(tmp.is_file() and not tmp.is_symlink() and tmp.stat().st_size>100)
        with tmp.open('rb') as f:
            require(f.readline()==b'age-encryption.org/v1\n')
            os.fsync(f.fileno())
        pin=digest(tmp)
        os.link(tmp,root/name)
        fd=os.open(root,os.O_DIRECTORY)
        try: os.fsync(fd)
        finally: os.close(fd)
        require(digest(root/name)==pin)
    return name,pin
if __name__=='__main__':
    os.umask(0o077)
    try: print(*publish(os.environ,Path(os.environ['VAULT'])))
    except Exception: sys.exit('Vault failed. No verified receipt. Check private inventory.')
