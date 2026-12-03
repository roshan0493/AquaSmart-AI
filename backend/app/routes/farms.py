from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify, request
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.sensor import SensorReading
from app.models.user import User
from app.services.geo_soil_service import (
    detect_soil_type_by_location,
    fetch_india_drought_monitor_cdi,
    fetch_location_live_soil_and_weather,
    fetch_nasa_power_soil_wetness,
    geocode_location,
    suggest_indian_locations,
)
from app.services.sensor_service import classify_soil_condition, get_crop_thresholds
from app.utils.errors import ApiError

farms_bp = Blueprint("farms", __name__)


def _resolve_user(payload: dict) -> User:
    user_id = payload.get("user_id")
    if user_id:
        user = db.session.get(User, int(user_id))
        if not user:
            raise ApiError(f"User {user_id} not found.", 404, "NOT_FOUND")
        return user
    user = User.query.order_by(User.id.asc()).first()
    if not user:
        farmer_name = str(payload.get("farmer_name") or "Primary Farmer").strip()
        farmer_email = str(payload.get("farmer_email") or "farmer@aquasmart.ai").strip()
        user = User(name=farmer_name, email=farmer_email)
        db.session.add(user)
        db.session.flush()
    return user


def _resolve_farm_geo_and_soil(location: str, payload: dict, is_testing: bool):
    lat = payload.get("latitude")
    lon = payload.get("longitude")
    state = ""
    tz_name = str(
        payload.get("timezone") or current_app.config.get("DEFAULT_TIMEZONE", "Asia/Kolkata")
    ).strip()
    geocode_source = None
    resolved_location = location

    if not is_testing and (lat is None or lon is None):
        geo = geocode_location(location)
        if geo:
            lat = geo["latitude"]
            lon = geo["longitude"]
            state = geo.get("state", "")
            tz_name = geo.get("timezone") or tz_name
            geocode_source = geo.get("geocode_source")
            resolved_location = geo.get("resolved_location") or location

    lat_f = float(lat) if lat is not None else 30.9010
    lon_f = float(lon) if lon is not None else 75.8573

    if is_testing:
        soil_info = {
            "soil_type": str(payload.get("soil_type") or "Alluvial Loam").strip(),
            "soil_source": "Test Configuration",
            "clay_pct": None,
            "sand_pct": None,
            "silt_pct": None,
            "soc_g_kg": None,
        }
        drought = None
    else:
        soil_info = detect_soil_type_by_location(lat_f, lon_f, state=state, location=resolved_location)
        drought = fetch_india_drought_monitor_cdi(lat_f, lon_f)

    return {
        "latitude": lat_f,
        "longitude": lon_f,
        "timezone_name": tz_name,
        "geocode_source": geocode_source,
        "soil_info": soil_info,
        "drought": drought,
    }


def _seed_live_location_readings(farm: Farm, is_testing: bool):
    min_m, opt_m, max_m, _ = get_crop_thresholds(farm)

    if not is_testing:
        live = fetch_location_live_soil_and_weather(farm.latitude, farm.longitude)
        if live and live.get("moisture_pct") is not None:
            series = live.get("hourly_series") or []
            if series:
                for pt in series[-24:]:
                    m_val = float(pt["moisture_pct"])
                    t_val = float(pt["temperature_c"])
                    try:
                        ts = datetime.fromisoformat(pt["time"]).replace(tzinfo=timezone.utc)
                    except Exception:
                        ts = datetime.now(timezone.utc)
                    db.session.add(
                        SensorReading(
                            farm_id=farm.id,
                            crop_name=farm.primary_crop_name,
                            moisture_percentage=m_val,
                            temperature=t_val,
                            humidity=live["humidity_pct"],
                            sensor_id=f"GEO-SOIL-{100 + farm.id}",
                            reading_source="open_meteo_soil_live",
                            condition=classify_soil_condition(m_val, min_m, max_m),
                            connection_status="online",
                            timestamp=ts,
                        )
                    )
                return

        nasa = fetch_nasa_power_soil_wetness(farm.latitude, farm.longitude)
        if nasa:
            m_val = float(nasa["root_zone_wetness_pct"])
            db.session.add(
                SensorReading(
                    farm_id=farm.id,
                    crop_name=farm.primary_crop_name,
                    moisture_percentage=m_val,
                    temperature=26.0,
                    humidity=55.0,
                    sensor_id=f"NASA-SAT-{100 + farm.id}",
                    reading_source="nasa_power_satellite",
                    condition=classify_soil_condition(m_val, min_m, max_m),
                    connection_status="online",
                )
            )
            return

    if current_app.config.get("DEMO_MODE", True):
        initial_m = round(opt_m - 4.0, 1)
        db.session.add(
            SensorReading(
                farm_id=farm.id,
                crop_name=farm.primary_crop_name,
                moisture_percentage=initial_m,
                temperature=25.5,
                humidity=60.0,
                sensor_id=f"AQ-SNS-{100 + farm.id}",
                reading_source="demo_simulated",
                condition=classify_soil_condition(initial_m, min_m, max_m),
                connection_status="online",
            )
        )


