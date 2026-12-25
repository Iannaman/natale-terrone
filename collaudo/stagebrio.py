"""Avvia la sola distribuzione locale, senza browser di prova né profili simulati."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import webbrowser
import sys

ADDRESS=('127.0.0.1',8110)
URL='http://127.0.0.1:8110/'
DIST=Path(__file__).resolve().parent/'dist'

class LocalServer(ThreadingHTTPServer):
    # A browser can request the script bundle, fonts and media concurrently.
    request_queue_size=64

class PublicFiles(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,
                    '.js':'text/javascript','.css':'text/css','.json':'application/json'}

    def list_directory(self,path):
        self.send_error(404)
        return None

    def send_head(self):
        if self.headers.get('Host')!='127.0.0.1:8110' or not Path(self.translate_path(self.path)).resolve().is_relative_to(DIST):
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
    url=URL+('sala.html' if '--sala' in sys.argv else '')
    with server:
        print('StageBrio Beta 2 in locale', url, flush=True)
        print('Apri in Chrome o Edge. Tieni aperta questa finestra. Ctrl+C per fermare.',flush=True)
        try:
            webbrowser.open_new_tab(url)
            server.serve_forever()
        except KeyboardInterrupt:
            pass
    return 0

if __name__=='__main__':
    raise SystemExit(main())
