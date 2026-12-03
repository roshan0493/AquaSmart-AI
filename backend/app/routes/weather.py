from flask import Blueprint, jsonify, request
from app.extensions import db
from app.models.farm import Farm
from app.services.weather_service import get_weather_for_farm

weather_bp = Blueprint("weather", __name__)


@weather_bp.route("/api/weather", methods=["GET"])
def get_weather():
    farm_id = request.args.get("farm_id", type=int)
    farm = (
        db.session.get(Farm, farm_id)
        if farm_id
        else Farm.query.order_by(Farm.id.asc()).first()
    )
    if farm:
        weather = get_weather_for_farm(
            farm.latitude,
            farm.longitude,
            farm.location,
            farm_id=farm.id,
            persist=False,
        )
    else:
        weather = get_weather_for_farm(30.9010, 75.8573, "Ludhiana, Punjab")
    return jsonify({"weather": weather})