@farms_bp.route("/api/geo/suggest", methods=["GET"])
def geo_suggest():
    q = (request.args.get("q") or "").strip()
    return jsonify({"suggestions": suggest_indian_locations(q)})


@farms_bp.route("/api/geo/lookup", methods=["GET"])
def geo_lookup():
    location = (request.args.get("location") or "").strip()
    if not location:
        raise ApiError("location query parameter is required.", 400, "VALIDATION_ERROR")

    geo = geocode_location(location)
    if not geo:
        raise ApiError(f"Could not geocode location '{location}'.", 404, "NOT_FOUND")

    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(max_workers=4) as pool:
        f_soil = pool.submit(
            detect_soil_type_by_location,
            geo["latitude"],
            geo["longitude"],
            geo.get("state", ""),
            geo.get("resolved_location", location),
        )
        f_drought = pool.submit(
            fetch_india_drought_monitor_cdi, geo["latitude"], geo["longitude"]
        )
        f_live = pool.submit(
            fetch_location_live_soil_and_weather, geo["latitude"], geo["longitude"]
        )
        f_nasa = pool.submit(
            fetch_nasa_power_soil_wetness, geo["latitude"], geo["longitude"]
        )
        soil = f_soil.result()
        drought = f_drought.result()
        live_soil = f_live.result()
        nasa = f_nasa.result()

    return jsonify(
        {
            "location": geo,
            "soil": soil,
            "drought_monitor": drought,
            "live_soil": live_soil,
            "satellite_soil": nasa,
        }
    )


@farms_bp.route("/api/farms", methods=["GET"])
def list_farms():
    farms = Farm.query.order_by(Farm.id.desc()).all()
    out = []
    for f in farms:
        latest = (
            SensorReading.query.filter_by(farm_id=f.id)
            .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
            .first()
        )
        out.append(f.to_dict(latest_reading=latest.to_dict() if latest else None))
    return jsonify({"farms": out})


@farms_bp.route("/api/farms", methods=["POST"])
def create_farm():
    payload = request.get_json(silent=True) or {}
    farm_name = str(payload.get("farm_name") or payload.get("name") or "").strip()
    location = str(payload.get("location") or "").strip()
    raw_area = payload.get("area", payload.get("size_acres"))
    crop_name = str(payload.get("crop_name") or payload.get("primary_crop_name") or "").strip()

    # Soil type is NOT required from farmer — automatically fetched from location!
    if not farm_name or not location or raw_area in (None, "") or not crop_name:
        raise ApiError(
            "Missing required fields: farm_name/name, location, area/size_acres, crop_name.",
            400,
            "VALIDATION_ERROR",
        )

    try:
        area_val = float(raw_area)
    except (TypeError, ValueError) as exc:
        raise ApiError("Farm area must be a positive number.", 400, "VALIDATION_ERROR") from exc

    if area_val <= 0:
        raise ApiError("Farm area must be greater than 0.", 400, "VALIDATION_ERROR")

    user = _resolve_user(payload)
    is_testing = bool(current_app.config.get("TESTING"))
    geo_data = _resolve_farm_geo_and_soil(location, payload, is_testing)
    soil_info = geo_data["soil_info"]
    drought = geo_data["drought"]

    # Respect explicit soil_type ONLY if passed programmatically (e.g. legacy test), otherwise auto-detected
    resolved_soil_type = str(payload.get("soil_type") or "").strip() or soil_info["soil_type"]

    farm = Farm(
        user_id=user.id,
        farm_name=farm_name,
        location=location,
        area=area_val,
        area_unit=str(payload.get("area_unit", "acres")).strip(),
        soil_type=resolved_soil_type,
        soil_source=soil_info.get("soil_source"),
        clay_pct=soil_info.get("clay_pct"),
        sand_pct=soil_info.get("sand_pct"),
        silt_pct=soil_info.get("silt_pct"),
        soc_g_kg=soil_info.get("soc_g_kg"),
        drought_index=drought["cdi_value"] if drought else None,
        drought_status=drought["drought_category"] if drought else None,
        geocode_source=geo_data.get("geocode_source"),
        primary_crop_name=crop_name,
        description=str(payload.get("description", "")).strip(),
        latitude=geo_data["latitude"],
        longitude=geo_data["longitude"],
        timezone_name=geo_data["timezone_name"],
    )
    db.session.add(farm)
    db.session.flush()

    if payload.get("seed_initial_reading", True):
        _seed_live_location_readings(farm, is_testing)

    db.session.commit()
    latest = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )
    return jsonify({"farm": farm.to_dict(latest_reading=latest.to_dict() if latest else None)}), 201


