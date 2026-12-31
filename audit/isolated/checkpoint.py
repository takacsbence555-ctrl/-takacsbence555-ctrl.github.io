"""Ephemeral OpenSSL CMS checkpoints for disposable CI data only."""
import hashlib
from pathlib import Path
import subprocess
import tempfile


class Checkpoints:
    def __init__(self):
        self.directory = tempfile.TemporaryDirectory(prefix='nela-ci-')
        self.key = Path(self.directory.name) / 'key.pem'
        self.cert = Path(self.directory.name) / 'cert.pem'
        subprocess.run(['openssl', 'req', '-x509', '-newkey', 'rsa:3072', '-nodes',
                        '-subj', '/CN=NELA disposable CI only', '-keyout', self.key,
                        '-out', self.cert, '-days', '1'], check=True, stderr=subprocess.PIPE)
        self.key.chmod(0o600)
        self.digests = {}

    def seal(self, position, data):
        if position in self.digests or not data.startswith(b'PGDMP'):
            raise ValueError('duplicate or invalid checkpoint')
        encrypted = subprocess.check_output(['openssl', 'cms', '-encrypt', '-binary',
            '-aes-256-gcm', '-outform', 'DER', self.cert], input=data)
        self.digests[position] = hashlib.sha256(data).digest()
        return position, encrypted

    def open(self, pair):
        position, encrypted = pair
        plain = subprocess.check_output(['openssl', 'cms', '-decrypt', '-binary',
            '-inform', 'DER', '-recip', self.cert, '-inkey', self.key],
            input=encrypted, stderr=subprocess.PIPE)
        if self.digests[position] != hashlib.sha256(plain).digest():
            raise ValueError('wrong checkpoint')
        return plain

    def close(self):
        self.directory.cleanup()
