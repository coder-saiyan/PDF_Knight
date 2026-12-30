"""Tiny local web server so OCR works. Run: python serve.py  then open the address shown."""
import http.server, socketserver, webbrowser, os, sys
os.chdir(os.path.dirname(os.path.abspath(__file__)))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8080
class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.wasm': 'application/wasm', '.webmanifest': 'application/manifest+json'}
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(('127.0.0.1', PORT), H) as s:
    url = f'http://localhost:{PORT}/index.html'
    print('PDF_Knight running at', url, '(press Ctrl+C to stop)')
    try: webbrowser.open(url)
    except Exception: pass
    s.serve_forever()
