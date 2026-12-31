import unittest
from archive_watch import gate,instant
class TestWatch(unittest.TestCase):
    def setUp(self):
        self.now=instant('2026-12-30T06:00:00Z')
        self.r=dict(name='20261230T014000Z-'+'b'*32+'.age',sha256='a'*64,readback='a'*64,private=True,
            captured='2026-12-30T01:38:00Z',verified='2026-12-30T01:50:00Z')
        self.d=dict(name=self.r['name'],start='2026-12-30T02:00:00Z',end='2026-12-30T03:00:00Z',
            manifest=True,media=True,sessions=True,outbox=True)
        self.s=dict(receipts=[self.r],restore=self.d)
    def test_age(self):
        self.assertEqual(gate(self.s,self.now),'OK')
        self.assertEqual(gate(self.s,instant('2026-12-31T02:00:00Z')),'P0_AGE')
        self.assertEqual(gate({},self.now),'P0_METADATA')
    def test_copy(self):
        self.r['readback']='e'*64
        self.assertEqual(gate(self.s,self.now),'P0_INTEGRITY')
        self.r['readback']='a'*64
        self.s['receipts'].append(self.r)
        self.assertEqual(gate(self.s,self.now),'P0_METADATA')
    def test_drill(self):
        self.d['sessions']=False
        self.assertEqual(gate(self.s,self.now),'P0_RESTORE')
        self.s['restore']=None
        self.assertEqual(gate(self.s,self.now),'P1_DRILL_MISSING')
        self.r['verified']='2026-12-30T03:08:00Z'
        self.assertEqual(gate(self.s,self.now),'P1_WINDOW')
