"""One private handheld controller with an optional, short-lived projection monitor."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from qr_regia import address_qr, private_ip
import json
from pathlib import Path
import secrets
import ssl
import threading
import time

# The same JSON literal runs directly on static Pages and in the Windows kit.
# Parse it as data on the host. Never evaluate script code in Python.
_root = Path(__file__).resolve().parent
_file = (_root.parent if (_root.parent/'scripts/build.py').is_file() and (_root.parent/'control-protocol.js').is_file() else _root/'dist')/'control-protocol.js'
PROTOCOL_SCRIPT = _file.read_bytes()
PROTOCOL = json.loads(PROTOCOL_SCRIPT.decode('utf-8').removeprefix('window.StageProtocol = '))
SCENES = frozenset(PROTOCOL['scenes'])
MOBILE = frozenset(k for k,v in PROTOCOL['scenes'].items() if not v.get('manual'))
ROUNDS = frozenset(k for k,v in PROTOCOL['scenes'].items() if v.get('round'))
GAMES = ROUNDS | frozenset(k for k,v in PROTOCOL['scenes'].items() if v.get('board'))
ACTIONS = (frozenset(PROTOCOL['controls']) | ROUNDS | {'cue-'+k for k in MOBILE}
           | {f'pick{team}{choice}' for team in '012' for choice in '012x'}
           | {f'judge{n}' for n in range(3)} | {f'step{i}' for i in range(PROTOCOL['maxSteps'])})
MAX_FRAME = 65536
MAX_AGE = 1.6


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
        self.stream = self.closed = self.number = 0
        self.watching = False
        self.frame = None
        self.frame_time = 0

    def expire(self, now):
        if now-self.contact > 5 or now >= self.deadline or (self.enabled and now-self.seen > 45):
            self.reset()
        if now-self.frame_time >= MAX_AGE or now-self.contact >= 2 or now-self.seen >= 2:
            self.frame = None

    def preview(self, desk, token, number, image=None):
        # This channel cannot approve, queue commands, renew a session or change its revision.
        with self.lock:
            now = self.now()
            self.expire(now)
            require(self.enabled and self.stream and self.watching and self.snapshot
                    and self.snapshot['air'] != 'Buio' and now-self.contact < 2 and now-self.seen < 2)
            if desk:
                require(token == self.host and number == self.stream)
                require(isinstance(image, bytes) and 5 <= len(image) <= MAX_FRAME and
                        image.startswith(b'\xff\xd8\xff') and image.endswith(b'\xff\xd9'))
                self.frame_time, self.frame = now, image
                self.number += 1
                return b''
            require(token == self.phone and self.frame and 0 < number <= self.number)
            return self.frame

    def request(self, desk, data):
        require(isinstance(data, dict))
        op, token = data.get('op'), data.get('token')
        with self.lock:
            now = self.now()
            self.expire(now)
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
                if op == 'cut':
                    n = data.get('stream')
                    require(self.enabled and type(n) is int and n > 0)
                    self.closed = max(n, self.closed)
                    if self.stream <= self.closed:
                        self.stream, self.frame = 0, None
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
                if 'teams' in state:
                    names=state['teams']
                    require(isinstance(names,list) and len(names)==3 and
                            all(isinstance(n,str) and 0<len(n)<=20 and n.isprintable() for n in names))
                if 'duel' in state:
                    pair=state['duel']
                    require(isinstance(pair,list) and len(pair)==2 and
                            all(type(n) is int and 0<=n<=2 for n in pair) and pair[0]!=pair[1])
                version=state.get('protocol',1)  # pre-versioned clients used the same command envelope
                require(type(version) is int and version==PROTOCOL['version'])
                hidden=state.get('hidden',[])
                require(isinstance(hidden,list) and len(hidden)<=len(SCENES) and
                        all(isinstance(k,str) and k in GAMES for k in hidden) and len(hidden)==len(set(hidden)))
                require(not any(k in state['allowed'] or 'cue-'+k in state['allowed'] for k in hidden))
                if 'scene' in state:
                    scene = state['scene']
                    require(isinstance(scene,str) and scene in GAMES and scene not in hidden)
                    require(all(k == scene for k in state['allowed'] if k in ROUNDS))
                require(set(state)-{'protocol','scene','hidden','automation','plan','cursor','teams','duel'} == {'air','next','allowed','volume','muted','phase','hint','epoch','seconds'})
                if 'plan' in state or 'cursor' in state:
                    plan = state.get('plan')
                    require(isinstance(plan,list) and 1 <= len(plan) <= PROTOCOL['maxSteps'])
                    require(type(state.get('cursor')) is int and 0 <= state['cursor'] <= len(plan))
                    for i,row in enumerate(plan):
                        require(isinstance(row,list) and len(row)==3 and isinstance(row[0],str) and row[0] in SCENES
                                and type(row[1]) is int and 0 <= row[1] <= 3600 and type(row[2]) is bool)
                        if row[0] in hidden or row[0] not in MOBILE:
                            require(f'step{i}' not in state['allowed'])
                stream = data.get('stream',0)
                require(type(stream) is int and 0 <= stream <= 2**31)
                if not self.enabled or stream <= self.closed or state['air'] == 'Buio':
                    stream = 0
                if stream != self.stream or self.snapshot and self.snapshot['air'] != state['air']:
                    self.frame = None
                self.stream = stream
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
                return dict(proof=self.proof, active=self.enabled, command=command and command['key'],
                            watch=bool(self.stream and self.watching and now-self.seen < 2))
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
                self.watching = data.get('watch') is True
                if not self.watching:
                    self.frame = None
                return dict(state=self.snapshot, revision=self.revision, pending=bool(self.command or self.awaiting),
                            outcome=self.outcome, sharing=bool(self.stream), fresh=now-self.contact < 2,
                            frame=self.number if self.frame else 0)
            key = data.get('key')
            require(op == 'send' and self.enabled and self.snapshot and now-self.contact < 2)
            require(key in self.snapshot['allowed'] and not self.command and not self.awaiting and data.get('revision') == self.revision)
            self.outcome = ''
            self.command = dict(at=now, key=key)
            return dict(queued=True)


def preview_post(handler, desk):
    try:
        require(handler.headers.get('Host') == handler.server.authority and handler.headers.get('Origin') == handler.server.origin)
        require('Transfer-Encoding' not in handler.headers)
        number = int(handler.headers.get('X-Preview', '0'))
        token = handler.headers.get('X-Operator')
        length = int(handler.headers.get('Content-Length', '0'))
        require(0 < number and token and (5 <= length <= MAX_FRAME if desk else length == 0))
        require(not desk or handler.headers.get_content_type() == 'image/jpeg')
        handler.connection.settimeout(2)
        data = handler.rfile.read(length) if desk else None
        require(not desk or len(data) == length)
        relay = getattr(handler.server, 'relay', None)
        require(relay)
        body = relay.preview(desk,token,number,data)
        code = 204 if desk else 200
    except (Denied, ValueError, OSError, TypeError):
        code, body = 403, b''
    handler.send_response(code)
    handler.send_header('Cache-Control','no-store, private')
    handler.send_header('X-Content-Type-Options','nosniff')
    if code != 204:
        handler.send_header('Content-Type','image/jpeg' if code == 200 else 'text/plain')
        handler.send_header('Content-Length',str(len(body)))
    handler.end_headers()
    if body:
        handler.wfile.write(body)


def post(handler, desk):
    if handler.path == '/preview':
        return preview_post(handler,desk)
    try:
        require(handler.path == '/control' and handler.headers.get('Host') == handler.server.authority)
        require(handler.headers.get('Origin') == handler.server.origin)
        require(handler.headers.get_content_type() == 'application/json' and 'Transfer-Encoding' not in handler.headers)
        length = int(handler.headers.get('Content-Length', 0))
        require(0 < length <= 4096)
        handler.connection.settimeout(4)
        data = json.loads(handler.rfile.read(length))
        relay = getattr(handler.server, 'relay', None)
        require(relay)
        result = relay.request(desk, data)
        if desk and data.get('op') == 'open':
            result['url'] = handler.server.phone_url
            allow_http = getattr(handler.server, 'private_http', False)
            if result['url'].startswith('https://') or allow_http:
                result['qr'] = address_qr(result['url'], private_http=allow_http)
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


def handset_page():
    html = Path(__file__).with_name('telefono.html').read_bytes()
    return html.replace(b'<!--protocol-->', b'<script>'+PROTOCOL_SCRIPT.replace(b'<',b'\\u003c')+b'</script>')


class Handset(BaseHTTPRequestHandler):
    timeout = 5

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != '/' or self.headers.get('Host') != self.server.authority:
            return self.send_error(404)
        body = handset_page()
        self.send_response(200)
        for k,v in [('Content-Type','text/html; charset=utf-8'), ('Content-Length',str(len(body))),
                    ('Cache-Control','no-store'), ('X-Frame-Options','DENY'),
                    ('Permissions-Policy','camera=(), microphone=(), geolocation=()'),
                    ('Content-Security-Policy',"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src blob:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")]:
            self.send_header(k,v)
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        post(self, False)


class MobileServer(ThreadingHTTPServer):
    private_http = False

    def verify_request(self, request, client_address):
        if self.private_http:
            try:
                private_ip(client_address[0])
            except ValueError:
                return False
        return super().verify_request(request, client_address)

    def get_request(self):
        conn, addr = super().get_request()
        conn.settimeout(5)
        if self.tls:
            conn = self.tls.wrap_socket(conn, server_side=True, do_handshake_on_connect=False)
        return conn, addr


def connect(local, ip=None, cert=None, key=None, port=8768, *, interactive=True, private_http=False):
    tls = None
    if private_http and (not ip or cert or key):
        raise ValueError('Scegli una rete privata e un solo tipo di collegamento.')
    if ip is not None:
        ip = private_ip(ip)
    if ip and not private_http:
        if not cert or not key:
            raise ValueError('Servono certificato e chiave TLS.')
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.minimum_version = ssl.TLSVersion.TLSv1_2
        tls.load_cert_chain(cert, key, password=None if interactive else lambda: b'')
    mobile = MobileServer((ip or '127.0.0.1', port), Handset)
    mobile.tls = tls
    mobile.private_http = local.private_http = private_http
    mobile.relay = local.relay = Relay()
    for server in [local, mobile]:
        server.authority = '%s:%d' % server.server_address
        server.origin = ('https://' if server is mobile and tls else 'http://') + server.authority
    local.phone_url = mobile.origin + '/'
    return mobile
