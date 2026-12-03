from sqlalchemy import inspect
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationSchedule
from app.models.sensor import SensorReading
from app.models.user import User
from app.seed import seed_demo_data
from app.utils.datetime_utils import local_schedule_to_utc


def test_database_tables_initialized(app):
    with app.app_context():
        tables = set(inspect(db.engine).get_table_names())
        expected = {
            "users",
            "farms",
            "crops",
            "sensor_readings",
            "irrigation_schedules",
            "irrigation_history",
            "recommendation_records",
            "weather_data",
        }
        assert expected.issubset(tables)


def test_idempotent_seeding(app):
    with app.app_context():
        seed_demo_data(force=True)
        farm_count_1 = Farm.query.count()
        seed_demo_data(force=True)
        farm_count_2 = Farm.query.count()
        assert farm_count_1 == 4
        assert farm_count_2 == 4


def test_farm_crop_sensor_schedule_persistence_and_safe_delete(app):
    with app.app_context():
        user = User(name="Harpreet", email="harpreet@example.com")
        db.session.add(user)
        db.session.flush()

        farm = Farm(
            user_id=user.id,
            farm_name="Riverbend Plot",
            location="Patiala, Punjab",
            area=10.0,
            soil_type="Alluvial Loam",
            primary_crop_name="Wheat",
        )
        db.session.add(farm)
        db.session.flush()

        crop = Crop(
            farm_id=farm.id,
            crop_name="Wheat",
            crop_type="Cereal",
            growth_stage="Tillering",
            minimum_moisture=35.0,
            optimal_moisture=48.0,
            maximum_moisture=60.0,
        )
        db.session.add(crop)
        db.session.flush()

        reading = SensorReading(
            farm_id=farm.id,
            crop_id=crop.id,
            crop_name="Wheat",
            moisture_percentage=32.5,
            temperature=24.0,
            humidity=55.0,
            sensor_id="SNS-TEST-1",
            reading_source="sensor",
        )
        sched = IrrigationSchedule(
            farm_id=farm.id,
            crop_id=crop.id,
            crop_name="Wheat",
            scheduled_date="2026-12-10",
            scheduled_time="05:30",
            scheduled_at_utc=local_schedule_to_utc("2026-12-10", "05:30"),
            duration_minutes=40,
            water_quantity=6400.0,
            status="Upcoming",
        )
        db.session.add_all([reading, sched])
        db.session.commit()

        assert SensorReading.query.count() == 1
        assert IrrigationSchedule.query.count() == 1

        # Safe farm deletion dissociates crop and cascades telemetry/schedules
        Crop.query.filter_by(farm_id=farm.id).update({"farm_id": None})
        db.session.delete(farm)
        db.session.commit()

        assert Farm.query.count() == 0
        assert SensorReading.query.count() == 0
        assert IrrigationSchedule.query.count() == 0
        assert Crop.query.count() == 1
        assert Crop.query.first().farm_id is None
