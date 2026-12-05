# /// script
# requires-python = ">=3.11"
# dependencies = ["playwright==1.55.0"]
# ///
"""Run the in-app self-test (?selftest) in headless Chromium and fail if anything is wrong.

Usage:  uv run tools/selftest.py               (every game, at 375×667, 568×320 and 1024×768)
        uv run tools/selftest.py croc          (one game)
        uv run tools/selftest.py --size 375x667
First time only:  uv run tools/selftest.py --install   (downloads Chromium for Playwright)

It serves this folder on a free local port, opens ?selftest at each screen size, waits for
window.__selftest (set by js/selftest.js) and prints the results. It fails (exit 1) when a game
reports a problem, when a sentence has no Cori recording, or when the page throws an error.
Sentences a game says but doesn't list in voiceLines() are printed as warnings only.
GitHub Actions runs this on every push and pull request (.github/workflows/selftest.yml).
"""

import argparse
import functools
import http.server
import subprocess
import sys
import threading
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SIZES = ["375x667", "568x320", "1024x768"]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server


def run_size(browser, base, size, only, timeout_s):
    w, h = (int(n) for n in size.split("x"))
    page = browser.new_page(viewport={"width": w, "height": h}, has_touch=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(f"page error: {e}"))
    page.on("console", lambda m: m.type == "error" and errors.append(f"console error: {m.text}"))
    page.goto(f"{base}/?selftest={only}" if only else f"{base}/?selftest")
    page.wait_for_function("window.__selftest", timeout=timeout_s * 1000)
    data = page.evaluate("window.__selftest")
    page.close()

    bad = 0
    print(f"\n== {size} ==")
    for r in data["results"]:
        print(f"{r['status']:>4}  {r['id']}")
        for f in r.get("fails") or []:
            print(f"      {f}")
        if r.get("undeclared"):
            print(f"      warning: not in voiceLines(): {' · '.join(r['undeclared'])}")
        bad += r["status"] != "ok"
    if not data["results"]:
        print("no game has a test hook"); bad += 1
    if data["noVoice"]:
        print(f"FAIL  {len(data['noVoice'])} sentences have no recording (run tools/make_voice.py):")
        for s in data["noVoice"]:
            print(f"      {s}")
        bad += 1
    for e in errors:
        print(f"FAIL  {e}")
    return bad + len(errors)


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("game", nargs="?", default="", help="game id (default: every game)")
    ap.add_argument("--size", action="append", help="WxH; repeatable (default: %s)" % ", ".join(SIZES))
    ap.add_argument("--timeout", type=int, default=900, help="seconds to wait per size (default 900)")
    ap.add_argument("--install", action="store_true", help="download Playwright's Chromium and exit")
    args = ap.parse_args()

    if args.install:
        sys.exit(subprocess.call([sys.executable, "-m", "playwright", "install", "chromium"]))

    from playwright.sync_api import sync_playwright

    server = serve()
    base = f"http://127.0.0.1:{server.server_address[1]}"
    bad = 0
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for size in args.size or SIZES:
            bad += run_size(browser, base, size, args.game, args.timeout)
        browser.close()
    server.shutdown()
    print("\nself-test passed" if not bad else f"\nself-test FAILED ({bad} problems)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
