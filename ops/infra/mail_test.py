"""Loopback STARTTLS acceptance, only ephemeral certs and invented addresses."""
import smtplib,ssl,subprocess,tempfile,socketserver,threading
from email.message import EmailMessage
from email import policy
from email.parser import BytesParser
from pathlib import Path
assert __debug__
class Sink(socketserver.StreamRequestHandler):
    def handle(self):
        conn=self.request
        read=self.rfile.readline
        tls=auth=False
        def reply(s):conn.sendall((s+'\r\n').encode())
        reply('220 localhost')
        while True:
            line=read(2048)
            if not line:break
            cmd=line.split()[0].upper()
            if cmd==b'EHLO':
                reply('250-localhost')
                reply('250 AUTH PLAIN' if tls else '250 STARTTLS')
            elif cmd==b'STARTTLS' and not tls:
                reply('220 ready')
                try:conn=ctx.wrap_socket(conn,server_side=True)
                except ssl.SSLError:return
                tls=True
                read=conn.makefile('rb').readline
            elif not tls:reply('530 TLS required')
            elif cmd==b'AUTH':
                auth=line.strip()==b'AUTH PLAIN AHVuaXQAdGVzdA=='
                reply('235 OK' if auth else '535 invalid')
            elif not auth:reply('530 authentication required')
            elif cmd==b'MAIL':reply('250 OK')
            elif cmd==b'RCPT':reply('250 OK' if b'<test@example.invalid>' in line else '550 denied')
            elif cmd==b'DATA':
                reply('354 ready')
                data=[]
                for _ in range(100):
                    l=read(2048)
                    if l==b'.\r\n':break
                    if not l:return
                    data.append(l)
                else:return
                received.append(BytesParser(policy=policy.default).parsebytes(b''.join(data)).get_content().strip())
                reply('250 OK')
            elif cmd==b'QUIT':reply('221 bye');return
            else:reply('250 OK')
received=[]
with tempfile.TemporaryDirectory() as d,socketserver.TCPServer(('127.0.0.1',0),Sink) as server:
    crt=d+'/crt'
    subprocess.run(['openssl','req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-addext','subjectAltName=IP:127.0.0.1','-keyout',d+'/key','-out',crt],stderr=subprocess.DEVNULL,check=True)
    ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.load_cert_chain(crt,d+'/key')
    threading.Thread(target=server.serve_forever,daemon=True).start()
    rejected=False
    try:
        with smtplib.SMTP(*server.server_address,timeout=4) as client:
            try:client.starttls(context=ssl.create_default_context())
            except ssl.SSLCertVerificationError:rejected=True
            else:raise AssertionError('untrusted certificate')
    except (smtplib.SMTPServerDisconnected,ConnectionResetError):pass
    assert rejected
    with smtplib.SMTP(*server.server_address,timeout=4) as client:
        client.ehlo()
        assert not client.has_extn('auth') and client.mail('unit@example.invalid')[0]==530
        client.starttls(context=ssl.create_default_context(cafile=crt))
        try:client.login('unit','bad')
        except smtplib.SMTPAuthenticationError:pass
        else:raise AssertionError('bad login')
        client.login('unit','test')
        assert client.rcpt('other@example.invalid')[0]==550
        template=(Path(__file__).resolve().parents[1]/'magic-link.html').read_text()
        assert template.count('{{ .ConfirmationURL }}')==1 and template.count('href=')==1
        html=template.replace('{{ .ConfirmationURL }}','https://auth.example.invalid/verify?token=synthetic')
        msg=EmailMessage()
        msg['To']='test@example.invalid'
        msg['From']='unit@example.invalid'
        msg['Subject']='Synthetic test'
        msg.set_content(html,subtype='html')
        assert client.send_message(msg)=={} and len(received)==1 and received[0].splitlines()==html.strip().splitlines()
    server.shutdown()
print('PASS loopback SMTP STARTTLS, certificate, rejected credentials and recipient, unchanged single magic link')
