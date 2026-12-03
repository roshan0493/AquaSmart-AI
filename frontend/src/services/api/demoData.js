const CROP_THRESHOLDS = {
  Wheat: { min: 35, max: 60 },
  Rice: { min: 55, max: 85 },
  Tomato: { min: 42, max: 68 },
  Cotton: { min: 32, max: 58 },
  Maize: { min: 38, max: 64 },
};

const pad = (n) => String(n).padStart(2, '0');
const fmtDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (base, delta) => {
  const d = new Date(base);
  d.setDate(d.getDate() + delta);
  return d;
};

const now = new Date();

function buildInitialDemoState() {
  const farms = [
    {
      id: 1,
      name: 'GreenValley North Plot',
      location: 'Ludhiana, Punjab',
      size_acres: 14.5,
      soil_type: 'Alluvial Loam',
      crop_name: 'Wheat',
      description: 'Demo plot fitted with 3 root-zone tensiometers and drip manifold.',
      latitude: 30.901,
      longitude: 75.8573,
      created_at: addDays(now, -60).toISOString(),
    },
    {
      id: 2,
      name: 'Satluj Basin Paddy Sector',
      location: 'Jalandhar, Punjab',
      size_acres: 22.0,
      soil_type: 'Clay Loam',
      crop_name: 'Rice',
      description: 'Demo basmati paddy zone managed with alternate wetting and drying.',
      latitude: 31.326,
      longitude: 75.5762,
      created_at: addDays(now, -45).toISOString(),
    },
    {
      id: 3,
      name: 'Sunrise Polyhouse & Ridge',
      location: 'Nashik, Maharashtra',
      size_acres: 8.2,
      soil_type: 'Red Sandy Loam',
      crop_name: 'Tomato',
      description: 'Demo drip tomato rows with humidity and root temperature sensors.',
      latitude: 19.9975,
      longitude: 73.7898,
      created_at: addDays(now, -30).toISOString(),
    },
    {
      id: 4,
      name: 'Malwa Black-Soil Estate',
      location: 'Bathinda, Punjab',
      size_acres: 18.0,
      soil_type: 'Black Cotton Soil',
      crop_name: 'Cotton',
      description: 'Demo deep black-soil cotton tract with threshold irrigation.',
      latitude: 30.211,
      longitude: 74.9455,
      created_at: addDays(now, -20).toISOString(),
    },
  ];

  const crops = [
    {
      id: 1,
      name: 'Wheat',
      crop_type: 'Cereal',
      growth_stage: 'Crown Root Initiation',
      water_requirement_mm: 420,
      optimal_moisture_min: 35,
      optimal_moisture_max: 60,
      farm_id: 1,
      farm_name: 'GreenValley North Plot',
      irrigation_status: 'Irrigation Due',
      is_custom: 0,
    },
    {
      id: 2,
      name: 'Rice',
      crop_type: 'Cereal',
      growth_stage: 'Tillering',
      water_requirement_mm: 950,
      optimal_moisture_min: 55,
      optimal_moisture_max: 85,
      farm_id: 2,
      farm_name: 'Satluj Basin Paddy Sector',
      irrigation_status: 'Optimal',
      is_custom: 0,
    },
    {
      id: 3,
      name: 'Tomato',
      crop_type: 'Horticulture',
      growth_stage: 'Flowering & Fruit Set',
      water_requirement_mm: 520,
      optimal_moisture_min: 42,
      optimal_moisture_max: 68,
      farm_id: 3,
      farm_name: 'Sunrise Polyhouse & Ridge',
      irrigation_status: 'Watch',
      is_custom: 0,
    },
    {
      id: 4,
      name: 'Cotton',
      crop_type: 'Fiber Crop',
      growth_stage: 'Boll Development',
      water_requirement_mm: 480,
      optimal_moisture_min: 32,
      optimal_moisture_max: 58,
      farm_id: 4,
      farm_name: 'Malwa Black-Soil Estate',
      irrigation_status: 'Optimal',
      is_custom: 0,
    },
    {
      id: 5,
      name: 'Maize',
      crop_type: 'Cereal',
      growth_stage: 'Vegetative V6',
      water_requirement_mm: 490,
      optimal_moisture_min: 38,
      optimal_moisture_max: 64,
      farm_id: 1,
      farm_name: 'GreenValley North Plot',
      irrigation_status: 'Scheduled',
      is_custom: 0,
    },
  ];

  const soilReadings = [];
  const baseM = [31.2, 62.8, 40.4, 45.6];
  const baseT = [24.2, 26.0, 27.6, 28.8];
  const baseH = [63, 75, 57, 52];
  let rid = 1;
  farms.forEach((f, idx) => {
    for (let h = 23; h >= 0; h--) {
      const dt = new Date(now.getTime() - h * 3600 * 1000);
      const m = Number((baseM[idx] + Math.sin(h * 0.6 + idx) * 2.1).toFixed(1));
      const t = Number((baseT[idx] + Math.cos(h * 0.4) * 1.6).toFixed(1));
      const hum = Number((baseH[idx] + Math.sin(h * 0.5) * 3.0).toFixed(1));
      soilReadings.push({
        id: rid++,
        sensor_id: `DEMO-SNS-${101 + idx}`,
        farm_id: f.id,
        farm_name: f.name,
        crop_name: f.crop_name,
        moisture_pct: m,
        temperature_c: t,
        humidity_pct: hum,
        condition: classifyCondition(m, f.crop_name),
        connection_status: 'online',
        recorded_at: dt.toISOString().slice(0, 16),
      });
    }
  });

  const schedules = [
    {
      id: 1,
      farm_id: 1,
      farm_name: 'GreenValley North Plot',
      crop_name: 'Wheat',
      scheduled_date: fmtDate(addDays(now, 1)),
      scheduled_time: '05:30',
      duration_minutes: 45,
      water_quantity_liters: 7800,
      status: 'Upcoming',
      source: 'Demo Rule Engine',
      notes: 'Simulated morning cycle for moisture deficit',
    },
    {
      id: 2,
      farm_id: 3,
      farm_name: 'Sunrise Polyhouse & Ridge',
      crop_name: 'Tomato',
      scheduled_date: fmtDate(addDays(now, 2)),
      scheduled_time: '06:00',
      duration_minutes: 35,
      water_quantity_liters: 4100,
      status: 'Upcoming',
      source: 'Manual',
      notes: 'Simulated drip zone flowering support',
    },
    {
      id: 3,
      farm_id: 2,
      farm_name: 'Satluj Basin Paddy Sector',
      crop_name: 'Rice',
      scheduled_date: fmtDate(addDays(now, 4)),
      scheduled_time: '05:00',
      duration_minutes: 60,
      water_quantity_liters: 14200,
      status: 'Upcoming',
      source: 'Demo Rule Engine',
      notes: 'Simulated AWD refill target',
    },
    {
      id: 4,
      farm_id: 4,
      farm_name: 'Malwa Black-Soil Estate',
      crop_name: 'Cotton',
      scheduled_date: fmtDate(addDays(now, -1)),
      scheduled_time: '06:15',
      duration_minutes: 40,
      water_quantity_liters: 8400,
      status: 'Completed',
      source: 'Demo Rule Engine',
      notes: 'Simulated completed cycle',
    },
    {
      id: 5,
      farm_id: 2,
      farm_name: 'Satluj Basin Paddy Sector',
      crop_name: 'Rice',
      scheduled_date: fmtDate(addDays(now, -2)),
      scheduled_time: '07:00',
      duration_minutes: 45,
      water_quantity_liters: 10800,
      status: 'Cancelled',
      source: 'Demo Rule Engine',
      notes: 'Simulated rain-forecast cancellation',
    },
  ];

  const waterLogs = [];
  for (let d = 29; d >= 0; d--) {
    const dt = fmtDate(addDays(now, -d));
    farms.forEach((f, idx) => {
      const trad = Math.round(4800 + idx * 900 + ((d * 317) % 1400));
      const smart = Math.round(trad * (0.62 + (idx % 2) * 0.05));
      waterLogs.push({
        farm_id: f.id,
        log_date: dt,
        smart_liters: smart,
        traditional_liters: trad,
        duration_minutes: Math.round(smart / 170),
      });
    });
  }

  const settings = {
    user_name: 'Arjun Singh Gill',
    user_email: 'arjun.gill@aquasmart.ai',
    user_role: 'Lead Agronomist',
    organization: 'GreenValley Precision Farms (Demo)',
    rain_alerts: 1,
    low_moisture_alerts: 1,
    schedule_reminders: 1,
    units: 'metric',
    language: 'en',
  };

  return { farms, crops, soilReadings, schedules, waterLogs, settings, nextId: 100 };
}

