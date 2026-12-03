from app.models.irrigation import IrrigationHistory


def test_health_and_dashboard(client):
    h = client.get("/api/health")
    assert h.status_code == 200
    assert h.get_json()["database_connected"] is True
    assert h.get_json()["ml_model_active"] is False

    d = client.get("/api/dashboard")
    assert d.status_code == 200
    payload = d.get_json()
    assert payload["kpis"]["total_farms"] == 4
    assert "soilMoisture" in payload
    assert "temperature" in payload
    assert "waterSaved" in payload


def test_empty_database_without_demo_mode(empty_client):
    d = empty_client.get("/api/dashboard/overview")
    assert d.status_code == 200
    assert d.get_json()["kpis"]["total_farms"] == 0

    f = empty_client.get("/api/farms")
    assert f.status_code == 200
    assert f.get_json()["farms"] == []


def test_farm_crud_and_validation(client):
    bad = client.post("/api/farms", json={"name": "Incomplete"})
    assert bad.status_code == 400

    not_found = client.get("/api/farms/9999")
    assert not_found.status_code == 404

    created = client.post(
        "/api/farms",
        json={
            "name": "Malwa Plot B",
            "location": "Moga, Punjab",
            "size_acres": 11.5,
            "crop_name": "Wheat",
        },
    )
    assert created.status_code == 201
    assert created.get_json()["farm"]["soil_type"]
    fid = created.get_json()["farm"]["id"]

    upd = client.put(f"/api/farms/{fid}", json={"size_acres": 14.0})
    assert upd.status_code == 200
    assert upd.get_json()["farm"]["area"] == 14.0

    dele = client.delete(f"/api/farms/{fid}")
    assert dele.status_code == 200


def test_crop_thresholds_and_validation(client):
    bad = client.post(
        "/api/crops",
        json={"name": "Millet", "crop_type": "Cereal", "growth_stage": "Seedling", "minimum_moisture": 80, "maximum_moisture": 40},
    )
    assert bad.status_code == 400

    res = client.post(
        "/api/crops",
        json={
            "name": "Mustard",
            "crop_type": "Oilseed",
            "growth_stage": "Pod Fill",
            "minimum_moisture": 30,
            "optimal_moisture": 45,
            "maximum_moisture": 58,
        },
    )
    assert res.status_code == 201
    cid = res.get_json()["crop"]["id"]
    assert res.get_json()["crop"]["threshold_source"] == "user_configured"

    upd = client.put(f"/api/crops/{cid}", json={"minimum_moisture": 32, "optimal_moisture": 46, "maximum_moisture": 60})
    assert upd.status_code == 200
    assert upd.get_json()["crop"]["minimum_moisture"] == 32

    assert client.delete(f"/api/crops/{cid}").status_code == 200


def test_sensor_readings_validation_history_and_filtering(client):
    bad = client.post(
        "/api/sensor/readings",
        json={"farm_id": 1, "moisture_percentage": 120, "temperature": 25, "humidity": 50},
    )
    assert bad.status_code == 400

    good = client.post(
        "/api/sensor/readings",
        json={"farm_id": 1, "moisture_percentage": 41.2, "temperature": 24.5, "humidity": 58.0, "sensor_id": "AQ-LIVE-1"},
    )
    assert good.status_code == 201

    latest = client.get("/api/sensor/latest?farm_id=1")
    assert latest.status_code == 200
    assert latest.get_json()["reading"]["sensor_id"] == "AQ-LIVE-1"

    hist = client.get("/api/sensor/history?farm_id=1&start_date=2020-01-01&page=1&per_page=10")
    assert hist.status_code == 200
    assert len(hist.get_json()["readings"]) <= 10


def test_schedule_crud_duplicate_cancel_and_explicit_execution(client):
    # Create
    res = client.post(
        "/api/irrigation/schedules",
        json={
            "farm_id": 1,
            "crop_name": "Wheat",
            "scheduled_date": "2026-12-20",
            "scheduled_time": "05:30",
            "duration_minutes": 45,
        },
    )
    assert res.status_code == 201
    sid = res.get_json()["schedule"]["id"]

    # Duplicate conflict
    dup = client.post(
        "/api/irrigation/schedules",
        json={
            "farm_id": 1,
            "crop_name": "Wheat",
            "scheduled_date": "2026-12-20",
            "scheduled_time": "06:00",
            "duration_minutes": 30,
        },
    )
    assert dup.status_code == 409

    # Explicit execution logs IrrigationHistory
    before_hist = IrrigationHistory.query.count()
    exe = client.post(f"/api/irrigation/schedules/{sid}/execute", json={"simulated": True})
    assert exe.status_code == 200
    assert exe.get_json()["schedule"]["status"] == "Completed"
    assert IrrigationHistory.query.count() == before_hist + 1

    # Cancel another schedule
    res2 = client.post(
        "/api/irrigation/schedules",
        json={
            "farm_id": 2,
            "crop_name": "Rice",
            "scheduled_date": "2026-12-22",
            "scheduled_time": "06:00",
            "duration_minutes": 50,
        },
    )
    sid2 = res2.get_json()["schedule"]["id"]
    cancel = client.post(f"/api/irrigation/schedules/{sid2}/cancel")
    assert cancel.status_code == 200
    assert cancel.get_json()["schedule"]["status"] == "Cancelled"


def test_weather_and_analytics_formulas(client):
    w = client.get("/api/weather?farm_id=1")
    assert w.status_code == 200
    w_data = w.get_json()["weather"]
    assert w_data["data_source"] == "demo"
    assert w_data["is_simulated"] is True

    a = client.get("/api/analytics?period=30d&page=1&per_page=5")
    assert a.status_code == 200
    summary = a.get_json()["summary"]
    assert summary["baseline_factor"] == 1.25
    assert summary["is_estimate"] is True
    assert abs(summary["traditional_liters"] - round(summary["smart_liters"] * 1.25, 1)) <= 0.2
    assert len(a.get_json()["history"]) <= 5

    rec = client.post("/api/irrigation/recommend", json={"farm_id": 1})
    assert rec.status_code == 200
    assert rec.get_json()["recommendation"]["decision_method"] == "Rule-Based Recommendation Engine"
