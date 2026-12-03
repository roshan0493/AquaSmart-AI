import os
import re
import requests
from flask import current_app
from app.models.crop import Crop
from app.models.farm import Farm
from app.models.irrigation import IrrigationSchedule
from app.models.sensor import SensorReading
from app.services.analytics_service import compute_water_analytics
from app.services.recommendation_engine import generate_recommendation
from app.services.weather_service import get_weather_for_farm


SUPPORTED_CROP_GUIDES = {
    "wheat": {
        "en": "Wheat (Cereal): Typical configurable moisture band 35%–60% (target ~48%), ~420 mm seasonal demand. Watch Crown Root Initiation (~21 days after sowing) and Heading stages.",
        "hi": "गेहूं (Wheat): आदर्श नमी सीमा 35%–60% (लक्ष्य ~48%), मौसमी जल आवश्यकता ~420 mm। ताज जड़ (CRI) और बाली निकलने की अवस्था में समय पर सिंचाई ज़रूरी है।",
        "pa": "ਕਣਕ (Wheat): ਨਮੀ ਸੀਮਾ 35%–60% (ਟੀਚਾ ~48%), ਮੌਸਮੀ ਪਾਣੀ ਲੋੜ ~420 mm। ਜੜ੍ਹ ਫੁਟਣ (CRI) ਅਤੇ ਸਿੱਟੇ ਨਿਕਲਣ ਵੇਲੇ ਸਿੰਚਾਈ ਬਹੁਤ ਜ਼ਰੂਰੀ ਹੈ।",
    },
    "rice": {
        "en": "Rice (Paddy): Typical configurable moisture band 55%–85% (target ~70%), ~950 mm seasonal demand. Alternate Wetting & Drying (AWD) saves water while protecting tillering.",
        "hi": "धान / चावल (Rice): आदर्श नमी सीमा 55%–85% (लक्ष्य ~70%), जल आवश्यकता ~950 mm। बारी-बारी से गीला और सूखा (AWD) तरीका अपनाने से काफी पानी बचता है।",
        "pa": "ਝੋਨਾ (Rice): ਨਮੀ ਸੀਮਾ 55%–85% (ਟੀਚਾ ~70%), ਪਾਣੀ ਦੀ ਲੋੜ ~950 mm। ਵਾਰੀ-ਵਾਰੀ ਸੁਕਾਉਣ-ਭਿਓਣ (AWD) ਤਰੀਕੇ ਨਾਲ ਕਾਫ਼ੀ ਪਾਣੀ ਬਚਦਾ ਹੈ।",
    },
    "tomato": {
        "en": "Tomato (Horticulture): Typical configurable moisture band 42%–68% (target ~55%), ~520 mm demand. Drip irrigation prevents blossom-end rot and leaf fungal stress during flowering.",
        "hi": "टमाटर (Tomato): आदर्श नमी सीमा 42%–68% (लक्ष्य ~55%), जल आवश्यकता ~520 mm। फूल और फल बनते समय ड्रिप सिंचाई सबसे बेहतर रहती है।",
        "pa": "ਟਮਾਟਰ (Tomato): ਨਮੀ ਸੀਮਾ 42%–68% (ਟੀਚਾ ~55%), ਪਾਣੀ ਦੀ ਲੋੜ ~520 mm। ਫੁੱਲ ਅਤੇ ਫਲ ਲੱਗਣ ਵੇਲੇ ਡ੍ਰਿਪ ਸਿੰਚਾਈ ਸਭ ਤੋਂ ਵਧੀਆ ਰਹਿੰਦੀ ਹੈ।",
    },
    "cotton": {
        "en": "Cotton (Fiber Crop): Typical configurable moisture band 32%–58% (target ~45%), ~480 mm demand. Avoid waterlogging during early growth; prioritize boll development.",
        "hi": "कपास / नरमा (Cotton): आदर्श नमी सीमा 32%–58% (लक्ष्य ~45%), जल आवश्यकता ~480 mm। शुरुआती अवस्था में जलभराव से बचें और टिंडे बनते समय नमी बनाए रखें।",
        "pa": "ਕਪਾਹ / ਨਰਮਾ (Cotton): ਨਮੀ ਸੀਮਾ 32%–58% (ਟੀਚਾ ~45%), ਪਾਣੀ ਦੀ ਲੋੜ ~480 mm। ਸ਼ੁਰੂ ਵਿੱਚ ਪਾਣੀ ਖੜ੍ਹਾ ਨਾ ਹੋਣ ਦਿਓ ਅਤੇ ਟੀਂਡੇ ਬਣਨ ਵੇਲੇ ਨਮੀ ਬਰਕਰਾਰ ਰੱਖੋ।",
    },
    "maize": {
        "en": "Maize (Corn): Typical configurable moisture band 38%–64% (target ~51%), ~490 mm demand. Critical moisture sensitivity occurs at knee-high V6, tasseling, and silking.",
        "hi": "मक्का (Maize): आदर्श नमी सीमा 38%–64% (लक्ष्य ~51%), जल आवश्यकता ~490 mm। घुटने तक ऊंचाई (V6) और भुट्टे निकलते समय नमी की कमी न होने दें।",
        "pa": "ਮੱਕੀ (Maize): ਨਮੀ ਸੀਮਾ 38%–64% (ਟੀਚਾ ~51%), ਪਾਣੀ ਦੀ ਲੋੜ ~490 mm। V6 ਪੜਾਅ ਅਤੇ ਛੱਲੀਆਂ ਨਿਕਲਣ ਵੇਲੇ ਨਮੀ ਪੂਰੀ ਰੱਖੋ।",
    },
}


