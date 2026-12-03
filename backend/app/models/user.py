from datetime import datetime, timezone
from app.extensions import db


def utcnow():
    return datetime.now(timezone.utc)


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    email = db.Column(db.String(180), unique=True, nullable=False, index=True)
    role = db.Column(db.String(80), nullable=False, default="Lead Agronomist")
    organization = db.Column(db.String(160), nullable=False, default="GreenValley Precision Farms")
    rain_alerts = db.Column(db.Boolean, nullable=False, default=True)
    low_moisture_alerts = db.Column(db.Boolean, nullable=False, default=True)
    schedule_reminders = db.Column(db.Boolean, nullable=False, default=True)
    units = db.Column(db.String(20), nullable=False, default="metric")
    language = db.Column(db.String(10), nullable=False, default="en")
    created_at = db.Column(db.DateTime(timezone=True), nullable=False, default=utcnow)

    farms = db.relationship("Farm", back_populates="owner", lazy="dynamic")

    def to_dict(self):
        return {
            "id": self.id,
            "name": self.name,
            "email": self.email,
            "role": self.role,
            "organization": self.organization,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }

    def to_settings_dict(self):
        return {
            "user_id": self.id,
            "user_name": self.name,
            "user_email": self.email,
            "user_role": self.role,
            "organization": self.organization,
            "rain_alerts": int(bool(self.rain_alerts)),
            "low_moisture_alerts": int(bool(self.low_moisture_alerts)),
            "schedule_reminders": int(bool(self.schedule_reminders)),
            "units": self.units,
            "language": self.language,
        }
