from flask import Blueprint, current_app, jsonify, request
from app.extensions import db
from app.models.crop import Crop
from app.models.farm import Farm
from app.utils.errors import ApiError

crops_bp = Blueprint("crops", __name__)


@crops_bp.route("/api/crops", methods=["GET"])
def list_crops():
    farm_id = request.args.get("farm_id", type=int)
    q = Crop.query
    if farm_id:
        q = q.filter(Crop.farm_id == farm_id)
    crops = q.order_by(Crop.id.desc()).all()
    return jsonify({"crops": [c.to_dict() for c in crops]})


@crops_bp.route("/api/crops", methods=["POST"])
def create_crop():
    payload = request.get_json(silent=True) or {}
    name = str(payload.get("crop_name") or payload.get("name") or "").strip()
    crop_type = str(payload.get("crop_type") or "").strip()
    growth_stage = str(payload.get("growth_stage") or "").strip()

    if not name or not crop_type or not growth_stage:
        raise ApiError(
            "Missing required fields: crop_name/name, crop_type, growth_stage.",
            400,
            "VALIDATION_ERROR",
        )

    farm_id = payload.get("farm_id")
    if farm_id:
        farm = db.session.get(Farm, int(farm_id))
        if not farm:
            raise ApiError(f"Farm {farm_id} not found.", 404, "NOT_FOUND")
        farm_id = farm.id

    defaults = current_app.config["CROP_DEFAULT_THRESHOLDS"]
    preset_cfg = defaults.get(name)
    is_custom = preset_cfg is None

    min_m = float(
        payload.get(
            "minimum_moisture",
            payload.get("optimal_moisture_min", preset_cfg["min"] if preset_cfg else 36.0),
        )
    )
    max_m = float(
        payload.get(
            "maximum_moisture",
            payload.get("optimal_moisture_max", preset_cfg["max"] if preset_cfg else 64.0),
        )
    )
    opt_m = float(payload.get("optimal_moisture", round((min_m + max_m) / 2.0, 1)))

    if not (0.0 <= min_m <= max_m <= 100.0) or not (min_m <= opt_m <= max_m):
        raise ApiError(
            "Invalid moisture thresholds: ensure 0 <= minimum <= optimal <= maximum <= 100.",
            400,
            "VALIDATION_ERROR",
        )

    has_user_thresh = any(
        k in payload
        for k in ("minimum_moisture", "optimal_moisture", "maximum_moisture", "optimal_moisture_min", "optimal_moisture_max")
    )
    threshold_source = str(
        payload.get(
            "threshold_source",
            "user_configured" if has_user_thresh else "demo_configurable_default",
        )
    ).strip()

    crop = Crop(
        farm_id=farm_id,
        crop_name=name,
        crop_type=crop_type,
        growth_stage=growth_stage,
        water_requirement_mm=float(
            payload.get("water_requirement_mm", preset_cfg["water_mm"] if preset_cfg else 450.0)
        ),
        minimum_moisture=min_m,
        optimal_moisture=opt_m,
        maximum_moisture=max_m,
        threshold_source=threshold_source,
        irrigation_status=str(payload.get("irrigation_status", "Optimal")).strip(),
        is_custom=is_custom,
    )
    db.session.add(crop)
    db.session.commit()
    return jsonify({"crop": crop.to_dict()}), 201


@crops_bp.route("/api/crops/<int:crop_id>", methods=["GET"])
def get_crop(crop_id: int):
    crop = db.session.get(Crop, crop_id)
    if not crop:
        raise ApiError("Crop not found.", 404, "NOT_FOUND")
    return jsonify({"crop": crop.to_dict()})


@crops_bp.route("/api/crops/<int:crop_id>", methods=["PUT"])
def update_crop(crop_id: int):
    crop = db.session.get(Crop, crop_id)
    if not crop:
        raise ApiError("Crop not found.", 404, "NOT_FOUND")
    payload = request.get_json(silent=True) or {}

    if "crop_name" in payload or "name" in payload:
        crop.crop_name = str(payload.get("crop_name") or payload.get("name")).strip()
    if "crop_type" in payload:
        crop.crop_type = str(payload["crop_type"]).strip()
    if "growth_stage" in payload:
        crop.growth_stage = str(payload["growth_stage"]).strip()
    if "water_requirement_mm" in payload:
        crop.water_requirement_mm = float(payload["water_requirement_mm"])
    if "irrigation_status" in payload:
        crop.irrigation_status = str(payload["irrigation_status"]).strip()

    if "farm_id" in payload:
        fid = payload["farm_id"]
        if fid:
            farm = db.session.get(Farm, int(fid))
            if not farm:
                raise ApiError(f"Farm {fid} not found.", 404, "NOT_FOUND")
            crop.farm_id = farm.id
        else:
            crop.farm_id = None

    min_m = float(
        payload.get("minimum_moisture", payload.get("optimal_moisture_min", crop.minimum_moisture))
    )
    max_m = float(
        payload.get("maximum_moisture", payload.get("optimal_moisture_max", crop.maximum_moisture))
    )
    opt_m = float(
        payload.get(
            "optimal_moisture",
            round((min_m + max_m) / 2.0, 1)
            if ("minimum_moisture" in payload or "maximum_moisture" in payload or "optimal_moisture_min" in payload or "optimal_moisture_max" in payload)
            else crop.optimal_moisture,
        )
    )
    if not (0.0 <= min_m <= opt_m <= max_m <= 100.0):
        raise ApiError(
            "Invalid moisture thresholds: ensure 0 <= minimum <= optimal <= maximum <= 100.",
            400,
            "VALIDATION_ERROR",
        )

    if any(
        k in payload
        for k in ("minimum_moisture", "optimal_moisture", "maximum_moisture", "optimal_moisture_min", "optimal_moisture_max")
    ):
        crop.threshold_source = str(payload.get("threshold_source", "user_configured")).strip()

    crop.minimum_moisture = min_m
    crop.optimal_moisture = opt_m
    crop.maximum_moisture = max_m

    db.session.commit()
    return jsonify({"crop": crop.to_dict()})


@crops_bp.route("/api/crops/<int:crop_id>", methods=["DELETE"])
def delete_crop(crop_id: int):
    crop = db.session.get(Crop, crop_id)
    if not crop:
        raise ApiError("Crop not found.", 404, "NOT_FOUND")
    db.session.delete(crop)
    db.session.commit()
    return jsonify({"deleted": True, "id": crop_id})