def detect_language(message: str, preferred_lang: str = "auto") -> str:
    if preferred_lang and preferred_lang != "auto":
        return preferred_lang

    # Unicode script detection for Indian & global languages
    if re.search(r"[\u0A00-\u0A7F]", message):
        return "pa"
    if re.search(r"[\u0900-\u097F]", message):
        return "hi"
    if re.search(r"[\u0B80-\u0BFF]", message):
        return "ta"
    if re.search(r"[\u0C00-\u0C7F]", message):
        return "te"
    if re.search(r"[\u0A80-\u0AFF]", message):
        return "gu"
    if re.search(r"[\u0980-\u09FF]", message):
        return "bn"

    lower = message.lower()
    punjabi_roman = ("khet", "sinchai", "paani", "pani", "kanak", "jhone", "fasal", "kiven", "kidda", "daso", "mitti")
    hindi_roman = ("kaise", "kya", "batao", "jode", "fasal", "gehu", "chawal", "tamatar", "kapas", "makka", "barish", "mausam", "nami", "kitna")
    if any(w in lower for w in punjabi_roman) and any(w in lower for w in ("kiven", "daso", "kanak", "jhone", "kidda")):
        return "pa"
    if any(w in lower for w in hindi_roman):
        return "hi"
    if any(w in lower for w in ("cómo", "como", "riego", "cultivo", "humedad", "hola", "granja")):
        return "es"
    if any(w in lower for w in ("comment", "bonjour", "irrigation", "humidité", "ferme", "culture")):
        return "fr"
    return "en"


def _gather_farm_context() -> dict:
    farms = Farm.query.order_by(Farm.id.asc()).all()
    crops = Crop.query.order_by(Crop.id.asc()).all()
    upcoming = (
        IrrigationSchedule.query.filter_by(status="Upcoming")
        .order_by(IrrigationSchedule.scheduled_date.asc(), IrrigationSchedule.scheduled_time.asc())
        .limit(5)
        .all()
    )

    farm_summaries = []
    for f in farms:
        latest = (
            SensorReading.query.filter_by(farm_id=f.id)
            .order_by(SensorReading.timestamp.desc(), SensorReading.id.desc())
            .first()
        )
        farm_summaries.append(
            {
                "id": f.id,
                "name": f.farm_name,
                "location": f.location,
                "area": f.area,
                "area_unit": f.area_unit,
                "soil_type": f.soil_type,
                "crop": f.primary_crop_name,
                "moisture": latest.moisture_percentage if latest else None,
                "temperature": latest.temperature if latest else None,
                "condition": latest.condition if latest else "unknown",
            }
        )

    primary_farm = farms[0] if farms else None
    weather = (
        get_weather_for_farm(
            primary_farm.latitude, primary_farm.longitude, primary_farm.location, farm_id=primary_farm.id
        )
        if primary_farm
        else None
    )
    recommendation = (
        generate_recommendation(farm_id=primary_farm.id, weather_override=weather, persist=False)
        if primary_farm
        else None
    )
    analytics = compute_water_analytics(period="30d")

    return {
        "farms": farm_summaries,
        "crops": [c.to_dict() for c in crops],
        "upcoming": [s.to_dict() for s in upcoming],
        "weather": weather,
        "recommendation": recommendation,
        "analytics": analytics["summary"],
    }


def _try_gemini_reply(message: str, lang: str, ctx: dict) -> str | None:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None
    try:
        system_context = (
            "You are KrishiMitra AI, the Indian agricultural assistant inside AquaSmart AI. "
            f"Reply fully and clearly in the user's language (detected/requested code: {lang}). "
            "Guide the user on crops, soil moisture, adding farms, irrigation scheduling, weather, and water analytics. "
            "Be honest: AquaSmart AI uses a deterministic Rule-Based Recommendation Engine (no ML model). "
            f"Live workspace snapshot: {ctx}"
        )
        url = (
            "https://generativelanguage.googleapis.com/v1beta/models/"
            f"gemini-2.0-flash:generateContent?key={api_key}"
        )
        resp = requests.post(
            url,
            json={
                "contents": [
                    {"role": "user", "parts": [{"text": f"{system_context}\n\nUser question: {message}"}]}
                ]
            },
            timeout=6.0,
        )
        if resp.status_code == 200:
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text")
            )
            if text:
                return text.strip()
    except Exception:
        return None
    return None


