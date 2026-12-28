"""Avvia la sola distribuzione locale, senza browser di prova né profili simulati."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import sys
import argparse
import threading
import socket
import errno
import json
import secrets
import ssl
import time
import telecomando
import pubblico

ADDRESS=('127.0.0.1',8110)
URL='http://127.0.0.1:8110/'
DIST=Path(__file__).resolve().parent/'dist'

CERTS = Path.home() / '.stagebrio' / 'certificati'

class PhoneService:
    """Only the kit's loopback server can start the operator listener."""
    def __init__(self, local, port=8768, clock=time.monotonic):
        self.local, self.port, self.clock = local, port, clock
        self.lock = threading.Lock()
        self.mobile = None
        self.session = ''
        self.deadline = 0

    def _stop(self):
        if not self.mobile:
            return
        mobile, self.mobile = self.mobile, None
        self.session = ''
        self.local.relay = None
        self.local.phone_url = ''
        self.local.private_http = False
        with mobile.relay.lock:
            mobile.relay.reset()
        mobile.shutdown()
        mobile.server_close()

    def close(self):
        with self.lock:
            self._stop()

    def expire(self):
        # Also release the socket when a browser crashes without sending pagehide.
        if self.mobile and self.clock() >= self.deadline:
            with self.lock:
                if self.mobile and self.clock() >= self.deadline:
                    self._stop()

    def command(self, data):
        op = data.get('op')
        with self.lock:
            if op == 'status':
                if self.mobile:
                    return dict(mode=self.mode, session=self.session)
                if getattr(self.local, 'relay', None):
                    # TELEFONO.cmd and LIVE.cmd own their existing listener.
                    return dict(mode='external')
                return dict(mode='off', addresses=lan_choices())
            if op in ('keep', 'stop'):
                if not self.mobile or data.get('session') != self.session:
                    return dict(error='stale')
                if op == 'stop':
                    self._stop()
                else:
                    self.deadline = self.clock() + 30
                return dict(ok=True)
            if op != 'start' or getattr(self.local, 'relay', None):
                return dict(error='busy')
            mode = data.get('mode')
            ip = cert = key = None
            if mode in ('https', 'http'):
                if mode == 'http' and data.get('trusted') is not True:
                    return dict(error='trust')
                if not isinstance(data.get('ip'), str) or not data['ip']:
                    return dict(error='address')
                try:
                    ip = telecomando.private_ip(data['ip'])
                except ValueError:
                    return dict(error='address')
            elif mode != 'test':
                return dict(error='mode')
            if mode == 'https':
                # The browser never receives, uploads or chooses a filesystem path.
                cert, key = CERTS / 'cert.pem', CERTS / 'key.pem'
                if not all(p.is_file() and not p.resolve().is_relative_to(DIST.resolve())
                           for p in (cert, key)):
                    return dict(error='cert')
            try:
                mobile = telecomando.connect(self.local, ip, cert, key, self.port,
                                              interactive=False, private_http=mode == 'http')
            except (ssl.SSLError, ValueError, FileNotFoundError):
                return dict(error='cert')
            except OSError as exc:
                return dict(error='port' if exc.errno == errno.EADDRINUSE else 'network')
            self.session = secrets.token_urlsafe(24)
            self.mode, self.mobile = mode, mobile
            self.deadline = self.clock() + 30
            threading.Thread(target=mobile.serve_forever, args=(.1,), daemon=True).start()
            return dict(mode=mode, session=self.session)


class LocalServer(ThreadingHTTPServer):
    # A browser can request the script bundle, fonts and media concurrently.
    request_queue_size=64

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.authority = '%s:%d' % self.server_address
        self.origin = 'http://' + self.authority
        self.phone_service = PhoneService(self)

    def service_actions(self):
        self.phone_service.expire()

    def server_close(self):
        if hasattr(self, 'phone_service'):
            self.phone_service.close()
        super().server_close()


def phone_service_post(handler):
    server = handler.server
    h = handler.headers
    try:
        # Never route service operations through a handset or guest endpoint.
        if (handler.client_address[0] != '127.0.0.1' or server.server_address[0] != '127.0.0.1'
                or h.get('Host') != server.authority or h.get('Origin') != server.origin
                or h.get('X-StageBrio') != 'desk' or h.get_content_type() != 'application/json'
                or 'Transfer-Encoding' in h):
            raise ValueError()
        size = int(h.get('Content-Length', 0))
        if not 0 < size <= 512:
            raise ValueError()
        handler.connection.settimeout(3)
        data = json.loads(handler.rfile.read(size))
        if not isinstance(data, dict):
            raise ValueError()
        result = server.phone_service.command(data)
        status = 200
    except (ValueError, TypeError, RecursionError, OSError):
        status, result = 403, {}
    body = json.dumps(result).encode()
    handler.send_response(status)
    handler.send_header('Cache-Control', 'no-store')
    handler.send_header('Content-Type', 'application/json')
    handler.send_header('Content-Length', str(len(body)))
    try:
        handler.end_headers()
        handler.wfile.write(body)
    except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
        # The detached desk can be gone before the final stop response is sent.
        # The operation has already completed and must not be repeated.
        handler.close_connection = True


