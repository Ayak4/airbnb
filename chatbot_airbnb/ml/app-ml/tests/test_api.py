from fastapi.testclient import TestClient

import chatbot.service as cs
import main


def _client(service, monkeypatch):
    monkeypatch.setattr(cs, "_service", service)
    return TestClient(main.app)


def test_chat_endpoint(service, monkeypatch):
    r = _client(service, monkeypatch).post("/chat", json={"sessionId": "a", "message": "phòng trọ dưới 2 triệu"})
    body = r.json()
    assert r.status_code == 200 and body["route"] == "listing_search" and body["listingIds"]


def test_chat_validation(service, monkeypatch):
    c = _client(service, monkeypatch)
    assert c.post("/chat", json={"sessionId": "", "message": "hi"}).status_code == 422


def test_index_requires_key_when_configured(service, monkeypatch):
    monkeypatch.setenv("INTERNAL_API_KEY", "secret")
    c = _client(service, monkeypatch)
    payload = {"listings": [{"id": "z1", "title": "Phòng mới", "description": "x", "price": 1000000,
                             "listingType": "rental_room", "province": "Thành phố Cần Thơ", "status": "approved"}]}
    assert c.post("/chat/index", json=payload).status_code == 401
    ok = c.post("/chat/index", json=payload, headers={"x-internal-key": "secret"})
    assert ok.status_code == 200 and ok.json() == {"indexed": 1, "removed": 0}
    assert c.delete("/chat/index/z1", headers={"x-internal-key": "secret"}).status_code == 200
