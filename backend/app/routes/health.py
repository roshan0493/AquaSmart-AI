from datetime import datetime, timezone
from flask import Blueprint, current_app, jsonify
from sqlalchemy import text
from app.extensions import db

health_bp = Blueprint("health", __name__)


@health_bp.route("/api/health", methods=["GET"])
def health_check():
    db_ok = True
    try:
        db.session.execute(text("SELECT 1"))
    except Exception:
        db_ok = False

    return jsonify(
        {
            "status": "ok" if db_ok else "degraded",
            "service": "AquaSmart AI Flask Backend",
            "database": "sqlite" if db_ok else "unavailable",
            "database_connected": db_ok,
            "demo_mode": bool(current_app.config.get("DEMO_MODE", True)),
            "ml_model_active": False,
            "recommendation_engine": "rule_based",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    ), (200 if db_ok else 503)
