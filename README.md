# AquaSmart AI — Intelligent Irrigation Scheduler

> **"Smarter Watering. Healthier Crops. Sustainable Farming."**

**AquaSmart AI** is a full-stack precision agriculture platform combining a scroll-driven cinematic introduction (**Experience A**, built on the Mossline Floating Island Scroll Fly-In visual and motion architecture) with a complete operational SaaS dashboard (**Experience B**) backed by a modular **Python Flask + SQLAlchemy + SQLite** REST API and a clearly labelled **Demo Mode** fallback.

---

## 1. Key Experiences & How It Works

### Experience A — Cinematic Scroll-Driven Introduction (`/`)
- **Pinned 640vh Scroll Story (`#story`):** A sticky `100vh` stage driven by a single `requestAnimationFrame` controller (`sp` smoothed scroll progress + `sx, sy` pointer parallax) with zero per-frame React re-renders.
- **Beat 1 (Hero):** Misty floating moss/crop island still, `layoutHero()` dynamic typography positioning so fern tips overlap the lower half of `"Grow More. Waste Less Water."`, live telemetry HUD (`SOIL TELEMETRY`), caption, and animated scroll hint.
- **Beat 2 (Video Fly-In & Vision):** Plays and caches all frames of the fly-in video into an offscreen JPEG blob frame cache via `requestVideoFrameCallback` (with seek fallback), dissolving seamlessly from the high-res still and scrubbing frames across scroll while floating rocks (`rk1`, `rk3`) fly past with scale/blur and Vision words un-blur sequentially.
- **Beat 3 (Landscape & Interactive Hotspots):** SVG `feTurbulence` fractal-noise fog bank rolls in from the left as the accounting copy writes in word-by-word alongside 4 interactive telemetry hotspots (`Soil moisture`, `Canopy humidity`, `Rain probability`, `Root zone temp`).
- **Beat 4 (Field Station 07):** Frosted glass conservation card with live count-up (`0 → 38% saved`), animated SVG `strokeDashoffset` sparkline, and interactive 5-row feature list.
- **Beat 5 (`#sol` Solutions Panel):** Rounded white panel sliding up (`margin-top: -30vh`) with 3 pointer-tilting cards (`perspective(1000px)`), 4 count-up platform metrics, and direct transition CTAs into the AquaSmart AI Dashboard (`/dashboard`).

### Experience B — SaaS Irrigation Operations Dashboard (`/dashboard/*`)
1. **Command Overview (`/dashboard`):** 6 primary KPI cards (Total Farms, Soil Moisture, Temperature, Water Used, Water Saved, Next Irrigation), 24-hour soil moisture trend chart, Weather Summary, Upcoming Schedules, Recent Activity, Farm Performance table, and the Rule-Based Decision Engine summary.
2. **My Farms (`/dashboard/farms`):** Full CRUD for managing farms, acreage, soil types, assigned crops, and viewing plot details.
3. **Crop Management (`/dashboard/crops`):** Full CRUD for Wheat, Rice, Tomato, Cotton, Maize, and custom crops with editable moisture thresholds (`minimum_moisture`, `optimal_moisture`, `maximum_moisture`) and explicit `threshold_source` labelling.
4. **Soil Monitoring (`/dashboard/soil`):** Animated 270° radial volumetric moisture gauge, ambient soil temperature and relative humidity cards, `normal` / `warning` / `critical` condition classification, historical curves, and live sensor simulation (`POST /api/soil/readings`).
5. **Irrigation Scheduler & Rule Engine (`/dashboard/irrigation`):** Monthly & Weekly calendar views, status filters (`All`, `Upcoming`, `Completed`, `Cancelled`), add/edit/delete modals with duplicate-window validation, and one-click schedule creation from the Rule-Based Recommendation Engine.
6. **Weather Insights (`/dashboard/weather`):** Current conditions, 7-day temperature & rainfall probability forecast, rain delay alerts (`>= 60%`), and explicit `live` vs `demo` (`is_simulated`) source badges.
7. **Water Analytics (`/dashboard/analytics`):** Traditional baseline vs Smart irrigation AreaChart, Weekly BarChart, Daily Savings LineChart, range (`7d`, `30d`, `90d`) and farm filters, and irrigation history log.
8. **Settings (`/dashboard/settings`):** Profile management, notification toggles, Metric/Imperial unit conversion, and centralized interface translations for **English (`en`)**, **Hindi (`hi`)**, and **Punjabi (`pa`)**.

---

## 2. Technology Stack

### Frontend (`frontend/`)
- **Core:** React 19, Vite 8, React Router v7
- **Styling:** Tailwind CSS v4 + custom Mossline CSS animation stylesheet (`Inter Tight` & `JetBrains Mono`)
- **Data & Visualization:** Axios (centralized client + interceptors), Recharts (Area, Bar, Line, Composed charts), Lucide React icons
- **State & i18n:** React Context (`AppContext`) with centralized translation dictionary (`en`, `hi`, `pa`) and stateful Demo Mode fallback

