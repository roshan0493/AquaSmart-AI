from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone
import json
import math
import time
import requests
from flask import current_app
from app.extensions import db
from app.models.weather import WeatherData
from app.services.geo_soil_service import (
    fetch_india_drought_monitor_cdi,
    fetch_nasa_power_soil_wetness,
)


_WEATHER_CACHE: dict[tuple[float, float], tuple[float, dict]] = {}


def _wmo_to_label(code: int) -> str:
    if code == 0:
        return "Clear Sky"
    if code in (1, 2):
        return "Partly Cloudy"
    if code == 3:
        return "Overcast"
    if code in (45, 48):
        return "Morning Mist"
    if code in (51, 53, 55, 61, 63, 65, 80, 81, 82):
        return "Rain Showers"
    if code in (95, 96, 99):
        return "Thunderstorm"
    return "Partly Cloudy"


def _build_rain_alerts(forecast: list[dict]) -> list[dict]:
    alerts = []
    for day in forecast[:4]:
        if day["rain_probability_pct"] >= 60:
            alerts.append(
                {
                    "date": day["date"],
                    "day": day["day"],
                    "probability_pct": day["rain_probability_pct"],
                    "expected_mm": day["precipitation_mm"],
                    "severity": "high" if day["rain_probability_pct"] >= 75 else "moderate",
                    "message": (
                        f"Expected rainfall ({day['rain_probability_pct']}% chance, "
                        f"~{day['precipitation_mm']} mm) on {day['day']} — review scheduled irrigation."
                    ),
                }
            )
    return alerts


def _build_advisory(rain_prob: int, temp_c: float) -> str:
    if rain_prob >= 60:
        return "High rain probability detected. Consider delaying non-urgent irrigation cycles by 24–48 hours."
    if temp_c >= 32:
        return "Elevated ambient heat increases crop evapotranspiration. Prefer pre-dawn irrigation (05:00–06:30)."
    return "Moderate weather window. Proceed with rule-based moisture threshold irrigation."


def _simulated_weather(lat: float, lon: float, location_name: str) -> dict:
    now = datetime.now(timezone.utc)
    seed = abs(int((lat * 100) + (lon * 100))) % 15
    base_temp = 24.0 + (seed % 7)
    base_humidity = 54.0 + (seed % 14)
    base_rain = 14 + (seed * 3) % 40

    forecast = []
    conditions = [
        "Clear Sky",
        "Partly Cloudy",
        "Partly Cloudy",
        "Rain Showers",
        "Overcast",
        "Clear Sky",
        "Partly Cloudy",
    ]
    for i in range(7):
        dt = now + timedelta(days=i)
        wave = math.sin((i + seed) * 0.9)
        prob = max(5, min(88, int(base_rain + (25 if i == 3 else wave * 18))))
        precip = round(max(0.0, (prob - 45) * 0.25), 1)
        forecast.append(
            {
                "date": dt.strftime("%Y-%m-%d"),
                "day": dt.strftime("%a"),
                "temp_max_c": round(base_temp + 3.5 + wave * 2.1, 1),
                "temp_min_c": round(base_temp - 7.5 + wave * 1.4, 1),
                "rain_probability_pct": prob,
                "precipitation_mm": precip,
                "condition": "Rain Showers" if prob >= 60 else conditions[i % len(conditions)],
            }
        )

    rain_prob = forecast[0]["rain_probability_pct"]
    rain_mm = forecast[0]["precipitation_mm"]
    return {
        "data_source": "demo",
        "is_simulated": True,
        "weather_confidence": "simulated",
        "source_type": "simulated",
        "source_label": "Demo Mode · Simulated Weather Telemetry",
        "location": location_name,
        "latitude": lat,
        "longitude": lon,
        "current": {
            "temperature_c": round(base_temp, 1),
            "humidity_pct": round(base_humidity, 1),
            "rain_probability_pct": rain_prob,
            "rainfall_amount_mm": rain_mm,
            "wind_speed_kmh": round(10.5 + (seed % 8), 1),
            "condition": forecast[0]["condition"],
            "updated_at": now.isoformat(),
        },
        "forecast": forecast,
        "rain_alerts": _build_rain_alerts(forecast),
        "irrigation_advisory": _build_advisory(rain_prob, base_temp),
    }


