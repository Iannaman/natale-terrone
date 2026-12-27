"""Avvia la sola distribuzione locale, senza browser di prova né profili simulati."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import sys
import argparse
import threading
import socket
import telecomando
import pubblico

ADDRESS=('127.0.0.1',8110)
URL='http://127.0.0.1:8110/'
DIST=Path(__file__).resolve().parent/'dist'

class LocalServer(ThreadingHTTPServer):
    # A browser can request the script bundle, fonts and media concurrently.
    request_queue_size=64

class PublicFiles(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,
                    '.js':'text/javascript','.css':'text/css','.json':'application/json'}

    def do_POST(self):
        if self.path=='/live' and hasattr(self.server,'audience'):
            return pubblico.post(self, True)
        if not getattr(self.server, 'relay', None):
            return self.send_error(404)
        telecomando.post(self, True)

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
