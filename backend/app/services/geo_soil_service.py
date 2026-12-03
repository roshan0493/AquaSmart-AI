from datetime import datetime, timedelta, timezone
import math
import re
import time
import requests
from flask import current_app

_GEO_CACHE: dict[str, tuple[float, dict]] = {}
_SOIL_CACHE: dict[tuple[float, float], tuple[float, dict]] = {}
_IDM_GRID_CACHE: dict[str, object] = {"ts": 0.0, "date": None, "points": []}
_NASA_CACHE: dict[tuple[float, float], tuple[float, dict]] = {}


# Documented ICAR / NBSS&LUP regional fallback classification when ISRIC SoilGrids times out
INDIAN_STATE_SOIL_FALLBACK = {
    "punjab": "Alluvial Loam",
    "haryana": "Alluvial Loam",
    "uttar pradesh": "Alluvial Loam",
    "bihar": "Alluvial Loam",
    "west bengal": "Alluvial Loam",
    "assam": "Alluvial Loam",
    "delhi": "Alluvial Loam",
    "maharashtra": "Black Cotton Soil",
    "madhya pradesh": "Black Cotton Soil",
    "gujarat": "Black Cotton Soil",
    "telangana": "Red & Black Loam",
    "andhra pradesh": "Red Sandy Loam",
    "karnataka": "Red Sandy Loam",
    "tamil nadu": "Red Sandy Loam",
    "kerala": "Laterite Clay Loam",
    "goa": "Laterite Clay Loam",
    "odisha": "Red & Laterite Loam",
    "chhattisgarh": "Red & Yellow Loam",
    "jharkhand": "Red Sandy Loam",
    "rajasthan": "Desert Sandy Loam",
    "himachal pradesh": "Mountain Silty Loam",
    "uttarakhand": "Mountain Silty Loam",
    "jammu and kashmir": "Mountain Silty Loam",
}


def geocode_location(location_str: str) -> dict | None:
    """
    Resolves ANY Indian city, town, village, district, state, or 6-digit PIN code
    into accurate latitude, longitude, state, district, elevation, and timezone.
    Uses Open-Meteo Geocoding API (IN-prioritized) + OpenStreetMap Nominatim (India).
    """
    raw = (location_str or "").strip()
    if not raw:
        return None

    key = raw.lower()
    now_m = time.monotonic()
    cached = _GEO_CACHE.get(key)
    if cached and (now_m - cached[0]) < 86400:
        return cached[1]

    is_pincode = bool(re.fullmatch(r"\d{6}", raw))
    candidates = [raw]
    if "," in raw:
        first_part = raw.split(",", 1)[0].strip()
        if first_part and first_part not in candidates:
            candidates.append(first_part)

    # 1. Open-Meteo Geocoding API (skip for pure numeric PIN codes)
    if not is_pincode:
        for q in candidates:
            try:
                resp = requests.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={
                        "name": q,
                        "count": 8,
                        "language": "en",
                        "countryCode": "IN",
                        "format": "json",
                    },
                    timeout=4.5,
                )
                results = resp.json().get("results") or [] if resp.status_code == 200 else []
                if not results:
                    # Retry without countryCode filter if user entered a non-Indian place or broader query
                    resp2 = requests.get(
                        "https://geocoding-api.open-meteo.com/v1/search",
                        params={"name": q, "count": 8, "language": "en", "format": "json"},
                        timeout=4.5,
                    )
                    results = resp2.json().get("results") or [] if resp2.status_code == 200 else []

                if results:
                    tokens = [t.strip().lower() for t in re.split(r"[,\s]+", raw) if t.strip()]
                    best = None
                    for item in results:
                        hay = f"{item.get('name', '')} {item.get('admin1', '')} {item.get('admin2', '')} {item.get('country', '')}".lower()
                        if item.get("country_code") == "IN" and len(tokens) > 1 and any(t in hay for t in tokens[1:]):
                            best = item
                            break
                    if not best:
                        best = next((r for r in results if r.get("country_code") == "IN"), results[0])

                    resolved = {
                        "latitude": round(float(best["latitude"]), 5),
                        "longitude": round(float(best["longitude"]), 5),
                        "name": best.get("name", q),
                        "state": best.get("admin1", ""),
                        "district": best.get("admin2", ""),
                        "country": best.get("country", "India"),
                        "elevation": best.get("elevation"),
                        "timezone": best.get("timezone") or "Asia/Kolkata",
                        "resolved_location": ", ".join(
                            p for p in [best.get("name"), best.get("admin1")] if p
                        )
                        or raw,
                        "geocode_source": "Open-Meteo Geocoding API",
                    }
                    _GEO_CACHE[key] = (now_m, resolved)
                    return resolved
            except Exception:
                pass

    # 2. OpenStreetMap Nominatim (handles 6-digit Indian PIN codes, villages, talukas, towns)
    nom_queries = [
        {"postalcode": raw, "country": "India", "format": "json", "addressdetails": 1, "limit": 1}
        if is_pincode
        else {"q": raw, "countrycodes": "in", "format": "json", "addressdetails": 1, "limit": 1}
    ]
    if not is_pincode:
        nom_queries.append({"q": raw, "format": "json", "addressdetails": 1, "limit": 1})

    for params in nom_queries:
        try:
            resp = requests.get(
                "https://nominatim.openstreetmap.org/search",
                params=params,
                headers={"User-Agent": "AquaSmartAI/1.0 (precision-irrigation-platform)"},
                timeout=5.5,
            )
            if resp.status_code == 200:
                items = resp.json()
                if items:
                    item = items[0]
                    addr = item.get("address", {})
                    state = addr.get("state", "")
                    city = (
                        addr.get("city")
                        or addr.get("town")
                        or addr.get("village")
                        or addr.get("suburb")
                        or addr.get("county")
                        or addr.get("state_district")
                        or raw
                    )
                    resolved = {
                        "latitude": round(float(item["lat"]), 5),
                        "longitude": round(float(item["lon"]), 5),
                        "name": city,
                        "state": state,
                        "district": addr.get("state_district", ""),
                        "country": addr.get("country", "India"),
                        "elevation": None,
                        "timezone": "Asia/Kolkata" if addr.get("country_code") == "in" else "UTC",
                        "resolved_location": ", ".join(p for p in [city, state] if p) or raw,
                        "geocode_source": "OpenStreetMap Nominatim (India)",
                    }
                    _GEO_CACHE[key] = (now_m, resolved)
                    return resolved
        except Exception:
            pass

    return None