function classifyCondition(moisture, cropName) {
  const t = CROP_THRESHOLDS[cropName] || { min: 36, max: 64 };
  if (moisture < t.min - 8 || moisture > t.max + 12) return 'critical';
  if (moisture < t.min || moisture > t.max) return 'warning';
  return 'normal';
}

export const demoStore = buildInitialDemoState();

export function getDemoWeather(farmId) {
  const farm = demoStore.farms.find((f) => f.id === Number(farmId)) || demoStore.farms[0];
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const forecast = Array.from({ length: 7 }).map((_, i) => {
    const d = addDays(now, i);
    const rainProb = i === 3 ? 72 : i === 4 ? 64 : 14 + ((i * 9) % 24);
    return {
      date: fmtDate(d),
      day: days[d.getDay()],
      temp_max_c: Number((27.5 + Math.sin(i) * 2.2).toFixed(1)),
      temp_min_c: Number((16.5 + Math.cos(i) * 1.4).toFixed(1)),
      rain_probability_pct: rainProb,
      precipitation_mm: rainProb >= 60 ? Number(((rainProb - 45) * 0.28).toFixed(1)) : 0,
      condition: rainProb >= 60 ? 'Rain Showers' : i % 2 === 0 ? 'Clear Sky' : 'Partly Cloudy',
    };
  });

  return {
    source_type: 'simulated',
    source_label: 'Demo Mode · Simulated Weather Telemetry',
    location: farm ? farm.location : 'Ludhiana, Punjab',
    latitude: farm?.latitude || 30.901,
    longitude: farm?.longitude || 75.8573,
    current: {
      temperature_c: 26.4,
      humidity_pct: 58,
      rain_probability_pct: forecast[0].rain_probability_pct,
      wind_speed_kmh: 11.8,
      condition: forecast[0].condition,
      updated_at: new Date().toISOString().slice(0, 16),
    },
    forecast,
    rain_alerts: forecast
      .filter((f) => f.rain_probability_pct >= 60)
      .map((f) => ({
        date: f.date,
        day: f.day,
        probability_pct: f.rain_probability_pct,
        expected_mm: f.precipitation_mm,
        severity: f.rain_probability_pct >= 75 ? 'high' : 'moderate',
        message: `Simulated forecast: ${f.rain_probability_pct}% rain chance (~${f.precipitation_mm} mm) on ${f.day} — delay irrigation.`,
      })),
    irrigation_advisory:
      'Demo weather window is clear over the next 48 hours; proceed with moisture-threshold scheduling.',
  };
}

