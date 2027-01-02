#!/usr/bin/env python3
"""Troy's Farm Forecast generator (Dec 20, 2026, Troy approved).

Writes 4000-battaglia/farm-forecast.json: Local Forecast periods +
6-day Extended Forecast for CALABASH-FARM AT BRUNSWICK.

Honest design (explained to Troy): his station alone cannot forecast
extended days, so model guidance for the exact farm point (33.92,-78.57,
Open-Meteo hourly+daily, no API key) underlies it, corrected every
hourly run by his own station readings:
  * temperature bias = farm temp - model current-hour temp, clamped
    +/-3F and decayed exponentially by lead time (tau 6h) on the
    corrected hourly curve -- Dec 20 11:30 PM: evening radiational
    drop gave bias -3.7F, and full-strength application plunged
    tonight to 32F / tomorrow to 56F while farm was 36F Clear,
    dewpoint 35F, netbymatt/NWS 35 tonight and 62 tomorrow. A fast
    evening drop is timing, not a persistent cold bias; by the
    overnight low (~7h lead) only ~1/3 remains, by tomorrow's high
    almost none. First-night low also floored near the farm
    dewpoint when saturated (radiational cooling stalls at dew/
    frost point, it does not plunge through it);
  * today's sky word is capped by the actual farm sky (Sunny/Fair at
    the farm must not render Cloudy today -- the Dec 20 failure, when
    the raw model word said Cloudy on a sunny/clear day);
  * sky words come from hourly cloud cover (not the raw weather_code,
    which said Cloudy that day), precip words only when probability /
    amount genuinely support them;
  * pressure-trend wording only when it agrees with the sky/precip
    picture, never inventing precip;
  * wind ratio = farm observed wind vs model current-hour wind
    (Dec 20 6:03 PM Troy: "My winds seem to be less than that
    forecast though" -- farm calm/gust 3 mph while forecast said
    gusts 17-22). Damped ratio clamped 0.4-1.0, full strength next
    12 hours, half correction 12-24h, light after, so one calm
    reading never zeroes tomorrow. Troy gust rule applies AFTER
    correction (gust wording only at corrected gust >=16 mph).
  * sheltered-farm wind scaling + gust gate (Dec 20 6:12 PM Troy:
    "usually when I really get a true Gust is when there's a storm
    or front coming through" -- farm max wind/gust 8 mph, avg
    1 mph that day, calm that evening, yet forecast still said
    gusts 17). Model 10m wind overstates his sheltered property,
    so on fair periods sustained is scaled 0.45x and gust 0.35x
    on top of the observed ratio (Troy Dec 20 6:16 PM calibration:
    "Tonight wind probably only about 5 mph forecast"); with a
    storm/front signal the scaling relaxes (0.55x / 0.6x) so a
    true front gust can still show. Gust wording (>=16 mph) is allowed ONLY with
    a storm/front signal in that period: precip chance >=50%,
    rain/thunderstorm wording, or farm pressure falling with
    precip chance >=30% (near periods; farm-data carries trend
    direction, not a fall rate). Fair/calm periods cap displayed
    wind at 12 mph, below gust-wording threshold.
Fail-safe: any fetch/parse failure exits non-zero and leaves the
previous farm-forecast.json untouched; stage.py keeps the last good
file and hourly farm-data staging never breaks because of forecast.
"""
import argparse, json, math, os, re, sys, urllib.request
from datetime import datetime, timedelta, timezone
try:
    from zoneinfo import ZoneInfo
    NY = ZoneInfo("America/New_York")
except Exception:
    NY = timezone(timedelta(hours=-5))

LAT, LON = 33.92, -78.57
URL = ("https://api.open-meteo.com/v1/forecast?latitude=%s&longitude=%s"
       "&hourly=temperature_2m,dew_point_2m,relative_humidity_2m,"
       "precipitation_probability,precipitation,weather_code,cloud_cover,"
       "wind_speed_10m,wind_direction_10m,wind_gusts_10m,is_day"
       "&daily=weather_code,temperature_2m_max,temperature_2m_min,"
       "precipitation_probability_max,precipitation_sum"
       "&timezone=America%%2FNew_York&temperature_unit=fahrenheit"
       "&wind_speed_unit=mph&precipitation_unit=inch&forecast_days=7") % (LAT, LON)

