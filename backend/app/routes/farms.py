from flask import Blueprint, current_app, jsonify, request
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.sensor import SensorReading
from app.models.user import User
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
    soil_type = str(payload.get("soil_type") or "").strip()
    crop_name = str(payload.get("crop_name") or payload.get("primary_crop_name") or "").strip()

    if not farm_name or not location or raw_area in (None, "") or not soil_type or not crop_name:
        raise ApiError(
            "Missing required fields: farm_name/name, location, area/size_acres, soil_type, crop_name.",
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
    tz_name = str(
        payload.get("timezone") or current_app.config.get("DEFAULT_TIMEZONE", "Asia/Kolkata")
    ).strip()

    farm = Farm(
        user_id=user.id,
        farm_name=farm_name,
        location=location,
        area=area_val,
        area_unit=str(payload.get("area_unit", "acres")).strip(),
        soil_type=soil_type,
        primary_crop_name=crop_name,
        description=str(payload.get("description", "")).strip(),
        latitude=float(payload.get("latitude", 30.9010)),
        longitude=float(payload.get("longitude", 75.8573)),
        timezone_name=tz_name,
    )
    db.session.add(farm)
    db.session.flush()

    # In demo mode, attach a starting simulated sensor reading if requested/default
    if current_app.config.get("DEMO_MODE", True) and payload.get("seed_initial_reading", True):
        min_m, opt_m, max_m, _ = get_crop_thresholds(farm)
        initial_m = round(opt_m - 4.0, 1)
        db.session.add(
            SensorReading(
                farm_id=farm.id,
                crop_name=crop_name,
                moisture_percentage=initial_m,
                temperature=25.5,
                humidity=60.0,
                sensor_id=f"AQ-SNS-{100 + farm.id}",
                reading_source="demo_simulated",
                condition=classify_soil_condition(initial_m, min_m, max_m),
                connection_status="online",
            )
        )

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

    if "farm_name" in payload or "name" in payload:
        name_val = str(payload.get("farm_name") or payload.get("name") or "").strip()
        if not name_val:
            raise ApiError("Farm name cannot be empty.", 400, "VALIDATION_ERROR")
        farm.farm_name = name_val
    if "location" in payload:
        farm.location = str(payload["location"]).strip()
    if "area" in payload or "size_acres" in payload:
        area_val = float(payload.get("area", payload.get("size_acres")))
        if area_val <= 0:
            raise ApiError("Farm area must be greater than 0.", 400, "VALIDATION_ERROR")
        farm.area = area_val
    if "area_unit" in payload:
        farm.area_unit = str(payload["area_unit"]).strip()
    if "soil_type" in payload:
        farm.soil_type = str(payload["soil_type"]).strip()
    if "crop_name" in payload or "primary_crop_name" in payload:
        farm.primary_crop_name = str(
            payload.get("crop_name") or payload.get("primary_crop_name")
        ).strip()
    if "description" in payload:
        farm.description = str(payload["description"]).strip()
    if "latitude" in payload:
        farm.latitude = float(payload["latitude"])
    if "longitude" in payload:
        farm.longitude = float(payload["longitude"])

    db.session.commit()
    return jsonify({"farm": farm.to_dict()})


@farms_bp.route("/api/farms/<int:farm_id>", methods=["DELETE"])
def delete_farm(farm_id: int):
    farm = db.session.get(Farm, farm_id)
    if not farm:
        raise ApiError("Farm not found.", 404, "NOT_FOUND")
    # Safely dissociate crops before deleting farm + cascading farm telemetry/schedules
    Crop.query.filter_by(farm_id=farm.id).update({"farm_id": None})
    db.session.delete(farm)
    db.session.commit()
    return jsonify({"deleted": True, "id": farm_id})
