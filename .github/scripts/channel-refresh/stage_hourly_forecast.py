#!/usr/bin/env python3
"""Stage Battaglia hourly-forecast.json for the farm point (P28).

Run by the Channel/International 15-min cron (weatherstar-channel-intl-15min-refresh)
as a staged Battaglia file, alongside farm-data.json, zone-forecast.txt,
regional-metars.xml, regional-map-metars.xml, outlook.json, monthly-precip.json.

SOURCE (single, farm point only): Open-Meteo hourly forecast for
CALABASH-FARM AT BRUNSWICK (33.92N 78.57W):
https://api.open-meteo.com/v1/forecast?latitude=33.92&longitude=-78.57
  &hourly=temperature_2m,apparent_temperature,relative_humidity_2m,
    dew_point_2m,precipitation_probability,weather_code,
    wind_speed_10m,wind_direction_10m
  &daily=sunrise,sunset&temperature_unit=fahrenheit&wind_speed_unit=mph
  &precipitation_unit=inch&timezone=America%2FNew_York&forecast_days=3
No key is needed (public API, NOT Troy's credential).

WHY OPEN-METEO (Troy's decision 2026-11-23 ~7:52 PM — "Match"): the
Channel/International hourly screen (hourly.mjs parseForecast) reads
this same Open-Meteo forecast, while this script used to read the NWS
hourly forecast (ILM 68,59) — and the two disagreed. On Nov 23 the NWS
called "Slight Chance Rain Showers" (pop 15–17%) at 7/10/11 PM and
midnight while Open-Meteo called overcast with pop 1–4% and no rain
icon anywhere, so Battaglia's hourly showed rain and Channel's did not.
Troy's standing rule (Nov 17) is that Battaglia's hourly matches his
Channel/International emulators exactly 100%, so this script now reads
the SAME source the Channel hourly reads. The NWS stays the source for
the Local Forecast words (zone-forecast.txt) — only the hourly rows
change source, and only so the two hourly screens agree.

FILE (24 hourly rows, next 24 hours from the current hour):
  { "station": "KNCCAROL120", "location": "CALABASH-FARM AT BRUNSWICK",
    "generatedAt": "2026-11-23T19:55:00-05:00", "updateTime": "<fetch UTC>",
    "source": "Open-Meteo hourly 33.92,-78.57 (same source as Channel/International hourly)",
    "hours": [ { "hourLabel": "7 PM", "weekday": "Mon", "tempF": 63,
                 "feelsLikeF": 63, "dewpointF": 63, "relativeHumidity": 100,
                 "shortForecast": "Cloudy", "windDir": null, "windSpeedMph": 0,
                 "pop": 1, "isDaytime": false,
                 "iconCode": "ovc",
                 "iconUrl": "../4000-netbymatt-preview/images/icons/regional-maps/Cloudy.gif" }, ... ] }

WMO weather_code -> staged iconCode (the codes _P28HourlyIconUrl in
twc3.js understands) -> the images/r/*.gif the Channel hourly shows
for the same code (icons.mjs getWeatherRegionalIconFromIconLink):
  0 Clear -> skc / Sunny.gif (night original Clear.gif)
  1 Mainly clear -> few / Sunny.gif (night Mostly-Clear.gif)
  2 Partly cloudy -> sct / Partly-Cloudy.gif (night Mostly-Clear.gif)
  3 Overcast -> ovc / Cloudy.gif
  45/48 Fog -> fog / Fog.gif
  51 Light drizzle -> light_drizzle / Scattered-Showers-1994-2.gif
    (night Scattered-Showers-Night.gif)
  53/55 Drizzle -> rain / Shower.gif
  56/57 Freezing drizzle -> fzra / Freezing-Rain-1992.gif
  61/63/65 Rain -> rain / Shower.gif
  66/67 Freezing rain -> fzra / Freezing-Rain-1992.gif
  71 Slight snow -> light_snow / Light-Snow.gif
  73/75 Snow -> snow / Heavy-Snow.gif
  77 Snow grains -> sleet / Sleet.gif
  80 Rain showers (slight) -> rain / Shower.gif
  81/82 Rain showers -> rain_showers / Rain-1992.gif
  85 Slight snow showers -> snow_showers_lt /
    Scattered-Snow-Showers-1994-2.gif (night Light-Snow.gif)
  86 Heavy snow showers -> snow_showers /
    Scattered-Snow-Showers-1994-2.gif (night Heavy-Snow.gif)
  95 Thunderstorm -> tsra / Thunderstorm.gif
  96/99 Thunderstorm with hail -> tsra_hail / ThunderSnow.gif

Rules (Troy's standing rules):
  - Whole numbers (temp, feels-like, dewpoint, humidity, wind, PoP);
    wind direction always in front of speed; 0 mph reads "Calm" with no
    direction (the app renders that, windDir null).
  - "feelsLikeF" is Open-Meteo's own apparent_temperature for the hour
    (the same value the Channel hourly shows as LIKE) — NOT a locally
    computed heat index / wind chill. The app shows it as LIKE always
    (Battaglia ?v=125); the Channel shows it only when it differs.
  - "isDaytime" is computed from Open-Meteo's own daily sunrise/sunset
    for the farm (sunrise <= hour < sunset), never from the viewer's
    clock — the same farm-solar rule the Channel hourly uses.
  - "iconUrl" is the images/r/*.gif the app actually draws for the
    hour's code + day/night (see gif_for, mirroring _P28HourlyIconUrl).
  - NWS hourly carries no wind-gust field and neither does Open-Meteo's
    hourly wind_speed_10m, so hourly rows show sustained wind only —
    same as the Channel.

SAFETY: on any fetch/parse failure, or fewer than 24 usable periods,
exit non-zero WITHOUT touching the staged file — the cron keeps the
previous file (values up to 15 min stale). A file whose generatedAt is
older than 2 hours is ignored by the app (screen shows Failed, cycle
skips it), so a stale file can never show old hours as current.

Usage: python3 stage_hourly_forecast.py [--out DIR]
  default out = the Battaglia source dir (4000-battaglia/) under
  ~/workspace/github-push/troy-farm-weatherstar.
"""
import argparse, datetime, json, math, os, re, sys, urllib.parse, urllib.request

OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
LAT, LON = 33.92, -78.57
USER_AGENT = "Muse-WeatherStar-Battaglia (troy farm, contact: KNCCAROL120)"
SRC_DIR = os.environ.get("BATTAGLIA_SRC_DIR",
                         os.path.expanduser("~/workspace/github-push/troy-farm-weatherstar/4000-battaglia"))
N_HOURS = 24
# TROY 2026-12-20: battaglia.ddns.net is dead (down since Dec 14);
# staged iconUrl must point at Troy's own self-hosted regional-maps
# icon set on GitHub Pages, same files _P28HourlyIconUrl draws.
GIF_BASE = "../4000-netbymatt-preview/images/icons/regional-maps/"

# WMO weather_code -> (staged iconCode, shortForecast words).
WMO_MAP = {
    0: ("skc", "Clear"),
    1: ("few", "Mostly Clear"),
    2: ("sct", "Partly Cloudy"),
    3: ("ovc", "Cloudy"),
    45: ("fog", "Fog"),
    48: ("fog", "Fog"),
    51: ("light_drizzle", "Light Drizzle"),
    53: ("rain", "Drizzle"),
    55: ("rain", "Heavy Drizzle"),
    56: ("fzra", "Light Freezing Drizzle"),
    57: ("fzra", "Freezing Drizzle"),
    61: ("rain", "Light Rain"),
    63: ("rain", "Rain"),
    65: ("rain", "Heavy Rain"),
    66: ("fzra", "Light Freezing Rain"),
    67: ("fzra", "Freezing Rain"),
    71: ("light_snow", "Light Snow"),
    73: ("snow", "Snow"),
    75: ("snow", "Heavy Snow"),
    77: ("sleet", "Snow Grains"),
    80: ("rain", "Light Rain Showers"),
    81: ("rain_showers", "Rain Showers"),
    82: ("rain_showers", "Heavy Rain Showers"),
    85: ("snow_showers_lt", "Light Snow Showers"),
    86: ("snow_showers", "Heavy Snow Showers"),
    95: ("tsra", "Thunderstorm"),
    96: ("tsra_hail", "Thunderstorm with Hail"),
    99: ("tsra_hail", "Thunderstorm with Hail"),
}


