from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify, request
from app.extensions import db
from app.models.farm import Farm
from app.models.sensor import SensorReading
from app.services.geo_soil_service import (
    detect_soil_type_by_location,
    fetch_india_drought_monitor_cdi,
    fetch_location_live_soil_and_weather,
    fetch_nasa_power_soil_wetness,
    geocode_location,
)
from app.services.sensor_service import (
    classify_soil_condition,
    get_crop_thresholds,
    ingest_sensor_reading,
    query_sensor_history,
)
from app.utils.errors import ApiError

sensors_bp = Blueprint("sensors", __name__)


@sensors_bp.route("/api/soil/readings", methods=["GET"])
@sensors_bp.route("/api/sensor/history", methods=["GET"])
def get_sensor_readings():
    location_q = (request.args.get("location") or "").strip()
    farm_id = request.args.get("farm_id", type=int)
    crop_id = request.args.get("crop_id", type=int)
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    refresh = request.args.get("refresh", default="false").lower() == "true"
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(
        200,
        max(
            1,
            request.args.get(
                "limit", default=request.args.get("per_page", default=24, type=int), type=int
            ),
        ),
    )

    # Arbitrary Indian city/town/PIN code lookup without needing a stored farm
    if location_q:
        geo = geocode_location(location_q)
        if not geo:
            raise ApiError(f"Could not find location '{location_q}' in India.", 404, "NOT_FOUND")

        lat, lon = geo["latitude"], geo["longitude"]
        resolved_loc = geo.get("resolved_location") or location_q
        from concurrent.futures import ThreadPoolExecutor
        with ThreadPoolExecutor(max_workers=4) as pool:
            f_soil = pool.submit(
                detect_soil_type_by_location,
                lat,
                lon,
                geo.get("state", ""),
                resolved_loc,
            )
            f_live = pool.submit(fetch_location_live_soil_and_weather, lat, lon)
            f_idm = pool.submit(fetch_india_drought_monitor_cdi, lat, lon)
            f_nasa = pool.submit(fetch_nasa_power_soil_wetness, lat, lon)

            soil_info = f_soil.result()
            live = f_live.result()
            drought = f_idm.result()
            nasa = f_nasa.result()

        readings_list = []
        if live and live.get("hourly_series"):
            for idx, pt in enumerate(live["hourly_series"]):
                m_val = float(pt["moisture_pct"])
                readings_list.append(
                    {
                        "id": idx + 1,
                        "sensor_id": "GEO-LIVE-IN",
                        "farm_id": None,
                        "farm_name": resolved_loc,
                        "crop_name": "Regional Soil Profile",
                        "moisture_pct": m_val,
                        "moisture_percentage": m_val,
                        "temperature_c": float(pt["temperature_c"]),
                        "temperature": float(pt["temperature_c"]),
                        "humidity_pct": float(live["humidity_pct"]),
                        "humidity": float(live["humidity_pct"]),
                        "condition": classify_soil_condition(m_val, 35.0, 62.0),
                        "connection_status": "online",
                        "reading_source": "open_meteo_soil_live",
                        "recorded_at": pt["time"],
                        "timestamp": pt["time"],
                    }
                )
        elif nasa:
            m_val = float(nasa["root_zone_wetness_pct"])
            now_str = datetime.now(timezone.utc).isoformat()[:16]
            readings_list.append(
                {
                    "id": 1,
                    "sensor_id": "NASA-SAT-IN",
                    "farm_id": None,
                    "farm_name": resolved_loc,
                    "crop_name": "Regional Soil Profile",
                    "moisture_pct": m_val,
                    "moisture_percentage": m_val,
                    "temperature_c": 26.0,
                    "temperature": 26.0,
                    "humidity_pct": 55.0,
                    "humidity": 55.0,
                    "condition": classify_soil_condition(m_val, 35.0, 62.0),
                    "connection_status": "online",
                    "reading_source": "nasa_power_satellite",
                    "recorded_at": now_str,
                    "timestamp": now_str,
                }
            )

        return jsonify(
            {
                "total": len(readings_list),
                "page": 1,
                "per_page": len(readings_list) or 24,
                "latest": readings_list[-1] if readings_list else None,
                "readings": readings_list,
                "farm_context": {
                    "farm_id": None,
                    "farm_name": resolved_loc,
                    "location": resolved_loc,
                    "latitude": lat,
                    "longitude": lon,
                    "soil_type": soil_info["soil_type"],
                    "soil_source": soil_info.get("soil_source"),
                    "clay_pct": soil_info.get("clay_pct"),
                    "sand_pct": soil_info.get("sand_pct"),
                    "silt_pct": soil_info.get("silt_pct"),
                    "drought_monitor": drought,
                    "satellite_soil": nasa,
                },
            }
        )

    farm = db.session.get(Farm, farm_id) if farm_id else None
    is_testing = bool(current_app.config.get("TESTING"))

    if farm and not is_testing:
        latest_existing = (
            SensorReading.query.filter_by(farm_id=farm.id)
            .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
            .first()
        )
        should_sync = refresh or (latest_existing is None)
        if not should_sync and latest_existing is not None:
            ts = latest_existing.timestamp
            if ts.tzinfo is None:
                ts = ts.replace(tzinfo=timezone.utc)
            age_min = (datetime.now(timezone.utc) - ts).total_seconds() / 60.0
            if age_min > 90 or latest_existing.reading_source == "demo_simulated":
                should_sync = True

        if should_sync:
            live = fetch_location_live_soil_and_weather(farm.latitude, farm.longitude)
            if live and live.get("moisture_pct") is not None:
                min_m, _opt_m, max_m, _ = get_crop_thresholds(farm)
                m_val = float(live["moisture_pct"])
                db.session.add(
                    SensorReading(
                        farm_id=farm.id,
                        crop_name=farm.primary_crop_name,
                        moisture_percentage=m_val,
                        temperature=float(live["soil_temperature_c"]),
                        humidity=float(live["humidity_pct"]),
                        sensor_id=f"GEO-SOIL-{100 + farm.id}",
                        reading_source="open_meteo_soil_live",
                        condition=classify_soil_condition(m_val, min_m, max_m),
                        connection_status="online",
                        timestamp=datetime.now(timezone.utc),
                    )
                )
                db.session.commit()

    result = query_sensor_history(
        farm_id=farm_id,
        crop_id=crop_id,
        start_date=start_date,
        end_date=end_date,
        page=page,
        per_page=per_page,
    )

    if farm and not is_testing:
        result["farm_context"] = {
            "farm_id": farm.id,
            "farm_name": farm.farm_name,
            "location": farm.location,
            "latitude": farm.latitude,
            "longitude": farm.longitude,
            "soil_type": farm.soil_type,
            "soil_source": farm.soil_source,
            "clay_pct": farm.clay_pct,
            "sand_pct": farm.sand_pct,
            "silt_pct": farm.silt_pct,
            "drought_monitor": fetch_india_drought_monitor_cdi(farm.latitude, farm.longitude),
            "satellite_soil": fetch_nasa_power_soil_wetness(farm.latitude, farm.longitude),
        }

    return jsonify(result)


@sensors_bp.route("/api/sensor/latest", methods=["GET"])
def get_latest_reading():
    farm_id = request.args.get("farm_id", type=int)
    crop_id = request.args.get("crop_id", type=int)
    q = SensorReading.query
    if farm_id:
        q = q.filter(SensorReading.farm_id == farm_id)
    if crop_id:
        q = q.filter(SensorReading.crop_id == crop_id)
    latest = q.order_by(SensorReading.timestamp.desc(), SensorReading.id.desc()).first()
    return jsonify({"reading": latest.to_dict() if latest else None})


@sensors_bp.route("/api/soil/readings", methods=["POST"])
@sensors_bp.route("/api/sensor/readings", methods=["POST"])
def create_sensor_reading():
    payload = request.get_json(silent=True) or {}
    reading = ingest_sensor_reading(payload)
    return jsonify({"reading": reading.to_dict()}), 201
