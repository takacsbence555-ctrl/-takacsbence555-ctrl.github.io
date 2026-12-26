from local_vault import publish
from pathlib import Path
import unittest, tempfile, uuid, hashlib
from unittest.mock import patch

class TestVault(unittest.TestCase):
    def setUp(self):
        tmp=tempfile.TemporaryDirectory();self.addCleanup(tmp.cleanup)
        self.root=Path(tmp.name).resolve()
        self.env=dict(AUTHORIZATION='approved-local-vault:qa',PROJECT='qa',RECOVERY_VERIFIED_PIN='b'*64,
         RECIPIENT_PIN='b'*64,EXPORT_SCOPE='approved-logical-database',VAULT_ID=str(uuid.uuid4()))
        (self.root/'.vault-id').write_text(self.env['VAULT_ID'])
        self.dummy=b'age-encryption.org/v1\n'+b'fixture'*100
    def save(self,producer=None,mount=True):
        return publish(self.env,self.root,producer or (lambda _,p:p.write_bytes(self.dummy)),lambda _:mount)
    def test_roundtrip(self):
        name,pin=self.save();self.assertEqual(pin,hashlib.sha256((self.root/name).read_bytes()).hexdigest())
        self.assertNotEqual(name,self.save()[0])
    def test_wrong_mount(self):self.assertRaises(ValueError,self.save,None,False)
    def test_wrong_disk(self):
        self.env['VAULT_ID']=str(uuid.uuid4());self.assertRaises(ValueError,self.save)
    def test_rotated_unverified(self):
        self.env['RECIPIENT_PIN']='c'*64;self.assertRaises(ValueError,self.save)
    def test_permissions(self):
        self.root.chmod(0o755);self.assertRaises(ValueError,self.save)
    def test_no_partial(self):
        def broken(_,p):p.write_bytes(self.dummy);raise OSError()
        self.assertRaises(OSError,self.save,broken)
        self.assertEqual(len(list(self.root.iterdir())),1)
    def test_reject_plain(self): self.assertRaises(ValueError,self.save,lambda _,p:p.write_bytes(b'plain'*100))
    @patch('local_vault.shutil.disk_usage')
    def test_full(self,disk):
        disk.return_value.free=0;self.assertRaises(ValueError,self.save)
if __name__=='__main__':unittest.main()