def suggest_indian_locations(query: str) -> list[dict]:
    """Returns matching Indian places (cities, towns, districts) for autocomplete."""
    q = (query or "").strip()
    if len(q) < 2:
        return []
    try:
        resp = requests.get(
            "https://geocoding-api.open-meteo.com/v1/search",
            params={"name": q, "count": 8, "language": "en", "countryCode": "IN", "format": "json"},
            timeout=4.0,
        )
        if resp.status_code == 200:
            results = resp.json().get("results") or []
            return [
                {
                    "name": r.get("name"),
                    "state": r.get("admin1", ""),
                    "district": r.get("admin2", ""),
                    "latitude": round(float(r["latitude"]), 5),
                    "longitude": round(float(r["longitude"]), 5),
                    "label": ", ".join(
                        p for p in [r.get("name"), r.get("admin2"), r.get("admin1")] if p
                    ),
                }
                for r in results
            ]
    except Exception:
        pass
    return []


def _usda_texture_class(sand: float, silt: float, clay: float, state: str = "", lat: float = 0.0, lon: float = 0.0) -> str:
    """
    Maps sand/silt/clay % via USDA Soil Texture Triangle + Indian regional pedology
    (e.g., Deccan/Malwa Vertisol Black Cotton Soil vs Indo-Gangetic Alluvial Loam).
    """
    st = (state or "").lower()
    deccan_states = {"maharashtra", "madhya pradesh", "gujarat"}

    if clay >= 40:
        if st in deccan_states or (17.0 <= lat <= 24.5 and 70.0 <= lon <= 80.5):
            return "Black Cotton Soil"
        return "Clay"
    if clay >= 27 and clay < 40 and sand >= 20 and sand <= 45:
        if st in deccan_states and clay >= 34:
            return "Black Cotton Soil"
        return "Clay Loam"
    if clay >= 27 and sand < 20:
        return "Silty Clay Loam"
    if clay >= 20 and clay < 35 and silt < 28 and sand > 45:
        return "Sandy Clay Loam"
    if silt >= 50 and (clay >= 12 and clay < 27):
        return "Silty Loam"
    if silt >= 80 and clay < 12:
        return "Silty Loam"
    if sand >= 85:
        return "Sandy Soil"
    if sand >= 70:
        return "Red Sandy Loam" if lat < 21.0 else "Sandy Loam"
    if clay >= 7 and clay < 27 and silt >= 28 and silt < 50 and sand <= 52:
        return "Alluvial Loam" if st in {"punjab", "haryana", "uttar pradesh", "bihar", "west bengal", "assam", "delhi"} else "Loam"
    if sand >= 43:
        return "Red Sandy Loam" if lat < 21.0 else "Sandy Loam"
    return "Alluvial Loam"


