# python3 csp.py <carpeta con la página del artefacto>: la sirve en el 8934 con una política de contenido como la del visor de Artifacts y dentro de un marco aislado
import http.server, sys, os
os.chdir(sys.argv[1] if len(sys.argv) > 1 else 'pub')
class H(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith('/marco'):
            b=b'<!doctype html><style>html,body,iframe{margin:0;width:100%;height:100%;border:0}</style><iframe sandbox="allow-scripts" src="/index.html"></iframe>'
            self.send_response(200); self.send_header('content-type','text/html'); self.send_header('content-length',str(len(b))); self.end_headers(); self.wfile.write(b); return
        super().do_GET()
    def end_headers(self):
        self.send_header('Access-Control-Allow-Origin','*')
        if not self.path.startswith('/marco'): self.send_header('Content-Security-Policy',"default-src 'none'; script-src http://localhost:8934 'unsafe-inline' https://cdn.jsdelivr.net/npm/; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com data:; img-src data: blob:; connect-src http://localhost:8934")
        super().end_headers()
    def log_message(self,*a): pass
http.server.ThreadingHTTPServer(('',8934),H).serve_forever()