@farms_bp.route("/api/farms/<int:farm_id>", methods=["GET"])
def get_farm(farm_id: int):
    farm = db.session.get(Farm, farm_id)
    if not farm:
        raise ApiError("Farm not found.", 404, "NOT_FOUND")
    latest = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )
    return jsonify({"farm": farm.to_dict(latest_reading=latest.to_dict() if latest else None)})


@farms_bp.route("/api/farms/<int:farm_id>", methods=["PUT"])
def update_farm(farm_id: int):
    farm = db.session.get(Farm, farm_id)
    if not farm:
        raise ApiError("Farm not found.", 404, "NOT_FOUND")
    payload = request.get_json(silent=True) or {}
    is_testing = bool(current_app.config.get("TESTING"))
    location_changed = False

    if "farm_name" in payload or "name" in payload:
        name_val = str(payload.get("farm_name") or payload.get("name") or "").strip()
        if not name_val:
            raise ApiError("Farm name cannot be empty.", 400, "VALIDATION_ERROR")
        farm.farm_name = name_val
    if "location" in payload:
        new_loc = str(payload["location"]).strip()
        if new_loc and new_loc != farm.location:
            location_changed = True
            farm.location = new_loc
    if "area" in payload or "size_acres" in payload:
        area_val = float(payload.get("area", payload.get("size_acres")))
        if area_val <= 0:
            raise ApiError("Farm area must be greater than 0.", 400, "VALIDATION_ERROR")
        farm.area = area_val
    if "area_unit" in payload:
        farm.area_unit = str(payload["area_unit"]).strip()
    if "crop_name" in payload or "primary_crop_name" in payload:
        farm.primary_crop_name = str(
            payload.get("crop_name") or payload.get("primary_crop_name")
        ).strip()
    if "description" in payload:
        farm.description = str(payload["description"]).strip()

    if location_changed:
        geo_data = _resolve_farm_geo_and_soil(farm.location, payload, is_testing)
        soil_info = geo_data["soil_info"]
        drought = geo_data["drought"]
        farm.latitude = geo_data["latitude"]
        farm.longitude = geo_data["longitude"]
        farm.timezone_name = geo_data["timezone_name"]
        farm.geocode_source = geo_data.get("geocode_source")
        farm.soil_type = soil_info["soil_type"]
        farm.soil_source = soil_info.get("soil_source")
        farm.clay_pct = soil_info.get("clay_pct")
        farm.sand_pct = soil_info.get("sand_pct")
        farm.silt_pct = soil_info.get("silt_pct")
        farm.soc_g_kg = soil_info.get("soc_g_kg")
        if drought:
            farm.drought_index = drought["cdi_value"]
            farm.drought_status = drought["drought_category"]
        _seed_live_location_readings(farm, is_testing)
    elif "soil_type" in payload and str(payload["soil_type"]).strip():
        farm.soil_type = str(payload["soil_type"]).strip()

    db.session.commit()
    latest = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )
    return jsonify({"farm": farm.to_dict(latest_reading=latest.to_dict() if latest else None)})


@farms_bp.route("/api/farms/<int:farm_id>/sync-telemetry", methods=["POST"])
def sync_farm_telemetry(farm_id: int):
    farm = db.session.get(Farm, farm_id)
    if not farm:
        raise ApiError("Farm not found.", 404, "NOT_FOUND")
    is_testing = bool(current_app.config.get("TESTING"))
    geo_data = _resolve_farm_geo_and_soil(farm.location, {}, is_testing)
    soil_info = geo_data["soil_info"]
    drought = geo_data["drought"]

    farm.latitude = geo_data["latitude"]
    farm.longitude = geo_data["longitude"]
    farm.timezone_name = geo_data["timezone_name"]
    farm.geocode_source = geo_data.get("geocode_source") or farm.geocode_source
    farm.soil_type = soil_info["soil_type"]
    farm.soil_source = soil_info.get("soil_source")
    farm.clay_pct = soil_info.get("clay_pct")
    farm.sand_pct = soil_info.get("sand_pct")
    farm.silt_pct = soil_info.get("silt_pct")
    farm.soc_g_kg = soil_info.get("soc_g_kg")
    if drought:
        farm.drought_index = drought["cdi_value"]
        farm.drought_status = drought["drought_category"]

    _seed_live_location_readings(farm, is_testing)
    db.session.commit()
    latest = (
        SensorReading.query.filter_by(farm_id=farm.id)
        .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .first()
    )
    return jsonify({"farm": farm.to_dict(latest_reading=latest.to_dict() if latest else None)})


@farms_bp.route("/api/farms/<int:farm_id>", methods=["DELETE"])
def delete_farm(farm_id: int):
    farm = db.session.get(Farm, farm_id)
    if not farm:
        raise ApiError("Farm not found.", 404, "NOT_FOUND")
    Crop.query.filter_by(farm_id=farm.id).update({"farm_id": None})
    db.session.delete(farm)
    db.session.commit()
    return jsonify({"deleted": True, "id": farm_id})
