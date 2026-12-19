"""Fetch live public sources for Troy's hourly OSOILM-first refresh.

Current farm conditions come only from the latest NWS OSO product for ILM
(api.weather.gov), parsed in stage.py from the exact
CALABASH-FARM AT BRUNSWICK row. Weather Underground is not fetched.
No API key or credential is used.

Schedule reliability: the workflow starts once at :31. On a scheduled run,
if the newest OSO bulletin is still the previous hour's (issuance >45 min
old), this script retries the index/product for up to about 4.5 minutes
inside the same run. That is preferable to duplicate :31 and :32 workflow
runs racing/queueing and potentially committing twice. Manual dispatch does
not wait for the next bulletin; it uses the latest valid row (stage.py still
rejects partial/MM or >3-hour-old rows).
"""
import json
import os
import subprocess
import sys
import time
from datetime import datetime, timezone

RUN = int(os.environ.get("REFRESH_RUN_ID", datetime.now(timezone.utc).strftime("%Y%m%d%H%M")))
HF = os.environ["WORK_DIR"]
EVENT = os.environ.get("REFRESH_EVENT", "")
UA = "Muse-WeatherStar-Channel (Troy farm CALABASH-FARM AT BRUNSWICK; public NWS data)"


def fetch(url, path, tries=3, min_bytes=1000, accept=None):
    last = ""
    for i in range(tries):
        cmd = ["curl", "-sS", "--compressed", "--max-time", "120", "-A", UA, "-o", path]
        if accept:
            cmd += ["-H", f"Accept: {accept}"]
        cmd.append(url)
        r = subprocess.run(cmd, capture_output=True, text=True)
        if r.returncode == 0 and os.path.exists(path) and os.path.getsize(path) > min_bytes:
            print("OK %s -> %s %d bytes" % (url[:100], os.path.basename(path), os.path.getsize(path)), flush=True)
            return True
        last = (r.stderr or "")[:300]
        print("TRY %d FAIL %s: rc=%s %r" % (i + 1, url[:100], r.returncode, last), flush=True)
        if os.path.exists(path):
            os.remove(path)
        if i + 1 < tries:
            time.sleep(5)
    print("FAILED %s %r" % (url, last), flush=True)
    return False


def fetch_osoilm():
    """Fetch latest OSO index + product; retry inside scheduled runs."""
    index_path = os.path.join(HF, "osoilm_index_run%d.json" % RUN)
    product_path = os.path.join(HF, "osoilm_product_run%d.json" % RUN)
    attempts = 7 if EVENT == "schedule" else 1
    last_product = None

    for attempt in range(1, attempts + 1):
        if not fetch(
            "https://api.weather.gov/products/types/OSO/locations/ILM",
            index_path,
            tries=3,
            min_bytes=100,
            accept="application/ld+json",
        ):
            raise SystemExit("OSOILM index fetch failed; leaving latest staged readings up")
        with open(index_path, encoding="utf-8") as fh:
            index = json.load(fh)
        graph = index.get("@graph") or []
        latest_url = graph[0].get("@id") if graph else None
        if not latest_url:
            raise SystemExit("OSOILM index has no @graph[0].@id; leaving latest staged readings up")
        if not fetch(latest_url, product_path, tries=3, min_bytes=100, accept="application/ld+json"):
            raise SystemExit("OSOILM product fetch failed; leaving latest staged readings up")
        with open(product_path, encoding="utf-8") as fh:
            last_product = json.load(fh)
        issuance_raw = last_product.get("issuanceTime")
        try:
            issuance = datetime.fromisoformat(str(issuance_raw).replace("Z", "+00:00"))
            if issuance.tzinfo is None:
                issuance = issuance.replace(tzinfo=timezone.utc)
            age_min = (datetime.now(timezone.utc) - issuance).total_seconds() / 60.0
        except Exception:
            age_min = 9999.0
        print(
            "OSOILM attempt %d/%d issuance %s age %.1f min product %s"
            % (attempt, attempts, issuance_raw, age_min, last_product.get("id")),
            flush=True,
        )
        # At :31 the expected bulletin was issued around :30. An issuance
        # older than 45 minutes is almost certainly last hour's bulletin.
        if EVENT != "schedule" or age_min <= 45 or attempt == attempts:
            return last_product
        print("OSOILM bulletin not yet rolled to this hour; waiting 45s inside same run", flush=True)
        time.sleep(45)
    return last_product


fetch_osoilm()

fetch("https://api.weather.gov/gridpoints/ILM/68,59/forecast",
      os.path.join(HF, "nws_forecast_run%d.json" % RUN))
# Alerts can be a small 0-feature JSON response; use a >100-byte threshold.
fetch("https://api.weather.gov/alerts/active?point=33.92,-78.57",
      os.path.join(HF, "alerts_run%d.json" % RUN), min_bytes=100)
fetch("https://api.weather.gov/stations/KCRE/observations/latest",
      os.path.join(HF, "kcre_run%d.json" % RUN))
fetch("https://forecast.weather.gov/product.php?site=ILM&issuedby=ILM&product=ZFP&format=CI&version=1&glossary=0",
      os.path.join(HF, "zfp_run%d.html" % RUN))
fetch("https://aviationweather.gov/api/data/metar?ids=KHYW,KLBT,KMYR,KSUT,KCRE,KILM&format=xml",
      os.path.join(HF, "regional-metars_run%d.xml" % RUN))
_map_url = "https://aviationweather.gov/api/data/metar?format=xml&hours=1&bbox=31.8004,-84.3151,36.0396,-73.8249"
_map_path = os.path.join(HF, "regional-map-metars_run%d.xml" % RUN)
_r = subprocess.run(["curl", "-sS", "--compressed", "--max-time", "120", "--retry", "3", "--retry-all-errors",
                     "-A", UA, "-o", _map_path, _map_url], capture_output=True, text=True)
if _r.returncode == 0 and os.path.exists(_map_path) and os.path.getsize(_map_path) > 100000:
    print("OK curl bbox -> %s %d bytes" % (os.path.basename(_map_path), os.path.getsize(_map_path)), flush=True)
else:
    print("CURL BBOX FAIL rc=%s stderr=%r - removing partial file" % (_r.returncode, _r.stderr[:300]), flush=True)
    if os.path.exists(_map_path):
        os.remove(_map_path)
for kind in ("temp", "prcp"):
    fetch("https://www.cpc.ncep.noaa.gov/products/predictions/30day/off14_%s.gif" % kind,
          os.path.join(HF, "cpc_off14_%s_run%d.gif" % (kind, RUN)))
fetch("https://api.weather.gov/gridpoints/ILM/68,59/forecast",
      os.path.join(HF, "nws_forecast_run%d_recheck.json" % RUN))
fetch("https://cdn.star.nesdis.noaa.gov/GOES19/ABI/SECTOR/se/GEOCOLOR/GOES19-SE-GEOCOLOR-600x600.gif",
      os.path.join(HF, "goes_run%d.gif" % RUN))
fetch("https://radar.weather.gov/ridge/standard/KLTX_loop.gif",
      os.path.join(HF, "kltx_run%d.gif" % RUN))
print("FETCH DONE (OSOILM-first; Weather Underground not fetched)", flush=True)
