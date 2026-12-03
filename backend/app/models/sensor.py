from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class SensorReading(db.Model):
    __tablename__ = "sensor_readings"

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
    crop_name = db.Column(db.String(80), nullable=False, default="Wheat")
    moisture_percentage = db.Column(db.Float, nullable=False)
    temperature = db.Column(db.Float, nullable=False)
    humidity = db.Column(db.Float, nullable=False)
    sensor_id = db.Column(db.String(64), nullable=False, index=True)
    reading_source = db.Column(db.String(40), nullable=False, default="sensor")
    condition = db.Column(db.String(24), nullable=False, default="normal")
    connection_status = db.Column(db.String(24), nullable=False, default="online")
    timestamp = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    farm = db.relationship("Farm", back_populates="sensor_readings")
    crop = db.relationship("Crop")

    __table_args__ = (
        db.CheckConstraint(
            "moisture_percentage >= 0 AND moisture_percentage <= 100",
            name="ck_sensor_moisture_range",
        ),
        db.Index("ix_sensor_farm_ts", "farm_id", "timestamp"),
    )

    def to_dict(self):
        ts_iso = self.timestamp.isoformat() if self.timestamp else None
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "farm_name": self.farm.farm_name if self.farm else None,
            "crop_id": self.crop_id,
            "crop_name": self.crop_name,
            "sensor_id": self.sensor_id,
            "moisture_percentage": self.moisture_percentage,
            "temperature": self.temperature,
            "humidity": self.humidity,
            "reading_source": self.reading_source,
            "is_simulated": self.reading_source != "sensor",
            # Existing frontend aliases
            "moisture_pct": self.moisture_percentage,
            "temperature_c": self.temperature,
            "humidity_pct": self.humidity,
            "condition": self.condition,
            "connection_status": self.connection_status,
            "timestamp": ts_iso,
            "recorded_at": ts_iso[:16] if ts_iso else None,
        }
