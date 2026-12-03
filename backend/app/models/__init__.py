from app.models.user import User
from app.models.farm import Farm
from app.models.crop import Crop
from app.models.sensor import SensorReading
from app.models.irrigation import (
    IrrigationHistory,
    IrrigationSchedule,
    RecommendationRecord,
)
from app.models.weather import WeatherData

__all__ = [
    "User",
    "Farm",
    "Crop",
    "SensorReading",
    "IrrigationSchedule",
    "IrrigationHistory",
    "RecommendationRecord",
    "WeatherData",
]
