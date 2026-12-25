"""One private handheld controller. No files, scene content or device permissions on the LAN."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from qr_regia import address_qr, private_ip
import json
from pathlib import Path
import secrets
import ssl
import threading
import time

ACTIONS = frozenset('cue-welcome cue-slides cue-quiz cue-mime cue-poll cue-moment cue-podium slides next quiz poll mime pause resume close reveal mute sound softer louder pauseAuto photo video effect picture'.split()) | frozenset(
    f'pick{team}{choice}' for team in '012' for choice in '012x')


class Denied(Exception):
    pass


def require(ok):
    if not ok:
        raise Denied()


class Relay:
    """One outstanding action. Each accepted action consumes the current revision."""
    def __init__(self, clock=time.monotonic):
        self.lock = threading.Lock()
        self.now = clock
        self.reset()

    def reset(self):
        self.host = self.phone = self.pin = self.proof = ''
        self.command = self.snapshot = None
        self.awaiting = False
        self.outcome = ''
        self.enabled = False
        self.revision = self.failures = 0
        self.contact = self.seen = self.deadline = 0

    def request(self, desk, data):
        require(isinstance(data, dict))
        op, token = data.get('op'), data.get('token')
        with self.lock:
            now = self.now()
            if now - self.contact > 5 or now >= self.deadline or (self.enabled and now-self.seen > 45):
                self.reset()
            if desk and op == 'open':
                require(not self.host)
                self.host = secrets.token_urlsafe(32)
                self.pin = f'{secrets.randbelow(100000000):08d}'
                self.contact, self.deadline = now, now+120
                return dict(token=self.host, code=self.pin)
            require(self.host)
            if desk:
                require(self.host == token)
                self.contact = now
                if op == 'stop':
                    self.reset()
                    return {}
                if op == 'approve':
                    require(self.proof and not self.enabled and data.get('proof') == self.proof)
                    self.enabled = True
                    self.deadline, self.seen = now+8*3600, now
                    return {}
                require(op == 'sync')
                state = data.get('state')
                require(isinstance(state, dict) and isinstance(state.get('allowed'), list))
                require(all(isinstance(a, str) and a in ACTIONS for a in state['allowed']))
                require(state.get('automation','off') in ('off','plan','paused','ready'))
                require(set(state)-{'automation'} == {'air','next','allowed','volume','muted','phase','hint','epoch','seconds'})
                # The countdown changes independently of answers and navigation.
                if self.snapshot is not None:
                    self.snapshot['seconds'] = state['seconds']
                # Do not expose a new revision with the old scene between
                # dispatch and the next host snapshot. The PC confirms first.
                if self.awaiting:
                    self.awaiting = False
                    self.outcome = 'accepted' if data.get('accepted') is True else 'stale'
                if self.snapshot != state:
                    if self.command:
                        self.outcome = 'stale'
                    self.revision += 1
                    self.snapshot = state
                    self.command = None
                command, self.command = self.command, None
                if command:
                    self.revision += 1
                    if now-command['at'] > 2:
                        self.outcome = 'stale'
                        command = None
                    else:
                        self.awaiting = True
                return dict(proof=self.proof, active=self.enabled, command=command and command['key'])
            if op == 'pair':
                require(self.pin and not self.phone and self.failures < 5)
                code = data.get('code')
                self.failures += 1
                require(isinstance(code,str) and code.isascii() and secrets.compare_digest(self.pin,code))
                self.phone = secrets.token_urlsafe(32)
                self.pin = ''
                self.proof = f'{secrets.randbelow(10000):04d}'
                return dict(token=self.phone, proof=self.proof)
            require(self.phone and self.phone == token)
            self.seen = now
            if op == 'leave':
                self.reset()
                return {}
            if op == 'poll':
                if not self.enabled or not self.snapshot:
                    return dict(wait=True)
                return dict(state=self.snapshot, revision=self.revision, pending=bool(self.command or self.awaiting), outcome=self.outcome)
            key = data.get('key')
            require(op == 'send' and self.enabled and self.snapshot and now-self.contact < 2)
            require(key in self.snapshot['allowed'] and not self.command and not self.awaiting and data.get('revision') == self.revision)
            self.outcome = ''
            self.command = dict(at=now, key=key)
            return dict(queued=True)


def post(handler, desk):
    try:
        require(handler.path == '/control' and handler.headers.get('Host') == handler.server.authority)
        require(handler.headers.get('Origin') == handler.server.origin)
        require(handler.headers.get_content_type() == 'application/json' and 'Transfer-Encoding' not in handler.headers)
        length = int(handler.headers.get('Content-Length', 0))
        require(0 < length <= 4096)
        handler.connection.settimeout(4)
        data = json.loads(handler.rfile.read(length))
        result = handler.server.relay.request(desk, data)
        if desk and data.get('op') == 'open':
            result['url'] = handler.server.phone_url
            if result['url'].startswith('https://'):
                result['qr'] = address_qr(result['url'])
        status = 200
    except (Denied, ValueError, OSError, RecursionError, TypeError):
        status, result = 403, {}
    body = json.dumps(result).encode()
    handler.send_response(status)
    handler.send_header('Cache-Control', 'no-store')
    handler.send_header('Content-Type','application/json')
    handler.send_header('Content-Length',str(len(body)))
    handler.end_headers()
    handler.wfile.write(body)


class Handset(BaseHTTPRequestHandler):
    timeout = 5

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/' or self.headers.get('Host') != self.server.authority:
            return self.send_error(404)
        body = Path(__file__).with_name('telefono.html').read_bytes()
        self.send_response(200)
        for k,v in [('Content-Type','text/html; charset=utf-8'), ('Content-Length',str(len(body))),
                    ('Cache-Control','no-store'), ('X-Frame-Options','DENY'),
                    ('Permissions-Policy','camera=(), microphone=(), geolocation=()'),
                    ('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")]:
            self.send_header(k,v)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        post(self, False)


class MobileServer(ThreadingHTTPServer):
    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(5)
        if self.tls:
            conn = self.tls.wrap_socket(conn, server_side=True, do_handshake_on_connect=False)
        return conn, addr


def connect(local, ip=None, cert=None, key=None, port=8768):
    tls = None
    if ip is not None:
        ip = private_ip(ip)
        if not cert or not key:
            raise ValueError('Servono certificato e chiave TLS.')
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.minimum_version = ssl.TLSVersion.TLSv1_2
        tls.load_cert_chain(cert, key)
    mobile = MobileServer((ip or '127.0.0.1', port), Handset)
    mobile.tls = tls
    mobile.relay = local.relay = Relay()
    for server in [local, mobile]:
        server.authority = '%s:%d' % server.server_address
        server.origin = ('https://' if server is mobile and tls else 'http://') + server.authority
    local.phone_url = mobile.origin + '/'
    return mobile