def detect_soil_type_by_location(
    lat: float,
    lon: float,
    state: str = "",
    location: str = "",
) -> dict:
    """
    Automatically determines soil type & physical properties for (lat, lon) using
    ISRIC SoilGrids v2.0 REST API (250m resolution), falling back cleanly to
    ICAR / NBSS&LUP Indian regional soil classification if SoilGrids times out.
    """
    cache_key = (round(lat, 2), round(lon, 2))
    now_m = time.monotonic()
    cached = _SOIL_CACHE.get(cache_key)
    if cached and (now_m - cached[0]) < 86400:
        return cached[1]

    # 1. Live ISRIC SoilGrids v2.0 Query
    try:
        resp = requests.get(
            "https://rest.isric.org/soilgrids/v2.0/properties/query",
            params=[
                ("lon", round(lon, 4)),
                ("lat", round(lat, 4)),
                ("property", "clay"),
                ("property", "sand"),
                ("property", "silt"),
                ("property", "soc"),
                ("depth", "0-5cm"),
                ("value", "mean"),
            ],
            timeout=5.5,
        )
        if resp.status_code == 200:
            layers = resp.json().get("properties", {}).get("layers", [])
            props = {}
            for layer in layers:
                name = layer.get("name")
                depths = layer.get("depths") or []
                if depths:
                    val = depths[0].get("values", {}).get("mean")
                    if val is not None:
                        props[name] = float(val) / 10.0  # g/kg -> % (and dg/kg -> g/kg for soc)

            if "clay" in props and "sand" in props and "silt" in props:
                clay = round(props["clay"], 1)
                sand = round(props["sand"], 1)
                silt = round(props["silt"], 1)
                soc = round(props.get("soc", 6.5), 1)
                soil_type = _usda_texture_class(sand, silt, clay, state=state, lat=lat, lon=lon)
                out = {
                    "soil_type": soil_type,
                    "clay_pct": clay,
                    "sand_pct": sand,
                    "silt_pct": silt,
                    "soc_g_kg": soc,
                    "soil_source": "ISRIC SoilGrids v2.0 (250m Global Grid)",
                    "is_live_soil_api": True,
                }
                _SOIL_CACHE[cache_key] = (now_m, out)
                return out
    except Exception:
        pass

    # 2. Regional ICAR / NBSS&LUP Fallback by state/location/coordinates
    hay = f"{state} {location}".lower()
    matched_soil = None
    for st_key, s_type in INDIAN_STATE_SOIL_FALLBACK.items():
        if st_key in hay:
            matched_soil = s_type
            break

    if not matched_soil:
        if 25.0 <= lat <= 32.5 and 73.5 <= lon <= 88.5:
            matched_soil = "Alluvial Loam"
        elif 24.0 <= lat <= 30.0 and 69.5 <= lon <= 75.5:
            matched_soil = "Desert Sandy Loam"
        elif 17.5 <= lat <= 24.5 and 70.5 <= lon <= 80.5:
            matched_soil = "Black Cotton Soil"
        elif 8.0 <= lat <= 17.5 and 74.0 <= lon <= 84.0:
            matched_soil = "Red Sandy Loam"
        elif lat > 30.5:
            matched_soil = "Mountain Silty Loam"
        else:
            matched_soil = "Alluvial Loam"

    out = {
        "soil_type": matched_soil,
        "clay_pct": None,
        "sand_pct": None,
        "silt_pct": None,
        "soc_g_kg": None,
        "soil_source": "ICAR / NBSS&LUP Regional Agro-Ecological Classification",
        "is_live_soil_api": False,
    }
    _SOIL_CACHE[cache_key] = (now_m, out)
    return out


