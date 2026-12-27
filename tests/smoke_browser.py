import subprocess, time, sys
from playwright.sync_api import sync_playwright
srv = subprocess.Popen([sys.executable, "-m", "http.server", "8765", "-d", "frontend"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    time.sleep(1)
    with sync_playwright() as p:
        b = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"]); pg = b.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.goto("http://localhost:8765/", timeout=20000, wait_until="domcontentloaded"); pg.wait_for_timeout(2000)
        pg.evaluate("document.getElementById('script').value='مرحبا بكم'; document.getElementById('recYT').click()")
        pg.wait_for_function("!document.getElementById('save').hidden", timeout=60000)
        print(pg.inner_text("#status"))
        with pg.expect_download() as d: pg.evaluate("document.getElementById('save').click()")
        d.value.save_as("/tmp/out." + d.value.suggested_filename.split('.')[-1]); print(d.value.suggested_filename)
        # pause, resume, stop; fast path without H.264 must fall back
        pg.evaluate("window.Mp4Muxer={}; VideoEncoder.isConfigSupported=async()=>({supported:false}); document.getElementById('save').hidden=true; document.getElementById('recTT').click()")
        pg.wait_for_timeout(700); print("fallback status:", pg.inner_text("#status"))
        for _ in range(2): pg.evaluate("document.getElementById('pause').click()"); pg.wait_for_timeout(500)
        pg.evaluate("document.getElementById('recStop').click()")
        pg.wait_for_function("!document.getElementById('save').hidden", timeout=30000); print("stop ok:", pg.inner_text("#status"))
        pg.evaluate("document.getElementById('autoBtn').click()"); print(pg.inner_text("#autoBtn"))
        print("errors:", errs); b.close()
finally: srv.terminate()