def _build_actions(intent: str) -> list[dict]:
    mapping = {
        "farm": [{"label": "Open My Farms", "route": "/dashboard/farms"}],
        "crop": [{"label": "Open Crop Management", "route": "/dashboard/crops"}],
        "soil": [{"label": "Open Soil Monitoring", "route": "/dashboard/soil"}],
        "irrigation": [{"label": "Open Irrigation Scheduler", "route": "/dashboard/irrigation"}],
        "weather": [{"label": "Open Weather Insights", "route": "/dashboard/weather"}],
        "analytics": [{"label": "Open Water Analytics", "route": "/dashboard/analytics"}],
        "settings": [{"label": "Open Settings", "route": "/dashboard/settings"}],
        "general": [
            {"label": "Dashboard Overview", "route": "/dashboard"},
            {"label": "My Farms", "route": "/dashboard/farms"},
            {"label": "Soil Monitoring", "route": "/dashboard/soil"},
        ],
    }
    return mapping.get(intent, mapping["general"])


def _detect_intent(msg: str) -> str:
    m = msg.lower()
    if any(k in m for k in ("add farm", "new farm", "farm detail", "create farm", "edit farm", "delete farm", "खेत जोड़", "खेत", "ਖੇਤ", "khet", "granja", "ferme")):
        return "farm"
    if any(k in m for k in ("wheat", "rice", "tomato", "cotton", "maize", "crop", "custom crop", "threshold", "गेहूं", "धान", "टमाटर", "कपास", "मक्का", "फसल", "ਕਣਕ", "ਝੋਨਾ", "ਟਮਾਟਰ", "ਕਪਾਹ", "ਮੱਕੀ", "ਫ਼ਸਲ", "fasal", "cultivo")):
        return "crop"
    if any(k in m for k in ("moisture", "soil", "sensor", "humidity", "gauge", "simulate", "नमी", "मिट्टी", "सेंसर", "ਨਮੀ", "ਮਿੱਟੀ", "ਸੈਂਸਰ", "mitti", "nami", "humedad")):
        return "soil"
    if any(k in m for k in ("irrigat", "schedule", "water when", "recommend", "calendar", "सिंचाई", "अनुसूची", "सलाह", "ਸਿੰਚਾਈ", "ਸ਼ਡਿਊਲ", "paani", "sinchai", "riego")):
        return "irrigation"
    if any(k in m for k in ("weather", "rain", "forecast", "wind", "मौसम", "बारिश", "ਮੌਸਮ", "ਮੀਂਹ", "barish", "mausam")):
        return "weather"
    if any(k in m for k in ("analytic", "water saved", "efficiency", "traditional", "consumption", "बचत", "विश्लेषण", "ਬੱਚਤ", "ਪਾਣੀ")):
        return "analytics"
    if any(k in m for k in ("language", "hindi", "punjabi", "unit", "setting", "metric", "imperial", "भाषा", "सेटिंग", "ਭਾਸ਼ਾ", "ਸੈਟਿੰਗ")):
        return "settings"
    return "general"