def fetch_india_drought_monitor_cdi(lat: float, lon: float) -> dict | None:
    """
    Fetches India Drought Monitor (indiadroughtmonitor.in, IIT Gandhinagar)
    weekly Combined Drought Index (CDI) 0.25-degree grid and finds the nearest cell.
    """
    # India bounding box guard
    if not (6.5 <= lat <= 37.5 and 67.5 <= lon <= 98.0):
        return None

    now_m = time.monotonic()
    if not _IDM_GRID_CACHE["points"] or (now_m - float(_IDM_GRID_CACHE["ts"])) > 21600:
        try:
            m_resp = requests.get(
                "https://indiadroughtmonitor.in/assets/interactive/cdi-manifest.js",
                timeout=5.0,
            )
            if m_resp.status_code == 200:
                dates = re.findall(r"\d{4}-\d{2}-\d{2}", m_resp.text)
                if dates:
                    latest_date = dates[-1]
                    ymd = latest_date.replace("-", "")
                    g_resp = requests.get(
                        f"https://indiadroughtmonitor.in/data/Drough_TS/CDI_{ymd}.txt",
                        timeout=6.0,
                    )
                    if g_resp.status_code == 200:
                        pts = []
                        for line in g_resp.text.splitlines():
                            parts = line.split()
                            if len(parts) >= 3:
                                try:
                                    pts.append((float(parts[0]), float(parts[1]), float(parts[2])))
                                except ValueError:
                                    continue
                        if pts:
                            _IDM_GRID_CACHE["ts"] = now_m
                            _IDM_GRID_CACHE["date"] = latest_date
                            _IDM_GRID_CACHE["points"] = pts
        except Exception:
            pass

    pts = _IDM_GRID_CACHE.get("points") or []
    if not pts:
        return None

    best_pt = min(pts, key=lambda p: (p[0] - lat) ** 2 + (p[1] - lon) ** 2)
    dist_deg = math.sqrt((best_pt[0] - lat) ** 2 + (best_pt[1] - lon) ** 2)
    if dist_deg > 1.0:
        return None

    cdi = round(best_pt[2], 3)
    if cdi >= -0.001:
        cat = "Normal / No Drought"
    elif cdi >= -0.5:
        cat = "D0 · Abnormally Dry"
    elif cdi >= -0.8:
        cat = "D1 · Moderate Drought"
    elif cdi >= -1.3:
        cat = "D2 · Severe Drought"
    elif cdi >= -1.6:
        cat = "D3 · Extreme Drought"
    else:
        cat = "D4 · Exceptional Drought"

    return {
        "cdi_value": cdi,
        "drought_category": cat,
        "grid_lat": best_pt[0],
        "grid_lon": best_pt[1],
        "dataset_date": _IDM_GRID_CACHE["date"],
        "source": "India Drought Monitor (IIT Gandhinagar CDI Grid)",
    }


def fetch_nasa_power_soil_wetness(lat: float, lon: float) -> dict | None:
    """
    Fetches NASA POWER Agroclimatology satellite surface (GWETTOP) & root-zone (GWETROOT)
    soil wetness for (lat, lon).
    """
    cache_key = (round(lat, 2), round(lon, 2))
    now_m = time.monotonic()
    cached = _NASA_CACHE.get(cache_key)
    if cached and (now_m - cached[0]) < 14400:
        return cached[1]

    end_dt = datetime.now(timezone.utc)
    start_dt = end_dt - timedelta(days=10)
    try:
        resp = requests.get(
            "https://power.larc.nasa.gov/api/temporal/daily/point",
            params={
                "parameters": "GWETTOP,GWETROOT,T2M,RH2M",
                "community": "AG",
                "longitude": round(lon, 4),
                "latitude": round(lat, 4),
                "start": start_dt.strftime("%Y%m%d"),
                "end": end_dt.strftime("%Y%m%d"),
                "format": "JSON",
            },
            timeout=6.0,
        )
        if resp.status_code == 200:
            params_data = resp.json().get("properties", {}).get("parameter", {})
            gwet_root = params_data.get("GWETROOT", {})
            gwet_top = params_data.get("GWETTOP", {})
            valid_dates = [
                d for d, v in sorted(gwet_root.items()) if v is not None and float(v) >= 0
            ]
            if valid_dates:
                last_d = valid_dates[-1]
                root_pct = round(float(gwet_root[last_d]) * 100.0, 1)
                top_val = gwet_top.get(last_d)
                top_pct = round(float(top_val) * 100.0, 1) if top_val is not None and float(top_val) >= 0 else root_pct
                out = {
                    "root_zone_wetness_pct": root_pct,
                    "surface_wetness_pct": top_pct,
                    "observation_date": last_d,
                    "source": "NASA POWER Agroclimatology (Satellite Soil Wetness)",
                }
                _NASA_CACHE[cache_key] = (now_m, out)
                return out
    except Exception:
        pass
    return None