DIRS = ["north", "northeast", "east", "southeast",
        "south", "southwest", "west", "northwest"]
# sky rank: 0 Sunny/Clear, 1 Fair, 2 Partly Cloudy, 3 Mostly Cloudy,
# 4 Cloudy, 5 Overcast
RANK_WORD_DAY = ["Sunny", "Fair", "Partly Cloudy", "Mostly Cloudy", "Cloudy", "Overcast"]
RANK_WORD_NIGHT = ["Clear", "Fair", "Partly Cloudy", "Mostly Cloudy", "Cloudy", "Overcast"]
RANK_ICON = ["skc", "few", "sct", "bkn", "ovc", "ovc"]
CT_RANK = {0: 0, 1: 1, 2: 2, 4: 2, 5: 3, 3: 4, 30: 5}
THUNDER = {95, 96, 99}
SNOW = {71, 73, 75, 77, 85, 86}
FREEZING = {56, 57, 66, 67}
RAIN = {51, 53, 55, 61, 63, 65, 80, 81, 82}
FOG = {45, 48}


def rhu(x):
    """Round half-up (Troy display rule), whole numbers."""
    return int(math.floor(x + 0.5))


def pop10(x):
    """Rain chance Troy style (Dec 20 6:37 PM: 88->90, 98->100,
    32->30): nearest 10%, whole, clamped 0-100, always shown."""
    return max(0, min(100, rhu((x or 0) / 10.0) * 10))


def cover_rank(cover):
    if cover <= 10: return 0
    if cover <= 30: return 1
    if cover <= 55: return 2
    if cover <= 80: return 3
    if cover <= 95: return 4
    return 5


# Troy Dec 21 3:04 PM Extended sky words (daytime, by cloud cover):
# Sunny, Mostly Sunny, Partly Sunny, Partly Cloudy, Variably Cloudy,
# Mostly Cloudy, Overcast -- no Fair/Cloudy on Extended. Variably
# Cloudy = cover swings widely through the day (mixed sun/clouds).
EXTENDED_DAY_WORDS = {"Sunny", "Mostly Sunny", "Partly Sunny",
                      "Partly Cloudy", "Variably Cloudy",
                      "Mostly Cloudy", "Overcast"}


def extended_day_word(avg_cover, covers):
    if covers and max(covers) - min(covers) >= 50 \
            and 25 <= avg_cover <= 80:
        return "Variably Cloudy", "sct"
    if avg_cover <= 10:
        return "Sunny", "skc"
    if avg_cover <= 30:
        return "Mostly Sunny", "few"
    if avg_cover <= 45:
        return "Partly Sunny", "sct"
    if avg_cover <= 60:
        return "Partly Cloudy", "sct"
    if avg_cover <= 80:
        return "Mostly Cloudy", "bkn"
    return "Overcast", "ovc"


def precip_word(codes, total_in, temp_f):
    if codes & THUNDER: return "Thunderstorm", "tsra"
    if codes & FREEZING: return "Freezing Rain", "fzra"
    if codes & SNOW:
        if total_in >= 0.25: return "Heavy Snow", "snow"
        if total_in < 0.05: return "Light Snow", "light_snow"
        return "Snow", "snow"
    if total_in >= 0.50 or 65 in codes or 82 in codes:
        return "Heavy Rain", "rain_showers"
    if total_in < 0.05:
        return "Light Rain", "rain"
    return "Rain", "rain"


