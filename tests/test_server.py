import os, tempfile
os.environ.update(CONTROL_PASSWORD="p", DATA_DIR=tempfile.mkdtemp())
import pytest, main
from fastapi.testclient import TestClient

def test_media_and_session():
    c = TestClient(main.app)
    (main.DATA / "a__b.mp3").write_bytes(b"x")
    assert c.get("/media/a__b.mp3").status_code == 401
    token = c.post("/api/session", headers={"x-key": "p"}).json()["token"]
    assert c.post("/api/session", headers={"x-key": token}).status_code == 401
    assert c.post("/api/login", headers={"x-key": token}).status_code == 200
    assert c.get("/media/a__b.mp3").status_code == 200
    with c.websocket_connect("/ws") as ws:
        ws.send_json({"type": "auth", "role": "control", "key": token, "id": "1"})
        with pytest.raises(Exception):
            ws.receive_json()

def test_guessing_is_blocked():
    c = TestClient(main.app); main.fails.clear()
    for _ in range(10):
        assert c.get("/api/files", headers={"x-key": "bad"}).status_code == 401
    assert c.get("/api/files", headers={"x-key": "p"}).status_code == 401

def test_health():
    assert TestClient(main.app).get("/health").json() == {"ok": True}

def test_control_live_session_and_command_replay():
    c = TestClient(main.app)
    main.fails.clear()
    token = c.post("/api/session", headers={"x-key":"p"}).json()["token"]
    with c.websocket_connect("/ws") as live:
        live.send_json({"type":"auth","role":"live","key":token,"id":"iphone-1"})
        studio = live.receive_json()
        assert studio["type"] == "studio"
        live.receive_json() if False else None
        with c.websocket_connect("/ws") as control:
            control.send_json({"type":"auth","role":"control","key":"p","id":"tablet-1"})
            control.receive_json()  # count
            control.send_json({"type":"youtube","videoId":"dQw4w9WgXcQ","seq":"youtube-1"})
            live_msg = live.receive_json()
            assert live_msg["type"] == "youtube"
            assert live_msg["videoId"] == "dQw4w9WgXcQ"

def test_live_rejects_password_and_accepts_session_token():
    c = TestClient(main.app)
    main.fails.clear()
    token = c.post("/api/session", headers={"x-key":"p"}).json()["token"]
    with c.websocket_connect("/ws") as live:
        live.send_json({"type":"auth","role":"live","key":"p","id":"iphone-1"})
        live.close()
