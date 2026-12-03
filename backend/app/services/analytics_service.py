from datetime import datetime, timedelta, timezone
from flask import current_app
from app.models.farm import Farm
from app.models.irrigation import IrrigationHistory
from app.utils.datetime_utils import parse_iso_utc


def compute_water_analytics(
    farm_id: int | None = None,
    crop_id: int | None = None,
    start_date: str | None = None,
    end_date: str | None = None,
    period: str = "30d",
    page: int = 1,
    per_page: int = 20,
) -> dict:
    baseline_factor = float(
        current_app.config.get("TRADITIONAL_WATER_BASELINE_FACTOR", 1.25)
    )
    now_utc = datetime.now(timezone.utc)
    days = 7 if period == "7d" else (90 if period == "90d" else 30)

    start_dt = (
        parse_iso_utc(f"{start_date}T00:00:00+00:00" if len(start_date) == 10 else start_date)
        if start_date
        else (now_utc - timedelta(days=days))
    )
    end_dt = (
        parse_iso_utc(f"{end_date}T23:59:59+00:00" if len(end_date) == 10 else end_date)
        if end_date
        else now_utc + timedelta(days=1)
    )

    query = IrrigationHistory.query.filter(
        IrrigationHistory.timestamp >= start_dt,
        IrrigationHistory.timestamp <= end_dt,
    )
    if farm_id:
        query = query.filter(IrrigationHistory.farm_id == farm_id)
    if crop_id:
        query = query.filter(IrrigationHistory.crop_id == crop_id)

    records = query.order_by(IrrigationHistory.timestamp.asc()).all()

    daily_map: dict[str, dict] = {}
    farm_map: dict[int, dict] = {}
    has_simulated = False

    for rec in records:
        if rec.data_source != "recorded":
            has_simulated = True
        d_str = rec.timestamp.strftime("%Y-%m-%d")
        smart = float(rec.water_used)
        trad = round(smart * baseline_factor, 1)

        if d_str not in daily_map:
            daily_map[d_str] = {
                "log_date": d_str,
                "smart_liters": 0.0,
                "traditional_liters": 0.0,
                "estimated_saved_liters": 0.0,
                "duration_minutes": 0,
            }
        daily_map[d_str]["smart_liters"] += smart
        daily_map[d_str]["traditional_liters"] += trad
        daily_map[d_str]["estimated_saved_liters"] += max(0.0, trad - smart)
        daily_map[d_str]["duration_minutes"] += int(rec.duration_minutes)

        fid = rec.farm_id
        if fid not in farm_map:
            farm_obj = rec.farm
            farm_map[fid] = {
                "farm_id": fid,
                "farm_name": farm_obj.farm_name if farm_obj else f"Farm {fid}",
                "smart_liters": 0.0,
                "traditional_liters": 0.0,
                "estimated_saved_liters": 0.0,
            }
        farm_map[fid]["smart_liters"] += smart
        farm_map[fid]["traditional_liters"] += trad
        farm_map[fid]["estimated_saved_liters"] += max(0.0, trad - smart)

    daily = sorted(daily_map.values(), key=lambda x: x["log_date"])
    for d in daily:
        d["smart_liters"] = round(d["smart_liters"], 1)
        d["traditional_liters"] = round(d["traditional_liters"], 1)
        d["estimated_saved_liters"] = round(d["estimated_saved_liters"], 1)

    total_smart = round(sum(d["smart_liters"] for d in daily), 1)
    total_trad = round(total_smart * baseline_factor, 1)
    total_saved = round(max(0.0, total_trad - total_smart), 1)
    efficiency_pct = round((total_saved / total_trad) * 100, 1) if total_trad > 0 else 0.0

    weekly_map: dict[str, dict] = {}
    for d in daily:
        dt = datetime.strptime(d["log_date"], "%Y-%m-%d")
        wk = f"W{dt.isocalendar()[1]}"
        if wk not in weekly_map:
            weekly_map[wk] = {"week": wk, "smart_liters": 0.0, "traditional_liters": 0.0}
        weekly_map[wk]["smart_liters"] += d["smart_liters"]
        weekly_map[wk]["traditional_liters"] += d["traditional_liters"]

    # Paginated irrigation history descending
    total_hist = len(records)
    reversed_hist = list(reversed(records))
    start_idx = (page - 1) * per_page
    paged_hist = reversed_hist[start_idx : start_idx + per_page]

    # Map IrrigationHistory to frontend-compatible history items as well
    history_items = []
    for h in paged_hist:
        d = h.to_dict()
        d["scheduled_date"] = h.timestamp.strftime("%Y-%m-%d")
        d["scheduled_time"] = h.timestamp.strftime("%H:%M")
        d["water_quantity_liters"] = h.water_used
        d["status"] = "Completed" if "execut" in h.execution_status or h.execution_status == "explicitly_completed" else h.execution_status
        history_items.append(d)

    is_incomplete = len(daily) < days

    return {
        "summary": {
            "smart_liters": total_smart,
            "traditional_liters": total_trad,
            "saved_liters": total_saved,
            "efficiency_pct": efficiency_pct,
            "daily_avg_liters": round(total_smart / max(1, len(daily)), 1),
            "baseline_factor": baseline_factor,
            "is_estimate": True,
            "data_completeness_note": (
                "Estimated from incomplete/simulated historical irrigation logs."
                if is_incomplete or has_simulated
                else "Estimated against configured traditional baseline factor."
            ),
        },
        "daily": daily,
        "weekly": list(weekly_map.values()),
        "farm_consumption": list(farm_map.values()),
        "history": history_items,
        "pagination": {
            "total": total_hist,
            "page": page,
            "per_page": per_page,
        },
    }
