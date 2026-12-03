from datetime import datetime, timedelta, timezone
from flask import current_app
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationHistory, IrrigationSchedule
from app.utils.datetime_utils import local_schedule_to_utc
from app.utils.errors import ApiError


VALID_STATUSES = {"Upcoming", "Completed", "Cancelled"}


def list_schedules(farm_id: int | None = None, status: str | None = None) -> list[dict]:
    query = IrrigationSchedule.query
    if farm_id:
        query = query.filter(IrrigationSchedule.farm_id == farm_id)
    if status and status != "All":
        query = query.filter(IrrigationSchedule.status == status)
    items = query.order_by(
        IrrigationSchedule.scheduled_date.asc(),
        IrrigationSchedule.scheduled_time.asc(),
    ).all()
    return [s.to_dict() for s in items]


def create_schedule(payload: dict) -> IrrigationSchedule:
    required = ["farm_id", "crop_name", "scheduled_date", "scheduled_time", "duration_minutes"]
    missing = [k for k in required if payload.get(k) in (None, "")]
    if missing:
        raise ApiError(f"Missing required fields: {', '.join(missing)}", 400, "VALIDATION_ERROR")

    farm = db.session.get(Farm, int(payload["farm_id"]))
    if not farm:
        raise ApiError(f"Farm {payload['farm_id']} not found.", 404, "NOT_FOUND")

    crop_id = payload.get("crop_id")
    crop = db.session.get(Crop, int(crop_id)) if crop_id else None
    if crop_id and not crop:
        raise ApiError(f"Crop {crop_id} not found.", 404, "NOT_FOUND")

    duration = int(payload["duration_minutes"])
    if duration <= 0 or duration > 480:
        raise ApiError("duration_minutes must be between 1 and 480.", 400, "VALIDATION_ERROR")

    water_qty = float(payload.get("water_quantity", payload.get("water_quantity_liters", duration * 160)))
    if water_qty < 0:
        raise ApiError("water_quantity cannot be negative.", 400, "VALIDATION_ERROR")

    status = str(payload.get("status", "Upcoming")).strip()
    if status not in VALID_STATUSES:
        raise ApiError(f"Invalid status. Must be one of {sorted(VALID_STATUSES)}.", 400, "VALIDATION_ERROR")

    tz_name = farm.timezone_name or current_app.config.get("DEFAULT_TIMEZONE", "Asia/Kolkata")
    scheduled_utc = local_schedule_to_utc(
        str(payload["scheduled_date"]),
        str(payload["scheduled_time"]),
        tz_name,
    )

    # Prevent duplicate Upcoming schedule on the same farm within 2 hours
    if status == "Upcoming" and not payload.get("allow_duplicate"):
        window_start = scheduled_utc - timedelta(hours=2)
        window_end = scheduled_utc + timedelta(hours=2)
        dup = (
            IrrigationSchedule.query.filter(
                IrrigationSchedule.farm_id == farm.id,
                IrrigationSchedule.status == "Upcoming",
                IrrigationSchedule.scheduled_at_utc >= window_start,
                IrrigationSchedule.scheduled_at_utc <= window_end,
            )
            .first()
        )
        if dup:
            raise ApiError(
                f"Duplicate schedule: farm already has an upcoming irrigation at {dup.scheduled_date} {dup.scheduled_time}.",
                409,
                "DUPLICATE_SCHEDULE",
            )

    sched = IrrigationSchedule(
        farm_id=farm.id,
        crop_id=crop.id if crop else None,
        crop_name=str(payload["crop_name"]).strip(),
        scheduled_date=str(payload["scheduled_date"]).strip(),
        scheduled_time=str(payload["scheduled_time"]).strip(),
        scheduled_at_utc=scheduled_utc,
        duration_minutes=duration,
        water_quantity=water_qty,
        status=status,
        source=str(payload.get("source", "Manual")).strip(),
        notes=str(payload.get("notes", "")).strip(),
        recommendation_id=payload.get("recommendation_id"),
    )
    db.session.add(sched)
    db.session.flush()

    if status == "Completed":
        _record_history_from_schedule(sched, execution_status="simulated_execution")

    db.session.commit()
    return sched