export function getDemoRecommendation(farmId) {
  const farm = demoStore.farms.find((f) => f.id === Number(farmId)) || demoStore.farms[0];
  const readings = demoStore.soilReadings.filter((r) => r.farm_id === farm.id);
  const latest = readings[readings.length - 1] || { moisture_pct: 38, temperature_c: 26 };
  const thresh = CROP_THRESHOLDS[farm.crop_name] || { min: 36, max: 64 };
  const weather = getDemoWeather(farm.id);
  const rainProb = Math.max(
    weather.current.rain_probability_pct,
    weather.forecast[1]?.rain_probability_pct || 0
  );
  const needsWater = latest.moisture_pct < thresh.min;

  let status = 'Irrigation Not Required';
  let duration = 0;
  let liters = 0;
  let explanation = `Simulated soil moisture (${latest.moisture_pct}%) is inside the ${farm.crop_name} optimal range (${thresh.min}%–${thresh.max}%).`;

  if (needsWater && rainProb >= 60) {
    status = 'Irrigation Delayed';
    explanation = `Simulated soil moisture (${latest.moisture_pct}%) is below ${thresh.min}%, but ${rainProb}% forecast rain triggers an automatic delay.`;
  } else if (needsWater) {
    status = 'Irrigation Required';
    duration = Math.max(25, Math.round((thresh.min + 6 - latest.moisture_pct) * 4.2));
    liters = Math.round(farm.size_acres * duration * 145);
    explanation = `Simulated soil moisture (${latest.moisture_pct}%) is ${(thresh.min - latest.moisture_pct).toFixed(1)}% below the ${farm.crop_name} minimum (${thresh.min}%). Rule engine recommends ${duration} min (~${liters.toLocaleString()} L).`;
  }

  return {
    engine_type: 'rule_based',
    engine_label: 'Demo Rule-Based Agronomy Engine (Simulated — No Trained ML Model)',
    has_ml_confidence: false,
    status,
    recommended_datetime: `${fmtDate(addDays(now, 1))} 05:30`,
    suggested_duration_min: duration,
    recommended_water_liters: liters,
    farm_id: farm.id,
    farm_name: farm.name,
    crop_name: farm.crop_name,
    current_moisture_pct: latest.moisture_pct,
    optimal_moisture_range: [thresh.min, thresh.max],
    rain_probability_pct: rainProb,
    weather_source_type: 'simulated',
    explanation,
    rules_evaluated: [
      {
        rule: 'Soil Moisture Deficit Check',
        measured: `${latest.moisture_pct}% VWC`,
        threshold: `Target ${thresh.min}%–${thresh.max}% for ${farm.crop_name}`,
        triggered: needsWater,
      },
      {
        rule: 'Rainfall Delay Override',
        measured: `${rainProb}% rain probability`,
        threshold: 'Delay if ≥ 60%',
        triggered: rainProb >= 60,
      },
      {
        rule: 'Heat Evapotranspiration Modifier',
        measured: `${weather.current.temperature_c}°C ambient`,
        threshold: 'Increase cycle +20% if ≥ 31°C',
        triggered: weather.current.temperature_c >= 31,
      },
    ],
  };
}

