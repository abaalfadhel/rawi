import asyncio
import os, re, secrets, time, uuid, hmac, json, urllib.request
from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Request, Response, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from starlette.concurrency import run_in_threadpool

PASSWORD = os.environ["CONTROL_PASSWORD"]          # لازم تضيفه بمتغيرات Railway
ROOT = Path(__file__).parent
DATA = Path(os.getenv("DATA_DIR") or ROOT / "data"); DATA.mkdir(parents=True, exist_ok=True)
EXT, LIMIT = {".mp3", ".mp4", ".m4a", ".wav", ".ogg", ".webm"}, 200 * 1024 * 1024
app = FastAPI()
app.mount("/assets", StaticFiles(directory=ROOT / "frontend" / "assets"), name="assets")
peers, ids, state = {}, {}, {"studio": "stories", "latest": {}, "order": []}

def ok(key): return hmac.compare_digest((key or "").encode(), PASSWORD.encode())
SF = DATA / "session.txt"
session = {"token": SF.read_text() if SF.exists() else None}
def member(key): return ok(key) or bool(session["token"]) and hmac.compare_digest((key or "").encode(), session["token"].encode())
def live_member(key): return bool(session["token"]) and hmac.compare_digest((key or "").encode(), session["token"].encode())
def ticket(): return hmac.new(PASSWORD.encode(), f"media:{session['token']}".encode(), "sha256").hexdigest()
fails = {}
def client(c): return c.headers.get("x-forwarded-for", c.client.host if c.client else "").split(",")[-1].strip()
def allowed(ip, key, check):
    recent = [t for t in fails.get(ip, []) if time.time() - t < 300]
    good = len(recent) < 10 and check(key)
    fails[ip] = recent if good else (recent + [time.time()])[-10:]
    return good
def guard(r: Request, check=ok):
    if not allowed(client(r), r.headers.get("x-key"), check): raise HTTPException(401, "bad key")
def item(p): return {"id": p.name, "url": f"/media/{p.name}", "name": p.name.split("__", 1)[-1]}
def newpath(name):
    stem, ext = Path(name).stem, Path(name).suffix.lower()
    if ext not in EXT: raise HTTPException(400, "type")
    return DATA / f"{uuid.uuid4().hex}__{re.sub(r'[^0-9A-Za-z\u0600-\u06FF]+', '-', stem)[:40]}{ext}"

@app.get("/health")
def health(): return {"ok": True}

@app.get("/")
@app.get("/live")
@app.get("/control")
def page(): return FileResponse(ROOT / "frontend" / "index.html")

@app.post("/api/login")
def login(r: Request, res: Response):
    guard(r, member)
    res.set_cookie("media", ticket(), httponly=True, samesite="strict", secure=r.headers.get("x-forwarded-proto", r.url.scheme) == "https")
    return {}

@app.post("/api/session")
async def new_session(r: Request):
    guard(r)
    session["token"] = f"{secrets.token_hex(3)}-{secrets.token_hex(4)}"
    SF.write_text(session["token"])
    state["latest"] = {}
    state["order"] = []
    for ws, role in list(peers.items()):
        if role == "live":
            peers.pop(ws, None); ids.pop(ws, None); await ws.close(1008)
    await count()
    return session

@app.get("/media/{name}")
def media(name: str, r: Request):
    if not hmac.compare_digest(r.cookies.get("media", "").encode(), ticket().encode()): raise HTTPException(401)
    p = DATA / Path(name).name
    if "__" not in name or not p.is_file(): raise HTTPException(404)
    return FileResponse(p)

@app.get("/api/files")
def files(r: Request):
    guard(r); return [item(p) for p in sorted(DATA.glob("*__*"), key=lambda p: p.stat().st_mtime)]

@app.post("/api/upload")
async def upload(r: Request, name: str):
    guard(r); p = newpath(name); size = 0
    try:
        with p.open("wb") as f:
            async for chunk in r.stream():
                size += len(chunk)
                if size > LIMIT: raise HTTPException(413, "big")
                f.write(chunk)
    except BaseException:
        p.unlink(missing_ok=True); raise
    return item(p)

@app.delete("/api/files/{fid}")
def delete(fid: str, r: Request):
    guard(r); (DATA / Path(fid).name).unlink(missing_ok=True); return {}

def eleven(text):
    key, voice = os.getenv("ELEVENLABS_API_KEY"), os.getenv("ELEVENLABS_VOICE_ID")
    if not key or not voice: raise HTTPException(400, "ElevenLabs variables missing")
    req = urllib.request.Request(f"https://api.elevenlabs.io/v1/text-to-speech/{voice}",
        json.dumps({"text": text, "model_id": "eleven_multilingual_v2"}).encode(),
        {"xi-api-key": key, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=120) as res: return res.read()
    except OSError as e: raise HTTPException(502, str(e))

@app.post("/api/tts")
async def tts(r: Request):
    guard(r, member); text = (await r.json()).get("text", "").strip()[:5000]
    audio = await run_in_threadpool(eleven, text)
    p = newpath(text[:24] + ".mp3"); p.write_bytes(audio); return item(p)

async def send(role, msg):
    for ws, r in list(peers.items()):
        if r == role:
            try: await ws.send_json(msg)
            except Exception: peers.pop(ws, None)
async def count(): await send("control", {"type": "count", "n": list(peers.values()).count("live")})

@app.websocket("/ws")
async def socket(ws: WebSocket):
    await ws.accept()
    try:
        hello = await asyncio.wait_for(ws.receive_json(), 10)
        role, key, dev = hello["role"], str(hello["key"]), str(hello["id"])
    except Exception:
        return await ws.close(1008)
    check = live_member if role == "live" else ok
    if role not in ("live", "control") or not allowed(client(ws), key, check): return await ws.close(1008)
    # One current connection per role is intentional: a reconnect replaces the old
    # socket instead of creating duplicate audio/video playback.
    for old, r in list(peers.items()):
        if r == role:
            peers.pop(old, None); ids.pop(old, None)
            await old.close(4001)
    peers[ws] = role; ids[ws] = dev
    if role == "live":
        await ws.send_json({"type": "studio", "v": state["studio"], "seq": "snapshot"})
        for replay_type in state["order"]:
            m = state["latest"].get(replay_type)
            if m: await ws.send_json(m)
    await count()
    try:
        while True:
            msg = await ws.receive_json()
            if msg.get("type") == "ping": continue
            if role == "control":
                msg["seq"] = msg.get("seq") or secrets.token_hex(8)
                if msg.get("type") == "stop":
                    for replay_key in ("media", "youtube", "ttsText", "speak", "queue"):
                        state["latest"].pop(replay_key, None)
                        if replay_key in state["order"]: state["order"].remove(replay_key)
                stateful = {"studio", "cue", "donate", "queue",
                            "cam", "music", "auto", "media", "youtube", "speak", "ttsText", "mode"}
                if msg.get("type") in stateful:
                    state["latest"][msg["type"]] = msg
                    if msg["type"] in state["order"]: state["order"].remove(msg["type"])
                    state["order"].append(msg["type"])
                if msg.get("type") == "studio": state["studio"] = msg["v"]
            await send("live" if role == "control" else "control", msg)
    except WebSocketDisconnect: pass
    finally:
        peers.pop(ws, None); ids.pop(ws, None); await count()