def generate_krishimitra_reply(message: str, preferred_lang: str = "auto") -> dict:
    cleaned = (message or "").strip()
    if not cleaned:
        cleaned = "hello"

    lang = detect_language(cleaned, preferred_lang)
    ctx = _gather_farm_context()
    intent = _detect_intent(cleaned)
    actions = _build_actions(intent)

    # Try external LLM only if GEMINI_API_KEY is explicitly configured
    llm_reply = _try_gemini_reply(cleaned, lang, ctx)
    if llm_reply:
        return {
            "assistant_name": "KrishiMitra AI",
            "language": lang,
            "intent": intent,
            "reply": llm_reply,
            "actions": actions,
            "source": "gemini_grounded" if not current_app.config.get("DEMO_MODE") else "gemini_demo_grounded",
        }

    farms = ctx["farms"]
    rec = ctx["recommendation"]
    weather = ctx["weather"]
    analytics = ctx["analytics"]

    farm_lines_en = "\n".join(
        f"• **{f['name']}** ({f['location']}): {f['crop']} on {f['soil_type']} · "
        f"Moisture {f['moisture']}%" if f["moisture"] is not None else f"• **{f['name']}**: No reading"
        for f in farms
    ) or "• No farms registered yet."

    farm_lines_hi = "\n".join(
        f"• **{f['name']}** ({f['location']}): {f['crop']} ({f['soil_type']}) · नमी {f['moisture']}%"
        for f in farms
    ) or "• अभी कोई खेत दर्ज नहीं है।"

    farm_lines_pa = "\n".join(
        f"• **{f['name']}** ({f['location']}): {f['crop']} ({f['soil_type']}) · ਨਮੀ {f['moisture']}%"
        for f in farms
    ) or "• ਹਜੇ ਕੋਈ ਖੇਤ ਦਰਜ ਨਹੀਂ ਹੈ।"

    lower = cleaned.lower()

    # Check if user asked about a specific crop
    specific_crop = next((c for c in SUPPORTED_CROP_GUIDES if c in lower), None)
    if any(w in lower for w in ("गेहूं", "ਕਣਕ")):
        specific_crop = "wheat"
    elif any(w in lower for w in ("धान", "चावल", "ਝੋਨਾ")):
        specific_crop = "rice"
    elif any(w in lower for w in ("टमाटर", "ਟਮਾਟਰ")):
        specific_crop = "tomato"
    elif any(w in lower for w in ("कपास", "नरमा", "ਕਪਾਹ")):
        specific_crop = "cotton"
    elif any(w in lower for w in ("मक्का", "ਮੱਕੀ")):
        specific_crop = "maize"

    if lang == "hi":
        reply = _reply_hindi(intent, specific_crop, ctx, farm_lines_hi, rec, weather, analytics)
    elif lang == "pa":
        reply = _reply_punjabi(intent, specific_crop, ctx, farm_lines_pa, rec, weather, analytics)
    elif lang in ("es", "fr", "ta", "te", "gu", "bn", "mr"):
        reply = _reply_multilingual_bridge(lang, intent, ctx, farm_lines_en, rec, weather, analytics)
    else:
        reply = _reply_english(intent, specific_crop, ctx, farm_lines_en, rec, weather, analytics)

    return {
        "assistant_name": "KrishiMitra AI",
        "language": lang,
        "intent": intent,
        "reply": reply,
        "actions": actions,
        "source": "rule_grounded_demo" if current_app.config.get("DEMO_MODE") else "rule_grounded_db",
    }


