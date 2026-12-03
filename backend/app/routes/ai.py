from flask import Blueprint, jsonify, request
from app.services.ai_assistant import generate_krishimitra_reply
from app.utils.errors import ApiError

ai_bp = Blueprint("ai", __name__)


@ai_bp.route("/api/ai/chat", methods=["POST"])
def chat_with_krishimitra():
    payload = request.get_json(silent=True) or {}
    message = str(payload.get("message") or "").strip()
    if not message:
        raise ApiError("message is required.", 400, "VALIDATION_ERROR")

    preferred_lang = str(payload.get("language") or "auto").strip()
    result = generate_krishimitra_reply(message=message, preferred_lang=preferred_lang)
    return jsonify(result)
