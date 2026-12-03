def test_krishimitra_english_farm_and_crop_guidance(client):
    farm_res = client.post("/api/ai/chat", json={"message": "How do I add farm details?"})
    assert farm_res.status_code == 200
    data = farm_res.get_json()
    assert data["assistant_name"] == "KrishiMitra AI"
    assert data["language"] == "en"
    assert "GreenValley North Plot" in data["reply"]
    assert any(a["route"] == "/dashboard/farms" for a in data["actions"])

    crop_res = client.post("/api/ai/chat", json={"message": "Tell me about wheat moisture thresholds"})
    assert crop_res.status_code == 200
    assert "35%–60%" in crop_res.get_json()["reply"]


def test_krishimitra_hindi_and_punjabi_detection(client):
    hi_res = client.post("/api/ai/chat", json={"message": "नया खेत कैसे जोड़ें और मिट्टी की नमी बताओ?"})
    assert hi_res.status_code == 200
    hi_data = hi_res.get_json()
    assert hi_data["language"] == "hi"
    assert "मेरे खेत" in hi_data["reply"]
    assert hi_data["assistant_name"] == "KrishiMitra AI"

    pa_res = client.post("/api/ai/chat", json={"message": "ਮੇਰੇ ਖੇਤਾਂ ਵਿੱਚ ਕਣਕ ਦੀ ਨਮੀ ਕਿੰਨੀ ਹੈ?"})
    assert pa_res.status_code == 200
    pa_data = pa_res.get_json()
    assert pa_data["language"] == "pa"
    assert "ਕਣਕ" in pa_data["reply"]


def test_krishimitra_empty_message_returns_400(client):
    bad = client.post("/api/ai/chat", json={"message": "   "})
    assert bad.status_code == 400
