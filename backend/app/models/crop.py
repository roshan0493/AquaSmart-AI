from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class Crop(db.Model):
    __tablename__ = "crops"

    id = db.Column(db.Integer, primary_key=True)
    farm_id = db.Column(
        db.Integer,
        db.ForeignKey("farms.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    crop_name = db.Column(db.String(80), nullable=False, index=True)
    crop_type = db.Column(db.String(80), nullable=False)
    growth_stage = db.Column(db.String(100), nullable=False)
    water_requirement_mm = db.Column(db.Float, nullable=False, default=450.0)
    minimum_moisture = db.Column(db.Float, nullable=False, default=35.0)
    optimal_moisture = db.Column(db.Float, nullable=False, default=48.0)
    maximum_moisture = db.Column(db.Float, nullable=False, default=65.0)
    threshold_source = db.Column(
        db.String(80), nullable=False, default="demo_configurable_default"
    )
    irrigation_status = db.Column(db.String(40), nullable=False, default="Optimal")
    is_custom = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    farm = db.relationship("Farm", back_populates="crops")

    __table_args__ = (
        db.CheckConstraint("minimum_moisture >= 0 AND minimum_moisture <= 100", name="ck_crop_min_m"),
        db.CheckConstraint("optimal_moisture >= 0 AND optimal_moisture <= 100", name="ck_crop_opt_m"),
        db.CheckConstraint("maximum_moisture >= 0 AND maximum_moisture <= 100", name="ck_crop_max_m"),
        db.CheckConstraint("minimum_moisture <= maximum_moisture", name="ck_crop_range_m"),
    )

    def to_dict(self):
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "farm_name": self.farm.farm_name if self.farm else None,
            "crop_name": self.crop_name,
            "name": self.crop_name,
            "crop_type": self.crop_type,
            "growth_stage": self.growth_stage,
            "water_requirement_mm": self.water_requirement_mm,
            "minimum_moisture": self.minimum_moisture,
            "optimal_moisture": self.optimal_moisture,
            "maximum_moisture": self.maximum_moisture,
            # Existing frontend aliases
            "optimal_moisture_min": self.minimum_moisture,
            "optimal_moisture_max": self.maximum_moisture,
            "threshold_source": self.threshold_source,
            "irrigation_status": self.irrigation_status,
            "is_custom": int(bool(self.is_custom)),
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
