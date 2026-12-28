# control/live page logic against a mocked server (no FastAPI needed)
from playwright.sync_api import sync_playwright
html = open("frontend/index.html", "rb").read()
def serve(route):
    path = route.request.url.split("localhost")[1].split("?")[0]
    if path.startswith("/assets/"): return route.fulfill(path="frontend" + path)
    if path in ("/control", "/live"): return route.fulfill(body=html, content_type="text/html; charset=utf-8")
    if path.startswith("/api/"): return route.fulfill(json=[])
    route.abort()
with sync_playwright() as p:
    b = p.chromium.launch()
    for role in ("control", "live"):
        pg = b.new_page(); errs, seen = [], []
        def ws(sock):
            def got(m):
                seen.append(m)
                if "auth" in m: sock.close(code=1008)
            sock.on_message(got)
        pg.on("pageerror", lambda e: errs.append(str(e))); pg.on("dialog", lambda d: d.accept("k"))
        pg.route("http://localhost/**", serve); pg.route_web_socket("ws://localhost/ws", ws)
        url = f"http://localhost/{role}" + ("?session=test-token" if role=="live" else "")
        pg.goto(url, wait_until="domcontentloaded"); pg.wait_for_timeout(800)
        if role == "live": pg.get_by_text("تفعيل شاشة العرض والصوت").click()
        pg.wait_for_timeout(4500)
        auths = sum("auth" in m for m in seen)
        print(role, "auth messages:", auths, "errors:", errs)
        assert auths == 1 and not errs
    b.close()
