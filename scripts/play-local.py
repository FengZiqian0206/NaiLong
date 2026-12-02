"""Open the local game or the ending gallery in the default browser."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
from urllib.error import URLError
from urllib.request import ProxyHandler, build_opener
import webbrowser


def main():
    root = Path(__file__).resolve().parents[1]
    port = 8786
    path = "/game/ending-preview.html" if "preview" in sys.argv[1:] else "/"
    base = f"http://127.0.0.1:{port}"
    opener = build_opener(ProxyHandler({}))
    try:
        with opener.open(base + "/game/ending-preview.html", timeout=1) as page:
            if page.read() == (root / "game/ending-preview.html").read_bytes():
                webbrowser.open(base + path)
                return
    except (URLError, OSError):
        pass

    handler = partial(SimpleHTTPRequestHandler, directory=str(root))
    try:
        server = ThreadingHTTPServer(("127.0.0.1", port), handler)
    except OSError:
        server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    with server:
        url = f"http://127.0.0.1:{server.server_port}{path}"
        print(f"The Unnamed Realm  {url}\nKeep this window open while playing.", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
