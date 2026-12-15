import os, subprocess, tempfile
from http.server import BaseHTTPRequestHandler, HTTPServer

class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(b'{"ok":true,"service":"anytool-processor"}')

    def do_POST(self):
        if self.path != '/process': self.send_error(404); return
        tool = self.headers.get('X-Tool', 'unknown')
        length = int(self.headers.get('Content-Length', '0'))
        data = self.rfile.read(length)
        with tempfile.TemporaryDirectory() as folder:
            source = os.path.join(folder, 'input')
            with open(source, 'wb') as f: f.write(data)
            output = os.path.join(folder, 'output')
            command = self.command_for(tool, source, output)
            if not command: self.send_error(422, 'No container processor configured for ' + tool); return
            run = subprocess.run(command, capture_output=True, timeout=300)
            if run.returncode != 0: self.send_error(500, run.stderr.decode(errors='replace')[-1000:]); return
            candidates = [output, output + '.pdf', output + '.mp4', output + '.wav', output + '.png', output + '.docx']
            result = next((p for p in candidates if os.path.exists(p)), None)
            if not result: self.send_error(500, 'Processor produced no output'); return
            self.send_response(200); self.send_header('Content-Type', self.mime(result)); self.end_headers()
            with open(result, 'rb') as f: self.wfile.write(f.read())

    def command_for(self, tool, source, output):
        if tool in ('docx-to-pdf', 'pptx-to-pdf'): return ['libreoffice', '--headless', '--convert-to', 'pdf', '--outdir', os.path.dirname(output), source]
        if tool in ('html-to-pdf', 'markdown-to-pdf'): return ['libreoffice', '--headless', '--convert-to', 'pdf', '--outdir', os.path.dirname(output), source]
        if tool.startswith('video-') or tool in ('video-to-gif', 'extract-audio'): return ['ffmpeg', '-y', '-i', source, output + ('.gif' if tool == 'video-to-gif' else '.mp4')]
        if tool.startswith('audio-') or tool in ('remove-silence', 'normalize-audio'): return ['ffmpeg', '-y', '-i', source, '-af', 'loudnorm', output + '.wav']
        if tool.startswith('image-') or tool in ('remove-background', 'green-screen-remover'): return ['convert', source, output + '.png']
        return None

    def mime(self, path):
        return {'pdf':'application/pdf','mp4':'video/mp4','wav':'audio/wav','gif':'image/gif','png':'image/png'}.get(path.rsplit('.',1)[-1], 'application/octet-stream')

HTTPServer(('0.0.0.0', 8080), Handler).serve_forever()