class PublicFiles(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,
                    '.js':'text/javascript','.css':'text/css','.json':'application/json'}

    def do_POST(self):
        if self.path == '/phone-service':
            return phone_service_post(self)
        if self.path=='/live' and hasattr(self.server,'audience'):
            return pubblico.post(self, True)
        if not getattr(self.server, 'relay', None):
            return self.send_error(404)
        telecomando.post(self, True)

    def end_headers(self):
        self.send_header('X-Frame-Options', 'SAMEORIGIN')
        super().end_headers()

    def list_directory(self,path):
        self.send_error(404)
        return None

    def send_head(self):
        if self.headers.get('Host')!=getattr(self.server, 'authority','127.0.0.1:8110') or not Path(self.translate_path(self.path)).resolve().is_relative_to(Path(self.directory).resolve()):
            self.send_error(403)
            return None
        return super().send_head()

    def copyfile(self, source, outputfile):
        # Navigating away can cancel a pending media download.
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
            pass

    def log_message(self,*args):
        pass

def lan_choices():
    try:
        hosts = socket.gethostbyname_ex(socket.gethostname())[2]
    except OSError:
        return []
    choices = []
    for value in dict.fromkeys(hosts):
        try:
            choices.append(telecomando.private_ip(value))
        except ValueError:
            continue
    return choices


def choose_address():
    choices = lan_choices()
    for i, ip in enumerate(choices, 1):
        print(f'  {i}   {ip}')
    if choices:
        print('Scegli il numero della scheda di rete della sala o digita il suo indirizzo.')
    else:
        print('Puoi trovare l’indirizzo IPv4 del PC in ipconfig.')
    while True:
        entry = input('IPv4 del PC (Invio per simulare sul PC): ').strip()
        if not entry:
            return None
        if entry.isdecimal() and len(entry) <= 3 and 1 <= int(entry) <= len(choices):
            return choices[int(entry)-1]
        try:
            return telecomando.private_ip(entry)
        except ValueError:
            print('Indirizzo non valido. Usa un IPv4 privato o premi Invio per simulare.')


def main():
    if not (DIST/'index.html').is_file():
        print('Estrai tutto il pacchetto in una nuova cartella.')
        return 1
    try:
        server=LocalServer(ADDRESS,partial(PublicFiles,directory=DIST))
    except OSError:
        print('Porta 8110 non disponibile. Chiudi il precedente server locale e riprova.')
        return 1
    parser=argparse.ArgumentParser()
    parser.add_argument('--sala',action='store_true')
    parser.add_argument('--telefono',action='store_true')
    parser.add_argument('--live',action='store_true')
    parser.add_argument('--prova-telefono',action='store_true')
    parser.add_argument('--lan')
    parser.add_argument('--cert')
    parser.add_argument('--key')
    opts=parser.parse_args()
    mobile=audience=None
    if opts.telefono or (opts.live and not opts.lan and not opts.prova_telefono):
        print('Solo rete privata. Usa un certificato riconosciuto dal telefono.')
        opts.lan=choose_address()
        if opts.lan:
            opts.cert=input('Percorso certificato PEM: ').strip().strip('"')
            opts.key=input('Percorso chiave PEM: ').strip().strip('"')
        else:
            opts.lan=None
            opts.prova_telefono=True
    if opts.prova_telefono or opts.lan:
        try:
            if opts.lan and opts.prova_telefono:
                raise ValueError('Scegli una sola modalità.')
            for arg in (opts.key,opts.cert):
                if arg and Path(arg).resolve().is_relative_to(DIST.resolve()):
                    raise ValueError('Tieni i certificati fuori da dist.')
            mobile=telecomando.connect(server,opts.lan,opts.cert,opts.key)
            if opts.live:
                audience=pubblico.connect(server,mobile)
        except (ValueError,OSError) as exc:
            if mobile:
                mobile.server_close()
            print('Avvio telefono o pubblico non riuscito.',exc)
            server.server_close()
            return 1
        threading.Thread(target=mobile.serve_forever,daemon=True).start()
        print('Regia portatile:',server.phone_url,'- Separa regia > Telefono')
        if audience:
            threading.Thread(target=audience.serve_forever,daemon=True).start()
            print('Pubblico Live:',server.audience_url,'- Separa regia > Pubblico')
    url=URL+('sala.html' if opts.sala else '')
    with server:
        print('StageBrio 11.8 Beta 1 in locale', url, flush=True)
        print('Apri in Chrome o Edge. Tieni aperta questa finestra. Ctrl+C per fermare.',flush=True)
        try:
            webbrowser.open_new_tab(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if audience:
                audience.shutdown()
                audience.server_close()
            if mobile:
                mobile.shutdown()
                mobile.server_close()
    return 0

if __name__=='__main__':
    raise SystemExit(main())