def update_schedule(sched_id: int, payload: dict) -> IrrigationSchedule:
    sched = db.session.get(IrrigationSchedule, sched_id)
    if not sched:
        raise ApiError(f"Schedule {sched_id} not found.", 404, "NOT_FOUND")

    prev_status = sched.status

    if "farm_id" in payload and payload["farm_id"] is not None:
        farm = db.session.get(Farm, int(payload["farm_id"]))
        if not farm:
            raise ApiError(f"Farm {payload['farm_id']} not found.", 404, "NOT_FOUND")
        sched.farm_id = farm.id
    else:
        farm = sched.farm

    if "crop_name" in payload and payload["crop_name"]:
        sched.crop_name = str(payload["crop_name"]).strip()
    if "scheduled_date" in payload and payload["scheduled_date"]:
        sched.scheduled_date = str(payload["scheduled_date"]).strip()
    if "scheduled_time" in payload and payload["scheduled_time"]:
        sched.scheduled_time = str(payload["scheduled_time"]).strip()

    tz_name = (farm.timezone_name if farm else None) or current_app.config.get("DEFAULT_TIMEZONE", "Asia/Kolkata")
    sched.scheduled_at_utc = local_schedule_to_utc(sched.scheduled_date, sched.scheduled_time, tz_name)

    if "duration_minutes" in payload and payload["duration_minutes"] is not None:
        dur = int(payload["duration_minutes"])
        if dur <= 0 or dur > 480:
            raise ApiError("duration_minutes must be between 1 and 480.", 400, "VALIDATION_ERROR")
        sched.duration_minutes = dur

    raw_w = payload.get("water_quantity", payload.get("water_quantity_liters"))
    if raw_w is not None:
        wq = float(raw_w)
        if wq < 0:
            raise ApiError("water_quantity cannot be negative.", 400, "VALIDATION_ERROR")
        sched.water_quantity = wq

    if "status" in payload and payload["status"]:
        st = str(payload["status"]).strip()
        if st not in VALID_STATUSES:
            raise ApiError(f"Invalid status '{st}'.", 400, "VALIDATION_ERROR")
        sched.status = st

    if "notes" in payload and payload["notes"] is not None:
        sched.notes = str(payload["notes"]).strip()

    if prev_status != "Completed" and sched.status == "Completed":
        _record_history_from_schedule(sched, execution_status="explicitly_completed")

    db.session.commit()
    return sched


def execute_schedule(sched_id: int, simulated: bool = False) -> IrrigationSchedule:
    sched = db.session.get(IrrigationSchedule, sched_id)
    if not sched:
        raise ApiError(f"Schedule {sched_id} not found.", 404, "NOT_FOUND")
    if sched.status == "Cancelled":
        raise ApiError("Cannot execute a cancelled schedule.", 400, "INVALID_STATE")
    sched.status = "Completed"
    _record_history_from_schedule(
        sched,
        execution_status="simulated_execution" if simulated else "executed",
    )
    db.session.commit()
    return sched


def delete_schedule(sched_id: int):
    sched = db.session.get(IrrigationSchedule, sched_id)
    if not sched:
        raise ApiError(f"Schedule {sched_id} not found.", 404, "NOT_FOUND")
    db.session.delete(sched)
    db.session.commit()


def _record_history_from_schedule(sched: IrrigationSchedule, execution_status: str):
    hist = IrrigationHistory(
        farm_id=sched.farm_id,
        crop_id=sched.crop_id,
        schedule_id=sched.id,
        crop_name=sched.crop_name,
        water_used=sched.water_quantity,
        duration_minutes=sched.duration_minutes,
        execution_status=execution_status,
        data_source="demo_simulated" if "simulated" in execution_status else "recorded",
        timestamp=datetime.now(timezone.utc),
    )
    db.session.add(hist)