def _reply_english(intent, specific_crop, ctx, farm_lines, rec, weather, analytics) -> str:
    if specific_crop:
        guide = SUPPORTED_CROP_GUIDES[specific_crop]["en"]
        return (
            f"Namaste! I am **KrishiMitra AI**. Here is the crop guidance you asked for:\n\n"
            f"• {guide}\n\n"
            "To customize thresholds for this crop:\n"
            "1. Open **Crop Management** from the sidebar.\n"
            "2. Click **Edit** on the crop (or **Add Crop** for custom crops).\n"
            "3. Set **Min**, **Optimal**, and **Max Optimal Moisture (%)** — our Rule-Based Engine immediately uses your updated values."
        )

    if intent == "farm":
        return (
            "Namaste! Here is how to **add and manage farm details** in AquaSmart AI:\n\n"
            "1. Open **My Farms** in the sidebar.\n"
            "2. Click **Add Farm** (top right).\n"
            "3. Fill in: **Farm Name**, **Location**, **Farm Size (Acres)**, **Soil Type** (Alluvial Loam, Clay Loam, Red Sandy Loam, Black Cotton Soil, or Silty Loam), **Selected Crop**, and optional **Description**.\n"
            "4. Click **Save** — AquaSmart AI automatically registers the plot and initializes soil telemetry.\n\n"
            f"**Your current farms ({len(ctx['farms'])}):**\n{farm_lines}"
        )

    if intent == "crop":
        guides = "\n".join(f"• {v['en']}" for v in SUPPORTED_CROP_GUIDES.values())
        return (
            f"Namaste! AquaSmart AI supports **Wheat, Rice, Tomato, Cotton, Maize**, and **Custom Crops** with editable moisture thresholds:\n\n"
            f"{guides}\n\n"
            "Open **Crop Management** to add a custom crop, update growth stages, or fine-tune moisture limits."
        )

    if intent == "soil":
        return (
            f"Namaste! Here is your **live soil moisture & sensor telemetry**:\n\n"
            f"{farm_lines}\n\n"
            "**How soil status works:**\n"
            "• **Normal**: Inside your crop's configured min–max range.\n"
            "• **Warning**: Slightly outside the configured band.\n"
            "• **Critical**: More than 8% below minimum (urgent watering check).\n\n"
            "You can test live readings anytime on **Soil Monitoring** by clicking **Simulate Sensor Reading**."
        )

    if intent == "irrigation":
        rec_block = (
            f"• **Current Decision ({rec['farm_name']} · {rec['crop_name']})**: **{rec['status']}**\n"
            f"• **Soil Moisture**: {rec['current_moisture_pct']}% (Target {rec['optimal_moisture_range'][0]}%–{rec['optimal_moisture_range'][1]}%)\n"
            f"• **Suggested Timing & Duration**: {rec['recommended_datetime']} · {rec['suggested_duration_min']} min\n"
            f"• **Method**: {rec['decision_method']} (deterministic rules — no fake ML claims)\n"
            f"• **Reason**: {rec['explanation']}"
            if rec
            else "No farms available yet to generate a recommendation."
        )
        return (
            f"Namaste! Here is your **Rule-Based Irrigation Guidance**:\n\n{rec_block}\n\n"
            "**How to schedule:** Open **Irrigation Scheduler**, click **Create Schedule from Rule Engine** or click any date on the Monthly/Weekly calendar."
        )

    if intent == "weather":
        if not weather:
            return "No weather telemetry available yet. Add a farm first in **My Farms**."
        c = weather["current"]
        return (
            f"Namaste! **Weather Insights for {weather['location']}** ({weather['source_label']}):\n\n"
            f"• **Condition**: {c['condition']} · **{c['temperature_c']} °C**\n"
            f"• **Humidity**: {c['humidity_pct']}% · **Wind**: {c['wind_speed_kmh']} km/h\n"
            f"• **Rain Probability**: {c['rain_probability_pct']}%\n"
            f"• **Advisory**: {weather['irrigation_advisory']}\n\n"
            "If forecasted rainfall reaches **>= 60%** with **>= 4.0 mm** expected rain, our Rule Engine recommends delaying non-critical cycles."
        )

    if intent == "analytics":
        return (
            "Namaste! Here is your **Water Consumption & Estimated Savings Summary (30 Days)**:\n\n"
            f"• **Smart Water Used**: {analytics['smart_liters']:,.0f} L (Daily avg {analytics['daily_avg_liters']:,.0f} L)\n"
            f"• **Estimated Traditional Baseline (×{analytics['baseline_factor']})**: {analytics['traditional_liters']:,.0f} L\n"
            f"• **Estimated Water Saved**: {analytics['saved_liters']:,.0f} L (**{analytics['efficiency_pct']}% efficiency**)\n\n"
            f"Note: {analytics['data_completeness_note']}"
        )

    if intent == "settings":
        return (
            "Namaste! In **Settings** you can:\n\n"
            "• Switch interface language between **English**, **हिन्दी (Hindi)**, and **ਪੰਜਾਬੀ (Punjabi)**.\n"
            "• Switch units between **Metric** (°C, Liters, Hectares) and **Imperial** (°F, Gallons, Acres).\n"
            "• Toggle Rain Alerts, Low Moisture Warnings, and Schedule Reminders.\n"
            "• You can also switch my chat voice/text language anytime from the dropdown right above!"
        )

    return (
        "Namaste! I am **KrishiMitra AI**, your AquaSmart agricultural guide.\n\n"
        f"**Live Farm Snapshot ({len(ctx['farms'])} farms):**\n{farm_lines}\n\n"
        f"**Top Recommendation:** {rec['status'] if rec else 'N/A'} — {rec['explanation'] if rec else ''}\n\n"
        "**Ask me anything in text or voice (in any language):**\n"
        "• How to add a farm or edit soil/crop details\n"
        "• Wheat, Rice, Tomato, Cotton, Maize, or custom crop moisture thresholds\n"
        "• Current soil moisture, weather rain alerts, irrigation schedules, or water savings"
    )


