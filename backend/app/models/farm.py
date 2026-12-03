from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class Farm(db.Model):
    __tablename__ = "farms"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    farm_name = db.Column(db.String(160), nullable=False)
    location = db.Column(db.String(160), nullable=False)
    area = db.Column(db.Float, nullable=False)
    area_unit = db.Column(db.String(24), nullable=False, default="acres")
    soil_type = db.Column(db.String(80), nullable=False)
    primary_crop_name = db.Column(db.String(80), nullable=False, default="Wheat")
    description = db.Column(db.Text, nullable=False, default="")
    latitude = db.Column(db.Float, nullable=False, default=30.9010)
    longitude = db.Column(db.Float, nullable=False, default=75.8573)
    timezone_name = db.Column(db.String(64), nullable=False, default="Asia/Kolkata")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)
    updated_at = db.Column(
        db.DateTime(timezone=True), nullable=False, default=utcnow, onupdate=utcnow
    )

    owner = db.relationship("User", back_populates="farms")
    crops = db.relationship("Crop", back_populates="farm", passive_deletes=True)
    sensor_readings = db.relationship(
        "SensorReading",
        back_populates="farm",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    schedules = db.relationship(
        "IrrigationSchedule",
        back_populates="farm",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    history = db.relationship(
        "IrrigationHistory",
        back_populates="farm",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    weather_records = db.relationship(
        "WeatherData",
        back_populates="farm",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )
    recommendations = db.relationship(
        "RecommendationRecord",
        back_populates="farm",
        cascade="all, delete-orphan",
        passive_deletes=True,
    )

    def to_dict(self, latest_reading=None):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "farmer_name": self.owner.name if self.owner else None,
            # Canonical & frontend-compatible aliases
            "farm_name": self.farm_name,
            "name": self.farm_name,
            "location": self.location,
            "area": self.area,
            "area_unit": self.area_unit,
            "size_acres": self.area,
            "soil_type": self.soil_type,
            "crop_name": self.primary_crop_name,
            "primary_crop_name": self.primary_crop_name,
            "description": self.description,
            "latitude": self.latitude,
            "longitude": self.longitude,
            "timezone": self.timezone_name,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
            "latest_reading": latest_reading,
        }