def gif_for(icon_code, is_daytime):
    """Mirror of _P28HourlyIconUrl in twc3.js: staged code + day/night
    -> the images/r/*.gif the Channel hourly shows for the same sky."""
    day = bool(is_daytime)
    if icon_code in ("skc", "cold", "hot"):
        gif = "Sunny.gif" if day else "../current-conditions/Clear.gif"  # Troy Dec 26 original smaller Clear
    elif icon_code == "few":
        gif = "Sunny.gif" if day else "Partly-Cloudy-Night.gif"
    elif icon_code == "sct":
        gif = "Partly-Cloudy.gif" if day else "Partly-Clear-1994.gif"
    elif icon_code == "bkn":
        gif = "Mostly-Cloudy-1994.gif" if day else "Partly-Clear-1994.gif"
    elif icon_code == "ovc":
        gif = "Cloudy.gif"
    elif icon_code == "fog":
        gif = "Fog.gif"
    elif icon_code == "light_drizzle":
        gif = ("Scattered-Showers-1994.gif" if day
               else "Scattered-Showers-Night-1994.gif")
    elif icon_code == "rain":
        gif = "Rain-1992.gif"
    elif icon_code in ("rain_showers", "rain_showers_hi"):
        gif = "Rain-1992.gif"
    elif icon_code in ("rain_sleet", "snow_sleet", "sleet"):
        gif = "Sleet.gif"
    elif icon_code in ("snow", "blizzard"):
        gif = "Heavy-Snow-1994.gif"
    elif icon_code == "light_snow":
        gif = "Light-Snow.gif"
    elif icon_code == "snow_showers":
        gif = "Light-Snow.gif"
    elif icon_code == "snow_showers_lt":
        gif = "Light-Snow.gif"
    elif icon_code in ("tsra", "tsra_sct", "tsra_hi"):
        gif = "Thunderstorm.gif"
    elif icon_code == "tsra_hail":
        gif = "ThunderSnow.gif"
    elif icon_code in ("fzra", "mix"):
        gif = "Freezing-Rain-1992.gif"
    else:
        gif = "Partly-Cloudy.gif" if day else "Partly-Clear-1994.gif"
    return GIF_BASE + gif


def fmt_hour_12(hour24):
    ap = "AM" if hour24 < 12 else "PM"
    h = hour24 % 12
    if h == 0:
        h = 12
    return "%d %s" % (h, ap)


