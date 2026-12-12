"""Strict parser for Troy's exact CALABASH-FARM AT BRUNSWICK OSOILM row.

No API key is required. The caller supplies the JSON object returned by
api.weather.gov for the latest OSO product issued by ILM. A partial row, any
MM/MMMM field, an implausible value, or an observation older than three hours
is rejected as a whole; callers must leave the latest staged readings up.
"""
from __future__ import annotations

import re
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

STATION = "CALABASH-FARM AT BRUNSWICK"
NY = ZoneInfo("America/New_York")
_ROW_RE = re.compile(r"^CALABASH-FARM AT BRUNSWICK\s+(.+?)\s*$", re.MULTILINE)
_MM_RE = re.compile(r"^M+$", re.IGNORECASE)


class OsoilmError(ValueError):
    pass


def _number(token, field, integer=False):
    if _MM_RE.fullmatch(token):
        raise OsoilmError(f"OSOILM {field} is {token}; partial row rejected")
    try:
        return int(token) if integer else float(token)
    except ValueError as exc:
        raise OsoilmError(f"OSOILM {field} is not numeric: {token!r}") from exc


def _obs_datetime(hhmm, issuance):
    if _MM_RE.fullmatch(hhmm) or not re.fullmatch(r"\d{3,4}", hhmm):
        raise OsoilmError(f"OSOILM obs time is invalid/MM: {hhmm!r}")
    hhmm = hhmm.zfill(4)
    hour, minute = int(hhmm[:2]), int(hhmm[2:])
    if hour > 23 or minute > 59:
        raise OsoilmError(f"OSOILM obs time is invalid: {hhmm!r}")
    local_issuance = issuance.astimezone(NY)
    obs = local_issuance.replace(hour=hour, minute=minute, second=0, microsecond=0)
    # A bulletin issued shortly after midnight can contain a 23:xx row from
    # the previous local day. Conversely, never accept a materially future row.
    if obs > local_issuance + timedelta(minutes=15):
        obs -= timedelta(days=1)
    elif obs < local_issuance - timedelta(hours=12):
        obs += timedelta(days=1)
    return obs


def parse_osoilm_product(product, now=None, max_age_hours=3.0):
    """Return a normalized farm observation or raise OsoilmError."""
    if not isinstance(product, dict):
        raise OsoilmError("OSOILM product is not a JSON object")
    text = product.get("productText")
    issuance_raw = product.get("issuanceTime")
    if not isinstance(text, str) or not text.strip():
        raise OsoilmError("OSOILM productText missing")
    if not isinstance(issuance_raw, str):
        raise OsoilmError("OSOILM issuanceTime missing")
    try:
        issuance = datetime.fromisoformat(issuance_raw.replace("Z", "+00:00"))
    except ValueError as exc:
        raise OsoilmError(f"OSOILM issuanceTime invalid: {issuance_raw!r}") from exc
    if issuance.tzinfo is None:
        issuance = issuance.replace(tzinfo=timezone.utc)

    matches = _ROW_RE.findall(text)
    if len(matches) != 1:
        raise OsoilmError(f"expected exactly one {STATION} row, found {len(matches)}")
    cols = matches[0].split()
    if len(cols) != 10:
        raise OsoilmError(f"OSOILM farm row has {len(cols)} columns, expected 10: {cols!r}")

    obs = _obs_datetime(cols[0], issuance)
    temp = _number(cols[1], "temperature", integer=True)
    dew = _number(cols[2], "dewpoint", integer=True)
    humidity = _number(cols[3], "humidity", integer=True)
    wind_dir = _number(cols[4], "wind direction", integer=True)
    wind = _number(cols[5], "wind speed", integer=True)
    gust = _number(cols[6], "wind gust", integer=True)
    pressure = _number(cols[7], "pressure")
    rain_1h = _number(cols[8], "1-hour rain")
    rain_day = _number(cols[9], "daily rain")

    if wind_dir == 360:
        wind_dir = 0
    checks = [
        (-30 <= temp <= 120, "temperature outside -30..120 F"),
        (-40 <= dew <= temp + 1, "dewpoint implausible or above temperature"),
        (0 <= humidity <= 100, "humidity outside 0..100%"),
        (0 <= wind_dir < 360, "wind direction outside 0..359 degrees"),
        (0 <= wind <= 100, "wind speed outside 0..100 mph"),
        (0 <= gust <= 150, "wind gust outside 0..150 mph"),
        (28.0 <= pressure <= 32.0, "pressure outside 28..32 inHg"),
        (0 <= rain_1h <= 20, "1-hour rain outside 0..20 in"),
        (0 <= rain_day <= 30, "daily rain outside 0..30 in"),
    ]
    for ok, message in checks:
        if not ok:
            raise OsoilmError(f"OSOILM {message}")

    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    age_seconds = (now - obs.astimezone(timezone.utc)).total_seconds()
    if age_seconds < -15 * 60:
        raise OsoilmError(f"OSOILM farm observation is {-age_seconds / 60:.0f} minutes in the future")
    if age_seconds > max_age_hours * 3600:
        raise OsoilmError(
            f"OSOILM farm observation is {age_seconds / 3600:.2f}h old "
            f"(limit {max_age_hours:.1f}h); leaving latest staged readings up"
        )

    return {
        "station": STATION,
        "obs": obs,
        "obs_utc": obs.astimezone(timezone.utc),
        "issuance_time": issuance,
        "product_id": product.get("id") or product.get("@id"),
        "temp_f": float(temp),
        "dewpoint_f": float(dew),
        "humidity": int(humidity),
        "wind_dir_deg": int(wind_dir),
        "wind_mph": float(wind),
        "gust_mph": float(gust),
        "pressure_inhg": round(float(pressure), 2),
        "rain_1h_in": round(float(rain_1h), 2),
        "rain_today_in": round(float(rain_day), 2),
        "age_seconds": age_seconds,
        "raw_row": f"{STATION} " + " ".join(cols),
    }