def _fetch_open_meteo(lat: float, lon: float, location_name: str, api_url: str, timeout: float) -> dict | None:
    url = (
        f"{api_url}"
        f"?latitude={lat}&longitude={lon}"
        "&current=temperature_2m,relative_humidity_2m,precipitation_probability,precipitation,wind_speed_10m,weather_code"
        "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum"
        "&timezone=auto&forecast_days=7"
    )
    resp = requests.get(url, timeout=timeout)
    if resp.status_code != 200:
        return None
    data = resp.json()
    curr = data.get("current", {})
    daily = data.get("daily", {})
    dates = daily.get("time", [])
    tmax = daily.get("temperature_2m_max", [])
    tmin = daily.get("temperature_2m_min", [])
    rprob = daily.get("precipitation_probability_max", [])
    rsum = daily.get("precipitation_sum", [])
    wcode = daily.get("weather_code", [])

    forecast = []
    for idx, d in enumerate(dates):
        prob = int(rprob[idx]) if idx < len(rprob) and rprob[idx] is not None else 15
        forecast.append(
            {
                "date": d,
                "day": datetime.strptime(d, "%Y-%m-%d").strftime("%a"),
                "temp_max_c": round(float(tmax[idx]), 1) if idx < len(tmax) else 28.0,
                "temp_min_c": round(float(tmin[idx]), 1) if idx < len(tmin) else 16.0,
                "rain_probability_pct": prob,
                "precipitation_mm": round(float(rsum[idx]), 1) if idx < len(rsum) else 0.0,
                "condition": _wmo_to_label(wcode[idx] if idx < len(wcode) else 1),
            }
        )

    rain_prob = int(
        curr.get("precipitation_probability")
        if curr.get("precipitation_probability") is not None
        else (forecast[0]["rain_probability_pct"] if forecast else 12)
    )
    rain_mm = round(float(curr.get("precipitation") or (forecast[0]["precipitation_mm"] if forecast else 0.0)), 1)
    temp_c = round(float(curr.get("temperature_2m", 24.5)), 1)
    humidity_pct = round(float(curr.get("relative_humidity_2m", 58.0)), 1)
    wind_kmh = round(float(curr.get("wind_speed_10m", 11.2)), 1)
    cond = _wmo_to_label(curr.get("weather_code", 1))

    return {
        "data_source": "live",
        "is_simulated": False,
        "weather_confidence": "live_api",
        "source_type": "live_api",
        "source_label": "Open-Meteo Live Weather API",
        "location": location_name,
        "latitude": lat,
        "longitude": lon,
        "current": {
            "temperature_c": temp_c,
            "humidity_pct": humidity_pct,
            "rain_probability_pct": rain_prob,
            "rainfall_amount_mm": rain_mm,
            "wind_speed_kmh": wind_kmh,
            "condition": cond,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
        "forecast": forecast,
        "rain_alerts": _build_rain_alerts(forecast),
        "irrigation_advisory": _build_advisory(rain_prob, temp_c),
    }


def _fetch_openweathermap(lat: float, lon: float, location_name: str, api_url: str, api_key: str, timeout: float) -> dict | None:
    if not api_key:
        return None
    base = api_url or "https://api.openweathermap.org/data/2.5/forecast"
    resp = requests.get(
        base,
        params={"lat": lat, "lon": lon, "appid": api_key, "units": "metric"},
        timeout=timeout,
    )
    if resp.status_code != 200:
        return None
    data = resp.json()
    entries = data.get("list", [])
    if not entries:
        return None
    first = entries[0]
    temp_c = round(float(first["main"]["temp"]), 1)
    humidity = round(float(first["main"]["humidity"]), 1)
    wind_kmh = round(float(first["wind"]["speed"]) * 3.6, 1)
    rain_prob = int(round(float(first.get("pop", 0.0)) * 100))
    rain_mm = round(float(first.get("rain", {}).get("3h", 0.0)), 1)
    cond = first.get("weather", [{}])[0].get("description", "Clear Sky").title()

    daily_map: dict[str, list] = {}
    for item in entries:
        d_str = item["dt_txt"][:10]
        daily_map.setdefault(d_str, []).append(item)

    forecast = []
    for d_str, items in list(daily_map.items())[:7]:
        probs = [int(round(float(x.get("pop", 0.0)) * 100)) for x in items]
        temps = [float(x["main"]["temp"]) for x in items]
        rains = [float(x.get("rain", {}).get("3h", 0.0)) for x in items]
        forecast.append(
            {
                "date": d_str,
                "day": datetime.strptime(d_str, "%Y-%m-%d").strftime("%a"),
                "temp_max_c": round(max(temps), 1),
                "temp_min_c": round(min(temps), 1),
                "rain_probability_pct": max(probs),
                "precipitation_mm": round(sum(rains), 1),
                "condition": items[0].get("weather", [{}])[0].get("main", "Cloudy"),
            }
        )

    return {
        "data_source": "live",
        "is_simulated": False,
        "weather_confidence": "live_api",
        "source_type": "live_api",
        "source_label": "OpenWeatherMap Live API",
        "location": location_name,
        "latitude": lat,
        "longitude": lon,
        "current": {
            "temperature_c": temp_c,
            "humidity_pct": humidity,
            "rain_probability_pct": rain_prob,
            "rainfall_amount_mm": rain_mm,
            "wind_speed_kmh": wind_kmh,
            "condition": cond,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        },
        "forecast": forecast,
        "rain_alerts": _build_rain_alerts(forecast),
        "irrigation_advisory": _build_advisory(rain_prob, temp_c),
    }


def _fetch_station_observation(lat: float, lon: float) -> dict | None:
    """
    Fetches real-time ground weather station / METAR observation via wttr.in
    so current temperature, humidity, wind, and sky condition match live station reports
    (aligned with Google Weather station observations).
    """
    try:
        resp = requests.get(
            f"https://wttr.in/{lat:.3f},{lon:.3f}?format=j1",
            headers={"User-Agent": "curl/8.0"},
            timeout=3.8,
        )
        if resp.status_code == 200:
            curr_list = resp.json().get("current_condition") or []
            if curr_list:
                c = curr_list[0]
                temp_c = float(c["temp_C"])
                feels_c = float(c.get("FeelsLikeC", temp_c))
                humidity = float(c["humidity"])
                wind_kmh = float(c.get("windspeedKmph", 0.0))
                desc = (c.get("weatherDesc") or [{}])[0].get("value", "")
                obs_time = c.get("localObsDateTime") or c.get("observation_time")
                return {
                    "temperature_c": round(temp_c, 1),
                    "feels_like_c": round(feels_c, 1),
                    "humidity_pct": round(humidity, 1),
                    "wind_speed_kmh": round(wind_kmh, 1),
                    "condition": desc or None,
                    "observation_time": obs_time,
                }
    except Exception:
        pass
    return None


def get_weather_for_farm(
    lat: float,
    lon: float,
    location_name: str,
    farm_id: int | None = None,
    persist: bool = False,
) -> dict:
    key = (round(lat, 3), round(lon, 3))
    ttl = current_app.config.get("WEATHER_CACHE_TTL_SECONDS", 180)
    now_mono = time.monotonic()

    cached = _WEATHER_CACHE.get(key)
    if cached and (now_mono - cached[0]) < ttl:
        return cached[1]

    provider = current_app.config.get("WEATHER_PROVIDER", "open-meteo")
    api_url = current_app.config.get("WEATHER_API_URL", "")
    api_key = current_app.config.get("WEATHER_API_KEY", "")
    timeout = current_app.config.get("WEATHER_TIMEOUT_SECONDS", 7.5)
    demo_mode = current_app.config.get("DEMO_MODE", True)

    result = None
    if provider != "simulated":
        # Fetch Open-Meteo forecast, live METAR ground-station observation, IDM CDI, and NASA POWER in parallel
        with ThreadPoolExecutor(max_workers=4) as pool:
            f_om = (
                pool.submit(
                    _fetch_openweathermap, lat, lon, location_name, api_url, api_key, timeout
                )
                if provider == "openweathermap"
                else pool.submit(
                    _fetch_open_meteo,
                    lat,
                    lon,
                    location_name,
                    api_url or "https://api.open-meteo.com/v1/forecast",
                    timeout,
                )
            )
            f_station = (
                pool.submit(_fetch_station_observation, lat, lon)
                if not current_app.config.get("TESTING")
                else None
            )
            f_idm = (
                pool.submit(fetch_india_drought_monitor_cdi, lat, lon)
                if not current_app.config.get("TESTING")
                else None
            )
            f_nasa = (
                pool.submit(fetch_nasa_power_soil_wetness, lat, lon)
                if not current_app.config.get("TESTING")
                else None
            )

            try:
                result = f_om.result(timeout=timeout + 1.0)
            except Exception:
                result = None

            if result is None:
                if demo_mode or provider == "simulated":
                    result = _simulated_weather(lat, lon, location_name)
                else:
                    result = _simulated_weather(lat, lon, location_name)
                    result["source_label"] = "Fallback Simulated Weather (External API Unavailable)"

            if f_station is not None:
                try:
                    station = f_station.result(timeout=4.5)
                    if station:
                        result["current"]["temperature_c"] = station["temperature_c"]
                        result["current"]["feels_like_c"] = station["feels_like_c"]
                        result["current"]["humidity_pct"] = station["humidity_pct"]
                        result["current"]["wind_speed_kmh"] = station["wind_speed_kmh"]
                        if station["condition"]:
                            result["current"]["condition"] = station["condition"]
                        if station["observation_time"]:
                            result["current"]["observation_time"] = station["observation_time"]
                        result["source_label"] = "Live Ground Station + Open-Meteo Forecast"
                        result["irrigation_advisory"] = _build_advisory(
                            result["current"]["rain_probability_pct"],
                            station["temperature_c"],
                        )
                except Exception:
                    pass

            if f_idm is not None:
                try:
                    idm = f_idm.result(timeout=6.5)
                    if idm:
                        result["drought_monitor"] = idm
                except Exception:
                    pass

            if f_nasa is not None:
                try:
                    nasa = f_nasa.result(timeout=6.5)
                    if nasa:
                        result["satellite_soil"] = nasa
                except Exception:
                    pass
    else:
        result = _simulated_weather(lat, lon, location_name)

    _WEATHER_CACHE[key] = (now_mono, result)

    if persist:
        rec = WeatherData(
            farm_id=farm_id,
            temperature=result["current"]["temperature_c"],
            humidity=result["current"]["humidity_pct"],
            rainfall_probability=result["current"]["rain_probability_pct"],
            rainfall_amount=result["current"]["rainfall_amount_mm"],
            wind_speed=result["current"]["wind_speed_kmh"],
            weather_condition=result["current"]["condition"],
            data_source=result["data_source"],
            is_simulated=result["is_simulated"],
            forecast_json=json.dumps(result["forecast"]),
        )
        db.session.add(rec)
        db.session.commit()

    return result