export function getDemoKrishiMitraReply(message, preferredLang = 'auto') {
  const msg = (message || '').trim();
  const lower = msg.toLowerCase();

  let lang = preferredLang !== 'auto' ? preferredLang : 'en';
  if (preferredLang === 'auto') {
    if (/[\u0A00-\u0A7F]/.test(msg)) lang = 'pa';
    else if (/[\u0900-\u097F]/.test(msg)) lang = 'hi';
    else if (/(kaise|kya|batao|jode|khet|fasal|gehu|mitti|paani)/.test(lower)) lang = 'hi';
    else if (/(kiven|daso|kanak|jhone)/.test(lower)) lang = 'pa';
  }

  let intent = 'general';
  if (/(add farm|new farm|farm detail|खेत|ਖੇਤ|khet)/.test(lower)) intent = 'farm';
  else if (/(wheat|rice|tomato|cotton|maize|crop|threshold|गेहूं|धान|फसल|ਕਣਕ|ਝੋਨਾ|ਫ਼ਸਲ)/.test(lower)) intent = 'crop';
  else if (/(moisture|soil|sensor|humidity|नमी|मिट्टी|ਨਮੀ|ਮਿੱਟੀ)/.test(lower)) intent = 'soil';
  else if (/(irrigat|schedule|recommend|सिंचाई|ਸਿੰਚਾਈ)/.test(lower)) intent = 'irrigation';
  else if (/(weather|rain|forecast|मौसम|बारिश|ਮੌਸਮ|ਮੀਂਹ)/.test(lower)) intent = 'weather';
  else if (/(analytic|water saved|efficiency|बचत|ਬੱਚਤ)/.test(lower)) intent = 'analytics';

  const farmLines = demoStore.farms
    .map((f) => {
      const rs = demoStore.soilReadings.filter((r) => r.farm_id === f.id);
      const last = rs[rs.length - 1];
      return `• **${f.name}** (${f.location}): ${f.crop_name} · ${last ? `${last.moisture_pct}%` : '--'}`;
    })
    .join('\n');

  const actionsMap = {
    farm: [{ label: 'Open My Farms', route: '/dashboard/farms' }],
    crop: [{ label: 'Open Crop Management', route: '/dashboard/crops' }],
    soil: [{ label: 'Open Soil Monitoring', route: '/dashboard/soil' }],
    irrigation: [{ label: 'Open Irrigation Scheduler', route: '/dashboard/irrigation' }],
    weather: [{ label: 'Open Weather Insights', route: '/dashboard/weather' }],
    analytics: [{ label: 'Open Water Analytics', route: '/dashboard/analytics' }],
    general: [
      { label: 'Dashboard Overview', route: '/dashboard' },
      { label: 'My Farms', route: '/dashboard/farms' },
    ],
  };

  let reply = '';
  if (lang === 'hi') {
    reply =
      intent === 'farm'
        ? `नमस्ते! मैं **कृषिमित्र AI (Demo Mode)** हूँ।\n\n1. **मेरे खेत (My Farms)** खोलें।\n2. **Add Farm** पर क्लिक करें और नाम, स्थान, एकड़, मिट्टी और फसल भरें।\n\n**आपके डेमो खेत:**\n${farmLines}`
        : `नमस्ते! मैं **कृषिमित्र AI (Demo Mode)** हूँ।\n\n**खेतों की सिम्युलेटेड स्थिति:**\n${farmLines}\n\nआप फसलों (Wheat, Rice, Tomato, Cotton, Maize), मिट्टी की नमी, मौसम और सिंचाई के बारे में कुछ भी पूछ सकते हैं।`;
  } else if (lang === 'pa') {
    reply =
      intent === 'farm'
        ? `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ **ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ AI (Demo Mode)** ਹਾਂ।\n\n1. **ਮੇਰੇ ਖੇਤ (My Farms)** ਖੋਲ੍ਹੋ।\n2. **Add Farm** ਦਬਾ ਕੇ ਖੇਤ ਦਾ ਨਾਮ, ਟਿਕਾਣਾ, ਰਕਬਾ, ਮਿੱਟੀ ਅਤੇ ਫ਼ਸਲ ਭਰੋ।\n\n**ਤੁਹਾਡੇ ਡੈਮੋ ਖੇਤ:**\n${farmLines}`
        : `ਸਤ ਸ੍ਰੀ ਅਕਾਲ! ਮੈਂ **ਕ੍ਰਿਸ਼ੀਮਿੱਤਰ AI (Demo Mode)** ਹਾਂ।\n\n**ਖੇਤਾਂ ਦੀ ਸਿਮੂਲੇਟਡ ਸਥਿਤੀ:**\n${farmLines}\n\nਫ਼ਸਲਾਂ, ਮਿੱਟੀ ਦੀ ਨਮੀ, ਮੌਸਮ ਜਾਂ ਸਿੰਚਾਈ ਬਾਰੇ ਕੁਝ ਵੀ ਪੁੱਛੋ।`;
  } else {
    const rec = getDemoRecommendation(demoStore.farms[0]?.id);
    reply =
      intent === 'farm'
        ? `Namaste! I am **KrishiMitra AI (Demo Mode)**.\n\n1. Open **My Farms** from the sidebar.\n2. Click **Add Farm** and enter Farm Name, Location, Size (Acres), Soil Type, and Crop.\n3. Click **Save** to initialize soil telemetry.\n\n**Demo Farms:**\n${farmLines}`
        : intent === 'crop'
        ? `Namaste! Supported crops & configurable demo moisture ranges:\n\n• **Wheat**: 35%–60%\n• **Rice**: 55%–85%\n• **Tomato**: 42%–68%\n• **Cotton**: 32%–58%\n• **Maize**: 38%–64%\n• Plus **Custom Crops** in **Crop Management**.`
        : `Namaste! I am **KrishiMitra AI (Demo Mode)**.\n\n**Demo Farm Moisture Snapshot:**\n${farmLines}\n\n**Rule Engine Guidance:** ${rec.status} — ${rec.explanation}`;
  }

  return {
    assistant_name: 'KrishiMitra AI',
    language: lang,
    intent,
    reply,
    actions: actionsMap[intent] || actionsMap.general,
    source: 'demo_simulated',
  };
}

export { classifyCondition };
