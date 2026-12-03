from datetime import datetime, timedelta, timezone
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationSchedule, RecommendationRecord
from app.models.sensor import SensorReading
from app.models.user import User
from app.services.recommendation_engine import generate_recommendation
from app.utils.datetime_utils import local_schedule_to_utc


def _make_farm_with_crop(soil_type="Alluvial Loam", crop_name="Wheat", min_m=35.0, opt_m=48.0, max_m=60.0):
    user = User(name="Test Farmer", email=f"f_{datetime.now(timezone.utc).timestamp()}@example.com")
    db.session.add(user)
    db.session.flush()
    farm = Farm(
        user_id=user.id,
        farm_name="Test Farm",
        location="Ludhiana, Punjab",
        area=10.0,
        soil_type=soil_type,
        primary_crop_name=crop_name,
    )
    db.session.add(farm)
    db.session.flush()
    crop = Crop(
        farm_id=farm.id,
        crop_name=crop_name,
        crop_type="Cereal",
        growth_stage="Vegetative",
        minimum_moisture=min_m,
        optimal_moisture=opt_m,
        maximum_moisture=max_m,
        threshold_source="user_configured",
    )
    db.session.add(crop)
    db.session.commit()
    return farm, crop


def _add_reading(farm, crop, moisture, hours_ago=0):
    ts = datetime.now(timezone.utc) - timedelta(hours=hours_ago)
    r = SensorReading(
        farm_id=farm.id,
        crop_id=crop.id,
        crop_name=crop.crop_name,
        moisture_percentage=moisture,
        temperature=26.0,
        humidity=58.0,
        sensor_id="SNS-1",
        reading_source="sensor",
        timestamp=ts,
    )
    db.session.add(r)
    db.session.commit()
    return r


def _weather(rain_prob=10, rain_mm=0.0, temp=26.0):
    return {
        "source_type": "simulated",
        "weather_confidence": "simulated",
        "current": {
            "temperature_c": temp,
            "rain_probability_pct": rain_prob,
            "rainfall_amount_mm": rain_mm,
        },
        "forecast": [
            {"rain_probability_pct": rain_prob, "precipitation_mm": rain_mm},
            {"rain_probability_pct": rain_prob, "precipitation_mm": rain_mm},
        ],
    }


def test_low_soil_moisture_requires_irrigation(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=28.0)
        rec = generate_recommendation(farm.id, weather_override=_weather(rain_prob=10))
        assert rec["status_code"] == "IRRIGATION_REQUIRED"
        assert rec["suggested_duration_min"] > 0
        assert rec["engine_type"] == "rule_based"
        assert rec["has_ml_confidence"] is False
        assert RecommendationRecord.query.count() == 1


def test_optimal_moisture_not_required(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=48.0)
        rec = generate_recommendation(farm.id, weather_override=_weather(rain_prob=10))
        assert rec["status_code"] == "IRRIGATION_NOT_REQUIRED"
        assert rec["suggested_duration_min"] == 0


def test_high_rain_delays_irrigation(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=32.0)
        rec = generate_recommendation(farm.id, weather_override=_weather(rain_prob=80, rain_mm=12.0))
        assert rec["status_code"] == "DELAY_IRRIGATION"


def test_missing_weather_data_still_evaluates(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=29.0)
        rec = generate_recommendation(farm.id, weather_override={})
        assert rec["status_code"] == "IRRIGATION_REQUIRED"


def test_stale_sensor_reading_requests_monitor_again(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=30.0, hours_ago=10)
        rec = generate_recommendation(farm.id, weather_override=_weather())
        assert rec["status_code"] == "MONITOR_AGAIN"


def test_existing_upcoming_schedule_avoids_duplicate(app):
    with app.app_context():
        farm, crop = _make_farm_with_crop()
        _add_reading(farm, crop, moisture=31.0)
        db.session.add(
            IrrigationSchedule(
                farm_id=farm.id,
                crop_id=crop.id,
                crop_name=crop.crop_name,
                scheduled_date="2026-12-10",
                scheduled_time="05:30",
                scheduled_at_utc=local_schedule_to_utc("2026-12-10", "05:30"),
                duration_minutes=40,
                water_quantity=6000,
                status="Upcoming",
            )
        )
        db.session.commit()
        rec = generate_recommendation(farm.id, weather_override=_weather())
        assert rec["status_code"] == "IRRIGATION_NOT_REQUIRED"
        assert "Upcoming irrigation schedule already exists" in rec["explanation"]


def test_soil_types_and_crop_thresholds_affect_recommendation(app):
    with app.app_context():
        clay_farm, clay_crop = _make_farm_with_crop(soil_type="Clay Loam", crop_name="Rice", min_m=55.0, opt_m=70.0, max_m=85.0)
        sandy_farm, sandy_crop = _make_farm_with_crop(soil_type="Red Sandy Loam", crop_name="Wheat", min_m=35.0, opt_m=48.0, max_m=60.0)
        _add_reading(clay_farm, clay_crop, moisture=45.0)  # Below Rice min (55), would be OK for Wheat
        _add_reading(sandy_farm, sandy_crop, moisture=28.0)

        rec_clay = generate_recommendation(clay_farm.id, weather_override=_weather())
        rec_sandy = generate_recommendation(sandy_farm.id, weather_override=_weather())

        assert rec_clay["status_code"] == "IRRIGATION_REQUIRED"
        assert rec_sandy["status_code"] == "IRRIGATION_REQUIRED"
        assert rec_sandy["suggested_duration_min"] >= rec_clay["suggested_duration_min"]
