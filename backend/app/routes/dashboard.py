from flask import Blueprint, current_app, jsonify, request
from sqlalchemy import func
from app.extensions import db
from app.models.farm import Farm
from app.models.irrigation import IrrigationSchedule
from app.models.sensor import SensorReading
from app.services.analytics_service import compute_water_analytics
from app.services.recommendation_engine import generate_recommendation
from app.services.weather_service import get_weather_for_farm

dashboard_bp = Blueprint("dashboard", __name__)


def _build_dashboard_payload(farm_id: int | None):
    farms = Farm.query.order_by(Farm.id.asc()).all()
    if not farms:
        return {
            "data_source": "database",
            "farms": [],
            "kpis": {
                "total_farms": 0,
                "total_acres": 0,
                "avg_soil_moisture_pct": 0,
                "temperature_c": 0,
                "water_used_liters": 0,
                "water_saved_liters": 0,
                "water_efficiency_pct": 0,
                "next_irrigation": None,
            },
            "soilMoisture": 0,
            "temperature": 0,
            "waterSaved": 0,
            "soil_trends": [],
            "recent_activity": [],
            "upcoming_schedules": [],
            "weather_summary": None,
            "recommendation": None,
            "farm_performance": [],
        }

    target_farm = next((f for f in farms if f.id == farm_id), farms[0])

    latest_by_farm: dict[int, SensorReading] = {}
    for f in farms:
        row = (
            SensorReading.query.filter_by(farm_id=f.id)
            .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
            .first()
        )
        if row:
            latest_by_farm[f.id] = row

    scoped_readings = [
        r for fid, r in latest_by_farm.items() if not farm_id or fid == farm_id
    ]
    avg_moisture = (
        round(
            sum(r.moisture_percentage for r in scoped_readings) / len(scoped_readings),
            1,
        )
        if scoped_readings
        else 0.0
    )

    analytics = compute_water_analytics(farm_id=farm_id, period="30d")
    summary = analytics["summary"]
    water_used = summary["smart_liters"]
    water_saved = summary["saved_liters"]
    efficiency_pct = summary["efficiency_pct"]

    sched_q = IrrigationSchedule.query.filter_by(status="Upcoming")
    if farm_id:
        sched_q = sched_q.filter_by(farm_id=farm_id)
    upcoming_items = (
        sched_q.order_by(
            IrrigationSchedule.scheduled_date.asc(),
            IrrigationSchedule.scheduled_time.asc(),
        )
        .limit(5)
        .all()
    )

    recent_q = IrrigationSchedule.query
    if farm_id:
        recent_q = recent_q.filter_by(farm_id=farm_id)
    recent_items = (
        recent_q.order_by(
            IrrigationSchedule.scheduled_date.desc(),
            IrrigationSchedule.id.desc(),
        )
        .limit(6)
        .all()
    )

    trend_q = SensorReading.query
    if farm_id:
        trend_q = trend_q.filter_by(farm_id=farm_id)
    else:
        trend_q = trend_q.filter_by(farm_id=target_farm.id)
    trend_rows = (
        trend_q.order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
        .limit(24)
        .all()
    )
    trend_rows.reverse()
    soil_trends = [
        {
            "time": r.timestamp.strftime("%H:%M"),
            "recorded_at": r.timestamp.isoformat(),
            "moisture_pct": r.moisture_percentage,
            "temperature_c": r.temperature,
        }
        for r in trend_rows
    ]

    weather = get_weather_for_farm(
        target_farm.latitude,
        target_farm.longitude,
        target_farm.location,
        farm_id=target_farm.id,
    )
    recommendation = generate_recommendation(
        farm_id=target_farm.id,
        weather_override=weather,
        persist=False,
    )

    farm_performance = []
    for f in farms:
        r = latest_by_farm.get(f.id)
        f_analytics = compute_water_analytics(farm_id=f.id, period="30d")["summary"]
        farm_performance.append(
            {
                "id": f.id,
                "name": f.farm_name,
                "location": f.location,
                "crop_name": f.primary_crop_name,
                "size_acres": f.area,
                "moisture_pct": r.moisture_percentage if r else 0,
                "condition": r.condition if r else "normal",
                "water_saved_liters": f_analytics["saved_liters"],
                "efficiency_pct": f_analytics["efficiency_pct"],
            }
        )

    next_sched = upcoming_items[0] if upcoming_items else None
    temp_c = (
        weather["current"]["temperature_c"]
        if weather
        else (scoped_readings[0].temperature if scoped_readings else 0.0)
    )

    return {
        "data_source": "demo_seeded" if current_app.config.get("DEMO_MODE") else "backend_sqlite",
        "kpis": {
            "total_farms": len(farms),
            "total_acres": round(sum(f.area for f in farms), 1),
            "avg_soil_moisture_pct": avg_moisture,
            "temperature_c": temp_c,
            "water_used_liters": water_used,
            "water_saved_liters": water_saved,
            "water_efficiency_pct": efficiency_pct,
            "next_irrigation": (
                {
                    "datetime": f"{next_sched.scheduled_date} {next_sched.scheduled_time}",
                    "farm_name": next_sched.farm.farm_name if next_sched.farm else None,
                    "crop_name": next_sched.crop_name,
                    "duration_minutes": next_sched.duration_minutes,
                }
                if next_sched
                else None
            ),
        },
        # Direct camelCase aliases requested by API spec
        "soilMoisture": avg_moisture,
        "temperature": temp_c,
        "waterSaved": water_saved,
        "soil_trends": soil_trends,
        "recent_activity": [x.to_dict() for x in recent_items],
        "upcoming_schedules": [x.to_dict() for x in upcoming_items],
        "weather_summary": weather,
        "recommendation": recommendation,
        "farm_performance": farm_performance,
    }


@dashboard_bp.route("/api/dashboard/overview", methods=["GET"])
@dashboard_bp.route("/api/dashboard", methods=["GET"])
def get_dashboard():
    farm_id = request.args.get("farm_id", type=int)
    return jsonify(_build_dashboard_payload(farm_id))
