from datetime import datetime, timezone
import random
from flask import current_app
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.sensor import SensorReading
from app.utils.datetime_utils import parse_iso_utc
from app.utils.errors import ApiError


def get_crop_thresholds(farm: Farm, crop: Crop | None = None) -> tuple[float, float, float, str]:
    if crop is not None:
        return (
            float(crop.minimum_moisture),
            float(crop.optimal_moisture),
            float(crop.maximum_moisture),
            crop.threshold_source,
        )
    defaults = current_app.config["CROP_DEFAULT_THRESHOLDS"].get(
        farm.primary_crop_name,
        {"min": 36.0, "opt": 50.0, "max": 64.0},
    )
    return (
        float(defaults["min"]),
        float(defaults["opt"]),
        float(defaults["max"]),
        "demo_configurable_default",
    )


def classify_soil_condition(
    moisture_percentage: float,
    min_moisture: float,
    max_moisture: float,
) -> str:
    if moisture_percentage < min_moisture - 8.0 or moisture_percentage > max_moisture + 12.0:
        return "critical"
    if moisture_percentage < min_moisture or moisture_percentage > max_moisture:
        return "warning"
    return "normal"


def ingest_sensor_reading(payload: dict) -> SensorReading:
    farm_id = payload.get("farm_id")
    if not farm_id:
        raise ApiError("farm_id is required.", 400, "VALIDATION_ERROR")

    farm = db.session.get(Farm, int(farm_id))
    if not farm:
        raise ApiError(f"Farm {farm_id} not found.", 404, "NOT_FOUND")

    crop_id = payload.get("crop_id")
    crop = db.session.get(Crop, int(crop_id)) if crop_id else None
    if crop_id and not crop:
        raise ApiError(f"Crop {crop_id} not found.", 404, "NOT_FOUND")
    if crop is None:
        crop = Crop.query.filter_by(farm_id=farm.id).order_by(Crop.id.asc()).first()

    min_m, _opt_m, max_m, _src = get_crop_thresholds(farm, crop)

    simulate = bool(payload.get("simulate"))
    if simulate and not current_app.config.get("DEMO_MODE", True):
        raise ApiError(
            "Simulated sensor readings are disabled when DEMO_MODE=false.",
            400,
            "DEMO_MODE_DISABLED",
        )

    prev = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )

    if simulate:
        base_m = prev.moisture_percentage if prev else 42.0
        moisture = round(max(16.0, min(88.0, base_m + random.uniform(-3.5, 3.2))), 1)
        temp = round(
            max(12.0, min(42.0, (prev.temperature if prev else 25.0) + random.uniform(-1.2, 1.2))),
            1,
        )
        humidity = round(
            max(25.0, min(95.0, (prev.humidity if prev else 60.0) + random.uniform(-2.5, 2.5))),
            1,
        )
        reading_source = "demo_simulated"
    else:
        raw_m = payload.get("moisture_percentage", payload.get("moisture_pct"))
        raw_t = payload.get("temperature", payload.get("temperature_c"))
        raw_h = payload.get("humidity", payload.get("humidity_pct"))

        if raw_m is None or raw_t is None or raw_h is None:
            raise ApiError(
                "moisture_percentage, temperature, and humidity are required.",
                400,
                "VALIDATION_ERROR",
            )
        try:
            moisture = float(raw_m)
            temp = float(raw_t)
            humidity = float(raw_h)
        except (TypeError, ValueError) as exc:
            raise ApiError("Sensor values must be numeric.", 400, "VALIDATION_ERROR") from exc

        if not (0.0 <= moisture <= 100.0):
            raise ApiError(
                "Invalid moisture percentage: must be between 0 and 100.",
                400,
                "VALIDATION_ERROR",
            )

        t_min = current_app.config["SENSOR_TEMP_MIN"]
        t_max = current_app.config["SENSOR_TEMP_MAX"]
        if not (t_min <= temp <= t_max):
            raise ApiError(
                f"Invalid temperature: must be between {t_min} and {t_max} °C.",
                400,
                "VALIDATION_ERROR",
            )

        h_min = current_app.config["SENSOR_HUMIDITY_MIN"]
        h_max = current_app.config["SENSOR_HUMIDITY_MAX"]
        if not (h_min <= humidity <= h_max):
            raise ApiError(
                f"Invalid humidity: must be between {h_min} and {h_max}%.",
                400,
                "VALIDATION_ERROR",
            )

        reading_source = str(payload.get("reading_source", "sensor")).strip() or "sensor"
        if reading_source not in ("sensor", "demo_simulated", "open_meteo_soil_live", "nasa_power_satellite"):
            raise ApiError(
                "reading_source must be 'sensor', 'demo_simulated', 'open_meteo_soil_live', or 'nasa_power_satellite'.",
                400,
                "VALIDATION_ERROR",
            )

    crop_name = str(payload.get("crop_name") or (crop.crop_name if crop else farm.primary_crop_name)).strip()
    sensor_id = str(payload.get("sensor_id") or (prev.sensor_id if prev else f"AQ-SNS-{100 + farm.id}")).strip()
    ts = parse_iso_utc(payload.get("timestamp"))
    condition = classify_soil_condition(moisture, min_m, max_m)

    reading = SensorReading(
        farm_id=farm.id,
        crop_id=crop.id if crop else None,
        crop_name=crop_name,
        moisture_percentage=moisture,
        temperature=temp,
        humidity=humidity,
        sensor_id=sensor_id,
        reading_source=reading_source,
        condition=condition,
        connection_status="online",
        timestamp=ts,
    )
    db.session.add(reading)
    db.session.commit()
    return reading


def query_sensor_history(
    farm_id: int | None = None,
    crop_id: int | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    page: int = 1,
    per_page: int = 50,
):
    query = SensorReading.query
    if farm_id:
        query = query.filter(SensorReading.farm_id == farm_id)
    if crop_id:
        query = query.filter(SensorReading.crop_id == crop_id)
    if start_date:
        start_dt = parse_iso_utc(f"{start_date}T00:00:00+00:00" if len(start_date) == 10 else start_date)
        query = query.filter(SensorReading.timestamp >= start_dt)
    if end_date:
        end_dt = parse_iso_utc(f"{end_date}T23:59:59+00:00" if len(end_date) == 10 else end_date)
        query = query.filter(SensorReading.timestamp <= end_dt)

    total = query.count()
    items = (
        query.order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .offset((page - 1) * per_page)
        .limit(per_page)
        .all()
    )
    latest = items[0] if items else None
    return {
        "total": total,
        "page": page,
        "per_page": per_page,
        "latest": latest.to_dict() if latest else None,
        "readings": [r.to_dict() for r in reversed(items)],
    }
