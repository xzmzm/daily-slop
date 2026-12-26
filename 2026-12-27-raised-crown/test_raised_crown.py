"""Browser and physics verification for 2026-12-27-raised-crown."""
from __future__ import annotations

import functools
import http.server
import socketserver
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

PROJECT_DIR = Path(__file__).resolve().parent


def start_server():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(PROJECT_DIR))

    class QuietServer(socketserver.TCPServer):
        allow_reuse_address = True

        def handle_error(self, request, client_address):
            pass

    server = QuietServer(("127.0.0.1", 0), handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, port


def main():
    server, port = start_server()
    errors: list[str] = []
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            page = browser.new_page(viewport={"width": 1440, "height": 900})
            page.on("pageerror", lambda err: errors.append(f"pageerror: {err}"))
            page.on("console", lambda msg: errors.append(f"console.{msg.type}: {msg.text}") if msg.type == "error" else None)

            page.goto(f"http://127.0.0.1:{port}/index.html", wait_until="networkidle")
            page.wait_for_selector("#dome-canvas")

            # 1. Verify initial 537 AD state
            assert page.inner_text("#rise-output") == "7.60 m"
            assert page.inner_text("#apex-output") == "49.4 m"
            assert page.inner_text("#metric-thrust") == "959 t"
            assert page.inner_text("#metric-weight") == "1,761 t"
            assert page.inner_text("#metric-angle") == "28.6°"
            assert page.inner_text("#metric-margin") == "+0.89 m"
            assert page.get_attribute("#status-pill", "data-status") == "marginal"

            # 2. Trigger 558 AD tremor at 537 AD -> must collapse
            page.click("#tremor-btn")
            page.wait_for_function("() => window.RaisedCrownApp.getState().collapsed === true", timeout=4000)
            assert page.get_attribute("#status-pill", "data-status") == "collapse"
            assert "COLLAPSED" in page.inner_text("#status-label")

            # 3. Click 562 AD preset -> rebuilds and cuts thrust despite heavier shell
            page.click("#preset-562")
            assert page.inner_text("#rise-output") == "13.85 m"
            assert page.inner_text("#apex-output") == "55.6 m"
            assert page.inner_text("#metric-thrust") == "640 t"
            assert page.inner_text("#metric-weight") == "2,505 t"
            assert page.inner_text("#metric-angle") == "14.3°"
            assert page.inner_text("#metric-margin") == "+2.42 m"

            # 4. Toggle exterior buttresses -> safely inside middle-third core
            page.click("#buttress-toggle")
            assert page.inner_text("#buttress-state") == "ON"
            assert page.inner_text("#metric-margin") == "+4.19 m"
            assert page.get_attribute("#status-pill", "data-status") == "safe"

            # 5. Trigger 558 AD tremor at 562 AD + buttresses -> must survive
            page.click("#tremor-btn")
            page.wait_for_function(
                "() => !window.RaisedCrownApp.getState().tremorActive && window.RaisedCrownApp.getState().survivedTremor",
                timeout=6000,
            )
            st = page.evaluate("() => window.RaisedCrownApp.getState()")
            assert st["collapsed"] is False
            assert st["survivedTremor"] is True

            # 6. Verify canvas painted non-uniform pixels
            non_blank = page.evaluate("""() => {
                const c = document.getElementById('dome-canvas');
                const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                let diff = 0;
                for (let i = 0; i < d.length; i += 400) {
                    if (d[i] !== d[0] || d[i+1] !== d[1] || d[i+2] !== d[2]) diff++;
                }
                return diff;
            }""")
            assert non_blank > 100, f"Canvas looks blank: {non_blank}"

            browser.close()
    finally:
        server.shutdown()
        server.server_close()

    assert not errors, f"Console/page errors: {errors}"
    print("All Raised Crown checks passed.")


if __name__ == "__main__":
    main()
