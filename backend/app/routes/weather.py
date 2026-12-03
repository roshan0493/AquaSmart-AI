from flask import Blueprint, jsonify, request
from app.extensions import db
from app.models.farm import Farm
from app.services.geo_soil_service import geocode_location
from app.services.weather_service import get_weather_for_farm
from app.utils.errors import ApiError

weather_bp = Blueprint("weather", __name__)


@weather_bp.route("/api/weather", methods=["GET"])
def get_weather():
    location_q = (request.args.get("location") or "").strip()
    farm_id = request.args.get("farm_id", type=int)

    if location_q:
        geo = geocode_location(location_q)
        if not geo:
            raise ApiError(f"Could not find location '{location_q}' in India.", 404, "NOT_FOUND")
        weather = get_weather_for_farm(
            geo["latitude"],
            geo["longitude"],
            geo.get("resolved_location") or location_q,
            farm_id=None,
            persist=False,
        )
        weather["resolved_geo"] = geo
        return jsonify({"weather": weather})

    farm = (
        db.session.get(Farm, farm_id)
        if farm_id
        else Farm.query.order_by(Farm.id.desc()).first()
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