def fetch_location_live_soil_and_weather(lat: float, lon: float) -> dict | None:
    """
    Fetches real-time Open-Meteo volumetric soil moisture (0-1cm, 3-9cm, 9-27cm),
    soil temperature, ambient temperature, and humidity for exact coordinates.
    """
    try:
        resp = requests.get(
            "https://api.open-meteo.com/v1/forecast",
            params={
                "latitude": round(lat, 4),
                "longitude": round(lon, 4),
                "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
                "hourly": "soil_moisture_0_to_1cm,soil_moisture_3_to_9cm,soil_moisture_9_to_27cm,soil_temperature_0cm,soil_temperature_6cm",
                "timezone": "auto",
                "forecast_days": 2,
            },
            timeout=6.5,
        )
        if resp.status_code == 200:
            data = resp.json()
            curr = data.get("current", {})
            hourly = data.get("hourly", {})
            times = hourly.get("time", [])
            sm_top = hourly.get("soil_moisture_0_to_1cm", [])
            sm_root = hourly.get("soil_moisture_3_to_9cm", [])
            sm_deep = hourly.get("soil_moisture_9_to_27cm", [])
            st_6 = hourly.get("soil_temperature_6cm", [])
            st_0 = hourly.get("soil_temperature_0cm", [])

            # Pick current hour index matching current.time[:13]
            curr_prefix = str(curr.get("time", ""))[:13]
            idx = 0
            for i, t in enumerate(times):
                if str(t).startswith(curr_prefix):
                    idx = i
                    break

            m_root = sm_root[idx] if idx < len(sm_root) and sm_root[idx] is not None else None
            m_deep = sm_deep[idx] if idx < len(sm_deep) and sm_deep[idx] is not None else m_root
            m_top = sm_top[idx] if idx < len(sm_top) and sm_top[idx] is not None else m_root

            if m_root is not None:
                # Convert m3/m3 volumetric fraction (typically 0.05..0.50) to % VWC
                vwc_pct = round(
                    ((float(m_root) * 0.65 + float(m_deep if m_deep is not None else m_root) * 0.35) * 100.0),
                    1,
                )
            else:
                vwc_pct = None

            soil_temp = (
                st_6[idx]
                if idx < len(st_6) and st_6[idx] is not None
                else (st_0[idx] if idx < len(st_0) else curr.get("temperature_2m"))
            )

            # Build last 24h hourly series for historical curve when syncing
            series = []
            limit = min(len(times), idx + 1)
            start_i = max(0, limit - 24)
            for j in range(start_i, limit):
                mr = sm_root[j] if j < len(sm_root) else None
                if mr is None:
                    continue
                series.append(
                    {
                        "time": times[j],
                        "moisture_pct": round(float(mr) * 100.0, 1),
                        "temperature_c": round(float(st_6[j] if j < len(st_6) and st_6[j] is not None else curr.get("temperature_2m", 25.0)), 1),
                    }
                )

            return {
                "moisture_pct": vwc_pct,
                "surface_moisture_pct": round(float(m_top) * 100.0, 1) if m_top is not None else vwc_pct,
                "soil_temperature_c": round(float(soil_temp), 1) if soil_temp is not None else round(float(curr.get("temperature_2m", 25.0)), 1),
                "ambient_temp_c": round(float(curr.get("temperature_2m", 25.0)), 1),
                "humidity_pct": round(float(curr.get("relative_humidity_2m", 55.0)), 1),
                "hourly_series": series,
                "source": "Open-Meteo Live Root-Zone Soil Moisture (3–27 cm)",
            }
    except Exception:
        pass
    return None