### Backend (`backend/`)
- **Framework:** Python 3.13, Flask 3.1, Flask-CORS, Flask-Migrate, python-dotenv
- **Database & ORM:** SQLite + SQLAlchemy 2.0 (`PRAGMA foreign_keys=ON` enforced)
- **External Integrations:** Requests client for Open-Meteo (default free no-key live API) / OpenWeatherMap with TTL caching & timeout handling
- **Testing:** Pytest 8.3 (17 automated database, recommendation engine, and REST API tests)

---

## 3. Project Structure

```text
AquaSmart AI/
├── start.bat                         # One-click single-terminal Windows launcher
├── start.py                          # Colorful unified runner (Backend + Frontend + Browser)
├── README.md                         # Master project documentation
├── backend/
│   ├── app/
│   │   ├── __init__.py               # Flask app factory, CORS, DB init & idempotent seed
│   │   ├── config.py                 # Environment configuration & agronomy rule constants
│   │   ├── extensions.py             # SQLAlchemy, Migrate, CORS, SQLite FK listener
│   │   ├── seed.py                   # Idempotent demo seeder (DEMO_MODE=true)
│   │   ├── models/
│   │   │   ├── user.py               # Users & preferences
│   │   │   ├── farm.py               # Farms (timezone, coordinates, soil type)
│   │   │   ├── crop.py               # Crops & configurable moisture thresholds
│   │   │   ├── sensor.py             # Historical immutable SensorReadings
│   │   │   ├── irrigation.py         # IrrigationSchedule, IrrigationHistory, RecommendationRecord
│   │   │   └── weather.py            # WeatherData telemetry records
│   │   ├── services/
│   │   │   ├── sensor_service.py     # Validation, ingestion & paginated history queries
│   │   │   ├── weather_service.py    # Live Open-Meteo/OpenWeatherMap + Demo fallback
│   │   │   ├── recommendation_engine.py # Deterministic Rule-Based Engine
│   │   │   ├── irrigation_service.py # UTC timezone scheduling, conflict guard & execution
│   │   │   └── analytics_service.py  # Water baseline & savings estimator
│   │   ├── routes/                   # Modular blueprints (health, dashboard, farms, crops, sensors, irrigation, weather, analytics)
│   │   └── utils/                    # ISO UTC datetime utilities & centralized error handlers
│   ├── instance/                     # SQLite database storage (aquasmart.db)
│   ├── tests/                        # Pytest suite (test_database, test_recommendation_engine, test_api)
│   ├── run.py
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── index.html
    ├── vite.config.js
    ├── package.json
    ├── .env.example
    └── src/
        ├── config/assets.js
        ├── context/AppContext.jsx
        ├── layouts/DashboardLayout.jsx
        ├── pages/
        │   ├── Landing/LandingPage.jsx
        │   ├── Dashboard/DashboardOverview.jsx
        │   ├── Farms/FarmsPage.jsx
        │   ├── Crops/CropsPage.jsx
        │   ├── SoilMonitoring/SoilMonitoringPage.jsx
        │   ├── Irrigation/IrrigationSchedulerPage.jsx
        │   ├── Weather/WeatherInsightsPage.jsx
        │   ├── Analytics/WaterAnalyticsPage.jsx
        │   └── Settings/SettingsPage.jsx
        ├── components/
        ├── services/api/
        ├── styles/index.css
        └── translations/index.js
```

---

## 4. Quick Start (Single-Terminal Launch)

Double-click **`start.bat`** or run it from a terminal:

```cmd
start.bat
```

What `start.bat` + `start.py` does automatically in **one single colorful terminal**:
1. Verifies Python `.venv` and `frontend/node_modules` (auto-installing if missing).
2. Starts the Flask + SQLAlchemy API (`http://127.0.0.1:5000`) and Vite React dev server (`http://localhost:5173`) inside the same terminal with color-coded `[BACKEND]` and `[FRONTEND]` log streams.
3. Polls until both services respond healthy, then automatically opens **`http://localhost:5173/`** (the animated Experience A landing page) in your default browser.
4. Press `Ctrl+C` in that single terminal window to cleanly stop both servers.

---

## 5. Manual Setup & Environment Configuration

### Backend Setup
```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\pip install -r requirements.txt
copy .env.example .env
.\.venv\Scripts\python.exe run.py
```

### Frontend Setup
```powershell
cd frontend
npm.cmd install
copy .env.example .env
npm.cmd run dev -- --port 5173
```