def deg_to_compass(deg):
    """Wind direction in degrees -> 16-point compass (N, NNE, ...)."""
    if deg is None:
        return None
    pts = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE",
           "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"]
    return pts[int((float(deg) + 11.25) // 22.5) % 16]


def fetch_open_meteo():
    params = {
        "latitude": LAT, "longitude": LON,
        "hourly": ("temperature_2m,apparent_temperature,"
                   "relative_humidity_2m,dew_point_2m,"
                   "precipitation_probability,precipitation,weather_code,"
                   "cloud_cover,wind_speed_10m,wind_direction_10m,"
                   "wind_gusts_10m"),
        "daily": "sunrise,sunset",
        "temperature_unit": "fahrenheit",
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timezone": "America/New_York",
        "forecast_days": 3,
    }
    url = OPEN_METEO_URL + "?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.loads(r.read())


def rhu(x):
    return int(math.floor(float(x) + 0.5))


# Farm Forecast sky ranks (stage_farm_forecast.py): cloud cover decides
# the word, precip words only when probability/amount support them.
RANK_WORD_DAY = ["Sunny", "Fair", "Partly Cloudy", "Mostly Cloudy", "Cloudy", "Overcast"]
RANK_WORD_NIGHT = ["Clear", "Fair", "Partly Cloudy", "Mostly Cloudy", "Cloudy", "Overcast"]
RANK_ICON = ["skc", "few", "sct", "bkn", "ovc", "ovc"]
CT_RANK = {0: 0, 1: 1, 2: 2, 4: 2, 5: 3, 3: 4, 30: 5}
PRECIP_CODES = {51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77,
                80, 81, 82, 85, 86, 95, 96, 99}


def cover_rank(cover):
    if cover <= 10: return 0
    if cover <= 30: return 1
    if cover <= 55: return 2
    if cover <= 80: return 3
    if cover <= 95: return 4
    return 5


def sky_temp_adj(cover, pop, hour, is_day):
    """Troy Dec 21 2:30 PM insight, after station hit 64F sunny vs
    farm forecast 58-60F: "On the completely sunny days [warmer] on
    the completely cloudy days it might be cooler." Smooth daytime
    correction by cloud cover: completely sunny ~+2.5F, fair ~+1.5F,
    half-cloudy ~0, completely cloudy/overcast ~-2F. Solar-weighted
    (full late morning/afternoon, ramp morning/evening, ZERO at
    night so lows are unchanged). Rain chance damps it (rain cooling
    is already in the model; a sunny word with high pop is not a
    completely sunny day). Caller caps bias+adj total so this can
    never stack into a plunge/overshoot."""
    if cover is None or not is_day:
        return 0.0
    solar = {7: 0.2, 8: 0.5, 9: 0.85, 16: 0.8, 17: 0.45}
    if hour < 7 or hour >= 18:
        return 0.0
    weight = solar.get(hour, 1.0)
    pts = [(0, 2.5), (20, 1.8), (40, 0.8), (55, 0.0), (75, -1.0), (100, -2.0)]
    c = max(0.0, min(100.0, float(cover)))
    adj = pts[-1][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if c <= x1:
            adj = y0 + (y1 - y0) * (c - x0) / (x1 - x0)
            break
    pop = pop or 0
    if adj > 0 and pop > 20:
        adj *= max(0.0, 1.0 - (pop - 20) / 60.0)
    elif adj < 0 and pop >= 50:
        adj *= 0.5
    return adj * weight


def build(data, now, farm=None):
    hourly = data.get("hourly", {})
    times = hourly.get("time", [])
    if not times:
        raise RuntimeError("Open-Meteo response has no hourly times")
    # Sunrise/sunset per date (farm-local) for the isDaytime check.
    daily = data.get("daily", {})
    sun = {}
    for d, sr, ss in zip(daily.get("time", []), daily.get("sunrise", []),
                         daily.get("sunset", [])):
        try:
            sun[d] = (datetime.datetime.fromisoformat(sr),
                      datetime.datetime.fromisoformat(ss))
        except ValueError:
            continue
    # Index of the current hour in the farm-local time array. The API
    # times are naive farm-local ("2026-11-23T19:00"), so compare naive.
    cur = now.replace(tzinfo=None, minute=0, second=0, microsecond=0)
    start_idx = None
    for i, t in enumerate(times):
        try:
            ht = datetime.datetime.fromisoformat(t)
        except ValueError:
            continue
        if ht >= cur:
            start_idx = i
            break
    if start_idx is None:
        raise RuntimeError("Open-Meteo hourly times do not reach the current hour")
    n = len(times)
    cols = {k: hourly.get(k, []) for k in
            ("temperature_2m", "apparent_temperature",
             "relative_humidity_2m", "dew_point_2m",
             "precipitation_probability", "precipitation",
             "weather_code", "cloud_cover",
             "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m")}
    # --- Troy's Farm Hourly correction (Dec 20, 2026 6:14 PM Troy:
    # hourly "based on my property and neighborhood instead of the
    # national weather service forecast or open meto"). Honest design,
    # same as Farm Forecast: farm-point model guidance underneath,
    # corrected hourly by KNCCAROL120 -- temp bias (decay 24h),
    # sheltered wind scaling + true-gust-only-storm/front rule
    # (Troy 6:12/6:16 PM: true gusts come with a storm/front;
    # tonight ~5 mph), sky from farm-point cloud cover capped by
    # actual farm sky for the first hours. Station alone cannot
    # forecast; it corrects the guidance to his property.
    bias = 0.0
    bias_tau = 6.0
    bias_lo, bias_hi = -3.0, 3.0
    farm_temp_f = None
    recent_gust = 0.0
    wind_ratio = 1.0
    farm_eff_mph = None
    farm_rank = None
    trend = ""
    if farm:
        try:
            farm_rank = farm.get("_anchor_rank",
                                 CT_RANK.get(int(farm.get("conditionText", -1))))
            trend = str(farm.get("pressureTrend", "")).lower()
            obs = datetime.datetime.fromisoformat(str(farm["lastUpdated"]))
            obs_naive = obs.replace(tzinfo=None)
            age_h = abs((now.replace(tzinfo=None) - obs_naive).total_seconds()) / 3600.0
            if age_h <= 3:
                # model hour containing the obs (floor, sunset-safe)
                oi = max([j for j in range(n)
                          if datetime.datetime.fromisoformat(times[j]) <= obs_naive],
                         default=start_idx)
                farm_temp_f = float(farm["temperature"]) * 9 / 5 + 32
                recent_gust = float(farm.get("recentGustMph") or 0)
                if cols["temperature_2m"][oi] is not None:
                    raw_bias = farm_temp_f - float(cols["temperature_2m"][oi])
                    # Dec 26, 2026 Troy: farm 27.5F at 3:12 AM vs
                    # hourly 33F. Clear/calm-night radiational plunge
                    # is real and persistent: wider clamp (-6F),
                    # slower decay. Sunny warm bias to +4F.
                    obs_hour = obs_naive.hour
                    farm_wind_pre = float(farm.get("windSpeed") or 0) * 0.621371
                    if raw_bias < 0 and farm_rank is not None \
                            and farm_rank <= 1 and farm_wind_pre <= 6 \
                            and (obs_hour >= 18 or obs_hour < 7):
                        bias_lo, bias_tau = -6.0, 8.0
                    elif raw_bias > 0 and farm_rank == 0 \
                            and 7 <= obs_hour < 18:
                        bias_hi = 4.0
                    bias = max(bias_lo, min(bias_hi, raw_bias))
                farm_eff = max(float(farm.get("windSpeed") or 0),
                               float(farm.get("windGust") or 0)) * 0.621371
                farm_eff_mph = farm_eff
                model_eff = max(float(cols["wind_speed_10m"][oi] or 0),
                                float(cols["wind_gusts_10m"][oi] or 0))
                if model_eff >= 3:
                    raw = farm_eff / model_eff
                    wind_ratio = max(0.4, min(1.0, 1.0 - (1.0 - raw) * 0.75))
        except Exception:
            bias, wind_ratio = 0.0, 1.0

    def bias_for(hours_ahead):
        # Dec 20 11:30 PM calibration, same as Farm Forecast: evening
        # radiational-drop bias decays exponentially (tau 6h), never
        # full strength for 6 hours -- that plunged tonight to 33F.
        return bias * math.exp(-max(0, hours_ahead) / bias_tau)

    def wind_factor_for(hours_ahead):
        if hours_ahead <= 12: return wind_ratio
        if hours_ahead <= 24: return 1.0 - (1.0 - wind_ratio) / 2.0
        return 0.85

    hours = []
    for i in range(start_idx, min(start_idx + N_HOURS, n)):
        try:
            ht = datetime.datetime.fromisoformat(times[i])
        except ValueError:
            continue
        temp = cols["temperature_2m"][i]
        if temp is None:
            continue
        ahead = i - start_idx
        # Station bias + Troy Dec 21 sky correction (sunny warmer,
        # cloudy cooler, daytime only), total capped +/-3.5F so the
        # two never stack into an overshoot/plunge. is_day from
        # sunrise/sunset is resolved below; hour window here is the
        # solar gate (adj is zero outside 7 AM-6 PM anyway).
        b = max(min(-3.5, bias_lo), min(max(3.5, bias_hi),
                bias_for(ahead) + sky_temp_adj(
                    cols["cloud_cover"][i],
                    cols["precipitation_probability"][i],
                    ht.hour, 7 <= ht.hour < 18)))
        temp_f = rhu(float(temp) + b)
        feels = cols["apparent_temperature"][i]
        feels_f = (rhu(float(feels) + b) if feels is not None else temp_f)
        # Dec 26, 2026: first hours anchored to the station itself --
        # hour 0 IS the farm temp, then blend back to the corrected
        # model curve along the model's own trend. The forecast must
        # start from what's actually happening at the farm.
        if farm_temp_f is not None and ahead <= 3 \
                and cols["temperature_2m"][start_idx] is not None:
            w = (1.0, 0.6, 0.35, 0.18)[ahead]
            target = farm_temp_f + (float(temp)
                                    - float(cols["temperature_2m"][start_idx]))
            anchored = rhu(w * target + (1 - w) * temp_f)
            feels_f += anchored - temp_f
            temp_f = anchored
        dew = cols["dew_point_2m"][i]
        dew_f = (rhu(float(dew)) if dew is not None else None)
        rh = cols["relative_humidity_2m"][i]
        rh_val = (rhu(float(rh)) if rh is not None else None)
        pop = cols["precipitation_probability"][i]
        pop_val = (rhu(float(pop)) if pop is not None else None)
        code_raw = cols["weather_code"][i]
        code_int = (int(code_raw) if code_raw is not None else None)
        # Sheltered-farm wind: single displayed number = higher of
        # corrected sustained/gust (Troy rule below 16). Fair hours
        # hard-scaled + capped 12; storm/front hours relaxed.
        precip_amt = float(cols["precipitation"][i] or 0)
        storm = ((pop_val or 0) >= 50 or code_int in (95, 96, 99)
                 or (code_int in PRECIP_CODES and (pop_val or 0) >= 40)
                 or (ahead <= 6 and trend == "falling" and (pop_val or 0) >= 30))
        factor = wind_factor_for(ahead)
        # Dec 26, 2026 Troy: Christmas gusted 17 mph at the farm while
        # hourly read 3-4/Light. Station actually gusting (now or
        # >=15 mph last 18h) = frontal/windy pattern proven: relax
        # shelter scaling, anchor first hours to measured wind.
        windy = storm or recent_gust >= 15 or (farm_eff_mph or 0) >= 10
        sust = float(cols["wind_speed_10m"][i] or 0) * factor * (0.55 if windy else 0.45)
        gust = float(cols["wind_gusts_10m"][i] or 0) * factor * (0.6 if windy else 0.35)
        shown = max(sust, gust)
        if farm_eff_mph and farm_eff_mph >= 6 and ahead <= 6:
            shown = max(shown, farm_eff_mph * 0.85 * math.exp(-ahead / 6.0))
        # Dec 21 11:14 AM Troy: today wind "around 5 mph...not
        # completely calm" (station SSW 2 gust 5). Daytime floor ~5
        # when model wind supports it; night keeps calm rule below.
        model_sust = float(cols["wind_speed_10m"][i] or 0)
        model_gust = float(cols["wind_gusts_10m"][i] or 0)
        daytime_floor = (not storm and 8 <= ht.hour < 17
                         and (model_sust >= 4 or model_gust >= 8))
        if daytime_floor:
            shown = max(shown, 5.0)
        shown = min(shown, 35 if storm else (20 if recent_gust >= 16 else 12))
        speed_mph = rhu(shown)
        # Troy Dec 20 11:37/11:38 PM: light/variable corrected wind
        # anchored by a calm farm reading reads no direction + speed.
        # Dec 21 3:01 PM wording: forecast rows render "Light" at 0
        # (twc3.js), never "Calm" -- calm is current conditions only.
        if not daytime_floor and (speed_mph <= 2 or (ahead <= 6 and farm_eff_mph == 0 and shown <= 3.5)):
            speed_mph = 0
        # Light/variable reads no direction (app renders "Light" at 0).
        wind_dir = deg_to_compass(cols["wind_direction_10m"][i]) if speed_mph > 0 else None
        # Sky from farm-point cloud cover; precip words only when
        # probability/amount support them; first hours capped by the
        # WunderMap/eye sky anchor at the farm right now.
        cover = cols["cloud_cover"][i]
        if code_int in PRECIP_CODES and ((pop_val or 0) >= 50
                                         or ((pop_val or 0) >= 40 and precip_amt >= 0.02)):
            icon_code, words = WMO_MAP.get(code_int, ("rain", "Rain"))
        elif code_int in (45, 48) and (cover or 0) >= 60:
            icon_code, words = "fog", "Fog"
        elif cover is not None:
            rank = cover_rank(float(cover))
            if ahead <= 3 and farm_rank is not None and (pop_val or 0) < 30:
                rank = min(rank, farm_rank if ahead <= 2 else farm_rank + 1)
            # is_day resolved below; placeholder replaced after
            icon_code, words = RANK_ICON[rank], ("__RANK_%d__" % rank)
        else:
            icon_code, words = WMO_MAP.get(code_int, ("sct", "Partly Cloudy"))
        # Daytime from the farm's own sunrise/sunset for that date
        # (both naive farm-local, like ht).
        daypart = sun.get(ht.date().isoformat())
        if daypart:
            is_day = daypart[0] <= ht < daypart[1]
        else:
            is_day = 6 <= ht.hour < 19
        if words.startswith("__RANK_"):
            rank = int(words.split("_")[3])
            words = (RANK_WORD_DAY if is_day else RANK_WORD_NIGHT)[rank]
        hours.append({
            "hourLabel": fmt_hour_12(ht.hour),
            "weekday": ht.strftime("%a"),
            "tempF": temp_f,
            "feelsLikeF": feels_f,
            "dewpointF": dew_f,
            "relativeHumidity": rh_val,
            "shortForecast": words,
            "windDir": wind_dir,
            "windSpeedMph": speed_mph,
            "pop": (max(0, min(100, rhu(pop_val / 10.0) * 10)) if pop_val is not None else None),  # Troy Dec 20: rain chance nearest 10%
            "isDaytime": bool(is_day),
            "iconCode": icon_code,
            "iconUrl": gif_for(icon_code, bool(is_day)),
        })
    if len(hours) < N_HOURS:
        raise RuntimeError("only %d usable hourly periods (need %d)"
                           % (len(hours), N_HOURS))
    fetched_utc = datetime.datetime.now(datetime.timezone.utc).isoformat()
    return {
        "station": "KNCCAROL120",
        "location": "CALABASH-FARM AT BRUNSWICK",
        "generatedAt": now.isoformat(timespec="seconds"),
        "updateTime": fetched_utc,
        "source": "Troy's Farm Hourly: farm-point model guidance corrected hourly by KNCCAROL120 (temp bias, sheltered wind, WunderMap sky anchor)",
        "biasF": round(bias, 1),
        "windRatio": round(wind_ratio, 2),
        "skyAnchor": (farm or {}).get("_anchor_source"),
        "hours": hours,
    }



def troy_forecast_override(out_dir, now):
    """Troy's own official daily call (.github/forecast_override.json,
    Dec 28, 2026: high near 60, wind near 15). Today daytime hours only;
    tonight/tomorrow untouched. See stage_farm_forecast.py."""
    for cand in (os.path.join(os.path.dirname(os.path.dirname(
            os.path.dirname(os.path.abspath(__file__)))),
            "forecast_override.json"),
                 os.path.join(out_dir, "..", ".github",
                              "forecast_override.json")):
        try:
            with open(cand, encoding="utf-8") as f:
                rec = json.load(f)
            if str(rec.get("date")) != now.date().isoformat():
                return None
            exp = datetime.datetime.fromisoformat(str(rec["expiresAt"]))
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=now.tzinfo)
            if now > exp:
                return None
            return rec
        except Exception:
            continue
    return None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default=SRC_DIR,
                    help="directory to write hourly-forecast.json into")
    ap.add_argument("--farm-data", default=None,
                    help="farm-data.json for station correction")
    args = ap.parse_args()
    try:
        from zoneinfo import ZoneInfo
        now = datetime.datetime.now(ZoneInfo("America/New_York"))
    except Exception:
        now = datetime.datetime.now(
            datetime.timezone(datetime.timedelta(hours=-5)))
    # Station correction inputs: farm-data.json (previous run's staged
    # file in Actions; fresh obs lands minutes later in the same run).
    farm = None
    farm_path = args.farm_data or os.path.join(args.out, "farm-data.json")
    try:
        with open(farm_path, encoding="utf-8") as f:
            farm = json.load(f)
    except Exception:
        farm = None
    if farm is not None:
        # Current sky anchor (Troy Dec 19 + Dec 20 6:17 PM): WunderMap
        # MAIN-PICTURE phrase/icon for KNCCAROL120, never the
        # additional-conditions line, never blank. A live eye override
        # (<3h, .github/sky_override.json) wins over WunderMap; the
        # staged farm-data conditionText already carries it.
        eye_live = False
        for cand in (os.path.join(os.path.dirname(os.path.dirname(
                os.path.dirname(os.path.abspath(__file__)))), "sky_override.json"),
                     os.path.join(args.out, "..", ".github", "sky_override.json")):
            try:
                with open(cand, encoding="utf-8") as f:
                    rec = json.load(f)
                rep = datetime.datetime.fromisoformat(str(rec["reportedAt"]))
                if rep.tzinfo is None:
                    rep = rep.replace(tzinfo=datetime.timezone.utc)
                eye_live = (datetime.datetime.now(datetime.timezone.utc)
                            - rep).total_seconds() < 3 * 3600
                break
            except Exception:
                continue
        if eye_live:
            farm["_anchor_source"] = "Troy eye override (farm-data conditionText)"
        else:
            wm_map = {"clear": 0, "sunny": 0, "fair": 1, "mostly clear": 1,
                      "a few clouds": 1, "partly cloudy": 2,
                      "mostly cloudy": 3, "variably cloudy": 2,
                      "cloudy": 4, "overcast": 5}
            try:
                req = urllib.request.Request(
                    "https://www.wunderground.com/weather/us/nc/carolina-shores/KNCCAROL120",
                    headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36",
                             "Accept-Language": "en-US,en;q=0.9"})
                with urllib.request.urlopen(req, timeout=45) as r:
                    html = r.read().decode("utf-8", "ignore")
                m = re.search(r'class="cc-phrase">\s*([^<]+?)\s*<', html)
                phrase = m.group(1).strip() if m else ""
                if phrase.lower() in wm_map:
                    farm["_anchor_rank"] = wm_map[phrase.lower()]
                    farm["_anchor_source"] = "WunderMap main picture %r" % phrase
                    print("WUNDERMAP sky anchor: %r rank %d" % (phrase, farm["_anchor_rank"]))
                else:
                    farm["_anchor_source"] = "farm-data conditionText (WunderMap %r unmapped)" % phrase
            except Exception as e:
                farm["_anchor_source"] = "farm-data conditionText (WunderMap fetch failed)"
                print("WUNDERMAP anchor fetch failed (%r) - farm-data sky stands" % (e,))
    data = build(fetch_open_meteo(), now, farm)

    _ovr = troy_forecast_override(args.out, now)
    if _ovr:
        _hi, _wind = int(_ovr["highF"]), int(_ovr["windMph"])
        _today = now.strftime("%a")
        _peaked = False
        for _h in data.get("hours", []):
            if _h.get("weekday") != _today:
                break
            if _h.get("isDaytime"):
                _h["windSpeedMph"] = _wind
                if not _peaked and int(_h["tempF"]) < _hi:
                    _delta = _hi - int(_h["tempF"])
                    _h["tempF"] = _hi
                    if _h.get("feelsLikeF") is not None:
                        _h["feelsLikeF"] = int(_h["feelsLikeF"]) + _delta
                    _peaked = True
        print("TROY FORECAST OVERRIDE applied hourly: high %d wind %d (%s)"
              % (_hi, _wind, _ovr["date"]))
    path = os.path.join(args.out, "hourly-forecast.json")
    tmp = path + ".tmp"
    text = json.dumps(data, indent=2)
    with open(tmp, "w") as f:
        f.write(text)
        f.write("\n")
    os.replace(tmp, path)
    print(json.dumps(data, indent=2))
    print("WROTE %s (%d hours)" % (path, len(data["hours"])))
    return 0


if __name__ == "__main__":
    sys.exit(main())
