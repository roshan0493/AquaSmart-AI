from flask import Blueprint, jsonify, request
from app.services.irrigation_service import (
    create_schedule,
    delete_schedule,
    execute_schedule,
    list_schedules,
    update_schedule,
)
from app.services.recommendation_engine import generate_recommendation

irrigation_bp = Blueprint("irrigation", __name__)


@irrigation_bp.route("/api/irrigation/recommendation", methods=["GET"])
@irrigation_bp.route("/api/irrigation/recommend", methods=["POST"])
def recommend_irrigation():
    if request.method == "POST":
        payload = request.get_json(silent=True) or {}
        farm_id = payload.get("farm_id")
        crop_id = payload.get("crop_id")
    else:
        farm_id = request.args.get("farm_id", type=int)
        crop_id = request.args.get("crop_id", type=int)

    rec = generate_recommendation(
        farm_id=int(farm_id) if farm_id else None,
        crop_id=int(crop_id) if crop_id else None,
        persist=True,
    )
    return jsonify({"recommendation": rec})


@irrigation_bp.route("/api/irrigation/schedules", methods=["GET"])
def get_schedules():
    farm_id = request.args.get("farm_id", type=int)
    status = request.args.get("status")
    return jsonify({"schedules": list_schedules(farm_id=farm_id, status=status)})


@irrigation_bp.route("/api/irrigation/schedules", methods=["POST"])
def post_schedule():
    payload = request.get_json(silent=True) or {}
    sched = create_schedule(payload)
    return jsonify({"schedule": sched.to_dict()}), 201


@irrigation_bp.route("/api/irrigation/schedules/<int:sched_id>", methods=["PUT"])
def put_schedule(sched_id: int):
    payload = request.get_json(silent=True) or {}
    sched = update_schedule(sched_id, payload)
    return jsonify({"schedule": sched.to_dict()})


@irrigation_bp.route("/api/irrigation/schedules/<int:sched_id>/execute", methods=["POST"])
def post_execute_schedule(sched_id: int):
    payload = request.get_json(silent=True) or {}
    sched = execute_schedule(sched_id, simulated=bool(payload.get("simulated", False)))
    return jsonify({"schedule": sched.to_dict()})


@irrigation_bp.route("/api/irrigation/schedules/<int:sched_id>/cancel", methods=["POST"])
def post_cancel_schedule(sched_id: int):
    sched = update_schedule(sched_id, {"status": "Cancelled"})
    return jsonify({"schedule": sched.to_dict()})


@irrigation_bp.route("/api/irrigation/schedules/<int:sched_id>", methods=["DELETE"])
def del_schedule(sched_id: int):
    delete_schedule(sched_id)
    return jsonify({"deleted": True, "id": sched_id})
