import os
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _as_bool(val: str | None, default: bool = False) -> bool:
    if val is None:
        return default
    return val.strip().lower() in {"1", "true", "yes", "on"}


class Config:
    FLASK_ENV = os.getenv("FLASK_ENV", "development")
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-aquasmart-secret-change-me")

    INSTANCE_DIR = os.path.join(BASE_DIR, "instance")
    os.makedirs(INSTANCE_DIR, exist_ok=True)
    _default_db = f"sqlite:///{os.path.join(INSTANCE_DIR, 'aquasmart.db').replace(os.sep, '/')}"
    SQLALCHEMY_DATABASE_URI = os.getenv("DATABASE_URL", _default_db)
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")
    CORS_ORIGINS = [
        o.strip()
        for o in os.getenv("CORS_ORIGINS", f"{FRONTEND_URL},http://127.0.0.1:5173").split(",")
        if o.strip()
    ]

    DEMO_MODE = _as_bool(os.getenv("DEMO_MODE"), default=True)

    WEATHER_API_KEY = os.getenv("WEATHER_API_KEY", "").strip()
    WEATHER_API_URL = os.getenv(
        "WEATHER_API_URL", "https://api.open-meteo.com/v1/forecast"
    ).strip()
    WEATHER_PROVIDER = os.getenv("WEATHER_PROVIDER", "open-meteo").strip().lower()
    WEATHER_CACHE_TTL_SECONDS = int(os.getenv("WEATHER_CACHE_TTL_SECONDS", "180"))
    WEATHER_TIMEOUT_SECONDS = float(os.getenv("WEATHER_TIMEOUT_SECONDS", "7.5"))

    # Optional Indian govt portal credentials (IMD / Bhuvan / NISAR)
    IMD_API_KEY = os.getenv("IMD_API_KEY", "").strip()
    BHUVAN_API_KEY = os.getenv("BHUVAN_API_KEY", "").strip()

    TRADITIONAL_WATER_BASELINE_FACTOR = float(
        os.getenv("TRADITIONAL_WATER_BASELINE_FACTOR", "1.25")
    )
    DEFAULT_TIMEZONE = os.getenv("DEFAULT_TIMEZONE", "Asia/Kolkata")
    SENSOR_STALE_MINUTES = int(os.getenv("SENSOR_STALE_MINUTES", "180"))

    # Sensible validation bounds for sensor readings
    SENSOR_TEMP_MIN = float(os.getenv("SENSOR_TEMP_MIN", "-20.0"))
    SENSOR_TEMP_MAX = float(os.getenv("SENSOR_TEMP_MAX", "65.0"))
    SENSOR_HUMIDITY_MIN = float(os.getenv("SENSOR_HUMIDITY_MIN", "0.0"))
    SENSOR_HUMIDITY_MAX = float(os.getenv("SENSOR_HUMIDITY_MAX", "100.0"))

    # Configurable demo defaults (not scientifically validated universal values)
    CROP_DEFAULT_THRESHOLDS = {
        "Wheat": {"min": 35.0, "opt": 47.5, "max": 60.0, "water_mm": 420.0, "type": "Cereal"},
        "Rice": {"min": 55.0, "opt": 70.0, "max": 85.0, "water_mm": 950.0, "type": "Cereal"},
        "Tomato": {"min": 42.0, "opt": 55.0, "max": 68.0, "water_mm": 520.0, "type": "Horticulture"},
        "Cotton": {"min": 32.0, "opt": 45.0, "max": 58.0, "water_mm": 480.0, "type": "Fiber Crop"},
        "Maize": {"min": 38.0, "opt": 51.0, "max": 64.0, "water_mm": 490.0, "type": "Cereal"},
    }

    # Soil-type water retention & duration adjustment factors (documented rule modifiers)
    SOIL_TYPE_RULES = {
        "Alluvial Loam": {"duration_factor": 1.0, "preferred_hour": "05:30"},
        "Loam": {"duration_factor": 1.0, "preferred_hour": "05:30"},
        "Clay": {"duration_factor": 0.85, "preferred_hour": "05:00"},
        "Clay Loam": {"duration_factor": 0.9, "preferred_hour": "05:00"},
        "Red Sandy Loam": {"duration_factor": 1.15, "preferred_hour": "06:00"},
        "Sandy Loam": {"duration_factor": 1.15, "preferred_hour": "06:00"},
        "Sandy Soil": {"duration_factor": 1.25, "preferred_hour": "06:00"},
        "Desert Sandy Loam": {"duration_factor": 1.25, "preferred_hour": "06:00"},
        "Black Cotton Soil": {"duration_factor": 0.85, "preferred_hour": "05:30"},
        "Silty Loam": {"duration_factor": 1.0, "preferred_hour": "05:45"},
        "Silty Clay Loam": {"duration_factor": 0.9, "preferred_hour": "05:15"},
        "Sandy Clay Loam": {"duration_factor": 1.05, "preferred_hour": "05:45"},
        "Laterite Clay Loam": {"duration_factor": 0.95, "preferred_hour": "05:30"},
        "Mountain Silty Loam": {"duration_factor": 1.0, "preferred_hour": "06:00"},
    }


class TestingConfig(Config):
    TESTING = True
    SQLALCHEMY_DATABASE_URI = "sqlite:///:memory:"
    DEMO_MODE = True
    WEATHER_PROVIDER = "simulated"
