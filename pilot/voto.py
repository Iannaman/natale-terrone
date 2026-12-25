"""StageBrio Live · prova di voto autonoma, senza accesso ai dati di StageBrio."""
import argparse
import io
import ipaddress
import json
import secrets
import ssl
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

TEAMS = ('Verde', 'Blu', 'Arancio')
PAGE = Path(__file__).with_name('stanza.html').read_bytes()


class Room:
    def __init__(self):
        self.lock = threading.Lock()
        self.admin = secrets.token_urlsafe(32)
        self.code = str(100000 + secrets.randbelow(900000))
        self.clients = {}
        self.seats = {}
        self.votes = {}
        self.turn = 0
        self.phase = 'attesa'
        self.rates = {}

    def request(self, data, local=False, ip='local'):
        with self.lock:
            action = data.get('action')
            owner = local and data.get('admin') == self.admin
            token = data.get('token')
            if self.phase == 'fine':
                return {'phase': 'fine'}
            if not owner:
                now = time.monotonic()
                device = token if token in self.clients else ip
                self.rates = {k: v for k, v in self.rates.items() if now - v[0] < 5}
                start, n = self.rates.get(device, (now, 0))
                if n >= (20 if token in self.clients else 75):
                    return {'error': 'Troppi invii. Attendi cinque secondi.'}
                self.rates[device] = start, n+1
            if action == 'join':
                team = data.get('team')
                if data.get('code') != self.code or team not in TEAMS:
                    return {'error': 'Controlla codice e squadra.'}
                if token not in self.clients:
                    if len(self.clients) >= 50:
                        return {'error': 'Stanza piena.'}
                    token = secrets.token_urlsafe(24)
                    self.clients[token] = (team, max((c[1] for c in self.clients.values()), default=0)+1)
                return {'token': token}
            if not owner and token not in self.clients and action != 'watch':
                return {'error': 'Rientra con il codice della sala.', 'expired': True}
            if action not in ('watch', 'state') and data.get('turn') != self.turn:
                return {'error': 'Turno cambiato. Aggiorna la pagina.'}
            if owner:
                if action in ('approve', 'reject') and token in self.clients:
                    team = self.clients[token][0]
                    if action == 'approve':
                        self.seats[team] = token
                    else:
                        del self.clients[token]
                        if self.seats.get(team) == token:
                            del self.seats[team]
                elif action == 'open' and self.phase in ('attesa', 'esito'):
                    self.turn += 1
                    self.phase = 'aperto'
                    self.votes.clear()
                elif action == 'pause' and self.phase == 'aperto':
                    self.phase = 'pausa'
                elif action == 'resume' and self.phase == 'pausa':
                    self.phase = 'aperto'
                elif action == 'manual' and self.phase in ('pausa', 'aperto'):
                    self.phase = 'cartelli'
                elif action == 'close' and self.phase in ('aperto', 'pausa', 'cartelli'):
                    self.phase = 'chiuso'
                elif action == 'reveal' and self.phase == 'chiuso':
                    self.phase = 'esito'
                elif action == 'end':
                    self.phase = 'fine'
                    self.code = self.admin = None
                    self.clients.clear()
                    self.seats.clear()
                    self.votes.clear()
                    self.rates.clear()
                    return {'phase': 'fine'}
            if action == 'vote':
                team = data.get('team') if owner else self.clients[token][0]
                choice = data.get('choice')
                if team not in TEAMS or choice not in ('A', 'B') or (not owner and self.seats.get(team) != token):
                    return {'error': 'Voto non autorizzato.'}
                if team not in self.votes:
                    if self.phase != ('cartelli' if owner else 'aperto'):
                        return {'error': 'Canale di voto chiuso.'}
                    self.votes[team] = choice
                return {'ack': self.votes[team], 'turn': self.turn}
            result = dict(phase=self.phase, turn=self.turn, count=len(self.votes))
            if self.phase == 'esito':
                result['totals'] = [list(self.votes.values()).count(c) for c in 'AB']
            if owner:
                result['pending'] = [[t, *info, self.seats.get(info[0]) == t]
                                     for t, info in self.clients.items()]
                result['missing'] = [t for t in TEAMS if t not in self.votes]
                result['code'] = self.code
            elif action != 'watch':
                team, number = self.clients[token]
                result.update(team=team, number=number, approved=self.seats.get(team) == token)
                if result['approved']:
                    result['ack'] = self.votes.get(team)
            return result


class Server(ThreadingHTTPServer):
    request_queue_size = 100
    daemon_threads = True


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def setup(self):
        super().setup()
        self.connection.settimeout(6)

    def send(self, raw, mime='application/json', status=200):
        self.send_response(status)
        self.send_header('Content-Type', mime+'; charset=utf-8')
        self.send_header('Content-Length', str(len(raw)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Referrer-Policy', 'no-referrer')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Content-Security-Policy', "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self):
        if self.path in ('/', '/?regia'):
            self.send(PAGE, 'text/html')
        elif self.path == '/qr' and self.server.local and self.server.qr:
            self.send(self.server.qr, 'image/svg+xml')
        else:
            self.send(b'{}', status=404)

    def do_POST(self):
        try:
            size = int(self.headers.get('Content-Length', '0'))
            if (self.path != '/api' or self.headers.get('Content-Type') != 'application/json'
                    or not 1 <= size <= 1024 or self.headers.get('Origin', self.server.url) != self.server.url):
                raise ValueError()
            data = json.loads(self.rfile.read(size))
            if not isinstance(data, dict) or not all(type(v) in (str, int) for v in data.values()):
                raise ValueError()
        except (ValueError, RecursionError):
            return self.send(b'{}', status=400)
        reply = self.server.room.request(data, self.server.local, self.client_address[0])
        if 'code' in reply:
            reply.update(url=self.server.invite, qr=bool(self.server.qr))
        self.send(json.dumps(reply).encode())


def serve(room, address, local):
    server = Server(address, Handler)
    server.room = room
    server.local = local
    server.url = ('http' if local else 'https')+'://%s:%d' % server.server_address
    server.invite = server.url
    server.qr = None
    return server


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--lan', type=ipaddress.IPv4Address)
    parser.add_argument('--cert')
    parser.add_argument('--key')
    args = parser.parse_args()
    room = Room()
    desk = serve(room, ('127.0.0.1', 8766), True)
    if args.lan:
        if not (args.cert and args.key and args.lan.is_private and not args.lan.is_loopback
                and not args.lan.is_unspecified and not args.lan.is_reserved):
            parser.error('Indica un IPv4 privato, --cert e --key per la prova HTTPS.')
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        ctx.load_cert_chain(args.cert, args.key)
        guest = serve(room, (str(args.lan), 8767), False)
        guest.socket = ctx.wrap_socket(guest.socket, server_side=True)
        desk.invite = guest.url
        try:
            import qrcode
            from qrcode.image.svg import SvgPathImage
            buf = io.BytesIO()
            qrcode.make(guest.url+'/#'+room.code, image_factory=SvgPathImage).save(buf)
            desk.qr = buf.getvalue()
        except ImportError:
            print('QR facoltativo assente. Usa indirizzo e codice.')
        threading.Thread(target=guest.serve_forever, daemon=True).start()
    url = desk.url+'/#regia-'+room.admin
    print('Regia privata. Non proiettare né condividere questo collegamento.', url, sep='\n')
    webbrowser.open(url)
    try:
        desk.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if args.lan:
            guest.shutdown()
            guest.server_close()
        desk.server_close()


if __name__ == '__main__':
    main()
