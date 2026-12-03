# AquaSmart AI — Backend REST API

Modular Flask + SQLAlchemy REST API powering the **AquaSmart AI – Intelligent Irrigation Scheduler** platform.

---

## 1. Architecture Overview

```text
backend/
├── app/
│   ├── __init__.py                 # Flask application factory, CORS, DB init & seeding
│   ├── config.py                   # Environment-driven configuration & agronomy defaults
│   ├── extensions.py               # SQLAlchemy, Flask-Migrate, CORS, SQLite FK pragma
│   ├── seed.py                     # Idempotent demo seeding (only when DEMO_MODE=true & empty DB)
│   ├── models/
│   │   ├── user.py                 # Users & user preferences/settings
│   │   ├── farm.py                 # Farms with timezone & coordinates
│   │   ├── crop.py                 # Crops with configurable min/opt/max thresholds
│   │   ├── sensor.py               # Immutable historical SensorReadings
│   │   ├── irrigation.py           # IrrigationSchedule, IrrigationHistory, RecommendationRecord
│   │   └── weather.py              # WeatherData telemetry cache/records
│   ├── services/
│   │   ├── sensor_service.py       # Sensor validation, ingestion, and history filtering
│   │   ├── weather_service.py      # Open-Meteo / OpenWeatherMap + labelled Demo fallback
│   │   ├── recommendation_engine.py# Deterministic Rule-Based Recommendation Engine
│   │   ├── irrigation_service.py   # Timezone-aware UTC schedule CRUD & explicit execution
│   │   └── analytics_service.py    # Water consumption, baseline factor & savings estimates
│   ├── routes/
│   │   ├── health.py
│   │   ├── dashboard.py
│   │   ├── farms.py
│   │   ├── crops.py
│   │   ├── sensors.py
│   │   ├── irrigation.py
│   │   ├── weather.py
│   │   └── analytics.py
│   └── utils/
│       ├── datetime_utils.py
│       └── errors.py
├── instance/                       # SQLite database directory (aquasmart.db)
├── tests/                          # Pytest test suite (DB, recommendation engine, API)
├── run.py
├── requirements.txt
└── .env.example
```

---

## 2. Setup & Running

### Prerequisites
- Python 3.11+

### Virtual Environment & Dependencies
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
```

### Environment Configuration
Copy `.env.example` to `.env` and adjust values as needed:
```powershell
copy .env.example .env
```

Key environment variables:
- `DATABASE_URL`: Defaults to `sqlite:///instance/aquasmart.db`
- `FRONTEND_URL`: Allowed CORS origin (default `http://localhost:5173`)
- `DEMO_MODE`: `true` enables automatic initial demo seeding and simulated readings
- `WEATHER_PROVIDER`: `open-meteo`, `openweathermap`, or `simulated`
- `WEATHER_API_KEY` / `WEATHER_API_URL`: External weather credentials
- `TRADITIONAL_WATER_BASELINE_FACTOR`: Multiplier used for estimated traditional baseline (default `1.25`)
- `DEFAULT_TIMEZONE`: Default farm schedule timezone (`Asia/Kolkata`)

### Start Flask Server
```powershell
.\.venv\Scripts\python.exe run.py
```
The server starts on `http://127.0.0.1:5000`, creates all SQLite tables automatically, and seeds illustrative demo data once if `DEMO_MODE=true` and the database is empty.

---

## 3. Running Automated Tests (`pytest`)

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## 4. REST API Endpoints

### Health & Dashboard
- `GET /api/health` — Service & database connectivity check
- `GET /api/dashboard` & `GET /api/dashboard/overview?farm_id=<id>` — Aggregated KPIs, 24h soil trends, weather summary, rule-based recommendation, upcoming schedules, and farm performance

### Farms (`/api/farms`)
- `GET /api/farms` — List all farms with latest sensor reading
- `POST /api/farms` — Create a farm (`farm_name`/`name`, `location`, `area`/`size_acres`, `soil_type`, `crop_name`)
- `GET /api/farms/<id>` — Retrieve single farm
- `PUT /api/farms/<id>` — Update farm
- `DELETE /api/farms/<id>` — Delete farm safely (dissociates crops, cascades farm readings/schedules)

### Crops (`/api/crops`)
- `GET /api/crops?farm_id=<id>` — List crops & configured thresholds
- `POST /api/crops` — Create Wheat, Rice, Tomato, Cotton, Maize, or custom crop with configurable thresholds (`minimum_moisture`, `optimal_moisture`, `maximum_moisture`)
- `PUT /api/crops/<id>` — Edit crop details & moisture thresholds
- `DELETE /api/crops/<id>` — Delete crop

### Sensors (`/api/sensor/*` & `/api/soil/readings`)
- `POST /api/sensor/readings` (alias `/api/soil/readings`) — Ingest real or simulated (`simulate: true`) reading; validates moisture `[0, 100]`, temperature, and humidity
- `GET /api/sensor/history` (alias `/api/soil/readings`) — Filter by `farm_id`, `crop_id`, `start_date`, `end_date` with `page`/`per_page`
- `GET /api/sensor/latest` — Latest reading by farm/crop

### Irrigation & Rule-Based Engine (`/api/irrigation/*`)
- `POST /api/irrigation/recommend` (alias `GET /api/irrigation/recommendation`) — Evaluates configured crop thresholds, sensor staleness, weather rainfall/confidence, soil type, and existing schedules; returns `IRRIGATION_REQUIRED`, `IRRIGATION_NOT_REQUIRED`, `DELAY_IRRIGATION`, or `MONITOR_AGAIN`
- `GET /api/irrigation/schedules` — Filter by `farm_id` and `status`
- `POST /api/irrigation/schedules` — Create schedule (converts farm timezone -> UTC ISO 8601; blocks duplicates within 2h)
- `PUT /api/irrigation/schedules/<id>` — Update schedule
- `POST /api/irrigation/schedules/<id>/execute` — Explicitly mark executed and log to `irrigation_history`
- `POST /api/irrigation/schedules/<id>/cancel` — Cancel schedule
- `DELETE /api/irrigation/schedules/<id>` — Delete schedule

### Weather, Analytics & Settings
- `GET /api/weather?farm_id=<id>` — Live Open-Meteo/OpenWeatherMap or clearly labelled simulated weather (`data_source`, `is_simulated`)
- `GET /api/analytics` (alias `/api/analytics/water`) — Supports `farm_id`, `crop_id`, `start_date`, `end_date`, `period`/`range`, `page`, `per_page`
- `GET /api/settings` & `PUT /api/settings` — Profile, alert preferences, units (`metric`/`imperial`), and language (`en`/`hi`/`pa`)