def sky_for(hours, is_day, farm_rank=None, cap_today=False, extended=False):
    """Return (word, icon, phrase_extra, pop, precip_total).
    hours: list of hourly dicts for the period/daytime."""
    covers = [h["cover"] for h in hours if h["cover"] is not None]
    avg_cover = sum(covers) / len(covers) if covers else 50
    codes = set(h["code"] for h in hours if h["code"] is not None)
    pops = [h["pop"] for h in hours if h["pop"] is not None]
    pop = max(pops) if pops else 0
    total = sum(h["precip"] or 0 for h in hours)
    temp = max(h["temp"] for h in hours)
    rank = cover_rank(avg_cover)
    extra = ""
    # cover trend inside the period (clouds increasing / clearing)
    if len(covers) >= 4:
        half = len(covers) // 2
        first = sum(covers[:half]) / half
        second = sum(covers[half:]) / (len(covers) - half)
        if second - first >= 40 and rank <= 2:
            extra = "clouds increasing late"
        elif first - second >= 40 and rank >= 2:
            extra = "clearing late" if is_day else "clearing overnight"
    # Troy Dec 21 3:05 PM rain wording ladder (by displayed chance):
    # 30-40% A Few Showers, 50-60% Showers, 70%+ Rain, Heavy Rain
    # on high amount. Thunder/snow/freezing keep their own words.
    shown_pop = pop10(pop)
    precip_likely = pop >= 50 or (pop >= 40 and total >= 0.10) or total >= 0.25
    if precip_likely and codes & (THUNDER | SNOW | FREEZING):
        word, icon = precip_word(codes, total, temp)
        return word, icon, extra, pop, total
    if precip_likely and codes & RAIN:
        if total >= 0.50 or 65 in codes or 82 in codes:
            return "Heavy Rain", "rain_showers", extra, pop, total
        if shown_pop >= 70:
            return ("Light Rain" if total < 0.05 else "Rain"), "rain", extra, pop, total
        if shown_pop >= 50:
            return "Showers", "rain_showers", extra, pop, total
        return ("Few Showers" if extended else "A Few Showers"), "rain_showers", extra, pop, total  # Troy Dec 22 10:52 PM: Extended says Few Showers
    # Word/icon must agree with the rain chance Troy sees (nearest
    # 10%, always shown). Dec 21 11:19 AM: Extended read "Fair"
    # beside 50% -- daytime pop ~46% rounded to 50 but no rain code
    # /amount, so the cloud-cover word won. Gate on the DISPLAYED
    # chance: 30-40% A Few Showers, 50-60% Showers, 70%+ Rain/
    # Heavy Rain by amount, 20% never plain Sunny/Fair/Clear (at
    # least Mostly Cloudy; text adds "Chance of rain 20 percent").
    if shown_pop >= 70:
        if codes & (THUNDER | SNOW | FREEZING):
            word, icon = precip_word(codes, total, temp)
        elif total >= 0.50:
            word, icon = "Heavy Rain", "rain_showers"
        elif total < 0.05:
            word, icon = "Light Rain", "rain"
        else:
            word, icon = "Rain", "rain"
        return word, icon, extra, pop, total
    if shown_pop >= 50:
        if codes & THUNDER:
            return "Chance Thunderstorms", "tsra", extra, pop, total
        if codes & SNOW:
            return "Snow Showers", "snow_showers", extra, pop, total
        return "Showers", "rain_showers", extra, pop, total
    if shown_pop >= 30 and not cap_today:
        if codes & THUNDER:
            return "Chance Thunderstorms", "tsra", extra, pop, total
        if codes & SNOW:
            return "Snow Showers", "snow_showers", extra, pop, total
        return ("Few Showers" if extended else "A Few Showers"), "rain_showers", extra, pop, total  # Troy Dec 22 10:52 PM: Extended says Few Showers
    if shown_pop >= 20 and not cap_today and rank < 3:
        rank = 3  # Mostly Cloudy
        if extended and is_day:
            return "Mostly Cloudy", "bkn", extra, pop, total
    if codes & FOG and avg_cover >= 60 and pop < 30:
        return "Fog", "fog", extra, pop, total
    # Farm-sky correction for the first period: WunderMap is the
    # CURRENT sky only (Troy Dec 20 11:31 PM clarification) -- it
    # anchors how the period starts, it does not force Clear all
    # night. If model cover builds later, say so: "Clear early,
    # becoming mostly cloudy late" distinguishes current Clear from
    # the later change instead of a flat Mostly Cloudy tonight.
    if cap_today and farm_rank is not None and pop < 30 and rank > farm_rank:
        late = covers[len(covers)//2:] if len(covers) >= 4 else covers
        late_rank = cover_rank(sum(late) / len(late)) if late else rank
        words = RANK_WORD_DAY if is_day else RANK_WORD_NIGHT
        if late_rank > farm_rank:
            late_word = (extended_day_word(sum(late) / len(late), late)[0]
                         if extended and is_day and late else words[late_rank])
            extra = "early, becoming %s late" % late_word.lower()
        rank = farm_rank
        if extended and is_day:
            # farm Sunny/Fair anchors today as Sunny/Mostly Sunny
            return (("Sunny", "skc") if farm_rank == 0 else
                    ("Mostly Sunny", "few") if farm_rank == 1 else
                    extended_day_word(avg_cover, covers)) + (extra, pop, total)
    if extended and is_day:
        word, icon = extended_day_word(avg_cover, covers)
        return word, icon, extra, pop, total
    word = (RANK_WORD_DAY if is_day else RANK_WORD_NIGHT)[rank]
    return word, RANK_ICON[rank], extra, pop, total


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


PRECIP_WORDS = {"Thunderstorm", "Chance Thunderstorms", "Rain",
                "Light Rain", "Heavy Rain", "Showers", "A Few Showers", "Few Showers",
                "Snow", "Light Snow", "Heavy Snow", "Snow Showers",
                "Freezing Rain"}


def wind_phrase(hours, factor=1.0, storm_signal=False, farm_eff=0.0,
                recent_gust=0.0, first=False):
    """Troy wind rule: gust <16 -> higher of sustained/gust, one number,
    no gust wording; gust >=16 -> sustained + gusts, but ONLY with a
    storm/front signal (Troy Dec 20: true gusts at his sheltered farm
    come with a storm or front). Fair periods cap at 12 mph.
    Dec 26, 2026 Troy: Christmas Day gusted 17 mph at the farm while
    the forecast read light/4 mph. A station that is ACTUALLY gusting
    (now, or >=15 mph in the last 18h) is the front signal made real:
    scaling relaxes to storm levels and the first period never reads
    far below what the farm is measuring right now."""
    def _p75(vals):
        vals = sorted(vals); return vals[min(len(vals) - 1, int(0.75 * len(vals)))]
    windy_pattern = storm_signal or recent_gust >= 15 or farm_eff >= 10
    # Sheltered property: model 10m wind overstates farm wind.
    # Fair: hard scaling toward farm-observed levels (~5 mph tonight).
    # Storm/front (or proven gusty pattern): relaxed.
    model_sust = _p75([h["wind"] or 0 for h in hours])
    model_gust = _p75([h["gust"] or 0 for h in hours])
    sust = model_sust * factor * (0.55 if windy_pattern else 0.45)
    gust = model_gust * factor * (0.6 if windy_pattern else 0.35)
    if first and farm_eff >= 6:
        # Anchor to the station: gusting 11 now must not forecast 4.
        gust = max(gust, farm_eff * 0.85)
        sust = max(sust, farm_eff * 0.55)
    # Dec 21 11:14 AM Troy: "my wind forecast today is around 5 mph...
    # not completely calm". Daytime mixing at the farm runs ~5 mph on
    # a fair day (station SSW 2 gust 5, day max 5) even though the
    # double shelter-scaling crushed it to Calm. Daytime floor ~5
    # when model wind supports it; never inflate past that floor.
    # Night keeps light/variable rule. Troy Dec 21 3:01 PM: forecast
    # wording "Light and variable winds", never "Calm winds" (calm is
    # only for actual measured current conditions).
    is_day_period = sum(1 for h in hours if h.get("is_day")) >= len(hours) / 2
    if not storm_signal and is_day_period and (model_sust >= 4 or model_gust >= 8):
        sust = max(sust, 5.0)
    # direction from the hour of max sustained wind
    top = max(hours, key=lambda h: h["wind"] or 0)
    d = DIRS[int(((top["wdir"] or 0) + 22.5) // 45) % 8]
    if max(sust, gust) < 3:
        return "Light and variable winds."
    if gust >= 16 and (storm_signal or recent_gust >= 16):
        return "%s winds %d mph with gusts to %d mph." % (
            d.capitalize(), max(1, rhu(sust)), rhu(min(gust, 45)))
    shown = max(sust, gust)
    if not storm_signal and recent_gust < 16:
        shown = min(shown, 12)
    # Jan 1, 2027 Troy: wind as a range, "5 to 10 mph", not
    # "around 6 mph". NWS-style 5-mph buckets around the value.
    v = max(1, rhu(shown))
    if v < 5:
        return "%s winds %d to 5 mph." % (d.capitalize(), max(1, v - 1))
    lo = max(5, int(round((v - 2) / 5.0)) * 5)
    return "%s winds %d to %d mph." % (d.capitalize(), lo, lo + 5)


def temp_phrase(kind, temp):
    """Jan 1, 2027 Troy: 'Low in the mid 30s', not 'Low around 35';
    same for highs, all days. Exact tempF still staged alongside."""
    if 10 <= temp < 100:
        ones = temp % 10
        part = "lower" if ones <= 3 else "mid" if ones <= 6 else "upper"
        return "%s in the %s %ds." % (kind, part, temp - ones)
    return "%s around %d." % (kind, temp)



def troy_forecast_override(out_dir, now):
    """Troy's own official daily call (.github/forecast_override.json,
    Dec 28, 2026: high near 60, wind near 15). Applies only on its date
    and before its expiry, so hourly/watcher restages cannot overwrite
    his call that day; tonight/tomorrow are untouched."""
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
            exp = datetime.fromisoformat(str(rec["expiresAt"]))
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=NY)
            if now > exp:
                return None
            return rec
        except Exception:
            continue
    return None

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="4000-battaglia dir")
    ap.add_argument("--farm-data", default=None)
    args = ap.parse_args()
    farm_path = args.farm_data or os.path.join(args.out, "farm-data.json")
    with open(farm_path, encoding="utf-8") as f:
        farm = json.load(f)
    req = urllib.request.Request(URL, headers={"User-Agent": "TroyFarmForecast/1.0"})
    with urllib.request.urlopen(req, timeout=60) as r:
        model = json.load(r)
    H = model["hourly"]; D = model["daily"]
    hours = []
    for i, t in enumerate(H["time"]):
        hours.append({
            "dt": datetime.fromisoformat(t).replace(tzinfo=NY),
            "temp": H["temperature_2m"][i], "dew": H["dew_point_2m"][i],
            "rh": H["relative_humidity_2m"][i],
            "pop": H["precipitation_probability"][i],
            "precip": H["precipitation"][i], "code": H["weather_code"][i],
            "cover": H["cloud_cover"][i], "wind": H["wind_speed_10m"][i],
            "wdir": H["wind_direction_10m"][i], "gust": H["wind_gusts_10m"][i],
            "is_day": bool(H["is_day"][i]),
        })
    now = datetime.now(NY)
    today = now.date()
    # --- station bias correction ---
    farm_temp_f = float(farm["temperature"]) * 9 / 5 + 32
    obs_dt = datetime.fromisoformat(str(farm["lastUpdated"]))
    if obs_dt.tzinfo is None:
        obs_dt = obs_dt.replace(tzinfo=NY)
    bias = 0.0
    bias_tau = 6.0
    bias_lo, bias_hi = -3.0, 3.0
    if abs((now - obs_dt).total_seconds()) <= 3 * 3600:
        # Compare against the model hour CONTAINING the obs (floor), not
        # the nearest hour: at sunset the model drops ~5F in one hour, so
        # nearest-hour comparison invented a +5F bias on Dec 20 evening
        # (farm 52F at 4:41 PM vs model 46.9F at 5 PM; model 4 PM was
        # 52.1F -- the farm was tracking the model almost exactly).
        containing = [h for h in hours if h["dt"] <= obs_dt]
        near = containing[-1] if containing else hours[0]
        raw_bias = farm_temp_f - near["temp"]
        # Dec 26, 2026 Troy: farm already 27.5F at 3:12 AM while the
        # forecast overnight low sat at 33F. On a clear, calm night the
        # farm radiates colder than the model grid cell and STAYS
        # colder -- that plunge is real, not sunset timing, so a
        # negative bias then gets a wider clamp (-6F) and slower
        # decay (tau 8h). Sunny-day warm bias likewise to +4F.
        farm_rank_pre = CT_RANK.get(int(farm.get("conditionText", -1)))
        farm_wind_pre = float(farm.get("windSpeed") or 0) * 0.621371
        if raw_bias < 0 and farm_rank_pre is not None and farm_rank_pre <= 1 \
                and farm_wind_pre <= 6 and not near["is_day"]:
            bias_lo, bias_tau = -6.0, 8.0
        elif raw_bias > 0 and farm_rank_pre == 0 and near["is_day"]:
            bias_hi = 4.0
        bias = max(bias_lo, min(bias_hi, raw_bias))
    # --- wind correction (farm sheltered vs model) ---
    # farm-data wind is metric-native km/h; convert to mph.
    farm_wind_mph = float(farm.get("windSpeed") or 0) * 0.621371
    farm_gust_mph = float(farm.get("windGust") or 0) * 0.621371
    wind_ratio = 1.0
    if abs((now - obs_dt).total_seconds()) <= 3 * 3600:
        containing = [h for h in hours if h["dt"] <= obs_dt]
        near = containing[-1] if containing else hours[0]
        model_eff = max(near["wind"] or 0, near["gust"] or 0)
        farm_eff = max(farm_wind_mph, farm_gust_mph)
        if model_eff >= 3:
            raw = farm_eff / model_eff
            # damp halfway toward 1.0, clamp 0.4-1.0 (never inflate
            # forecast wind above model from one gusty reading)
            wind_ratio = max(0.4, min(1.0, 1.0 - (1.0 - raw) * 0.75))
    def wind_factor_for(start, end):
        mid_h = ((start + (end - start) / 2) - now).total_seconds() / 3600.0
        if mid_h <= 12: return wind_ratio
        if mid_h <= 24: return 1.0 - (1.0 - wind_ratio) / 2.0
        return 0.85  # sheltered property stays below model wind
    farm_rank = CT_RANK.get(int(farm.get("conditionText", -1)))
    trend = str(farm.get("pressureTrend", "")).lower()

    def corrected_temp(x):
        lead_h = max(0.0, (x["dt"] - obs_dt).total_seconds() / 3600.0)
        # Station bias + Troy sky correction, total capped +/-3.5F:
        # on a sunny day the warm bias IS partly the sunny warming,
        # so they must not stack to +5.5F; likewise a cold bias on a
        # cloudy day must not plunge (Dec 20 32F lesson).
        total = bias * math.exp(-lead_h / bias_tau) + sky_temp_adj(
            x.get("cover"), x.get("pop"), x["dt"].hour, x.get("is_day"))
        # Cap follows the bias regime: clear/calm-night plunge to -6F,
        # sunny warm bias to +4F, otherwise the Dec 20 +/-3.5F guard.
        return x["temp"] + max(min(-3.5, bias_lo), min(max(3.5, bias_hi), total))

    farm_dew_f = float(farm["dewPoint"]) * 9 / 5 + 32 if farm.get("dewPoint") is not None else None
    farm_rh = float(farm.get("humidity") or 0)
    # Watcher station memory (Dec 26, 2026): what the farm ACTUALLY did
    # recently -- max gust 18h, low/high 12h. Absent on old farm-data.
    recent_gust = float(farm.get("recentGustMph") or 0)
    recent_low = farm.get("recentLowF")
    recent_high = farm.get("recentHighF")
    farm_eff = max(farm_wind_mph, farm_gust_mph)

    def hours_between(start, end):
        return [h for h in hours if start <= h["dt"] < end] or \
               [min(hours, key=lambda h: abs((h["dt"] - start).total_seconds()))]

    # --- Local periods (classic WS4000, time-aware) ---
    bounds = []  # (name, start, end, is_day)
    h = now.hour
    day0 = datetime(today.year, today.month, today.day, tzinfo=NY)
    if h < 5:
        bounds.append(("Overnight", now, day0 + timedelta(hours=6), False))
        cur = day0 + timedelta(hours=6)
    elif h < 12:
        bounds.append(("Today", now, day0 + timedelta(hours=18), True))
        cur = day0 + timedelta(hours=18)
    elif h < 17:
        bounds.append(("This Afternoon", now, day0 + timedelta(hours=18), True))
        cur = day0 + timedelta(hours=18)
    elif h < 21:
        # Jan 1 2027 Troy: Tonight (to 6 AM), then Saturday...
        bounds.append(("Tonight", now, day0 + timedelta(days=1, hours=6), False))
        cur = day0 + timedelta(days=1, hours=6)
    else:
        bounds.append(("Tonight", now, day0 + timedelta(days=1, hours=6), False))
        cur = day0 + timedelta(days=1, hours=6)
    while len(bounds) < 6:
        d = cur.date()
        if cur.hour == 18 or (cur.hour == 0):
            # night period 18->06 (or 00->06 after This Evening)
            end = (datetime(d.year, d.month, d.day, 6, tzinfo=NY)
                   + timedelta(days=1 if cur.hour == 18 else 0))
            if d == today:
                name = "Tonight"
            elif cur.hour == 0:
                name = "Overnight"
            else:
                name = d.strftime("%A") + " Night"
            bounds.append((name, cur, end, False)); cur = end
        else:  # 06->18 day period
            end = datetime(d.year, d.month, d.day, 18, tzinfo=NY)
            # Jan 1 2027 Troy: Saturday, not Tomorrow
            name = "Today" if d == today else d.strftime("%A")
            bounds.append((name, cur, end, True)); cur = end

    periods = []
    for idx, (name, start, end, is_day) in enumerate(bounds[:6]):
        ph = hours_between(start, end)
        cap = idx == 0
        word, icon, extra, pop, total = sky_for(ph, is_day, farm_rank, cap)
        if is_day:
            temp = rhu(max(corrected_temp(x) for x in ph))
            if idx == 0:
                temp = max(temp, rhu(farm_temp_f))
                if recent_high is not None:
                    temp = max(temp, rhu(float(recent_high)))
            temp_txt = temp_phrase("High", temp)
        else:
            temp = rhu(min(corrected_temp(x) for x in ph))
            if idx == 0:
                if farm_dew_f is not None and farm_rh >= 90:
                    # Saturated clear/calm night: low stalls near dewpoint.
                    temp = max(temp, rhu(farm_dew_f - 2))
                # Dec 26, 2026: forecast low must NEVER sit above what
                # the station already reached tonight (33F forecast
                # vs 27.5F actual at 3:12 AM).
                temp = min(temp, rhu(farm_temp_f))
                if recent_low is not None:
                    temp = min(temp, rhu(float(recent_low)))
            temp_txt = temp_phrase("Low", temp)
        sky_txt = word + ((" " if extra.startswith("early") else ", ") + extra if extra else "") + "."
        codes = set(x["code"] for x in ph if x["code"] is not None)
        # Storm/front signal gates gust wording (Troy Dec 20 6:12 PM).
        storm_signal = (
            pop >= 50 or word in PRECIP_WORDS or bool(codes & THUNDER)
            or (idx <= 1 and trend == "falling" and pop >= 30))
        parts = [sky_txt, temp_txt,
                 wind_phrase(ph, wind_factor_for(start, end), storm_signal,
                             farm_eff=farm_eff if idx == 0 else 0.0,
                             recent_gust=recent_gust if idx <= 1 else 0.0,
                             first=(idx == 0))]
        if pop >= 20 and word not in ("Thunderstorm",):
            kind = ("thunderstorms" if codes & THUNDER else
                    "snow" if codes & SNOW else "rain")
            parts.append("Chance of %s %d percent." % (kind, pop10(pop)))
        elif pop >= 20:
            parts.append("Chance of rain %d percent." % pop10(pop))
        # fog: saturated + light wind overnight/morning
        if (not is_day and max(x["rh"] or 0 for x in ph) >= 95
                and max(x["wind"] or 0 for x in ph) <= 5 and pop < 30
                and word in ("Clear", "Fair", "Partly Cloudy")):
            parts.append("Patchy fog possible.")
        if not is_day and temp <= 32:
            parts.append("Freezing at the farm.")
        # pressure trend, only when it agrees with the picture
        if idx <= 1:
            if trend == "rising" and word in ("Sunny", "Clear", "Fair", "Partly Cloudy") and pop < 30:
                parts.append("Farm pressure rising.")
            elif trend == "falling" and pop >= 30:
                parts.append("Farm pressure falling.")
        periods.append({
            "name": name, "text": " ".join(parts), "sky": word, "icon": icon,
            "tempF": temp, "isDay": is_day, "precipChance": pop10(pop),
            "start": start.isoformat(), "end": end.isoformat(),
        })

    # --- Extended 6 days ---
    days = []
    for i in range(min(6, len(D["time"]))):
        date = datetime.fromisoformat(D["time"][i]).date()
        d0 = datetime(date.year, date.month, date.day, tzinfo=NY)
        daytime = hours_between(d0 + timedelta(hours=7), d0 + timedelta(hours=19))
        word, icon, extra, pop_h, total_h = sky_for(
            daytime, True, farm_rank, cap_today=(i == 0), extended=True)
        # Chance shown must match the daytime word: daily prob max can be
        # an overnight value (Fri Dec 25: Fair day, 57% daily from the
        # night) -- use the daytime probability instead.
        pop = pop_h
        total = D["precipitation_sum"][i] or 0
        # daily precip word only if daytime logic missed a wet day
        if word in EXTENDED_DAY_WORDS and pop >= 60 and total >= 0.10:
            codes = {D["weather_code"][i]}
            if codes & (THUNDER | SNOW | FREEZING | RAIN):
                word, icon = precip_word(codes, total, D["temperature_2m_max"][i])
        # Lo = the coming night's low (18:00->06:00 hourly), not the
        # calendar-day minimum, which by afternoon is this morning's
        # already-observed low. Hi today never below the farm's actual
        # current temperature.
        night = hours_between(d0 + timedelta(hours=18),
                              d0 + timedelta(days=1, hours=6))
        low = min(corrected_temp(x) for x in night)
        high = max(corrected_temp(x) for x in daytime)
        if i == 0:
            # Today is mostly observed by evening; a current-hour bias
            # must not drag today's high down (Sun 49F at 10:32 PM).
            high = max(high, farm_temp_f, D["temperature_2m_max"][i] or 0)
            if recent_high is not None:
                high = max(high, float(recent_high))
            if farm_dew_f is not None and farm_rh >= 90 and now.hour >= 17:
                low = max(low, farm_dew_f - 2)
            if now.hour >= 17:
                # Tonight's low never above the temp already reached
                # this evening (Dec 26, 2026 rule).
                low = min(low, farm_temp_f)
                if recent_low is not None:
                    low = min(low, float(recent_low))
        days.append({
            "date": D["time"][i],
            "dayName": date.strftime("%A"), "dayShortName": date.strftime("%a"),
            "conditions": word, "icon": icon,
            "highF": rhu(high),
            "lowF": rhu(low),
            "precipChance": pop10(pop),
        })


    # Troy's official call for today wins over model guidance (Dec 28,
    # 2026). Only today's daytime period + today's Extended high change.
    _ovr = troy_forecast_override(args.out, now)
    if _ovr:
        _hi, _wind = int(_ovr["highF"]), int(_ovr["windMph"])
        for _d in days:
            if _d.get("date") == _ovr["date"]:
                _d["highF"] = max(int(_d["highF"]), _hi)
        if periods and periods[0].get("isDay") and \
                str(periods[0].get("start", ""))[:10] == _ovr["date"]:
            _p = periods[0]
            _p["tempF"] = max(int(_p["tempF"]), _hi)
            _p["text"] = re.sub(r"High (?:around \d+|in the \w+ \d+s)",
                                temp_phrase("High", _p["tempF"])[:-1],
                                _p["text"])
            _lo = max(5, int(round((_wind - 2) / 5.0)) * 5)
            _p["text"] = re.sub(r"winds (?:around )?\d+(?: to \d+)? mph",
                                "winds %d to %d mph" % (_lo, _lo + 5),
                                _p["text"])
        print("TROY FORECAST OVERRIDE applied: high %d wind %d (%s)"
              % (_hi, _wind, _ovr["date"]))

    out = {
        "station": "KNCCAROL120",
        "location": "CALABASH-FARM AT BRUNSWICK",
        "title": "TROY'S FARM FORECAST",
        "generatedAt": now.isoformat(),
        "source": "farm station-corrected model guidance (farm-point model, "
                  "corrected hourly by KNCCAROL120 readings)",
        "biasF": round(bias, 1),
        "windRatio": round(wind_ratio, 2),
        "farmWindMph": rhu(farm_wind_mph),
        "farmGustMph": rhu(farm_gust_mph),
        "recentGustMph": rhu(recent_gust),
        "recentLowF": (rhu(float(recent_low)) if recent_low is not None else None),
        "recentHighF": (rhu(float(recent_high)) if recent_high is not None else None),
        "farmTempF": rhu(farm_temp_f),
        "farmSkyConditionText": farm.get("conditionText"),
        "pressureTrend": trend or None,
        "periods": periods,
        "days": days,
    }
    path = os.path.join(args.out, "farm-forecast.json")
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=1)
        f.write("\n")
    os.replace(tmp, path)
    print("farm-forecast.json staged: bias %+.1fF, periods %s, days %s" % (
        bias, [(p["name"], p["sky"], p["tempF"]) for p in periods],
        [(d["dayShortName"], d["conditions"], d["highF"], d["lowF"]) for d in days]))
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as e:
        print("stage_farm_forecast failed: %r (previous file kept)" % (e,),
              file=sys.stderr)
        sys.exit(1)
