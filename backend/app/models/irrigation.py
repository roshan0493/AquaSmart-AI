from datetime import datetime, timezone
import json
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class RecommendationRecord(db.Model):
    __tablename__ = "recommendation_records"

    id = db.Column(db.Integer, primary_key=True)
    farm_id = db.Column(
        db.Integer,
        db.ForeignKey("farms.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id = db.Column(
        db.Integer,
        db.ForeignKey("crops.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    crop_name = db.Column(db.String(80), nullable=False)
    status_code = db.Column(db.String(40), nullable=False)  # IRRIGATION_REQUIRED, etc.
    frontend_status = db.Column(db.String(60), nullable=False)
    explanation = db.Column(db.Text, nullable=False)
    soil_moisture = db.Column(db.Float, nullable=True)
    rain_probability = db.Column(db.Integer, nullable=False, default=0)
    expected_rainfall_mm = db.Column(db.Float, nullable=False, default=0.0)
    suggested_time = db.Column(db.String(40), nullable=False)
    suggested_duration_min = db.Column(db.Integer, nullable=False, default=0)
    estimated_water_liters = db.Column(db.Float, nullable=False, default=0.0)
    decision_method = db.Column(
        db.String(120), nullable=False, default="Rule-Based Recommendation Engine"
    )
    data_source = db.Column(db.String(40), nullable=False, default="database")
    rules_json = db.Column(db.Text, nullable=False, default="[]")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    farm = db.relationship("Farm", back_populates="recommendations")
    crop = db.relationship("Crop")

    def to_dict(self, optimal_range=None, weather_source_type="simulated"):
        try:
            rules = json.loads(self.rules_json or "[]")
        except Exception:
            rules = []
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "farm_name": self.farm.farm_name if self.farm else None,
            "crop_id": self.crop_id,
            "crop_name": self.crop_name,
            "status_code": self.status_code,
            "status": self.frontend_status,
            "explanation": self.explanation,
            "soil_moisture": self.soil_moisture,
            "current_moisture_pct": self.soil_moisture if self.soil_moisture is not None else 0.0,
            "optimal_moisture_range": optimal_range or [35.0, 60.0],
            "moisture_threshold": optimal_range or [35.0, 60.0],
            "rain_probability": self.rain_probability,
            "rain_probability_pct": self.rain_probability,
            "expected_rainfall_mm": self.expected_rainfall_mm,
            "suggested_irrigation_time": self.suggested_time,
            "recommended_datetime": self.suggested_time,
            "suggested_duration_min": self.suggested_duration_min,
            "estimated_water_quantity": self.estimated_water_liters,
            "recommended_water_liters": self.estimated_water_liters,
            "decision_method": self.decision_method,
            "engine_type": "rule_based",
            "engine_label": "Rule-Based Recommendation Engine (Deterministic Thresholds — No ML Model)",
            "has_ml_confidence": False,
            "data_source": self.data_source,
            "weather_source_type": weather_source_type,
            "rules_evaluated": rules,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


class IrrigationSchedule(db.Model):
    __tablename__ = "irrigation_schedules"

    id = db.Column(db.Integer, primary_key=True)
    farm_id = db.Column(
        db.Integer,
        db.ForeignKey("farms.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id = db.Column(
        db.Integer,
        db.ForeignKey("crops.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    crop_name = db.Column(db.String(80), nullable=False)
    scheduled_date = db.Column(db.String(16), nullable=False, index=True)
    scheduled_time = db.Column(db.String(10), nullable=False)
    scheduled_at_utc = db.Column(db.DateTime(timezone=True), nullable=True, index=True)
    duration_minutes = db.Column(db.Integer, nullable=False)
    water_quantity = db.Column(db.Float, nullable=False, default=0.0)
    status = db.Column(db.String(24), nullable=False, default="Upcoming", index=True)
    source = db.Column(db.String(40), nullable=False, default="Manual")
    notes = db.Column(db.Text, nullable=False, default="")
    recommendation_id = db.Column(
        db.Integer,
        db.ForeignKey("recommendation_records.id", ondelete="SET NULL"),
        nullable=True,
    )
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    farm = db.relationship("Farm", back_populates="schedules")
    crop = db.relationship("Crop")
    recommendation = db.relationship("RecommendationRecord")

    __table_args__ = (
        db.CheckConstraint("duration_minutes > 0", name="ck_sched_duration_pos"),
        db.CheckConstraint("water_quantity >= 0", name="ck_sched_water_nonneg"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "farm_name": self.farm.farm_name if self.farm else None,
            "crop_id": self.crop_id,
            "crop_name": self.crop_name,
            "scheduled_date": self.scheduled_date,
            "scheduled_time": self.scheduled_time,
            "scheduled_at_utc": (
                self.scheduled_at_utc.isoformat() if self.scheduled_at_utc else None
            ),
            "duration_minutes": self.duration_minutes,
            "water_quantity": self.water_quantity,
            "water_quantity_liters": self.water_quantity,
            "status": self.status,
            "source": self.source,
            "notes": self.notes,
            "recommendation_id": self.recommendation_id,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }


class IrrigationHistory(db.Model):
    __tablename__ = "irrigation_history"

    id = db.Column(db.Integer, primary_key=True)
    farm_id = db.Column(
        db.Integer,
        db.ForeignKey("farms.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    crop_id = db.Column(
        db.Integer,
        db.ForeignKey("crops.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    schedule_id = db.Column(
        db.Integer,
        db.ForeignKey("irrigation_schedules.id", ondelete="SET NULL"),
        nullable=True,
    )
    crop_name = db.Column(db.String(80), nullable=False)
    water_used = db.Column(db.Float, nullable=False)
    duration_minutes = db.Column(db.Integer, nullable=False)
    execution_status = db.Column(db.String(40), nullable=False, default="executed")
    data_source = db.Column(db.String(40), nullable=False, default="recorded")
    timestamp = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    farm = db.relationship("Farm", back_populates="history")
    crop = db.relationship("Crop")
    schedule = db.relationship("IrrigationSchedule")

    def to_dict(self):
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "farm_name": self.farm.farm_name if self.farm else None,
            "crop_id": self.crop_id,
            "crop_name": self.crop_name,
            "schedule_id": self.schedule_id,
            "water_used": self.water_used,
            "duration_minutes": self.duration_minutes,
            "execution_status": self.execution_status,
            "data_source": self.data_source,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }
