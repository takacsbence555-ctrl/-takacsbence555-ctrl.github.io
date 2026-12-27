"""Loopback-free Drive transport double. The caller supplies only disposable ciphertext."""
import hashlib,json
from archive import upload,DRIVE
def replay(enc):
    target=enc.with_suffix('.downloaded.age')
    folder='synthetic_private'
    env=dict(FOLDER=folder,CLIENT_ID='stub',CLIENT_SECRET='stub',REFRESH_TOKEN='stub')
    flags=dict(shared=False,trashed=False,ownedByMe=True)
    name=None
    def transport(host,method,path,headers,body=None,raw=False):
        nonlocal name
        if host=='oauth2.googleapis.com':
            assert method=='POST' and path=='/token'
            return dict(scope='https://www.googleapis.com/auth/drive.file',access_token='stub')
        assert host==DRIVE and headers.get('Authorization')=='Bearer stub'
        if folder in path:return dict(flags,mimeType='application/vnd.google-apps.folder')
        if method=='POST':
            data=json.loads(body)
            assert data['parents']==[folder]
            name=data['name']
            return 'https://www.googleapis.com/upload/drive/v3/files?upload_id=stub'
        if method=='PUT':
            with target.open('xb') as f:
                while chunk:=body.read(65536):f.write(chunk)
            assert target.stat().st_size==int(headers['Content-Length'])
            with target.open('rb') as f:assert f.readline()==b'age-encryption.org/v1\n'
            return dict(id='stub')
        if raw:
            with target.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
        return dict(flags,name=name,parents=[folder],size=str(target.stat().st_size))
    receipt=upload(env,enc,transport)
    assert receipt[0]==name and receipt[1]==hashlib.sha256(enc.read_bytes()).hexdigest()
    return target
