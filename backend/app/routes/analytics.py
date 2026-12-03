from flask import Blueprint, jsonify, request
from app.extensions import db
from app.models.user import User
from app.services.analytics_service import compute_water_analytics

analytics_bp = Blueprint("analytics", __name__)


@analytics_bp.route("/api/analytics/water", methods=["GET"])
@analytics_bp.route("/api/analytics", methods=["GET"])
def get_analytics():
    farm_id = request.args.get("farm_id", type=int)
    crop_id = request.args.get("crop_id", type=int)
    start_date = request.args.get("start_date")
    end_date = request.args.get("end_date")
    period = request.args.get("period") or request.args.get("range", "30d")
    page = max(1, request.args.get("page", default=1, type=int))
    per_page = min(100, max(1, request.args.get("per_page", default=20, type=int)))

    data = compute_water_analytics(
        farm_id=farm_id,
        crop_id=crop_id,
        start_date=start_date,
        end_date=end_date,
        period=period,
        page=page,
        per_page=per_page,
    )
    return jsonify(data)


@analytics_bp.route("/api/settings", methods=["GET"])
def get_settings():
    user = User.query.order_by(User.id.asc()).first()
    if not user:
        return jsonify(
            {
                "settings": {
                    "user_name": "Primary Farmer",
                    "user_email": "farmer@aquasmart.ai",
                    "user_role": "Agronomist",
                    "organization": "AquaSmart Farms",
                    "rain_alerts": 1,
                    "low_moisture_alerts": 1,
                    "schedule_reminders": 1,
                    "units": "metric",
                    "language": "en",
                }
            }
        )
    return jsonify({"settings": user.to_settings_dict()})


@analytics_bp.route("/api/settings", methods=["PUT"])
def update_settings():
    payload = request.get_json(silent=True) or {}
    user = User.query.order_by(User.id.asc()).first()
    if not user:
        user = User(
            name=str(payload.get("user_name", "Primary Farmer")).strip(),
            email=str(payload.get("user_email", "farmer@aquasmart.ai")).strip(),
        )
        db.session.add(user)

    if "user_name" in payload:
        user.name = str(payload["user_name"]).strip()
    if "user_email" in payload:
        user.email = str(payload["user_email"]).strip()
    if "user_role" in payload:
        user.role = str(payload["user_role"]).strip()
    if "organization" in payload:
        user.organization = str(payload["organization"]).strip()
    if "rain_alerts" in payload:
        user.rain_alerts = bool(payload["rain_alerts"])
    if "low_moisture_alerts" in payload:
        user.low_moisture_alerts = bool(payload["low_moisture_alerts"])
    if "schedule_reminders" in payload:
        user.schedule_reminders = bool(payload["schedule_reminders"])
    if "units" in payload and payload["units"] in ("metric", "imperial"):
        user.units = payload["units"]
    if "language" in payload and payload["language"] in ("en", "hi", "pa"):
        user.language = payload["language"]

    db.session.commit()
    return jsonify({"settings": user.to_settings_dict()})
