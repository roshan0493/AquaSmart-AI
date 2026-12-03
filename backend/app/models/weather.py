from datetime import datetime, timezone
import json
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class WeatherData(db.Model):
    __tablename__ = "weather_data"

    id = db.Column(db.Integer, primary_key=True)
    farm_id = db.Column(
        db.Integer,
        db.ForeignKey("farms.id", ondelete="CASCADE"),
        nullable=True,
        index=True,
    )
    temperature = db.Column(db.Float, nullable=False)
    humidity = db.Column(db.Float, nullable=False)
    rainfall_probability = db.Column(db.Integer, nullable=False, default=0)
    rainfall_amount = db.Column(db.Float, nullable=False, default=0.0)
    wind_speed = db.Column(db.Float, nullable=False, default=0.0)
    weather_condition = db.Column(db.String(80), nullable=False, default="Partly Cloudy")
    data_source = db.Column(db.String(20), nullable=False, default="demo")  # live | demo
    is_simulated = db.Column(db.Boolean, nullable=False, default=True)
    forecast_json = db.Column(db.Text, nullable=False, default="[]")
    timestamp = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow, index=True)

    farm = db.relationship("Farm", back_populates="weather_records")

    def to_dict(self):
        try:
            forecast = json.loads(self.forecast_json or "[]")
        except Exception:
            forecast = []
        return {
            "id": self.id,
            "farm_id": self.farm_id,
            "temperature": self.temperature,
            "humidity": self.humidity,
            "rainfall_probability": self.rainfall_probability,
            "rainfall_amount": self.rainfall_amount,
            "wind_speed": self.wind_speed,
            "weather_condition": self.weather_condition,
            "data_source": self.data_source,
            "is_simulated": bool(self.is_simulated),
            "forecast": forecast,
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
        }