def _reply_hindi(intent, specific_crop, ctx, farm_lines, rec, weather, analytics) -> str:
    if specific_crop:
        guide = SUPPORTED_CROP_GUIDES[specific_crop]["hi"]
        return (
            f"नमस्ते! मैं **कृषिमित्र AI** हूँ। आपकी फसल से जुड़ी जानकारी:\n\n"
            f"• {guide}\n\n"
            "नमी सीमा बदलने के लिए **फसल प्रबंधन (Crop Management)** में जाएं, फसल पर **संपादित करें (Edit)** चुनें और न्यूनतम, आदर्श व अधिकतम नमी सेट करें।"
        )

    if intent == "farm":
        return (
            "नमस्ते! AquaSmart AI में **नया खेत जोड़ने और प्रबंधित करने** का तरीका:\n\n"
            "1. साइडबार से **मेरे खेत (My Farms)** खोलें।\n"
            "2. **खेत जोड़ें (Add Farm)** बटन दबाएं।\n"
            "3. **खेत का नाम**, **स्थान**, **आकार (एकड़)**, **मिट्टी का प्रकार**, और **फसल** चुनें।\n"
            "4. **सहेजें (Save)** दबाते ही सेंसर निगरानी और सिंचाई सुझाव सक्रिय हो जाते हैं।\n\n"
            f"**आपके दर्ज खेत ({len(ctx['farms'])}):**\n{farm_lines}"
        )

    if intent == "crop":
        guides = "\n".join(f"• {v['hi']}" for v in SUPPORTED_CROP_GUIDES.values())
        return (
            "नमस्ते! AquaSmart AI में **गेहूं, धान, टमाटर, कपास, मक्का** और **कस्टम फसलें** समर्थित हैं:\n\n"
            f"{guides}\n\n"
            "**फसल प्रबंधन** में जाकर आप कस्टम फसल जोड़ सकते हैं और विकास चरण व नमी सीमा बदल सकते हैं।"
        )

    if intent == "soil":
        return (
            f"नमस्ते! आपकी **मिट्टी की नमी और सेंसर स्थिति**:\n\n{farm_lines}\n\n"
            "• **Normal**: फसल की आदर्श नमी सीमा के भीतर।\n"
            "• **Warning**: सीमा से थोड़ा कम या अधिक।\n"
            "• **Critical**: न्यूनतम सीमा से 8% से अधिक कम — तुरंत सिंचाई जांच करें।\n\n"
            "लाइव परीक्षण के लिए **मिट्टी निगरानी (Soil Monitoring)** में **Simulate Sensor Reading** दबाएं।"
        )

    if intent == "irrigation":
        rec_text = (
            f"• **निर्णय ({rec['farm_name']} · {rec['crop_name']})**: **{rec['status']}**\n"
            f"• **वर्तमान नमी**: {rec['current_moisture_pct']}% (लक्ष्य {rec['optimal_moisture_range'][0]}%–{rec['optimal_moisture_range'][1]}%)\n"
            f"• **सुझाया गया समय व अवधि**: {rec['recommended_datetime']} · {rec['suggested_duration_min']} मिनट\n"
            f"• **नियम कारण**: {rec['explanation']}"
            if rec
            else "कोई खेत उपलब्ध नहीं है।"
        )
        return (
            f"नमस्ते! **नियम-आधारित सिंचाई सलाह (Rule-Based Engine)**:\n\n{rec_text}\n\n"
            "आप **सिंचाई अनुसूची (Irrigation Scheduler)** में कैलेंडर से नई सिंचाई निर्धारित कर सकते हैं।"
        )

    if intent == "weather":
        if not weather:
            return "मौसम डेटा के लिए कृपया पहले **मेरे खेत** में एक खेत जोड़ें।"
        c = weather["current"]
        return (
            f"नमस्ते! **{weather['location']} का मौसम** ({weather['source_label']}):\n\n"
            f"• **स्थिति**: {c['condition']} · **{c['temperature_c']} °C**\n"
            f"• **नमी**: {c['humidity_pct']}% · **हवा**: {c['wind_speed_kmh']} km/h\n"
            f"• **बारिश की संभावना**: {c['rain_probability_pct']}%\n"
            f"• **सलाह**: 60% से अधिक बारिश की संभावना होने पर नियम इंजन अनावश्यक सिंचाई को टालने की सलाह देता है।"
        )

    if intent == "analytics":
        return (
            "नमस्ते! **पिछले 30 दिनों का जल विश्लेषण**:\n\n"
            f"• **स्मार्ट सिंचाई उपयोग**: {analytics['smart_liters']:,.0f} L\n"
            f"• **अनुमानित पारंपरिक खपत (×{analytics['baseline_factor']})**: {analytics['traditional_liters']:,.0f} L\n"
            f"• **अनुमानित जल बचत**: {analytics['saved_liters']:,.0f} L (**{analytics['efficiency_pct']}% दक्षता**)"
        )

    return (
        "नमस्ते! मैं **कृषिमित्र AI** हूँ — आपका स्मार्ट कृषि सहायक।\n\n"
        f"**खेतों की ताज़ा स्थिति ({len(ctx['farms'])} खेत):**\n{farm_lines}\n\n"
        "आप मुझसे लिखकर या बोलकर किसी भी भाषा में पूछ सकते हैं:\n"
        "• नया खेत कैसे जोड़ें या जानकारी कैसे बदलें\n"
        "• गेहूं, धान, टमाटर, कपास, मक्का और कस्टम फसलों की नमी सीमा\n"
        "• मिट्टी की नमी, मौसम चेतावनी, सिंचाई कैलेंडर और पानी की बचत"
    )


