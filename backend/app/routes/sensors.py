from flask import Blueprint, jsonify, request
from app.models.sensor import SensorReading
from app.services.sensor_service import ingest_sensor_reading, query_sensor_history

sensors_bp = Blueprint("sensors", __name__)


@sensors_bp.route("/api/soil/readings", methods=["GET"])
@sensors_bp.route("/api/sensor/history", methods=["GET"])
def get_sensor_readings():
    farm_id = request.args.get("farm_id", type=int)
    crop_id = request.args.get("crop_id", type=int)
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(200, max(1, request.args.get("limit", default=request.args.get("per_page", default=24, type=int), type=int)))

    result = query_sensor_history(
        farm_id=farm_id,
        crop_id=crop_id,
        start_date=start_date,
        end_date=end_date,
        page=page,
        per_page=per_page,
    )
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
