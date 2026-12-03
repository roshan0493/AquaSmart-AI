from datetime import datetime, timedelta, timezone
import json
import random
from flask import current_app
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationHistory, IrrigationSchedule
from app.models.sensor import SensorReading
from app.models.user import User
from app.models.weather import WeatherData
from app.services.sensor_service import classify_soil_condition
from app.utils.datetime_utils import local_schedule_to_utc


def seed_demo_data(force: bool = False):
    if not force and not current_app.config.get("DEMO_MODE", True):
        return

    if User.query.count() > 0 or Farm.query.count() > 0:
        return

    now_utc = datetime.now(timezone.utc)

    user = User(
        name="Arjun Singh Gill",
        email="arjun.gill@aquasmart.ai",
        role="Lead Agronomist",
        organization="GreenValley Precision Farms",
        rain_alerts=True,
        low_moisture_alerts=True,
        schedule_reminders=True,
        units="metric",
        language="en",
    )
    db.session.add(user)
    db.session.flush()

    farms_spec = [
        {
            "farm_name": "GreenValley North Plot",
            "location": "Ludhiana, Punjab",
            "area": 14.5,
            "soil_type": "Alluvial Loam",
            "primary_crop_name": "Wheat",
            "description": "Primary winter wheat block fitted with 3 root-zone tensiometers and drip manifold.",
            "latitude": 30.9010,
            "longitude": 75.8573,
        },
        {
            "farm_name": "Satluj Basin Paddy Sector",
            "location": "Jalandhar, Punjab",
            "area": 22.0,
            "soil_type": "Clay Loam",
            "primary_crop_name": "Rice",
            "description": "Basmati rice paddy zone monitored for alternate wetting and drying water conservation.",
            "latitude": 31.3260,
            "longitude": 75.5762,
        },
        {
            "farm_name": "Sunrise Polyhouse & Ridge",
            "location": "Nashik, Maharashtra",
            "area": 8.2,
            "soil_type": "Red Sandy Loam",
            "primary_crop_name": "Tomato",
            "description": "High-density precision drip tomato rows with inline fertigation and humidity probes.",
            "latitude": 19.9975,
            "longitude": 73.7898,
        },
        {
            "farm_name": "Malwa Black-Soil Estate",
            "location": "Bathinda, Punjab",
            "area": 18.0,
            "soil_type": "Black Cotton Soil",
            "primary_crop_name": "Cotton",
            "description": "Deep black-soil cotton tract utilizing soil-moisture threshold scheduling.",
            "latitude": 30.2110,
            "longitude": 74.9455,
        },
    ]

    farms = []
    for spec in farms_spec:
        f = Farm(user_id=user.id, timezone_name=current_app.config.get("DEFAULT_TIMEZONE", "Asia/Kolkata"), **spec)
        db.session.add(f)
        farms.append(f)
    db.session.flush()

    defaults = current_app.config["CROP_DEFAULT_THRESHOLDS"]
    crops_spec = [
        ("Wheat", "Cereal", "Crown Root Initiation", farms[0], "Irrigation Due"),
        ("Rice", "Cereal", "Tillering", farms[1], "Optimal"),
        ("Tomato", "Horticulture", "Flowering & Fruit Set", farms[2], "Watch"),
        ("Cotton", "Fiber Crop", "Boll Development", farms[3], "Optimal"),
        ("Maize", "Cereal", "Vegetative V6", farms[0], "Scheduled"),
    ]
    crops = []
    for name, ctype, stage, farm_obj, status in crops_spec:
        cfg = defaults[name]
        c = Crop(
            farm_id=farm_obj.id,
            crop_name=name,
            crop_type=ctype,
            growth_stage=stage,
            water_requirement_mm=cfg["water_mm"],
            minimum_moisture=cfg["min"],
            optimal_moisture=cfg["opt"],
            maximum_moisture=cfg["max"],
            threshold_source="demo_configurable_default",
            irrigation_status=status,
            is_custom=False,
        )
        db.session.add(c)
        crops.append(c)
    db.session.flush()

    rng = random.Random(42)
    base_moistures = [31.4, 62.5, 40.8, 45.2]
    base_temps = [23.8, 26.2, 27.4, 29.1]
    base_humid = [64.0, 74.0, 58.0, 51.0]

    for idx, farm_obj in enumerate(farms):
        crop_obj = crops[idx]
        sensor_id = f"AQ-SNS-{101 + idx}"
        for h in range(23, -1, -1):
            ts = now_utc - timedelta(hours=h)
            drift = (23 - h) * (-0.18 if idx in (0, 2) else 0.05) + rng.uniform(-1.1, 1.1)
            m = round(max(18.0, min(88.0, base_moistures[idx] + drift)), 1)
            t = round(base_temps[idx] + rng.uniform(-1.8, 2.2), 1)
            hum = round(max(30.0, min(92.0, base_humid[idx] + rng.uniform(-3.0, 3.0))), 1)
            cond = classify_soil_condition(m, crop_obj.minimum_moisture, crop_obj.maximum_moisture)
            db.session.add(
                SensorReading(
                    farm_id=farm_obj.id,
                    crop_id=crop_obj.id,
                    crop_name=crop_obj.crop_name,
                    moisture_percentage=m,
                    temperature=t,
                    humidity=hum,
                    sensor_id=sensor_id,
                    reading_source="demo_simulated",
                    condition=cond,
                    connection_status="online",
                    timestamp=ts,
                )
            )

    sched_specs = [
        (farms[0], crops[0], 1, "05:30", 45, 7800.0, "Upcoming", "Rule-Based Engine", "Morning pre-dawn cycle for low moisture deficit"),
        (farms[2], crops[2], 2, "06:00", 35, 4100.0, "Upcoming", "Manual", "Drip zone A & B flowering support"),
        (farms[1], crops[1], 4, "05:00", 60, 14200.0, "Upcoming", "Rule-Based Engine", "AWD refill target cycle"),
        (farms[3], crops[3], -1, "06:15", 40, 8400.0, "Completed", "Rule-Based Engine", "Completed normally via manifold 2"),
        (farms[0], crops[0], -3, "05:30", 50, 8600.0, "Completed", "Manual", "Post-fertilization irrigation"),
        (farms[1], crops[1], -2, "07:00", 45, 10800.0, "Cancelled", "Rule-Based Engine", "Cancelled due to rainfall forecast"),
    ]
    for farm_obj, crop_obj, day_offset, time_str, dur, water, st, src, notes in sched_specs:
        d_str = (now_utc + timedelta(days=day_offset)).strftime("%Y-%m-%d")
        sched_utc = local_schedule_to_utc(d_str, time_str, farm_obj.timezone_name)
        db.session.add(
            IrrigationSchedule(
                farm_id=farm_obj.id,
                crop_id=crop_obj.id,
                crop_name=crop_obj.crop_name,
                scheduled_date=d_str,
                scheduled_time=time_str,
                scheduled_at_utc=sched_utc,
                duration_minutes=dur,
                water_quantity=water,
                status=st,
                source=src,
                notes=notes,
            )
        )

    for d in range(29, -1, -1):
        ts = now_utc - timedelta(days=d)
        for idx, farm_obj in enumerate(farms):
            smart = round(rng.uniform(2800, 5200) * (1.15 if idx == 1 else 0.85), 0)
            dur = int(round(smart / 170))
            db.session.add(
                IrrigationHistory(
                    farm_id=farm_obj.id,
                    crop_id=crops[idx].id,
                    crop_name=crops[idx].crop_name,
                    water_used=smart,
                    duration_minutes=dur,
                    execution_status="simulated_execution",
                    data_source="demo_simulated",
                    timestamp=ts,
                )
            )

    db.session.add(
        WeatherData(
            farm_id=farms[0].id,
            temperature=24.5,
            humidity=58.0,
            rainfall_probability=15,
            rainfall_amount=0.0,
            wind_speed=11.0,
            weather_condition="Partly Cloudy",
            data_source="demo",
            is_simulated=True,
            forecast_json=json.dumps([]),
            timestamp=now_utc,
        )
    )

    db.session.commit()
