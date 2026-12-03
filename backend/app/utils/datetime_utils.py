from datetime import datetime, timezone
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from app.utils.errors import ApiError


def parse_iso_utc(ts_str: str | None) -> datetime:
    if not ts_str:
        return datetime.now(timezone.utc)
    try:
        cleaned = ts_str.strip().replace("Z", "+00:00")
        dt = datetime.fromisoformat(cleaned)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError as exc:
        raise ApiError(f"Invalid ISO 8601 timestamp: '{ts_str}'", 400, "VALIDATION_ERROR") from exc


def local_schedule_to_utc(date_str: str, time_str: str, tz_name: str = "Asia/Kolkata") -> datetime:
    try:
        local_naive = datetime.strptime(f"{date_str.strip()} {time_str.strip()}", "%Y-%m-%d %H:%M")
    except ValueError as exc:
        raise ApiError(
            "Invalid scheduled_date (YYYY-MM-DD) or scheduled_time (HH:MM).",
            400,
            "VALIDATION_ERROR",
        ) from exc

    try:
        tz = ZoneInfo(tz_name)
    except ZoneInfoNotFoundError:
        tz = timezone.utc

    local_dt = local_naive.replace(tzinfo=tz)
    return local_dt.astimezone(timezone.utc)
