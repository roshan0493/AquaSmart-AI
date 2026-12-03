from datetime import datetime, timedelta, timezone
import json
from flask import current_app
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationSchedule, RecommendationRecord
from app.models.sensor import SensorReading
from app.services.sensor_service import get_crop_thresholds
from app.services.weather_service import get_weather_for_farm
from app.utils.errors import ApiError


STATUS_CODE_TO_FRONTEND = {
    "IRRIGATION_REQUIRED": "Irrigation Required",
    "IRRIGATION_NOT_REQUIRED": "Irrigation Not Required",
    "DELAY_IRRIGATION": "Irrigation Delayed",
    "MONITOR_AGAIN": "Monitor Again",
}


def generate_recommendation(
    farm_id: int | None = None,
    crop_id: int | None = None,
    weather_override: dict | None = None,
    persist: bool = True,
) -> dict:
    farm = (
        db.session.get(Farm, int(farm_id))
        if farm_id
        else Farm.query.order_by(Farm.id.asc()).first()
    )
    if not farm:
        raise ApiError("No farms found to evaluate irrigation recommendation.", 404, "NOT_FOUND")

    crop = db.session.get(Crop, int(crop_id)) if crop_id else None
    if crop is None:
        crop = (
            Crop.query.filter(
                (Crop.farm_id == farm.id) | (Crop.crop_name == farm.primary_crop_name)
            )
            .order_by(Crop.farm_id.desc(), Crop.id.asc())
            .first()
        )

    crop_name = crop.crop_name if crop else farm.primary_crop_name
    min_m, opt_m, max_m, threshold_source = get_crop_thresholds(farm, crop)

    latest_reading = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )

    weather = weather_override or get_weather_for_farm(
        farm.latitude, farm.longitude, farm.location, farm_id=farm.id
    )
    current_w = weather.get("current", {}) if weather else {}
    forecast = weather.get("forecast", []) if weather else []
    weather_available = bool(weather and current_w)

    temp_c = float(current_w.get("temperature_c", latest_reading.temperature if latest_reading else 25.0))
    rain_prob = int(current_w.get("rain_probability_pct", 0))
    tomorrow_rain = int(forecast[1]["rain_probability_pct"]) if len(forecast) > 1 else rain_prob
    effective_rain_prob = max(rain_prob, tomorrow_rain)

    rain_mm_today = float(current_w.get("rainfall_amount_mm", 0.0))
    rain_mm_tomorrow = float(forecast[1]["precipitation_mm"]) if len(forecast) > 1 else 0.0
    expected_rain_mm = round(max(rain_mm_today, rain_mm_tomorrow), 1)
    weather_confidence = weather.get("weather_confidence", "simulated") if weather else "unavailable"
    weather_source_type = weather.get("source_type", "simulated") if weather else "unavailable"

    upcoming_existing = (
        IrrigationSchedule.query.filter_by(farm_id=farm.id, status="Upcoming")
        .order_by(IrrigationSchedule.scheduled_date.asc(), IrrigationSchedule.scheduled_time.asc())
        .first()
    )

    now_utc = datetime.now(timezone.utc)
    stale_minutes = current_app.config.get("SENSOR_STALE_MINUTES", 180)
    is_missing_or_stale = False
    reading_age_minutes = None

    if latest_reading is None:
        is_missing_or_stale = True
    else:
        ts = latest_reading.timestamp
        if ts.tzinfo is None:
            ts = ts.replace(tzinfo=timezone.utc)
        reading_age_minutes = (now_utc - ts).total_seconds() / 60.0
        if reading_age_minutes > stale_minutes:
            is_missing_or_stale = True

    soil_rule = current_app.config["SOIL_TYPE_RULES"].get(
        farm.soil_type, {"duration_factor": 1.0, "preferred_hour": "05:30"}
    )
    preferred_hour, preferred_min = [int(x) for x in soil_rule["preferred_hour"].split(":")]
    next_morning = (now_utc + timedelta(days=1)).replace(
        hour=preferred_hour, minute=preferred_min, second=0, microsecond=0
    )

    moisture = float(latest_reading.moisture_percentage) if latest_reading else None

    rules_evaluated = [
        {
            "rule": "Sensor Freshness Check",
            "measured": (
                "No sensor reading"
                if latest_reading is None
                else f"{int(round(reading_age_minutes))} min ago ({moisture:.1f}% VWC)"
            ),
            "threshold": f"Max staleness {stale_minutes} min",
            "triggered": is_missing_or_stale,
        },
        {
            "rule": "Crop Moisture Threshold Check",
            "measured": f"{moisture:.1f}% VWC" if moisture is not None else "Unknown",
            "threshold": f"Min {min_m:.0f}% · Opt {opt_m:.0f}% · Max {max_m:.0f}% ({crop_name})",
            "triggered": moisture is not None and moisture < min_m,
        },
        {
            "rule": "Rainfall & Confidence Override",
            "measured": f"{effective_rain_prob}% rain (~{expected_rain_mm} mm, {weather_confidence})",
            "threshold": "Delay if ≥ 60% & ≥ 4.0 mm (unless moisture < min - 8%)",
            "triggered": (
                weather_available
                and effective_rain_prob >= 60
                and expected_rain_mm >= 4.0
                and (moisture is None or moisture >= min_m - 8.0)
            ),
        },
        {
            "rule": "Soil & Heat Adjustment",
            "measured": f"{farm.soil_type} (×{soil_rule['duration_factor']}) · {temp_c:.1f}°C",
            "threshold": "+20% duration if ≥ 31°C",
            "triggered": temp_c >= 31.0 or soil_rule["duration_factor"] != 1.0,
        },
    ]

    duration_min = 0
    water_liters = 0.0
    suggested_dt = next_morning

    if is_missing_or_stale:
        status_code = "MONITOR_AGAIN"
        explanation = (
            f"Latest sensor reading for {farm.farm_name} is "
            f"{'missing' if latest_reading is None else f'{int(round(reading_age_minutes))} minutes old (exceeds {stale_minutes}m limit)'}. "
            "Collect a fresh soil moisture reading before scheduling irrigation."
        )
    elif moisture < min_m:
        critically_dry = moisture < (min_m - 8.0)
        meaningful_rain = weather_available and effective_rain_prob >= 60 and expected_rain_mm >= 4.0
        if meaningful_rain and not critically_dry:
            status_code = "DELAY_IRRIGATION"
            suggested_dt = next_morning + timedelta(days=1)
            explanation = (
                f"Soil moisture ({moisture:.1f}%) is below {crop_name} minimum ({min_m:.0f}%), "
                f"but forecast indicates {effective_rain_prob}% rain probability (~{expected_rain_mm} mm, source: {weather_confidence}). "
                "Rule-Based Engine recommends delaying irrigation and re-checking after expected rainfall."
            )
        elif upcoming_existing is not None:
            status_code = "IRRIGATION_NOT_REQUIRED"
            suggested_dt_str = f"{upcoming_existing.scheduled_date} {upcoming_existing.scheduled_time}"
            explanation = (
                f"Soil moisture ({moisture:.1f}%) is below {min_m:.0f}%, and an Upcoming irrigation schedule "
                f"already exists for {suggested_dt_str} ({upcoming_existing.duration_minutes} min). "
                "Avoiding duplicate irrigation scheduling."
            )
            suggested_dt = None
        else:
            status_code = "IRRIGATION_REQUIRED"
            deficit = max(4.0, opt_m - moisture)
            base_minutes = deficit * 3.8 * float(soil_rule["duration_factor"])
            if temp_c >= 31.0:
                base_minutes *= 1.2
            duration_min = int(max(20, min(95, round(base_minutes))))
            water_liters = float(round(farm.area * duration_min * 145))
            if critically_dry:
                suggested_dt = (now_utc + timedelta(hours=2)).replace(minute=0, second=0, microsecond=0)
            explanation = (
                f"Root-zone moisture ({moisture:.1f}%) is {(min_m - moisture):.1f}% below the configured "
                f"{crop_name} minimum threshold ({min_m:.0f}%, source: {threshold_source}). "
                f"For {farm.soil_type} soil at {temp_c:.1f}°C and {effective_rain_prob}% rain probability, "
                f"irrigate for {duration_min} minutes (~{int(water_liters):,} L across {farm.area} {farm.area_unit})."
            )
    else:
        status_code = "IRRIGATION_NOT_REQUIRED"
        suggested_dt = next_morning + timedelta(days=1)
        explanation = (
            f"Soil moisture ({moisture:.1f}%) is within/above the configured {crop_name} optimal band "
            f"({min_m:.0f}%–{max_m:.0f}%, target {opt_m:.0f}%). No irrigation cycle needed right now."
        )

    suggested_time_str = (
        f"{upcoming_existing.scheduled_date} {upcoming_existing.scheduled_time}"
        if suggested_dt is None and upcoming_existing is not None
        else suggested_dt.strftime("%Y-%m-%d %H:%M")
    )

    data_source = (
        "demo_simulated"
        if (latest_reading and latest_reading.reading_source != "sensor") or weather_source_type == "simulated"
        else "live_sensor"
    )

    record = RecommendationRecord(
        farm_id=farm.id,
        crop_id=crop.id if crop else None,
        crop_name=crop_name,
        status_code=status_code,
        frontend_status=STATUS_CODE_TO_FRONTEND[status_code],
        explanation=explanation,
        soil_moisture=round(moisture, 1) if moisture is not None else None,
        rain_probability=effective_rain_prob,
        expected_rainfall_mm=expected_rain_mm,
        suggested_time=suggested_time_str,
        suggested_duration_min=duration_min,
        estimated_water_liters=water_liters,
        decision_method="Rule-Based Recommendation Engine",
        data_source=data_source,
        rules_json=json.dumps(rules_evaluated),
    )

    if persist:
        db.session.add(record)
        db.session.commit()

    return record.to_dict(
        optimal_range=[min_m, max_m],
        weather_source_type=weather_source_type,
    )
