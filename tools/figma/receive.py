"""Receive Figma Plugin API exports on loopback."""
import argparse
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
import re

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('output', type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)


class Receiver(BaseHTTPRequestHandler):
    def respond(self, status):
        self.send_response(status)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'content-type')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.end_headers()

    def do_OPTIONS(self):
        self.respond(204)

    def do_POST(self):
        allowed = r'/(?:[A-Z][A-Z0-9-]+\.png|registry\.json|source-inventory\.json|plugin-error\.txt)'
        size = int(self.headers.get('Content-Length', 0))
        if not re.fullmatch(allowed, self.path) or not 1 <= size <= 12_000_000:
            self.respond(400)
            return
        payload = self.rfile.read(size)
        (args.output / self.path[1:]).write_bytes(payload)
        self.respond(200)


HTTPServer(('127.0.0.1', 47315), Receiver).serve_forever()
