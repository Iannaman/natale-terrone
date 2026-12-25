"""Avvia la sola distribuzione locale, senza browser di prova né profili simulati."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import sys
import argparse
import threading
import telecomando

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
    parser.add_argument('--prova-telefono',action='store_true')
    parser.add_argument('--lan')
    parser.add_argument('--cert')
    parser.add_argument('--key')
    opts=parser.parse_args()
    mobile=None
    if opts.telefono:
        print('Solo rete privata. Usa un certificato riconosciuto dal telefono.')
        opts.lan=input('IPv4 del PC (Invio per simulare sul PC): ').strip()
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
        except (ValueError,OSError) as exc:
            print('Avvio telefono non riuscito.',exc)
            server.server_close()
            return 1
        threading.Thread(target=mobile.serve_forever,daemon=True).start()
        print('Regia portatile:',server.phone_url,'- Separa regia > Telefono')
    url=URL+('sala.html' if opts.sala else '')
    with server:
        print('StageBrio 11.1 Beta 1 in locale', url, flush=True)
        print('Apri in Chrome o Edge. Tieni aperta questa finestra. Ctrl+C per fermare.',flush=True)
        try:
            webbrowser.open_new_tab(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass
        finally:
            if mobile:
                mobile.shutdown()
                mobile.server_close()
    return 0

if __name__=='__main__':
    raise SystemExit(main())