def _reply_punjabi(intent, specific_crop, ctx, farm_lines, rec, weather, analytics) -> str:
    if specific_crop:
        guide = SUPPORTED_CROP_GUIDES[specific_crop]["pa"]
        return (
            f"ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ **ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ AI** ਹਾਂ। ਤੁਹਾਡੀ ਫ਼ਸਲ ਬਾਰੇ ਪੂਰੀ ਜਾਣਕਾਰੀ:\n\n"
            f"• {guide}\n\n"
            "ਨਮੀ ਸੀਮਾ ਬਦਲਣ ਲਈ **ਫ਼ਸਲ ਪ੍ਰਬੰਧਨ (Crop Management)** ਖੋਲ੍ਹ ਕੇ **Edit** ਦਬਾਓ।"
        )

    if intent == "farm":
        return (
            "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! AquaSmart AI ਵਿੱਚ **ਨਵਾਂ ਖੇਤ ਜੋੜਨ** ਦਾ ਤਰੀਕਾ:\n\n"
            "1. ਸਾਈਡਬਾਰ ਤੋਂ **ਮੇਰੇ ਖੇਤ (My Farms)** ਖੋਲ੍ਹੋ।\n"
            "2. **ਖੇਤ ਸ਼ਾਮਲ ਕਰੋ (Add Farm)** ਬਟਨ ਦਬਾਓ।\n"
            "3. **ਖੇਤ ਦਾ ਨਾਮ**, **ਟਿਕਾਣਾ**, **ਰਕਬਾ (ਏਕੜ)**, **ਮਿੱਟੀ ਦੀ ਕਿਸਮ** ਅਤੇ **ਫ਼ਸਲ** ਭਰੋ।\n"
            "4. **Save** ਦਬਾਉਂਦੇ ਹੀ ਸੈਂਸਰ ਨਿਗਰਾਨੀ ਸ਼ੁਰੂ ਹੋ ਜਾਵੇਗੀ।\n\n"
            f"**ਤੁਹਾਡੇ ਦਰਜ ਖੇਤ ({len(ctx['farms'])}):**\n{farm_lines}"
        )

    if intent == "crop":
        guides = "\n".join(f"• {v['pa']}" for v in SUPPORTED_CROP_GUIDES.values())
        return (
            "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! AquaSmart AI ਵਿੱਚ **ਕਣਕ, ਝੋਨਾ, ਟਮਾਟਰ, ਕਪਾਹ, ਮੱਕੀ** ਅਤੇ **ਕਸਟਮ ਫ਼ਸਲਾਂ** ਸ਼ਾਮਲ ਹਨ:\n\n"
            f"{guides}\n\n"
            "**ਫ਼ਸਲ ਪ੍ਰਬੰਧਨ** ਵਿੱਚ ਜਾ ਕੇ ਤੁਸੀਂ ਨਵੀਂ ਫ਼ਸਲ ਜੋੜ ਸਕਦੇ ਹੋ ਅਤੇ ਨਮੀ ਸੀਮਾ ਸੈੱਟ ਕਰ ਸਕਦੇ ਹੋ।"
        )

    if intent == "soil":
        return (
            f"ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਤੁਹਾਡੇ ਖੇਤਾਂ ਦੀ **ਮਿੱਟੀ ਦੀ ਨਮੀ ਅਤੇ ਸੈਂਸਰ ਸਥਿਤੀ**:\n\n{farm_lines}\n\n"
            "• **Normal**: ਫ਼ਸਲ ਦੀ ਸਹੀ ਨਮੀ ਸੀਮਾ ਦੇ ਅੰਦਰ।\n"
            "• **Warning**: ਸੀਮਾ ਤੋਂ ਥੋੜ੍ਹੀ ਘੱਟ ਜਾਂ ਵੱਧ।\n"
            "• **Critical**: ਘੱਟੋ-ਘੱਟ ਸੀਮਾ ਤੋਂ 8% ਤੋਂ ਵੱਧ ਘੱਟ।\n\n"
            "**ਮਿੱਟੀ ਨਿਗਰਾਨੀ** ਪੰਨੇ ਤੇ **Simulate Sensor Reading** ਨਾਲ ਲਾਈਵ ਟੈਸਟ ਕਰੋ।"
        )

    if intent == "irrigation":
        rec_text = (
            f"• **ਫੈਸਲਾ ({rec['farm_name']} · {rec['crop_name']})**: **{rec['status']}**\n"
            f"• **ਮੌਜੂਦਾ ਨਮੀ**: {rec['current_moisture_pct']}% (ਟੀਚਾ {rec['optimal_moisture_range'][0]}%–{rec['optimal_moisture_range'][1]}%)\n"
            f"• **ਸਮਾਂ ਅਤੇ ਮਿਆਦ**: {rec['recommended_datetime']} · {rec['suggested_duration_min']} ਮਿੰਟ"
            if rec
            else "ਕੋਈ ਖੇਤ ਮੌਜੂਦ ਨਹੀਂ ਹੈ।"
        )
        return (
            f"ਸਤ ਸ੍ਰੀ ਅਕਾਲ! **ਨਿਯਮ-ਆਧਾਰਿਤ ਸਿੰਚਾਈ ਸਲਾਹ**:\n\n{rec_text}\n\n"
            "**ਸਿੰਚਾਈ ਸ਼ਡਿਊਲਰ** ਵਿੱਚ ਕੈਲੰਡਰ ਤੋਂ ਨਵੀਂ ਸਿੰਚਾਈ ਤਹਿ ਕੀਤੀ ਜਾ ਸਕਦੀ ਹੈ।"
        )

    if intent == "weather":
        if not weather:
            return "ਮੌਸਮ ਜਾਣਕਾਰੀ ਲਈ ਪਹਿਲਾਂ **ਮੇਰੇ ਖੇਤ** ਵਿੱਚ ਖੇਤ ਸ਼ਾਮਲ ਕਰੋ।"
        c = weather["current"]
        return (
            f"ਸਤ ਸ੍ਰੀ ਅਕਾਲ! **{weather['location']} ਦਾ ਮੌਸਮ**:\n\n"
            f"• **ਹਾਲਤ**: {c['condition']} · **{c['temperature_c']} °C**\n"
            f"• **ਨਮੀ**: {c['humidity_pct']}% · **ਹਵਾ**: {c['wind_speed_kmh']} km/h\n"
            f"• **ਮੀਂਹ ਦੀ ਸੰਭਾਵਨਾ**: {c['rain_probability_pct']}%\n"
            "• ਜੇ ਮੀਂਹ ਦੀ ਸੰਭਾਵਨਾ 60% ਤੋਂ ਵੱਧ ਹੋਵੇ ਤਾਂ ਸਿੰਚਾਈ ਰੋਕਣ ਦੀ ਸਲਾਹ ਦਿੱਤੀ ਜਾਂਦੀ ਹੈ।"
        )

    if intent == "analytics":
        return (
            "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! **30 ਦਿਨਾਂ ਦਾ ਪਾਣੀ ਵਿਸ਼ਲੇਸ਼ਣ**:\n\n"
            f"• **ਸਮਾਰਟ ਪਾਣੀ ਵਰਤੋਂ**: {analytics['smart_liters']:,.0f} L\n"
            f"• **ਅੰਦਾਜ਼ਨ ਰਵਾਇਤੀ ਖਪਤ**: {analytics['traditional_liters']:,.0f} L\n"
            f"• **ਅੰਦਾਜ਼ਨ ਪਾਣੀ ਬੱਚਤ**: {analytics['saved_liters']:,.0f} L (**{analytics['efficiency_pct']}%**)"
        )

    return (
        "ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ **ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ AI** ਹਾਂ — ਤੁਹਾਡਾ ਸਮਾਰਟ ਖੇਤੀ ਸਹਾਇਕ।\n\n"
        f"**ਖੇਤਾਂ ਦੀ ਤਾਜ਼ਾ ਸਥਿਤੀ ({len(ctx['farms'])} ਖੇਤ):**\n{farm_lines}\n\n"
        "ਤੁਸੀਂ ਲਿਖ ਕੇ ਜਾਂ ਬੋਲ ਕੇ ਖੇਤਾਂ, ਫ਼ਸਲਾਂ, ਮਿੱਟੀ ਦੀ ਨਮੀ, ਮੌਸਮ ਅਤੇ ਸਿੰਚਾਈ ਬਾਰੇ ਕੁਝ ਵੀ ਪੁੱਛ ਸਕਦੇ ਹੋ।"
    )