### Environment Variables (`backend/.env.example`)
| Variable | Default | Purpose |
| --- | --- | --- |
| `FLASK_ENV` | `development` | Enables debug reload in dev |
| `DATABASE_URL` | `sqlite:///instance/aquasmart.db` | SQLAlchemy database URI |
| `FRONTEND_URL` | `http://localhost:5173` | Allowed CORS origin |
| `DEMO_MODE` | `true` | Enables one-time demo seeding & simulated readings |
| `WEATHER_PROVIDER` | `open-meteo` | `open-meteo`, `openweathermap`, or `simulated` |
| `WEATHER_API_KEY` | *(empty)* | Required only for `openweathermap` |
| `TRADITIONAL_WATER_BASELINE_FACTOR` | `1.25` | Baseline multiplier (`Smart × 1.25`) for savings estimates |
| `DEFAULT_TIMEZONE` | `Asia/Kolkata` | Farm local schedule timezone before UTC storage |

---

## 6. Agronomy Logic & Transparency

### Deterministic Rule-Based Recommendation Engine
- Clearly labelled **`Rule-Based Recommendation Engine`** (`engine_type: "rule_based"`, `has_ml_confidence: false`) — no ML model is fabricated or claimed.
- Evaluates:
  1. **Sensor Freshness (`SENSOR_STALE_MINUTES`):** Missing or stale readings trigger `MONITOR_AGAIN`.
  2. **Configured Crop Thresholds:** Compares soil moisture against the farm crop's `minimum_moisture`, `optimal_moisture`, and `maximum_moisture` stored in SQLite.
  3. **Rainfall & Confidence Override:** Evaluates `rainfall_probability`, `expected_rainfall_mm` (`>= 4.0 mm`), and weather source confidence (`live_api` vs `simulated`) to recommend `DELAY_IRRIGATION` unless soil is critically dry (`< min - 8%`).
  4. **Duplicate Schedule Protection:** Checks existing `Upcoming` schedules to prevent redundant cycles.
  5. **Soil & Temperature Modifiers:** Applies configurable `SOIL_TYPE_RULES` and `+20%` duration when ambient temperature reaches `>= 31 °C`.

### Water Analytics Formulas
- **Estimated Traditional Baseline:** `Smart Water Used × TRADITIONAL_WATER_BASELINE_FACTOR` (`1.25` default)
- **Estimated Water Saved:** `Estimated Traditional − Smart Water Used`
- **Water Efficiency (%):** `(Estimated Water Saved / Estimated Traditional) × 100`
- Responses explicitly include `is_estimate: true` and `data_completeness_note`.

---

## 7. REST API Reference

| Endpoint | Methods | Purpose |
| --- | --- | --- |
| `/api/health` | `GET` | App & SQLite DB health, demo mode & engine disclosure |
| `/api/dashboard`, `/api/dashboard/overview` | `GET` | 6 KPIs, 24h soil trends, weather, recommendation, schedules |
| `/api/farms`, `/api/farms/<id>` | `GET`, `POST`, `PUT`, `DELETE` | Full farm CRUD with safe crop dissociation |
| `/api/crops`, `/api/crops/<id>` | `GET`, `POST`, `PUT`, `DELETE` | Crop catalog & editable moisture thresholds |
| `/api/soil/readings`, `/api/sensor/readings`, `/api/sensor/history`, `/api/sensor/latest` | `GET`, `POST` | Historical reading ingestion, validation, date filtering & pagination |
| `/api/irrigation/recommendation`, `/api/irrigation/recommend` | `GET`, `POST` | Rule-based irrigation evaluation & persistence |
| `/api/irrigation/schedules`, `/api/irrigation/schedules/<id>` | `GET`, `POST`, `PUT`, `DELETE` | UTC-aware scheduling with duplicate guard |
| `/api/irrigation/schedules/<id>/execute`, `/cancel` | `POST` | Explicit execution (logs `IrrigationHistory`) or cancellation |
| `/api/weather` | `GET` | Live weather or labelled simulated fallback (`data_source`, `is_simulated`) |
| `/api/analytics`, `/api/analytics/water` | `GET` | Daily/weekly consumption & savings (`farm_id`, `crop_id`, `start_date`, `end_date`, `period`) |
| `/api/settings` | `GET`, `PUT` | Profile, notification alerts, units (`metric`/`imperial`), language (`en`/`hi`/`pa`) |

### Example Request & Response (`POST /api/irrigation/recommend`)
```json
// Request
{ "farm_id": 1 }

// Response (200 OK)
{
  "recommendation": {
    "status_code": "IRRIGATION_REQUIRED",
    "status": "Irrigation Required",
    "decision_method": "Rule-Based Recommendation Engine",
    "has_ml_confidence": false,
    "soil_moisture": 29.4,
    "crop_name": "Wheat",
    "optimal_moisture_range": [35.0, 60.0],
    "rain_probability": 10,
    "suggested_duration_min": 49,
    "estimated_water_quantity": 103000.0
  }
}
```

---

## 8. Testing

### Backend Automated Tests (`pytest`)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Production Build
```powershell
cd frontend
npm.cmd run build
```
