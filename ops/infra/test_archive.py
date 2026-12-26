import archive as a
import unittest, tempfile, hashlib, json
from unittest.mock import patch, Mock
from pathlib import Path
E=dict(RECOVERY_VERIFIED_PIN='a'*64,RECIPIENT_PIN='a'*64,EXPORT_SCOPE='approved-logical-database',
       PROCESSOR_REVIEW='approved-runner-and-store',FOLDER='privatefolder',CLIENT_ID='mock',CLIENT_SECRET='mock',REFRESH_TOKEN='mock',
       AUTHORIZATION='approved-private-run:test',PROJECT='test',ARCHIVE_VISIBILITY='private',
       GITHUB_REF='refs/heads/main',PULSE='12345678-1234-1234-1234-123456789012')
class Tests(unittest.TestCase):
    def simulate(self, bad=''):
        flags=dict(ownedByMe=True,shared=False,trashed=False)
        def fake(host,method,path,headers,body=None,raw=False):
            if path=='/token': return dict(access_token='mock',scope='broad' if bad=='scope' else 'https://www.googleapis.com/auth/drive.file')
            if 'privatefolder' in path: return dict(flags,mimeType='application/vnd.google-apps.folder',shared=bad=='shared')
            if method=='POST':
                self.name=json.loads(body)['name']
                return 'https://'+('invalid.test' if bad=='host' else a.DRIVE)+'/upload/drive/v3/files?upload_id=test'
            if method=='PUT':
                self.digest=hashlib.sha256(body.read()).hexdigest()
                return dict(id='mock')
            if raw: return 'incorrect' if bad=='digest' else self.digest
            return dict(flags,name=self.name,size='6',parents=[E['FOLDER']],shared=bad=='changed')
        with tempfile.TemporaryDirectory() as d:
            f=Path(d)/'dummy'
            f.write_bytes(b'cipher')
            return a.upload(E,f,fake)
    def test_receipt(self): self.assertEqual(self.simulate()[1],self.digest)
    def test_scope(self): self.assertRaises(ValueError,self.simulate,'scope')
    def test_shared(self): self.assertRaises(ValueError,self.simulate,'shared')
    def test_redirect(self): self.assertRaises(ValueError,self.simulate,'host')
    def test_tamper(self): self.assertRaises(ValueError,self.simulate,'digest')
    def test_change(self): self.assertRaises(ValueError,self.simulate,'changed')
    def test_gates(self):
        for key in ['AUTHORIZATION','GITHUB_REF','ARCHIVE_VISIBILITY','PULSE','PROCESSOR_REVIEW','EXPORT_SCOPE','RECOVERY_VERIFIED_PIN']:
            with patch.object(a,'capture') as cap:
                self.assertRaises(ValueError,a.run,{**E,key:'wrong'})
                cap.assert_not_called()
    def test_no_upload_on_capture_failure(self):
        with patch.object(a,'capture',side_effect=ValueError),patch.object(a,'upload') as u:
            self.assertRaises(ValueError,a.run,E)
            u.assert_not_called()
    def test_no_false_pulse(self):
        with patch.object(a,'capture'),patch.object(a,'upload',side_effect=ValueError),patch.object(a,'request') as req:
            self.assertRaises(ValueError,a.run,E)
            req.assert_not_called()
    def test_dump_failure(self):
        pg=Mock()
        pg.wait.return_value=1
        with patch.object(a.subprocess,'Popen') as popen,patch.object(a.subprocess,'run'),patch.object(a.subprocess,'check_output',return_value=b'pg_dump (PostgreSQL) 17.1'):
            popen.return_value.__enter__.return_value=pg
            rec='age1'+'x'*58
            self.assertRaises(ValueError,a.capture,dict(PROJECT='x'*20,PGHOST='db.'+'x'*20+'.supabase.co',PGUSER='nela_backup',RECIPIENT=rec,RECIPIENT_PIN=hashlib.sha256(rec.encode()).hexdigest(),PGSSLROOTCERT='ca',PGPASSWORD='mock'),Path('unused'))
if __name__=='__main__': unittest.main()