def _reply_multilingual_bridge(lang, intent, ctx, farm_lines, rec, weather, analytics) -> str:
    greetings = {
        "es": "¡Hola! Soy **KrishiMitra AI**, tu asistente agrícola en AquaSmart AI.",
        "fr": "Bonjour ! Je suis **KrishiMitra AI**, votre assistant agricole sur AquaSmart AI.",
        "mr": "नमस्कार! मी **कृषिमित्र AI** आहे — तुमचा AquaSmart शेती सहाय्यक.",
        "ta": "வணக்கம்! நான் **KrishiMitra AI**, உங்கள் AquaSmart AI வேளாண் உதவியாளர்.",
        "te": "నమస్కారం! నేను **KrishiMitra AI**, మీ AquaSmart AI వ్యవసాయ సహాయకుడిని.",
        "gu": "નમસ્તે! હું **કૃષિમિત્ર AI** છું — તમારો AquaSmart ખેતી સહાયક.",
        "bn": "নমস্কার! আমি **কৃষিমিত্র AI**, আপনার AquaSmart AI কৃষি সহায়ক।",
    }
    head = greetings.get(lang, "Namaste! I am **KrishiMitra AI**.")
    base_en = _reply_english(intent, None, ctx, farm_lines, rec, weather, analytics)
    return f"{head}\n\n{base_en}"
