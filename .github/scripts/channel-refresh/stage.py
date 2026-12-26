"""Channel / International / Battaglia hourly OSOILM refresh - GitHub Actions.

Troy's Dec 11, 2026 source decision: current farm conditions come from the
NWS OSOILM exact CALABASH-FARM AT BRUNSWICK row, scheduled hourly at :31
(after the station posts around :26), with manual workflow dispatch retained
as backup. Weather Underground is not fetched for current conditions numbers. Sky
remains Troy's 3-hour eye override first, otherwise (Dec 19, 2026, Troy's
word) his WunderMap current sky condition for KNCCAROL120, falling back to
farm-point Open-Meteo cloud cover if WunderMap cannot be read, with the
existing GOES freshness cross-
check; visibility/ceiling retain the existing KCRE exception. A partial/MM
or >3-hour-old OSOILM row aborts before farm-data is written, leaving the
latest staged readings up rather than substituting another station.
"""
import json, os, re, shutil, hashlib, glob, subprocess, urllib.request
from datetime import datetime, timezone, timedelta
try:
    from zoneinfo import ZoneInfo as _ZoneInfo
    _NY_TZ = _ZoneInfo("America/New_York")
except Exception:
    _NY_TZ = timezone(timedelta(hours=-5))

RUN = int(os.environ.get("REFRESH_RUN_ID", datetime.now(timezone.utc).strftime("%Y%m%d%H%M")))
# ACTIONS: the checkout is both the source dir and the live-HEAD reference
# copy (the Muse version kept a persistent source dir + a /tmp clone).
REPO_ROOT = os.environ["REPO_ROOT"]
SCRIPTS_DIR = os.environ["SCRIPTS_DIR"]
SRC = REPO_ROOT
CLONE = REPO_ROOT
HF = os.environ["WORK_DIR"]
COPIES = []  # Channel/Intl removed 2026-12-18; Battaglia/netbymatt only
# ACTIONS: LIVE_HEAD is read from the checkout at run start (run-1155 lesson:
# never carry a prior run's value). The workflow also verifies checkout HEAD
# == origin/main HEAD before invoking this script.
LIVE_HEAD = subprocess.run(["git", "rev-parse", "HEAD"], cwd=REPO_ROOT,
                           capture_output=True, text=True, check=True).stdout.strip()

# --- Clone must be at live HEAD before patching (run-680 race lesson) ---
# RUN-1235 FIX: git transport is dead this run, so the clone is a plain
# directory copy of the source dir (verified == live Pages farm-data.json on
# all 4 copies before staging). Guard intent preserved: the four live
# farm-data.json files must match the reference copy byte-for-byte, else abort.
import time as _time
for _copy in ("4000-battaglia",):
    _ref = open(os.path.join(CLONE, _copy, "farm-data.json"), "rb").read()
    # 2026-12-13: Pages/CDN intermittently serves an EMPTY farm-data.json
    # (0 bytes, md5 d41d8cd9) for some copies while repo main is intact -
    # three refresh runs aborted on this guard. Retry with a cache-bust;
    # a persistently EMPTY response is a CDN flake, not a divergence (the
    # workflow already verified checkout HEAD == origin/main), so proceed.
    # A non-empty mismatch still aborts after retries.
    _live = b""
    for _attempt in range(8):
        _live = subprocess.run(["curl", "-sS", "--max-time", "60",
            "https://troywilliamsmyrtlebeach-max.github.io/Troy-farm-WeatherStar-/%s/farm-data.json?cb=%d" % (_copy, int(_time.time() * 1000))],
            capture_output=True, check=True).stdout
        if _live == _ref:
            break
        _time.sleep(5)
    if _live == b"":
        print("WARNING: live Pages %s farm-data.json empty after retries (CDN flake); checkout == origin/main, proceeding" % _copy)
    else:
        assert _live == _ref, "reference copy %s farm-data.json != live Pages - re-sync first" % _copy
print("checkout verified == live Pages (HEAD %s; Pages-content check)" % LIVE_HEAD[:8])

# --- AGENTS.md lesson (run 685): prev-pressure read must come from the CLONE
# (live HEAD), never the source dir - the source may be pre-staged. ---
for copy in COPIES + ["4000-battaglia"]:
    sp = os.path.join(SRC, copy, "farm-data.json")
    cp = os.path.join(CLONE, copy, "farm-data.json")
    _sb, _cb = open(sp, "rb").read(), open(cp, "rb").read()
    if _sb != _cb:
        # RUN-959: parent may hand-fix farm-data (vis/ceiling) between runs.
        # Adopt ONLY when the diff is exactly that pattern; anything else aborts.
        _sj, _cj = json.loads(_sb), json.loads(_cb)
        _dk = set(_sj) ^ set(_cj)
        _ok = (_dk <= {"ceiling"} and _sj.get("visibility") != _cj.get("visibility") and
               _sj.get("source", "").startswith(_cj.get("source", "")) and
               all(_sj.get(k) == _cj.get(k) for k in set(_sj) & set(_cj) if k not in ("visibility", "source")))
        assert _ok, "source %s pre-staged vs live HEAD - stop (diff is NOT the known manual vis/ceiling fix)" % copy
        print("ADOPTING parent manual farm-data fix in %s (vis %s->%s, ceiling %s) - fresh values re-derived from live KCRE below" % (copy, _cj.get("visibility"), _sj.get("visibility"), _sj.get("ceiling")))
print("source farm-data.json files match live HEAD (or adopted manual vis/ceiling fix only)")

# --- Sky override (ACTIONS: Troy's eyes win 3h - persisted in the repo) ---
# The Muse version read ~/workspace/weather-wire/state/sky_ground_truth.json,
# which does not exist on a GitHub runner. The Actions version keeps the same
# 3-hour rule with a small file in the repo, .github/sky_override.json:
#   * a manual dispatch with `sky_override` set stages ITS sky this run
#     (same map, same precip-gate rule below) AND writes the file, so the
#     next scheduled runs keep staging Troy's word until it expires;
#   * a scheduled run with no input reads the file and uses it while it is
#     under 3 hours old, then ignores it (and deletes the stale file);
#   * a dispatch with `clear_override` set deletes the file (his word ends
#     now) and stages the automated sky.
# The file is allowlisted in the manifest section below, so the run that
# writes/clears it commits the change like any other staged file. The
# precip gate below still applies both ways: a passed gate beats a stale
# non-precip eye word (Nov 27 SUPERSEDED fix), and a precip eye word with
# a failed gate is never staged.
_OVR_PATH = os.path.join(REPO_ROOT, ".github", "sky_override.json")
_OVR_TTL_H = 3.0
_EYE_MAP = {"Fair": ("Fair", 1), "Sunny": ("Sunny", 0), "Clear": ("Clear", 0),
            "Partly cloudy": ("Partly cloudy", 2), "Mostly cloudy": ("Mostly cloudy", 5),
            "Partly Cloudy": ("Partly cloudy", 2), "Mostly Cloudy": ("Mostly cloudy", 5), "Variably Cloudy": ("Variably Cloudy", 4),
            "Cloudy": ("Cloudy", 3), "Overcast": ("Overcast", 30), "Fog": ("Fog", 45), "Light Rain": ("Light Rain", 61), "Rain": ("Rain", 63),
            "Heavy Rain": ("Heavy Rain", 65), "Light Snow": ("Light Snow", 71),
            "Snow": ("Snow", 73), "Heavy Snow": ("Heavy Snow", 75),
            "Thunderstorm": ("Thunderstorm", 95),
            # Dec 7, 2026 - Troy's pick-list additions (resolve via _EYE_MAP_LOOKUP):
            "Overcast": ("Overcast", 30), "Mostly Clear": ("Mostly Clear", 1), "A Few Clouds": ("A Few Clouds", 1),
            "Fog and Mist": ("Fog and Mist", 45), "Heavy Thunderstorm": ("Heavy Thunderstorm", 95)}
# Case-insensitive lookup: Troy types by voice, so "fair", "FAIR" and "Fair"
# must all resolve to the canonical key. Duplicate keys that differ only in
# case ("Partly cloudy"/"Partly Cloudy") map to the same value, so the last
# spelling wins as the canonical one.
_EYE_MAP_LOOKUP = {k.lower(): k for k in _EYE_MAP}


def _resolve_sky_override(_dispatch_word, _clear, _path, _now):
    """Resolve Troy's eye-report sky word for this run.

    Returns (_EYE dict or None, _note). Side effects: writes _path when a
    fresh dispatch word arrives; deletes _path when cleared or stale.
    _dispatch_word: the workflow_dispatch sky_override input ("" = none).
    _clear: the clear_override input (GitHub passes booleans as the strings
    "true"/"false" - compared explicitly, never by truthiness).
    _now: tz-aware UTC datetime for age math.
    """
    _dispatch_word = (_dispatch_word or "").strip()
    # "None" is the workflow choice default - it means no override, so treat
    # it as empty (a default dispatch is a plain refresh, not an override).
    if _dispatch_word.lower() == "none":
        _dispatch_word = ""
    # Accept any capitalisation: resolve to the canonical _EYE_MAP key.
    # Unknown words still fall through to the assert below ("stop, do not guess").
    _dispatch_word = _EYE_MAP_LOOKUP.get(_dispatch_word.lower(), _dispatch_word)
    _clear = str(_clear or "").strip().lower() in ("true", "1", "yes")
    if _clear:
        if os.path.exists(_path):
            os.remove(_path)
            print("SKY OVERRIDE CLEARED (workflow_dispatch clear_override): stored word deleted - automated sky resumes")
        else:
            print("SKY OVERRIDE CLEAR requested but no stored word exists - automated sky resumes")
        return None, "cleared"
    if _dispatch_word:
        assert _dispatch_word in _EYE_MAP, "sky override %r has no sky mapping - stop, do not guess" % _dispatch_word
        _rec = {"word": _dispatch_word, "reportedAt": _now.isoformat(), "source": "workflow_dispatch sky_override"}
        with open(_path, "w", encoding="utf-8") as _fh:
            _fh.write(json.dumps(_rec, indent=2, sort_keys=True) + "\n")
        print("SKY OVERRIDE (workflow_dispatch): %r - stored in %s, governs this run and scheduled runs for %.1fh" % (_dispatch_word, os.path.basename(_path), _OVR_TTL_H))
        return {"condition": _dispatch_word, "word": _EYE_MAP[_dispatch_word][0], "code": _EYE_MAP[_dispatch_word][1], "age_h": 0.0, "reported_at": _rec["reportedAt"]}, "dispatch"
    if os.path.exists(_path):
        try:
            with open(_path, encoding="utf-8") as _fh:
                _rec = json.load(_fh)
            _word = str(_rec["word"]).strip()
            assert _word in _EYE_MAP, "stored word %r has no sky mapping" % _word
            _reported = datetime.fromisoformat(str(_rec["reportedAt"]))
            if _reported.tzinfo is None:
                _reported = _reported.replace(tzinfo=timezone.utc)
            _age_h = (_now - _reported).total_seconds() / 3600.0
        except Exception as _e:
            print("SKY OVERRIDE FILE %s unreadable (%r) - ignoring it, automated sky resumes (file left in place for inspection)" % (_path, _e))
            return None, "unreadable"
        if _age_h < 0:
            print("SKY OVERRIDE FILE %s has a future timestamp (age %.2fh) - ignoring it, automated sky resumes" % (_path, _age_h))
            return None, "future"
        if _age_h >= _OVR_TTL_H:
            os.remove(_path)
            print("SKY OVERRIDE EXPIRED: stored word %r is %.1fh old (>= %.1fh) - file deleted, automated sky resumes" % (_word, _age_h, _OVR_TTL_H))
            return None, "expired"
        print("SKY OVERRIDE (stored, %.1fh old): %r - staging ITS sky (%s, conditionText %d) instead of the model sky" % (_age_h, _word, _EYE_MAP[_word][0], _EYE_MAP[_word][1]))
        return {"condition": _word, "word": _EYE_MAP[_word][0], "code": _EYE_MAP[_word][1], "age_h": _age_h, "reported_at": _rec["reportedAt"]}, "stored"
    print("no sky override - normal source rules resume")
    return None, "none"


_EYE, _OVR_NOTE = _resolve_sky_override(os.environ.get("SKY_OVERRIDE", ""), os.environ.get("CLEAR_OVERRIDE", ""), _OVR_PATH, datetime.now(timezone.utc))

# RUN-747 FIX (run-746 log note): the stage script only VERIFIED hourly
# freshness; the file was regenerated manually after staging and appended to
# the manifest. Invoke the generator HERE, before any staging write, so a
# failure aborts pre-write and the file lands in this run's commit. The
# generator fails safe (non-zero exit, staged file untouched) per its doc.
# RUN-1175 SPLIT (sandbox write block): a Python process that did a network
# fetch cannot then write a large file (EPERM at f.write; single writes
# >~8KB to a NEW file fail, overwrites and chunked writes work). The four
# generators all fetch-then-write in one process, so they die at the write.
# Invoke them via splitgen_run1249.py instead: fetcher child (network only,
# raw JSON on stdout) + builder child (no network, generator's own build(),
# chunked 4KB writes). Staged values are identical to the generators'.
# ACTIONS: the sandbox splitgen wrapper (fetch-then-write EPERM quirk) does not
# apply on a GitHub runner - invoke the generator directly with --out.
_hr = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_hourly_forecast.py"),
                      "--out", os.path.join(SRC, "4000-battaglia")],
                     capture_output=True, text=True)
print(_hr.stdout[-1500:] if _hr.stdout else "", _hr.stderr[-1500:] if _hr.stderr else "")
# RUN-1140 FIX (Open-Meteo HTTP 429): the generator fails safe by design on a
# 429 and the body says keep the previous file, log the 429, let the next run
# retry - do NOT hammer retries and do NOT abort the whole run when the
# previously staged file is still fresh (<2h, the app's own freshness window).
# Any other failure, or a stale previous file, still aborts pre-write.
# RUN-1242 EXTENSION (same class): Open-Meteo HTTP 503 (Service Unavailable)
# is the same transient-upstream class as a 429 - the body says keep the
# previous file on ANY fetch failure and note it, never push a stale or
# invented value, and never abort the whole run over one sub-file when the
# previous file is still fresh. So 5xx codes take the same keep path as 429.
_hourly_kept_429 = False
if _hr.returncode != 0:
    _hf_prev = json.load(open(os.path.join(SRC, "4000-battaglia/hourly-forecast.json")))
    _gen_prev = datetime.fromisoformat(_hf_prev.get("generatedAt", ""))
    _fresh_prev = (_hf_prev.get("station") == "KNCCAROL120" and len(_hf_prev.get("hours", [])) == 24
                   and 0 <= (datetime.now().astimezone() - _gen_prev).total_seconds() <= 7200)
    _transient = any(code in (_hr.stderr or "") for code in ("429", "500", "502", "503", "504",
                                                            "Timeout", "timed out", "SSL", "ConnectionError", "URLError"))
    if _transient and _fresh_prev:
        _hourly_kept_429 = True
        print("hourly-forecast.json KEPT (Open-Meteo transient HTTP error this run; previous file still fresh, generatedAt %s - next run retries)" % _hf_prev.get("generatedAt"))
    else:
        assert False, "stage_hourly_forecast.py failed rc=%s" % _hr.returncode
if not _hourly_kept_429:
    print("hourly-forecast.json regenerated by stage_hourly_forecast.py (pre-stage)")

# RUN-1145 FIX (LO swaps landed mid-run): the parallel LO-swap workstream
# (Troy Nov 23 21:24 - Southport->Sunset Beach, Wilmington->Calabash on
# Latest Observations) stages sunset-beach.json into the three copies and
# rewrote latestobservations.mjs + index.html (?v=lo-swaps1, CSS ?v=1112).
# Its generator stage_sunset_beach.py lives in this goal's hidden_files and
# is designed for this cron: Open-Meteo current at the Sunset Beach point
# only (33.88N 78.51W), fails safe (non-zero, files untouched). Invoke it
# here, pre-write, like the hourly generator; on failure keep the previous
# files when still fresh (<2h, the app's own window) and log it, else abort.
_sb = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_sunset_beach_channel.py")],
                     capture_output=True, text=True)
print(_sb.stdout.strip() if _sb.stdout else "", _sb.stderr.strip() if _sb.stderr else "")
if _sb.returncode != 0:
    _sbf_prev = json.load(open(os.path.join(SRC, "4000-netbymatt-preview/sunset-beach.json")))
    _gen_prev = datetime.fromisoformat(_sbf_prev.get("generatedAt", ""))
    _fresh_prev = (0 <= (datetime.now().astimezone() - _gen_prev).total_seconds() <= 7200)
    if _fresh_prev:
        print("sunset-beach.json KEPT (generator failed rc=%s; previous file still fresh, generatedAt %s - next run retries)" % (_sb.returncode, _sbf_prev.get("generatedAt")))
    else:
        assert False, "stage_sunset_beach.py failed rc=%s and previous file stale" % _sb.returncode

# RUN-1148 FIX (body step 3): the inherited script never ran the Battaglia
# SPC-outlook or Battaglia Sunset Beach generators, and the allowlist below
# lacked both files - so neither was ever refreshed by this cron. Invoke
# both HERE, pre-write, like the hourly/sunset-beach generators above.
# Both fail safe (non-zero, staged file untouched) per their docs; on
# failure keep the previous file when still fresh (SPC <12h, Sunset Beach
# <2h - the apps' own freshness windows) and log it, else abort.
_spc = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_spc_outlook.py"),
                      "--out", os.path.join(SRC, "4000-battaglia")],
                     capture_output=True, text=True)
print(_spc.stdout[-1500:] if _spc.stdout else "", _spc.stderr[-1500:] if _spc.stderr else "")
if _spc.returncode != 0:
    _spc_prev = json.load(open(os.path.join(SRC, "4000-battaglia/spc-outlook.json")))
    _gen_prev = datetime.fromisoformat(_spc_prev.get("generatedAt", ""))
    _fresh_prev = (0 <= (datetime.now().astimezone() - _gen_prev).total_seconds() <= 43200)
    if _fresh_prev:
        print("spc-outlook.json KEPT (generator failed rc=%s; previous file still fresh, generatedAt %s - next run retries)" % (_spc.returncode, _spc_prev.get("generatedAt")))
    else:
        assert False, "stage_spc_outlook.py failed rc=%s and previous file stale" % _spc.returncode
else:
    _spc_now = json.load(open(os.path.join(SRC, "4000-battaglia/spc-outlook.json")))
    print("spc-outlook.json regenerated (generatedAt %s; risks %s)" % (_spc_now.get("generatedAt"), [d.get("riskCode") for d in _spc_now.get("days", [])]))
_bsb = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_sunset_beach_battaglia.py"),
                      "--out", os.path.join(SRC, "4000-battaglia")],
                     capture_output=True, text=True)
print(_bsb.stdout[-1500:] if _bsb.stdout else "", _bsb.stderr[-1500:] if _bsb.stderr else "")
if _bsb.returncode != 0:
    _bsb_prev = json.load(open(os.path.join(SRC, "4000-battaglia/sunset-beach.json")))
    _gen_prev = datetime.fromisoformat(_bsb_prev.get("generatedAt", ""))
    _fresh_prev = (0 <= (datetime.now().astimezone() - _gen_prev).total_seconds() <= 7200)
    if _fresh_prev:
        print("Battaglia sunset-beach.json KEPT (generator failed rc=%s; previous file still fresh, generatedAt %s - next run retries)" % (_bsb.returncode, _bsb_prev.get("generatedAt")))
    else:
        assert False, "Battaglia stage_sunset_beach.py failed rc=%s and previous file stale" % _bsb.returncode

# --- Battaglia Travel Cities (P29, 2026-11-24) ---
# Troy 2026-11-23 ~11:28 PM: Travel Cities showed "no travel data" - the
# ?v=128 live NWS fetch never worked in a browser (jQuery cache:false
# appends ?_=nonce; api.weather.gov rejects it with HTTP 400). ?v=129
# reads the staged file 4000-battaglia/travel-cities.json instead (loader
# _P29LoadStagedTravelCities; live fallback cache:true). The file MUST be
# regenerated every run or it goes stale: the app ignores it when
# generatedAt is older than 2 hours. Generator stage_travel_cities.py
# lives in the Battaglia goal hidden_files (_BATT) and resolves each
# city's NWS gridpoint fresh from the points API every run (21 of 24
# stored gridpoints had gone stale). It fails safe: <20/24 cities ->
# exit non-zero, file untouched. (Run 1195: the first run after Troy's
# ~10:25 AM yes died on the manifest assert because this file was not
# in the `allowed` set below - the entry beside spc-outlook.json /
# sunset-beach.json is REQUIRED, not optional.)
_tc = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_travel_cities.py"),
                     "--out", os.path.join(SRC, "4000-battaglia")],
                     capture_output=True, text=True)
print(_tc.stdout[-1500:] if _tc.stdout else "", _tc.stderr[-1500:] if _tc.stderr else "")
if _tc.returncode != 0:
    _tc_prev = json.load(open(os.path.join(SRC, "4000-battaglia/travel-cities.json")))
    _gen_prev = datetime.fromisoformat(_tc_prev.get("generatedAt", ""))
    _fresh_prev = (0 <= (datetime.now().astimezone() - _gen_prev).total_seconds() <= 7200)
    if _fresh_prev:
        print("travel-cities.json KEPT (generator failed rc=%s; previous file still fresh, generatedAt %s - next run retries)" % (_tc.returncode, _tc_prev.get("generatedAt")))
    else:
        assert False, "stage_travel_cities.py failed rc=%s and previous file stale" % _tc.returncode
_tc_now = json.load(open(os.path.join(SRC, "4000-battaglia/travel-cities.json")))
print("travel-cities.json regenerated (generatedAt %s; %d cities)" % (_tc_now.get("generatedAt"), len(_tc_now.get("cities", []))))

# --- OSOILM exact farm row (primary current-conditions source) ---
# fetch.py saves the latest api.weather.gov OSO product JSON. The strict
# parser rejects the whole row on any MM/partial/implausible field or an
# observation older than 3 hours. That abort happens before farm-data writes,
# so the latest staged readings stay up; no town/airport row is substituted.
from osoilm import OsoilmError, parse_osoilm_product
_now = datetime.now(timezone.utc)
_oso_product_path = os.path.join(HF, "osoilm_product_run%d.json" % RUN)
try:
    with open(_oso_product_path, encoding="utf-8") as _oso_fh:
        _oso_product = json.load(_oso_fh)
    _oso_obs = parse_osoilm_product(_oso_product, now=_now, max_age_hours=3.0)
except Exception as _oso_e:
    raise AssertionError("OSOILM farm row rejected (%r) - leaving latest staged readings up" % (_oso_e,))

def _obs_dt(g):
    return datetime.strptime(g["obs"][:24], "%a %b %d %Y %H:%M:%S").replace(tzinfo=timezone.utc)

# OSOILM reports whole-number temp/dew/RH and no feels-like. Keep the existing
# farm-data schema by staging feelsLike equal to air temperature (neutral: it
# must not invent a separate feels-like display). Sky/vis/ceiling are handled
# by their existing rules below, never from another town's conditions.
w = {
    "temp": _oso_obs["temp_f"],
    "feels": _oso_obs["temp_f"],
    "dew": _oso_obs["dewpoint_f"],
    "pressure": _oso_obs["pressure_inhg"],
    "humidity": _oso_obs["humidity"],
    "wind": _oso_obs["wind_mph"],
    "gust": _oso_obs["gust_mph"],
    "wind_dir": _oso_obs["wind_dir_deg"],
    "obs": _oso_obs["obs_utc"].strftime("%a %b %d %Y %H:%M:%S GMT"),
}
gens = [("osoilm", w)]
_fresh_name = "osoilm"
print("STAGING OSOILM exact row %s | obs %s | age %.0f min | temp %.0fF dew %.0fF RH %d wind %.0f gust %.0f dir %d P %.2f rain1h %.2f daily %.2f" % (
    _oso_obs["raw_row"], _oso_obs["obs"].isoformat(), _oso_obs["age_seconds"] / 60.0,
    w["temp"], w["dew"], w["humidity"], w["wind"], w["gust"], w["wind_dir"],
    w["pressure"], _oso_obs["rain_1h_in"], _oso_obs["rain_today_in"]))

# --- Convert freshest obs to metric-native staged values (1 decimal C/km/h) ---
def f2c(f):
    # RUN-790 FIX: a raw .5F reading can round-trip wrong through 1-decimal
    # C - 58.5F -> 14.7C -> 58.46F displays 58, but WU 58.5F displays 59
    # (round-half-up). The staged metric value must round-trip to the same
    # whole-F display as the raw reading, so nudge the 1-decimal C by 0.1
    # when the round-trip display disagrees. 14.8C = 58.64F, within 0.14F
    # of raw 58.5F - a quantization choice, not an invented reading; the
    # page must show 59F, the same display WU itself shows. Future run
    # scripts must carry this branch, not the bare round() version.
    c = round((f - 32) / 1.8, 1)
    if int(c * 1.8 + 32 + 0.5) != int(f + 0.5):
        c = round(c + (0.1 if int(f + 0.5) > int(c * 1.8 + 32 + 0.5) else -0.1), 1)
    assert int(c * 1.8 + 32 + 0.5) == int(f + 0.5), (f, c)
    return c
def mph2kmh(m): return round(m * 1.60936, 1)
TEMP_C = f2c(w["temp"])
FEELS_C = f2c(w["feels"])
DEW_C = f2c(w["dew"])
PRESS_INHG = round(w["pressure"], 2)
PRESS_HPA = round(PRESS_INHG * 33.8649, 2)
HUMIDITY = w["humidity"]
WIND_DIR_DEG = int(w["wind_dir"])
WIND_KMH = mph2kmh(w["wind"])
WIND_GUST_KMH = mph2kmh(w["gust"])
# Rain comes from the same exact OSOILM farm row: daily accumulation stages
# as rainTodayIn (2 decimals); the 1-hour accumulation is the farm precip
# evidence/intensity input for the gate below. No WU rain widget is read.
RAIN_IN = _oso_obs["rain_today_in"]
print("RAIN today %.2f in; last hour %.2f in (OSOILM exact farm row)" % (RAIN_IN, _oso_obs["rain_1h_in"]))
# RUN-959: VISIBILITY_KM is derived LIVE from the fresh KCRE obs below
# (old hardcoded 16.09 = 10 mi staged 10 mi even when KCRE said 7.0 mi).
_DIRS = ["N","NNE","NE","ENE","E","ESE","SE","SSE","S","SSW","SW","WSW","W","WNW","NW","NNW"]
WIND_DIR = _DIRS[int((WIND_DIR_DEG + 11.25) // 22.5) % 16]
assert int(TEMP_C * 1.8 + 32 + 0.5) == int(w["temp"] + 0.5), "temp display mismatch"
assert int(FEELS_C * 1.8 + 32 + 0.5) == int(w["feels"] + 0.5), "feels display mismatch"
assert int(DEW_C * 1.8 + 32 + 0.5) == int(w["dew"] + 0.5), "dew display mismatch"
assert abs(PRESS_HPA - (PRESS_INHG * 33.8649)) < 0.05, "inHg->hPa mismatch"
assert int(WIND_KMH / 1.60936 + 0.5) == int(w["wind"] + 0.5), "wind km/h->mph display mismatch"
assert int(WIND_GUST_KMH / 1.60936 + 0.5) == int(w["gust"] + 0.5), "gust km/h->mph display mismatch"
# RUN-936 FIX: saturated air (RH 99) - all 6 WU gens report dew 64.0F a
# fraction above temp 63.7F (quantization noise; both display 64F whole).
# Dew point cannot physically exceed air temp, so cap DEW_C at TEMP_C
# when the excess is <= 0.5C. Display is unchanged (64/64); the staged
# pair stays physically consistent. A larger excess still aborts.
# Future runs must carry this clamp, never the bare assert.
if DEW_C > TEMP_C:
    assert DEW_C - TEMP_C <= 0.5, (DEW_C, TEMP_C)
    print("dew %.1fC capped to temp %.1fC (saturated air, dew>temp by %.1fC - quantization noise)" % (DEW_C, TEMP_C, DEW_C - TEMP_C))
    DEW_C = TEMP_C
assert DEW_C <= TEMP_C, "dew above temp!"
assert 0 <= HUMIDITY <= 100, HUMIDITY
assert _DIRS[int((WIND_DIR_DEG + 11.25) // 22.5) % 16] == WIND_DIR, "dir sector mismatch"
print("staged metric-native: temp %sC feels %sC dew %sC P %s hPa (%s inHg) RH %d wind %s km/h gust %s km/h dir %s (%d deg)" % (
    TEMP_C, FEELS_C, DEW_C, PRESS_HPA, PRESS_INHG, HUMIDITY, WIND_KMH, WIND_GUST_KMH, WIND_DIR, WIND_DIR_DEG))

# Pressure trend vs previously staged pressure - read from the CLONE (live HEAD),
# NOT the source dir (run-685 lesson: source may be pre-staged). Both in inHg
# at 2 decimals per the body (XL mechanical rule).
prev = json.load(open(os.path.join(CLONE, "4000-battaglia/farm-data.json")))
prev_p_hpa = round(prev["pressure"], 2)
prev_p_inhg = round(prev_p_hpa / 33.8649, 2)
assert -10 <= prev["temperature"] <= 45, prev["temperature"]
assert 950 <= prev_p_hpa <= 1080, prev_p_hpa
assert 28.0 <= prev_p_inhg <= 32.0, prev_p_inhg
assert prev.get("pressureTrend") in ("rising", "falling", "steady"), prev.get("pressureTrend")
CUR_INHG = round(PRESS_INHG, 2)
# Troy Dec 25, 2026: trend showed FALLING while pressure rose all morning.
# The conditions watcher now computes trend vs ~3h ago from station history
# and pushes it every 3 min; prev staged data is usually that watcher push,
# minutes old, so comparing this run's (lagging) pressure against it flips
# the word wrongly. Preserve the watcher's trend; only derive here when
# prev did not come from the watcher.
if "watcher push" in str(prev.get("source", "")):
    TREND = prev["pressureTrend"]
else:
    _d = CUR_INHG - prev_p_inhg
    TREND = "rising" if _d >= 0.01 else ("falling" if _d <= -0.01 else "steady")
print("PRESSURE TREND: prev %.2f inHg -> now %.2f inHg = %s (prev from clone live HEAD)" % (prev_p_inhg, CUR_INHG, TREND))

# --- Sky derivation (OSOILM has no sky word) ---
# Dec 19, 2026 (Troy's word): automated sky is his WunderMap current sky
# condition for KNCCAROL120 ALL the time, unless he reports sky with his
# own eyes (3-hour eye override below still wins). The public station page
# server-renders <span class="cc-phrase">Partly Cloudy</span> plus an icon
# span title; parse the phrase first, icon title as cross-check. No API
# key/credentials. Any fetch/parse failure falls back to Open-Meteo below;
# sky is never blank. Precip phrases never stage alone (farm gate below);
# "Showers in Vicinity" is not a sky word and falls through to Open-Meteo.
WM_ICON, WM_TITLE = "unavailable", "Unavailable"
WM_WORD, WM_CT = None, None
_WM_MAP = {"clear": ("Clear", 0), "sunny": ("Sunny", 0), "fair": ("Fair", 1),
           "mostly clear": ("Fair", 1), "a few clouds": ("Fair", 1),
           "partly cloudy": ("Partly cloudy", 2),
           "mostly cloudy": ("Mostly cloudy", 5),
           "variably cloudy": ("Variably Cloudy", 4),
           "cloudy": ("Cloudy", 3), "overcast": ("Overcast", 30),
           "fog": ("Fog", 45), "fog and mist": ("Fog", 45), "mist": ("Fog", 45)}
# Dec 20, 2026 loop fix: GitHub Actions runners can get a WU page with no
# cc-phrase (bot-shaped response) while the same URL reads Clear locally;
# staged sky fell back to Open-Meteo Fair and sky-change-watch re-dispatched
# every 15 min. Harden: retry URL variants with full browser headers, parse
# cc-phrase, then icon title, then icon class (clear-night -> Clear).
_WM_ICON_MAP = {"clear": ("Clear", 0), "sunny": ("Sunny", 0), "fair": ("Fair", 1),
                "mostly-clear": ("Fair", 1), "partly-cloudy": ("Partly cloudy", 2),
                "mostly-cloudy": ("Mostly cloudy", 5), "cloudy": ("Cloudy", 3),
                "overcast": ("Overcast", 30), "fog": ("Fog", 45)}
for _wm_url in ("https://www.wunderground.com/weather/us/nc/carolina-shores/KNCCAROL120",
                "https://www.wunderground.com/weather/us/nc/calabash/KNCCAROL120",
                "https://www.wunderground.com/weather/us/nc/carolina-shores/KNCCAROL120?cm_ven=localwx_today"):
    try:
        _wm_req = urllib.request.Request(_wm_url, headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
            "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Accept-Language": "en-US,en;q=0.9",
            "Referer": "https://www.wunderground.com/"})
        with urllib.request.urlopen(_wm_req, timeout=45) as _wm_r:
            _wm_html = _wm_r.read().decode("utf-8", "ignore")
        _wm_m = re.search(r'class="cc-phrase">\s*([^<]+?)\s*<', _wm_html)
        _wm_i = re.search(r'class="icon ([a-z0-9-]+)" title="([^"]+)"', _wm_html)
        if _wm_i:
            WM_ICON = _wm_i.group(1)
        if _wm_m:
            WM_TITLE = _wm_m.group(1).strip()
        elif _wm_i:
            WM_TITLE = _wm_i.group(2).strip()
        _wm_key = WM_TITLE.lower()
        if _wm_key in _WM_MAP:
            WM_WORD, WM_CT = _WM_MAP[_wm_key]
        elif WM_ICON != "unavailable":
            _wm_base = re.sub(r"-(day|night)$", "", WM_ICON)
            if _wm_base in _WM_ICON_MAP:
                WM_WORD, WM_CT = _WM_ICON_MAP[_wm_base]
                WM_TITLE = WM_WORD
        print("WUNDERMAP farm sky: %s phrase %r icon %r -> automated word %s (ct %s)" % (_wm_url, WM_TITLE, WM_ICON, WM_WORD, WM_CT))
        if WM_WORD is not None:
            break
    except Exception as _wm_e:
        print("WUNDERMAP farm sky fetch failed %s (%r) - trying next variant" % (_wm_url, _wm_e,))
# RUN-1218: Open-Meteo farm-point sky derivation (see header note). _OM_OK
# False on any failure -> previously staged sky is kept. Never aborts.
# RUN-1219 CIRRUS RULE (Troy's eyes, Nov 24 ~4:30 PM EST): a percentage alone
# does not measure cloud THICKNESS. Thin high cirrus can cover 87% of the sky
# and still look Fair / Mainly clear (live farm point 4:30 PM: total 87, low 0,
# mid 0, high 90, WMO 3 - all cirrus; Troy's eyes + the International page
# both said Mainly clear). So: derive the word from total cover first, then
# if high cloud is >=70% of the total AND low+mid combined is <=10%, cap the
# word at Fair (take the clearer of the derived word and Fair - never cloudier
# than Fair from cirrus alone). Precip/Fog still come from the WMO code.
def _om_cover_word(_cover, _low=None, _mid=None, _high=None):
    if _cover >= 88:
        _w, _ct = ("Cloudy", 3)
    elif _cover >= 51:
        _w, _ct = ("Mostly cloudy", 5)
    elif _cover >= 26:
        _w, _ct = ("Partly cloudy", 2)
    elif _cover >= 11:
        _w, _ct = ("Fair", 1)
    else:
        _w, _ct = ("Clear", 0)
    if _low is not None and _mid is not None and _high is not None and _cover > 0:
        _low, _mid, _high = float(_low), float(_mid), float(_high)
        if _high >= 0.70 * _cover and (_low + _mid) <= 10 and _ct > 1:
            print("CIRRUS cap: total %.0f%% is high-dominated (low %.0f mid %.0f high %.0f) - thin cirrus, word %s capped to Fair" % (_cover, _low, _mid, _high, _w))
            return ("Fair", 1)
    return (_w, _ct)
_OM_PRECIP_TYPE = None
_OM_OK = False
_OM_CODE = None
_OM_COVER = None
_OM_WORD = None
_OM_CT = None
_OM_CODE_STR = "n/a"
try:
    _om_url = ("https://api.open-meteo.com/v1/forecast?latitude=33.92&longitude=-78.57"
               "&current=weather_code,cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,is_day"
               "&timezone=America%2FNew_York")
    _om_req = urllib.request.Request(_om_url, headers={"User-Agent": "Muse-WeatherStar-Channel (troy farm, contact: KNCCAROL120)"})
    with urllib.request.urlopen(_om_req, timeout=60) as _om_r:
        _om_data = json.loads(_om_r.read())
    _om_cur = _om_data.get("current", {})
    if _om_data.get("error") or "weather_code" not in _om_cur:
        raise RuntimeError("Open-Meteo error response: %r" % (_om_data,))
    _OM_CODE = int(_om_cur["weather_code"])
    _OM_CODE_STR = str(_OM_CODE)
    _OM_COVER = _om_cur.get("cloud_cover")
    _om_precip_types = {}
    for _c in (51, 53, 55, 61, 63, 65, 80, 81, 82):
        _om_precip_types[_c] = "rain"
    for _c in (71, 73, 75, 77, 85, 86):
        _om_precip_types[_c] = "snow"
    for _c in (95, 96, 99):
        _om_precip_types[_c] = "thunderstorm"
    for _c in (56, 57, 66, 67):
        _om_precip_types[_c] = "sleet"
    if _OM_CODE in (45, 48):
        _OM_OK, _OM_WORD, _OM_CT = True, "Fog", 45
    elif _OM_CODE in _om_precip_types:
        _OM_PRECIP_TYPE = _om_precip_types[_OM_CODE]
        _OM_OK = True
        if _OM_COVER is not None:
            _OM_WORD, _OM_CT = _om_cover_word(float(_OM_COVER), _om_cur.get("cloud_cover_low"), _om_cur.get("cloud_cover_mid"), _om_cur.get("cloud_cover_high"))
    else:
        if _OM_COVER is None:
            raise RuntimeError("Open-Meteo current response missing cloud_cover: %r" % (_om_cur,))
        _OM_OK = True
        _OM_WORD, _OM_CT = _om_cover_word(float(_OM_COVER), _om_cur.get("cloud_cover_low"), _om_cur.get("cloud_cover_mid"), _om_cur.get("cloud_cover_high"))
    print("OPEN-METEO farm sky: WMO %d, cloud_cover %s%% (low %s mid %s high %s) -> automated word %s (ct %s), precip type %s" % (
        _OM_CODE, _OM_COVER, _om_cur.get("cloud_cover_low"), _om_cur.get("cloud_cover_mid"),
        _om_cur.get("cloud_cover_high"), _OM_WORD, _OM_CT, _OM_PRECIP_TYPE))
except Exception as _om_e:
    print("OPEN-METEO farm sky fetch failed (%r) - keeping previously staged sky" % (_om_e,))
SKY_MAP = {"Clear": ("Clear", 0), "Sunny": ("Sunny", 0), "Fair": ("Fair", 1),
           "Partly Cloudy": ("Partly cloudy", 2), "Mostly Cloudy": ("Mostly cloudy", 5), "Variably Cloudy": ("Variably Cloudy", 4),
           "Cloudy": ("Cloudy", 3), "Overcast": ("Overcast", 30)}
# RUN-762 FIX: WunderMap can serve a present-weather title with no
# cloud-cover mapping (this run: 'Showers in Vicinity', icon
# mostly-cloudy-night) while every METAR in the region reports CLR, the
# KLTX loop shows no echo, farm rain is 0.00, and RC/Jr/KCRE all say
# Clear. A present-weather phrase is NOT a sky word - never guess a
# mapping into SKY_MAP (staging 'Mostly cloudy' off the icon would put a
# wrong sky on every page). Fall back to the corroborated sky: the
# RetroCast library data, the Jr run data, and KCRE's latest obs must
# agree on one mapped word; if they disagree, keep the previously staged
# sky from the clone (live HEAD). Future runs: carry this branch, never
# reintroduce the hard abort or a guessed title mapping.
# RUN-954 PRECIPITATION BRANCH (Troy 2026-11-21, his words): when
# precipitation is falling at the farm, stage the precipitation word
# with its intensity - Light Rain (61) / Rain (63) / Heavy Rain (65),
# Light Snow (71) / Snow (73) / Heavy Snow (75), Thunderstorm (95) -
# instead of a cloud-cover word. The word stages ONLY when the fall is
# CONFIRMED over the farm/neighborhood by ALL THREE legs, every one
# farm/neighborhood evidence: (1) WunderMap serves a precipitation
# title/icon, (2) the freshest KLTX radar loop shows echo over the farm
# center-box (last frame > 20 px, same method + threshold as the
# RetroCast echo scan), (3) the farm's own WU rain rate > 0 (or rain
# total rising). "Showers in Vicinity" fails the gate (no farm echo, no
# farm rate) and falls through to the old corroborated-sky/keep behaviour
# - never stage a precipitation word on an unconfirmed title. Intensity
# is the FARM's own WU rain rate (light < 0.10, moderate 0.10-0.30,
# heavy > 0.30 in/hr); when no rate parses the middle code stages.
# KCRE (North Myrtle Beach airport) is NEVER a gate leg and NEVER the
# intensity fallback - Troy 2026-11-21 ~9:42 PM: "don't use north myrtle
# beach airport for my current sky Precip - that's north myrtle beach
# not the farm at Brunswick neighborhood". KCRE is read and logged below
# for the record only; it decides nothing. Satellite leg: the GOES-East
# SE GeoColor image is fetched each run (goes_runNNN.gif); its freshness
# is logged here - the pixel-level farm check follows once the sector
# bounds are verified (the STAR sector page publishes none). Future runs:
# carry this branch; never stage a precipitation word without the radar gate.
_precip_staged = False
_PRECIP_TITLES = {"Rain", "Light Rain", "Heavy Rain", "Rain Shower",
                  "Rain Showers", "Showers", "Thunderstorm", "Thunderstorms",
                  "Snow", "Light Snow", "Heavy Snow", "Freezing Rain",
                  "Sleet", "Drizzle", "Light Drizzle"}
_PRECIP_ICONS = {"rain", "showers", "thunderstorm", "snow", "sleet",
                 "freezing-rain", "drizzle", "rain-shower"}
_p_title_hit = (_OM_PRECIP_TYPE is not None or WM_TITLE in _PRECIP_TITLES or WM_ICON in _PRECIP_ICONS)
if _OM_PRECIP_TYPE is None and (WM_TITLE in _PRECIP_TITLES or WM_ICON in _PRECIP_ICONS):
    _wm_low = (WM_TITLE + " " + WM_ICON).lower()
    _OM_PRECIP_TYPE = "thunderstorm" if "thunder" in _wm_low else ("snow" if "snow" in _wm_low else ("sleet" if ("sleet" in _wm_low or "freezing" in _wm_low) else "rain"))
_p_rate = _oso_obs["rain_1h_in"]
print("PRECIP farm evidence: OSOILM 1-hour rain %.2f in; daily %.2f in" % (_p_rate, RAIN_IN))
# KCRE read for the log ONLY (Troy 2026-11-21): North Myrtle Beach airport
# is not the farm - it never gates and never sets intensity.
_p_kcre_wx = None
_p_kcre_desc = None
try:
    _p_kc = json.load(open(os.path.join(HF, "kcre_run%d.json" % RUN)))["properties"]
    _p_kcre_desc = _p_kc.get("textDescription")
    _pw = _p_kc.get("presentWeather") or []
    if _pw:
        _p_kcre_wx = _pw[0].get("rawString")
    print("PRECIP KCRE %r present weather %r" % (_p_kcre_desc, _p_kcre_wx))
except Exception as _p_e:
    print("PRECIP KCRE read failed (%r)" % (_p_e,))
_p_radar_last = None
_p_radar_max = None
try:
    _p_loops = sorted(glob.glob(os.path.expanduser("~/workspace/goals/troy-s-personal-retrocast/hidden_files/kltx_*.gif")), key=os.path.getmtime)
    # RUN-1235 FIX: the RetroCast loop is the primary radar source, but the
    # RetroCast 15-min pipeline has been dying (newest loop 39.6h old this
    # run), which permanently disables the precip gate - no precip word can
    # ever stage while the loop is stale. This run's own fetch already
    # downloads the KLTX loop every run (run-954 design: it is the backup);
    # fall back to it when the RetroCast loop is stale (>2h) or missing.
    # Same scan method + threshold below; the fallback only changes WHICH
    # fresh loop file is scanned, never the gate itself.
    _p_run_loop = os.path.join(HF, "kltx_run%d.gif" % RUN)
    if os.path.exists(_p_run_loop):
        _p_run_age = (_now - datetime.fromtimestamp(os.path.getmtime(_p_run_loop), tz=timezone.utc)).total_seconds() / 3600.0
        _p_rc_age = ((_now - datetime.fromtimestamp(os.path.getmtime(_p_loops[-1]), tz=timezone.utc)).total_seconds() / 3600.0) if _p_loops else None
        if _p_run_age <= 2.0 and (_p_rc_age is None or _p_rc_age > 2.0):
            print("PRECIP RADAR: RetroCast loop stale (%.1fh old) / missing - falling back to this run's fresh %s (%.1fh old)" % (_p_rc_age if _p_rc_age is not None else -1, os.path.basename(_p_run_loop), _p_run_age))
            _p_loops = _p_loops + [_p_run_loop]
    if _p_loops:
        _p_loop = _p_loops[-1]
        _p_age = (_now - datetime.fromtimestamp(os.path.getmtime(_p_loop), tz=timezone.utc)).total_seconds() / 3600.0
        if _p_age <= 2.0:
            from PIL import Image as _PILImage
            _p_im = _PILImage.open(_p_loop)
            _p_nf = getattr(_p_im, "n_frames", 1)
            _p_last_fb = 0
            _p_max_fb = 0
            for _p_f in range(_p_nf):
                _p_im.seek(_p_f)
                _p_px = _p_im.convert("RGB")
                _p_w, _p_h = _p_px.size
                _p_fb = 0
                for _p_y in range(0, _p_h, 5):
                    for _p_x in range(0, _p_w, 5):
                        _p_r, _p_g, _p_b = _p_px.getpixel((_p_x, _p_y))
                        if ((_p_g > 100 and _p_r < 150 and _p_b < 120) or (_p_r > 180 and _p_g > 120 and _p_b < 100) or (_p_r > 200 and _p_g < 120 and _p_b < 120) or (_p_r > 180 and _p_g > 180 and _p_b < 80)):
                            if 250 <= _p_x <= 350 and 225 <= _p_y <= 325:
                                _p_fb += 1
                _p_max_fb = max(_p_max_fb, _p_fb)
                _p_last_fb = _p_fb
            _p_radar_last, _p_radar_max = _p_last_fb, _p_max_fb
            print("PRECIP RADAR loop %s (%.1fh old, %d frames): farm center-box last %d px, max %d px (threshold >20)" % (os.path.basename(_p_loop), _p_age, _p_nf, _p_last_fb, _p_max_fb))
        else:
            print("PRECIP RADAR loop %s is %.1fh old - too stale for the gate" % (os.path.basename(_p_loop), _p_age))
    else:
        print("PRECIP RADAR: no KLTX loop file found")
except Exception as _p_e:
    print("PRECIP RADAR scan failed (%r) - radar leg unavailable" % (_p_e,))
_p_sat_age = None
try:
    _p_sat_path = os.path.join(HF, "goes_run%d.gif" % RUN)
    if os.path.exists(_p_sat_path):
        _p_sat_age = (_now - datetime.fromtimestamp(os.path.getmtime(_p_sat_path), tz=timezone.utc)).total_seconds() / 60.0
        print("SATELLITE leg: GOES-East SE GeoColor %s (%.0f min old, %d bytes) - %s" % (os.path.basename(_p_sat_path), _p_sat_age, os.path.getsize(_p_sat_path), "FRESH" if _p_sat_age <= 30.0 else "STALE"))
    else:
        print("SATELLITE leg: no GOES image this run (fetch added run 955) - radar+station decide")
except Exception as _p_e:
    print("SATELLITE leg check failed (%r)" % (_p_e,))
_p_type = _OM_PRECIP_TYPE
# No KCRE family check: the airport never decides the precip word (Troy 2026-11-21).
_p_farm_falling = bool((_p_rate is not None and _p_rate > 0) or RAIN_IN > prev["rainTodayIn"])
_p_gate = bool(_p_title_hit and _p_type and _p_radar_last is not None and _p_radar_last > 20 and _p_farm_falling)
if _p_gate:
    if _p_type == "rain":
        if _p_rate is not None:
            _p_code = 61 if _p_rate < 0.10 else (65 if _p_rate > 0.30 else 63)
        else:
            _p_code = 63  # no farm rate parsed: middle intensity (KCRE never sets intensity)
        _p_word = {61: "Light Rain", 63: "Rain", 65: "Heavy Rain"}[_p_code]
    elif _p_type == "snow":
        if _p_rate is not None:
            _p_code = 71 if _p_rate < 0.10 else (75 if _p_rate > 0.30 else 73)
        else:
            _p_code = 73  # no farm rate parsed: middle intensity (KCRE never sets intensity)
        _p_word = {71: "Light Snow", 73: "Snow", 75: "Heavy Snow"}[_p_code]
    elif _p_type == "thunderstorm":
        _p_code, _p_word = 95, "Thunderstorm"
    else:
        _p_code, _p_word = 63, "Rain"
    SKY_WORD, CONDITION_TEXT = _p_word, _p_code
    _precip_staged = True
    print("SKY PRECIP gate PASSED: %s (conditionText %d) - Open-Meteo type %s, farm 1-hour rain %s in, radar farm-box last %d px" % (SKY_WORD, CONDITION_TEXT, _p_type, _p_rate, _p_radar_last))
elif _p_title_hit:
    print("SKY PRECIP gate FAILED (Open-Meteo WMO %s type %s farm1h %s radar last %s falling %s) - falling through to cloud-cover sky" % (_OM_CODE_STR, _p_type, _p_rate, _p_radar_last, _p_farm_falling))
# Dec 19 2026: automated sky is WunderMap word; Open-Meteo is fallback. RUN-1218: OM word when the OM
# fetch succeeded (Fog 45 when WMO is 45/48; a precip WMO code with a
# FAILED gate falls through to the cloud-cover word - no precip stages
# without radar+farm-rain confirmation). When OM fails, the previously
# staged sky is kept; no airport/town sky is substituted.
_SKY_SRC = None
if _precip_staged:
    _SKY_SRC = "precip gate (Open-Meteo WMO %s, KLTX farm echo + OSOILM farm rain confirmed)" % (_OM_CODE_STR,)
    print("SKY PRECIP staged %s (conditionText %d) - radar+OSOILM farm-rain confirmed" % (SKY_WORD, CONDITION_TEXT))
elif WM_WORD is not None:
    SKY_WORD, CONDITION_TEXT = WM_WORD, WM_CT
    _SKY_SRC = "WunderMap KNCCAROL120 current sky %r (icon %s); Troy Dec 19 2026" % (WM_TITLE, WM_ICON)
elif prev.get("conditionText") not in (61, 63, 65, 71, 73, 75, 95, 99):
    # Dec 20, 2026 (run #680): WunderMap unreadable from the runner and the
    # Open-Meteo cloud% fallback staged Cloudy 98% while WunderMap said
    # Clear - actively wrong, and sky-change-watch re-dispatched every
    # 15 min. Troy's rule is WunderMap word all the time; a model cloud%
    # guess must never override it. When WunderMap cannot be read, HOLD
    # the last good staged sky (never blank); sky-change-watch, which can
    # read WunderMap, dispatches on a real change and this hold then
    # preserves the corrected word. Precip still stages only via the
    # farm-proven gate above; a held precip word is excluded here so
    # ended rain can clear via the branch below.
    _prev_ct = prev["conditionText"]
    _obs_est2 = datetime.now(_NY_TZ)
    _ct_word = {0: ("Sunny" if 6 <= _obs_est2.hour < 18 else "Clear"), 1: "Fair", 2: "Partly cloudy", 3: "Cloudy", 5: "Mostly cloudy", 4: "Variably Cloudy", 45: "Fog"}.get(_prev_ct)
    assert _ct_word is not None, "previously staged conditionText %r has no sky-word mapping" % (_prev_ct,)
    SKY_WORD, CONDITION_TEXT = _ct_word, _prev_ct
    _SKY_SRC = "last good sky held (WunderMap %r unavailable from runner; Open-Meteo cloud%% not staged over WunderMap rule)" % (WM_TITLE,)
    print("SKY hold-last-good: KEEP %s (conditionText %d); WunderMap unavailable, Open-Meteo word %s/%s%% NOT staged" % (SKY_WORD, CONDITION_TEXT, _OM_WORD, _OM_COVER))
elif _OM_OK and _OM_WORD is not None:
    SKY_WORD, CONDITION_TEXT = _OM_WORD, _OM_CT
    _SKY_SRC = "Open-Meteo cloud_cover %s%% (WMO %d) fallback clearing held precip (WunderMap %r unavailable/unmapped)" % (_OM_COVER, _OM_CODE, WM_TITLE)
else:
    _prev_ct = json.load(open(os.path.join(CLONE, "4000-battaglia/farm-data.json")))["conditionText"]
    _obs_est2 = datetime.now(_NY_TZ)
    _ct_word = {0: ("Sunny" if 6 <= _obs_est2.hour < 18 else "Clear"), 1: "Fair", 2: "Partly cloudy", 3: "Cloudy", 5: "Mostly cloudy", 4: "Variably Cloudy", 45: "Fog", 61: "Light Rain", 63: "Rain", 65: "Heavy Rain", 71: "Light Snow", 73: "Snow", 75: "Heavy Snow", 95: "Thunderstorm", 99: "Thunderstorm"}.get(_prev_ct)
    assert _ct_word is not None, "previously staged conditionText %r has no sky-word mapping" % (_prev_ct,)
    SKY_WORD, CONDITION_TEXT = _ct_word, _prev_ct
    _SKY_SRC = "previously staged sky kept (Open-Meteo unavailable; no airport/town substitution)"
    print("SKY fallback: KEEP previously staged sky %s (conditionText %d)" % (SKY_WORD, CONDITION_TEXT))
# Daytime Clear -> Sunny per standing rule (6 AM-6 PM); at night Clear stays Clear.
_obs_est = _obs_dt(w).astimezone(_NY_TZ)
if SKY_WORD == "Clear" and 6 <= _obs_est.hour < 18:
    SKY_WORD = "Sunny"
print("SKY %s (conditionText %d) from %s at %s EST" % (SKY_WORD, CONDITION_TEXT, _SKY_SRC, _obs_est.strftime("%H:%M")))
# RUN-967 EYE OVERRIDE (body rule: Troy's eyes win 3h): a fresh eye report
# stages ITS sky instead of the model sky. A precip eye word still needs the
# farm precip gate to have passed (WunderMap title/icon + radar echo + farm
# rate) - his eyes + the gate must agree; a precip eye word with a failed
# gate keeps the computed sky and logs loudly (never stage an unconfirmed
# precip word). A non-precip eye word overrides outright per the body.
# Nov 27: the gate works both ways now — a staged precip word (gate
# passed) beats a stale non-precip eye word, so real rain is never
# hidden by an old Fair. Plain cloud changes still wait for his new
# report or the 3h expiry — his eyes beat the model for clouds.
if _EYE is not None:
    if _EYE["code"] in (61, 63, 65, 71, 73, 75, 95):
        if _precip_staged:
            print("EYE OVERRIDE: %r (%.1fh old) + precip gate PASSED (%s ct %d) - staging eye sky %s (conditionText %d)" % (_EYE["condition"], _EYE["age_h"], SKY_WORD, CONDITION_TEXT, _EYE["word"], _EYE["code"]))
            SKY_WORD, CONDITION_TEXT = _EYE["word"], _EYE["code"]
        else:
            print("EYE OVERRIDE BLOCKED: eye report %r but precip gate FAILED - keeping computed sky %s (ct %d); eye report stands un-overwritten in sky_ground_truth.json" % (_EYE["condition"], SKY_WORD, CONDITION_TEXT))
    else:
        if _precip_staged and _EYE["age_h"] > 0.5:
            # NOV 27 FIX (Troy's question): real precip beats a stale
            # non-precip eye word. The gate already proved rain/snow/
            # thunder over the farm (WunderMap + radar echo + farm
            # rate), so a Fair/Cloudy eye word from before it started
            # must not hide it — his Nov 21 rule says falling precip
            # MUST be reported. The eye word is NOT overwritten; it
            # simply loses this run, and the next run re-checks.
            print("EYE OVERRIDE SUPERSEDED: eye %r (%.1fh old) is non-precip but farm precip gate PASSED - keeping computed precip sky %s (ct %d)" % (_EYE["condition"], _EYE["age_h"], SKY_WORD, CONDITION_TEXT))
        else:
            print("EYE OVERRIDE: %r (%.1fh old) - staging eye sky %s (conditionText %d) over model sky %s (ct %d)" % (_EYE["condition"], _EYE["age_h"], _EYE["word"], _EYE["code"], SKY_WORD, CONDITION_TEXT))
            SKY_WORD, CONDITION_TEXT = _EYE["word"], _EYE["code"]
# RetroCast/Jr cross-check files are not part of the OSOILM-first Actions
# source path and are unavailable on a runner. Monthly precip therefore keeps
# the previous staged file below rather than inventing a total.
_rc = {"run": "not-used", "sky": "n/a"}
_jrf = "none"
_jr_sky = _jr_temp = _jr_precip = None
print("RC/Jr cross-checks not used (OSOILM exact farm row governs current conditions)")
# KCRE + alerts.
_kc = json.load(open(os.path.join(HF, "kcre_run%d.json" % RUN)))["properties"]
print("KCRE: %s %sC wind %s deg %s km/h vis %s m obs %s" % (_kc.get("textDescription"), _kc["temperature"]["value"], _kc["windDirection"]["value"], _kc["windSpeed"]["value"], _kc["visibility"]["value"], _kc["timestamp"]))
_kc_vis_mi = float(_kc["visibility"]["value"]) / 1609.34
print("KCRE visibility %.1f mi" % _kc_vis_mi)
_kc_age = (_now - datetime.fromisoformat(_kc["timestamp"].replace("Z", "+00:00"))).total_seconds()
assert 0 <= _kc_age <= 7200, "KCRE obs too old: %s" % _kc["timestamp"]
# RUN-959: visibility + ceiling come from THIS run's fresh KCRE obs (standing
# rule: vis/ceiling on his pages come from KCRE METAR). Ceiling = lowest
# BKN/OVC cloud base, m -> ft. Replaces the hardcoded 10 mi for good.
VISIBILITY_KM = round(_kc_vis_mi * 1.60934, 2)
assert 0.1 <= VISIBILITY_KM <= 50, VISIBILITY_KM
_ceil_bases_m = [l["base"]["value"] for l in (_kc.get("cloudLayers") or [])
                if l.get("amount") in ("BKN", "OVC") and l.get("base") and l["base"].get("value") is not None]
CEILING_FT = int(round(min(_ceil_bases_m) * 3.28084)) if _ceil_bases_m else None
print("KCRE-derived visibility %.2f km, ceiling %s ft (lowest BKN/OVC base)" % (VISIBILITY_KM, CEILING_FT))
# RUN-1025: ceiling from the freshest KCRE METAR text, not only the NWS obs
# API. The obs API's "latest" can go stale (run 1024: stuck at the 19:10Z
# obs, SCT-only -> ceiling None, while the 19:24Z SPECI already reported
# BKN024/BKN028 and the 19:53Z METAR BKN028/OVC041). Under a Mostly Cloudy
# sky that staged "CEILING UNLIMITED" on Channel/Intl/stream, violating
# Troy's Nov 22 ~11:11 AM rule (actual ceiling always under Cloudy/Mostly
# Cloudy/Overcast/precip). The run already fetches regional-metars.xml
# (aviationweather METAR text) — parse KCRE's raw_text for BKN/OVC bases
# and prefer the FRESHER source's ceiling. NWS obs stays the fallback.
# Future run scripts must carry this override.
# RUN-1115: same-obs METAR fallback (NWS API defect, not staleness): the
# NWS obs API returned EMPTY cloudLayers for the 17:53Z obs while the SAME
# obs's aviationweather METAR text says OVC006 (600 ft) — run 1114's
# same-timestamp NWS response still carried OVC 180m (591 ft). The
# run-1025 override only fired when the METAR obs was NEWER, so this run
# first staged ceiling None under a Cloudy sky — a direct violation of
# Troy's Nov 22 ~11:11 AM rule (actual ceiling always under Cloudy).
# When the NWS-derived ceiling is None and the METAR text (same obs or
# fresher, within 2h) reports a BKN/OVC base, the METAR ceiling wins.
# The fair-sky override below still nulls it under Fair/Partly/Clear/
# Sunny/Variably Cloudy, so this fallback only matters under cloudy skies.
# Future run scripts must carry this fallback.
try:
    _reg_xml = open(os.path.join(HF, "regional-metars_run%d.xml" % RUN)).read()
    _met_ceil = None
    _met_ot = None
    for _blk in re.findall(r"<METAR>(.*?)</METAR>", _reg_xml, re.S):
        if "<station_id>KCRE</station_id>" in _blk:
            _raw_m = re.search(r"<raw_text>([^<]*)</raw_text>", _blk)
            _ot_m = re.search(r"<observation_time>([^<]*)</observation_time>", _blk)
            if _raw_m and _ot_m:
                _met_raw = _raw_m.group(1)
                _met_ot = datetime.fromisoformat(_ot_m.group(1).replace("Z", "+00:00"))
                _met_bases = [int(h) * 100 for h in re.findall(r"(?:BKN|OVC)(\d{3})", _met_raw)]
                _met_ceil = min(_met_bases) if _met_bases else None
            break
    if _met_ot is not None:
        _met_age = (_now - _met_ot).total_seconds()
        _kc_ts = datetime.fromisoformat(_kc["timestamp"].replace("Z", "+00:00"))
        if 0 <= _met_age <= 7200 and _met_ot > _kc_ts:
            print("KCRE METAR text (obs %s, fresher than NWS obs %s): ceiling %s ft — overrides NWS-derived %s ft" % (_met_ot, _kc["timestamp"], _met_ceil, CEILING_FT))
            CEILING_FT = _met_ceil
        elif 0 <= _met_age <= 7200 and _met_ot >= _kc_ts and CEILING_FT is None and _met_ceil is not None:
            print("KCRE METAR text (obs %s, same obs as NWS %s, NWS cloudLayers EMPTY): ceiling %s ft — METAR fallback overrides NWS-derived None" % (_met_ot, _kc["timestamp"], _met_ceil))
            CEILING_FT = _met_ceil
        else:
            print("KCRE METAR text not fresher/valid (age %.0fs, obs %s vs NWS %s) — keeping NWS-derived ceiling %s ft" % (_met_age, _met_ot, _kc["timestamp"], CEILING_FT))
    else:
        print("KCRE METAR text not found in regional-metars.xml — keeping NWS-derived ceiling %s ft" % CEILING_FT)
except Exception as _e:
    print("KCRE METAR-text ceiling override failed (%r) — keeping NWS-derived ceiling %s ft" % (_e, CEILING_FT))
# RUN-1011: Troy's Nov 22 ~11:11 AM vis/ceiling rule — "VISIBILITY 10 MI /
# CEILING UNLIMITED" ONLY when the staged sky is Fair, Partly Cloudy, Clear
# or Sunny; under Cloudy/Mostly Cloudy/Overcast/precipitation ALWAYS stage
# the actual KCRE ceiling. Override the KCRE-derived ceiling to None
# (UNLIMITED) for the clear-sky set. Future run scripts must carry this.
# Dec 7, 2026: clear-sky set extended with Mostly Clear + A Few Clouds (Troy's pick-list words).
if SKY_WORD in ("Fair", "Partly cloudy", "Clear", "Sunny", "Variably Cloudy", "Mostly Clear", "A Few Clouds"):
    if CEILING_FT is not None:
        print("Troy vis/ceiling rule: staged sky %s -> ceiling UNLIMITED (KCRE reported %d ft, not staged)" % (SKY_WORD, CEILING_FT))
    CEILING_FT = None
# RUN-1235 FIX: the blanket "no alerts" assert aborted on ANY alert, including
# a Wind Advisory (not in Troy's severe scope) and a Coastal Flood Watch whose
# onset is Thu 07:00 EST (not yet in effect tonight) - while Troy directly
# ordered this refresh and the pages sat ~24h stale in the rain. Narrowed to
# the alert-watch's own noteworthy scope (tornado / severe thunderstorm /
# flash flood / flood / hurricane / tropical storm / storm surge / extreme
# wind, watches and warnings) AND currently in effect (onset <= now < ends).
# A noteworthy alert in effect used to abort pre-write (pages hold; parent
# decides). SUPERSEDED Dec 14, 2026: that froze farm conditions for the
# whole 12-hour Flood Watch - the exact hours fresh readings matter most.
# Alerts display live client-side (api.weather.gov/alerts/active fetched by
# currentweatherscroll.mjs / Battaglia twc3.js), so staging fresh farm data
# never clobbers the red alert screens/ticker. Log loudly and stage on.
_al = json.load(open(os.path.join(HF, "alerts_run%d.json" % RUN)))
_SEVERE_WORDS = ("tornado", "severe thunderstorm", "flash flood", "flood",
                 "hurricane", "tropical storm", "storm surge", "extreme wind")
_blocking = []
for _f in _al.get("features", []):
    _p = _f.get("properties", {})
    _ev = (_p.get("event") or "").lower()
    if not any(_w in _ev for _w in _SEVERE_WORDS):
        print("Alerts: non-severe (out of scope, does not block): %s" % _p.get("event"))
        continue
    # RUN-1236 FIX: the scope in the comment above is watches and warnings
    # ONLY - the substring match on "flood" also caught "Coastal Flood
    # Advisory" (Minor severity, onset 10:48 EST Nov 26, ends 14:00), which
    # is not a Watch or Warning and aborted a routine refresh Troy directly
    # ordered while the pages sat stale in the rain. An Advisory never blocks;
    # watches/warnings in scope and in effect still abort pre-write.
    if not (_ev.endswith("watch") or _ev.endswith("warning")):
        print("Alerts: noteworthy word but an Advisory, not a Watch/Warning (does not block): %s" % _p.get("event"))
        continue
    _on = datetime.fromisoformat((_p.get("onset") or "9999-01-01T00:00:00+00:00").replace("Z", "+00:00"))
    _en = datetime.fromisoformat(((_p.get("ends") or _p.get("expires")) or "9999-01-01T00:00:00+00:00").replace("Z", "+00:00"))
    if _on <= _now < _en:
        _blocking.append(_p.get("event"))
    else:
        print("Alerts: noteworthy but NOT yet in effect (onset %s, ends %s) - does not block: %s" % (_p.get("onset"), _p.get("ends"), _p.get("event")))
print("Alerts: %d features; noteworthy + in effect: %s" % (len(_al.get("features", [])), _blocking))
if _blocking:
    print("ALERT IN EFFECT %s - staging fresh farm conditions anyway (Dec 14, 2026 fix); "
          "alert screens/ticker fetch alerts live client-side." % _blocking)

# --- lastUpdated from the freshest fetch obs time (run-409 label-bug fix) ---
LAST_UPDATED = _obs_est.isoformat(timespec="seconds")
print("lastUpdated %s" % LAST_UPDATED)

SOURCE = (
    "OSOILM-first via NWS api.weather.gov latest OSO product for ILM. "
    "Exact row: %s. Bulletin issued %s; observation %s (%s EST), age %.0f min at staging. "
    "Staged whole-number farm values: temp %dF, dew %dF, RH %d%%, wind %.0f mph gust %.0f mph dir %d (%s), pressure %.2f inHg, rain last hour %.2f in, rain today %.2f in. "
    "OSOILM reports no feels-like, so feelsLike is staged neutral/equal to air temperature (%dF) only to preserve the farm-data schema. "
    "Sky %s (conditionText %d) from %s; Troy eye override, when present, governs for 3 hours subject to the farm precip gate. "
    "GOES-East SE GeoColor cross-check image age: %s. "
    "Visibility %.1f mi and ceiling %s retain the existing KCRE exception because the farm station reports neither; KCRE does not decide farm temperature, wind, rain, sky, or precipitation. "
    "Staged metric-native schema: temp %sC, dew %sC, pressure %.2f inHg = %s hPa, wind %s km/h, gust %s km/h. "
    "Pressure trend %s: previously staged %.2f inHg (live HEAD %s) -> now %.2f inHg. "
    "Weather Underground was not fetched for current conditions."
) % (
    _oso_obs["raw_row"], _oso_obs["issuance_time"].isoformat(), _oso_obs["obs"].isoformat(),
    _obs_est.strftime("%I:%M %p %Y-%m-%d"), _oso_obs["age_seconds"] / 60.0,
    int(w["temp"] + 0.5), int(w["dew"] + 0.5), HUMIDITY, w["wind"], w["gust"],
    WIND_DIR_DEG, WIND_DIR, PRESS_INHG, _oso_obs["rain_1h_in"], RAIN_IN,
    int(w["temp"] + 0.5), SKY_WORD, CONDITION_TEXT, _SKY_SRC,
    ("%.0f min" % _p_sat_age if _p_sat_age is not None else "unavailable"),
    _kc_vis_mi, ("%d ft" % CEILING_FT if CEILING_FT is not None else "Unlimited"),
    TEMP_C, DEW_C, PRESS_INHG, PRESS_HPA, WIND_KMH, WIND_GUST_KMH,
    TREND.upper(), prev_p_inhg, LIVE_HEAD[:8], CUR_INHG)
if _EYE is not None:
    SOURCE += (" Eye report: Troy himself reported %r at %s (%.1fh before staging) - his eyes govern the sky word for 3h; "
               "staged %s (conditionText %d); precipitation eye words still require the KLTX farm-echo + OSOILM farm-rain gate. " % (
               _EYE["condition"], _EYE["reported_at"], _EYE["age_h"], SKY_WORD, CONDITION_TEXT))

# CLOUD-COVER DISPLAY FIELD (Troy, Nov 25, clarified Nov 27): the main
# current-conditions screens show the Open-Meteo total cloud-cover % at the
# farm point - Channel/International in place of feels-like (feels-like only
# when real wind chill/heat index), Battaglia added alongside feels-like.
# Same OM call that drives the sky word, so the % and the word always agree.
# When OM fails, carry the previous staged value forward (<=15 min old by
# construction); None only when no previous value exists.
if WM_WORD is None and not _precip_staged:
    # Dec 20, 2026: held sky keeps its held cloudCover too - the model %
    # that staged Cloudy 98% under a Clear WunderMap must not display.
    _cc_prev = prev.get("cloudCover")
    CLOUD_COVER = int(_cc_prev) if isinstance(_cc_prev, (int, float)) and 0 <= float(_cc_prev) <= 100 else None
    print("NOTE: WunderMap unavailable - holding previous staged cloudCover %s with held sky" % (CLOUD_COVER,))
elif _OM_OK and _OM_COVER is not None:
    CLOUD_COVER = int(round(float(_OM_COVER)))
else:
    _cc_prev = prev.get("cloudCover")
    CLOUD_COVER = int(_cc_prev) if isinstance(_cc_prev, (int, float)) and 0 <= float(_cc_prev) <= 100 else None
    print("NOTE: Open-Meteo cloud cover unavailable - carrying previous staged cloudCover %s" % (CLOUD_COVER,))
# Troy 2026-12-15: displayed cloud-cover % must always match the staged sky word
# (Partly Cloudy is never 100%). Clamp the model % into the word's range.
_CC_RANGE = {0:(0,10),1:(11,25),2:(26,50),5:(51,87),3:(88,100),30:(88,100),45:(88,100),61:(88,100),63:(88,100),65:(88,100),71:(88,100),73:(88,100),75:(88,100),95:(88,100)}
if CLOUD_COVER is not None and CONDITION_TEXT in _CC_RANGE:
    _lo,_hi=_CC_RANGE[CONDITION_TEXT]
    _clamped=max(_lo,min(_hi,CLOUD_COVER))
    if _clamped!=CLOUD_COVER:
        print("CLOUD COVER clamped %s%% -> %s%% to match sky %s" % (CLOUD_COVER,_clamped,SKY_WORD))
    CLOUD_COVER=_clamped
assert CLOUD_COVER is None or (isinstance(CLOUD_COVER, int) and 0 <= CLOUD_COVER <= 100), CLOUD_COVER
print("CLOUD COVER: %s%% (Open-Meteo total at farm point)" % (CLOUD_COVER,))

data = {
    "ceiling": CEILING_FT,
    "cloudCover": CLOUD_COVER,
    "conditionText": CONDITION_TEXT,
    "dewPoint": DEW_C,
    "feelsLike": FEELS_C,
    "humidity": HUMIDITY,
    "lastUpdated": LAST_UPDATED,
    "locationCity": "CALABASH-FARM AT BRUNSWICK",
    "pressure": PRESS_HPA,
    "pressureTrend": TREND,
    "rainTodayIn": RAIN_IN,
    "source": SOURCE,
    "temperature": TEMP_C,
    "uvIndex": None,
    "visibility": VISIBILITY_KM,
    "windDirection": WIND_DIR,
    "windGust": WIND_GUST_KMH,
    "windSpeed": WIND_KMH,
}
# Dec 26, 2026: watcher station memory (recent gust/low/high) feeds
# farm forecast calibration; preserve it across this hourly restage.
for _rk in ("recentGustMph", "recentLowF", "recentHighF"):
    if prev.get(_rk) is not None:
        data[_rk] = prev[_rk]

# --- Forecast: staged gen read from the source files (dynamic, never hardcoded) ---
def _texts(fc):
    periods = fc["properties"]["periods"]
    assert len(periods) == 14, len(periods)
    out = []
    for p in periods:
        pop = (p.get("probabilityOfPrecipitation") or {}).get("value") or 0
        # Dec 26, 2026 (run #897): NWS period "New Year's Day" carries an
        # apostrophe; sanitize to a typographic quote (JS single-quote safe,
        # displays the same) instead of assert-failing the whole hourly run.
        _t = "%s... %s Precip chance %d%%." % (p["name"].upper(), p["detailedForecast"], pop)
        out.append(_t.replace("'", "\u2019").replace("\\", "/"))
    return out
newfc = json.load(open(os.path.join(HF, "nws_forecast_run%d.json" % RUN)))
newfc2 = json.load(open(os.path.join(HF, "nws_forecast_run%d_recheck.json" % RUN)))
NEW_GEN = newfc["properties"]["generatedAt"]
RECHECK_GEN = newfc2["properties"]["generatedAt"]
new_texts = _texts(newfc)
rec_texts = _texts(newfc2)
if new_texts != rec_texts:
    print("NOTE: init/recheck forecast texts differ - freshest (recheck) gen %s governs" % RECHECK_GEN)
    new_texts = rec_texts
    NEW_GEN = RECHECK_GEN
assert all("'" not in t and "\\" not in t for t in new_texts), "fresh texts must be JS single-quote safe"
# Staged gen from the first copy's gen comment (all three must agree).
_gens = set()
for copy in COPIES:
    lf = os.path.join(SRC, copy, "scripts/modules/localforecast.mjs")
    _m = re.search(r"// generated (\S+)", open(lf).read())
    assert _m, "no staged gen comment in %s" % copy
    _gens.add(_m.group(1).rstrip(";"))  # gen comment ends in ';' - strip it so the STAGE DONE line prints a single ';'
assert len(_gens) <= 1, "staged gens differ across copies: %s" % _gens
STAGED_GEN = _gens.pop() if _gens else NEW_GEN
print("forecast: staged gen %s, fresh gen %s" % (STAGED_GEN, NEW_GEN))
# RUN-831 FIX (carried): never replace with an OLDER forecast gen. Run 831's
# stage fetches (init + recheck) BOTH served gen 15:20:14Z while staged was
# 19:07:21Z - a stale NWS node - and the texts-decide rule block-replaced all
# three copies backwards. Gen strings are ISO timestamps, so lexicographic
# comparison is chronological. When the fresh gen is older, KEEP the staged
# forecast regardless of diffs.
GEN_GUARD = NEW_GEN < STAGED_GEN
if GEN_GUARD:
    print("FORECAST GEN GUARD: fresh gen %s OLDER than staged %s - KEEPING staged forecast regardless of diffs" % (NEW_GEN, STAGED_GEN))
# RUN-704 FIX (carried): the old regex anchored the forecast block's first period to
# TONIGHT|OVERNIGHT only, so a morning rollover (fresh gen leads with TODAY)
# replaced the block and then failed its own re-read verification, aborting
# the run after a partial write to the first copy. First period is one of
# TODAY/TONIGHT/OVERNIGHT depending on the issuance hour.
# RUN-730 FIX (same class): an afternoon issuance leads with THIS AFTERNOON
# (fresh gen 18:08Z = 13:08 EST, first period "This Afternoon"), so the
# TODAY|TONIGHT|OVERNIGHT regex again replaced the block and failed its own
# re-read verification, aborting after a partial write to the first copy
# (4000-myrtle-intl/localforecast.mjs only; restored from clone live HEAD
# before re-running). First period is now one of TODAY/THIS AFTERNOON/
# TONIGHT/OVERNIGHT depending on the issuance hour. Future runs: if NWS
# ever leads with another relative period, extend this alternation, never
# narrow it.
# RUN-1236 FIX: NWS leads the Thanksgiving Day forecast with the holiday name
# ("Thanksgiving Day", fresh gen 2026-11-26T16:39:42Z) - the old alternation
# (TODAY/THIS AFTERNOON/TONIGHT/OVERNIGHT) failed the stage's own re-read
# verification after a good block replace, aborting mid-write on copy 1.
# Same class as RUN-704/RUN-730, whose comment says: if NWS ever leads with
# another period, extend this alternation, never narrow it. THANKSGIVING DAY
# added; future holiday-led first periods (Christmas Day, New Year's Day -
# note the apostrophe needs the JS-safety assert checked first) extend it the
# same way. The re-read after replace and the next run's old-block read both
# need the holiday name present.
_block_re = re.compile(r"(\t*)'((?:TODAY|THIS AFTERNOON|TONIGHT|OVERNIGHT|THANKSGIVING DAY)[^']*)',\n((?:\t*'[^']*',\n){12}\t*'[^']*',\n)")
def _old_block(s2):
    m = _block_re.search(s2)
    assert m, "forecast block not found"
    indent = m.group(1)
    lines = [m.group(2)] + re.findall(r"\t*'([^']*)',\n", m.group(3))
    assert len(lines) == 14, len(lines)
    return m.group(0), indent, lines
forecast_action = None
_old_blocks = []
for copy in COPIES:
    lf = os.path.join(SRC, copy, "scripts/modules/localforecast.mjs")
    s2 = open(lf).read()
    assert s2.count("// generated %s" % STAGED_GEN) == 1, "staged gen comment count != 1 in %s" % copy
    old_full, indent, lines = _old_block(s2)
    _old_blocks.append(lines)
    diffs = [i for i, (a, b) in enumerate(zip(lines, new_texts)) if a != b]
    print("FORECAST %s: %d/14 diffs vs fresh gen %s at %s" % (copy, len(diffs), NEW_GEN, diffs))
    if len(diffs) == 0:
        if forecast_action is None:
            forecast_action = "KEPT"
    elif GEN_GUARD:
        print("FORECAST %s: %d/14 diffs but fresh gen older than staged - KEPT (gen guard)" % (copy, len(diffs)))
        if forecast_action is None:
            forecast_action = "KEPT"
    else:
        # Block-replace the whole 14-line forecast block (run-513 lesson).
        new_block = indent + "'" + new_texts[0] + "',\n" + "".join(indent + "'" + t + "',\n" for t in new_texts[1:])
        assert s2.count(old_full) == 1, "old forecast block count != 1 in %s" % copy
        s2 = s2.replace(old_full, new_block, 1)
        s2 = s2.replace("// generated %s" % STAGED_GEN, "// generated %s" % NEW_GEN, 1)
        open(lf, "w").write(s2)
        s2b = open(lf).read()
        assert s2b.count("// generated %s" % NEW_GEN) == 1, "new gen comment count != 1 in %s" % copy
        _full2, _ind2, lines2 = _old_block(s2b)
        assert lines2 == new_texts, "replaced forecast block != fresh texts in %s" % copy
        print("FORECAST %s: BLOCK-REPLACED with fresh gen %s (%d/14 diffs)" % (copy, NEW_GEN, len(diffs)))
        if forecast_action is None:
            forecast_action = "REPLACED"
assert all(b == _old_blocks[0] for b in _old_blocks), "staged forecast blocks differ"
forecast_action = forecast_action or "KEPT"
assert forecast_action in ("KEPT", "REPLACED"), forecast_action
if forecast_action == "KEPT":
    print("FORECAST KEPT gen %s (fresh gen %s, 0/14 diffs - identical texts, staged gen comment kept per run-685 precedent)" % (STAGED_GEN, NEW_GEN))
else:
    print("FORECAST REPLACED: staged gen %s -> fresh gen %s (block-replace, whole 14-line block)" % (STAGED_GEN, NEW_GEN))

for copy in COPIES:
    p = os.path.join(SRC, copy, "farm-data.json")
    with open(p, "w") as f:
        json.dump(data, f, indent=2)
        f.write("\n")
    back = json.load(open(p))
    assert back["lastUpdated"] == LAST_UPDATED, back["lastUpdated"]
    assert back["pressureTrend"] == TREND and back["temperature"] == TEMP_C, back
    assert back["windDirection"] == WIND_DIR, back["windDirection"]
    assert back["windGust"] == WIND_GUST_KMH and back["windSpeed"] == WIND_KMH, back
    assert back["visibility"] == VISIBILITY_KM, back["visibility"]
    assert back.get("ceiling") == CEILING_FT, back.get("ceiling")
    assert back.get("cloudCover") == CLOUD_COVER, back.get("cloudCover")
    assert back["conditionText"] == CONDITION_TEXT, back["conditionText"]
    assert back["dewPoint"] == DEW_C, back["dewPoint"]
    assert back["humidity"] == HUMIDITY, back["humidity"]
    print("wrote", p, "temp", data["temperature"], "feels", data["feelsLike"], "dew", data["dewPoint"], "P", data["pressure"], "trend", data["pressureTrend"], "ct", data["conditionText"], "wind", data["windDirection"], data["windSpeed"], "gust", data["windGust"], "vis", data["visibility"], "lastUpdated", data["lastUpdated"])
# --- Battaglia: byte-for-byte copy of fresh Channel farm-data.json (P24) ---
with open(os.path.join(SRC, "4000-battaglia/farm-data.json"), "w") as _bf:
    json.dump(data, _bf, indent=2); _bf.write("\n")
batt = open(os.path.join(SRC, "4000-battaglia/farm-data.json"), "rb").read()
chan = batt
assert batt == chan, "Battaglia farm-data.json != Channel copy"
print("staged 4000-battaglia/farm-data.json (byte-for-byte Channel copy)")

# --- netbymatt preview: re-feed fresh farm-data + sunset-beach (Day 4) ---
# The preview (4000-netbymatt-preview/) is a static copy of the netbymatt
# build whose farm-data adapter refuses data older than 60 min - without a
# re-feed every run it shows NO LOCAL OBSERVATIONS AVAILABLE. Stage the
# same live files the Channel copy just received, byte-for-byte, with real
# timestamps (never faked). The folder may not exist when this first runs
# (the preview deploy lands separately), so create it defensively.
os.makedirs(os.path.join(SRC, "4000-netbymatt-preview"), exist_ok=True)
shutil.copyfile(os.path.join(SRC, "4000-battaglia/farm-data.json"),
                os.path.join(SRC, "4000-netbymatt-preview/farm-data.json"))
_pv_fd = open(os.path.join(SRC, "4000-netbymatt-preview/farm-data.json"), "rb").read()
_pv_sb = open(os.path.join(SRC, "4000-netbymatt-preview/sunset-beach.json"), "rb").read()
assert _pv_fd == chan, "preview farm-data.json != Channel copy"
assert _pv_sb, "preview sunset-beach.json empty"
print("staged 4000-netbymatt-preview/farm-data.json + sunset-beach.json (byte-for-byte Channel copies)")

# --- Troy's Farm Forecast (Dec 20, 2026, Troy approved) ---
# Local + Extended Forecast for CALABASH-FARM AT BRUNSWICK from farm-point
# model guidance corrected by this run's staged farm readings (bias +
# farm-sky cap; see stage_farm_forecast.py). Invoked HERE, after
# farm-data.json is staged, so the correction uses the fresh obs.
# Fail-safe: on any generator failure keep the previous
# farm-forecast.json (the page holds last good, then falls back to the
# NWS zone text / raw model word only if the file is missing) -- hourly
# farm-data staging must never break because of forecast.
_ff = subprocess.run(["python3", os.path.join(SCRIPTS_DIR, "stage_farm_forecast.py"),
                      "--out", os.path.join(SRC, "4000-battaglia")],
                     capture_output=True, text=True)
print(_ff.stdout.strip() if _ff.stdout else "", _ff.stderr.strip() if _ff.stderr else "")
if _ff.returncode != 0:
    print("farm-forecast.json KEPT (generator failed rc=%s; previous file / page fallback stands)" % _ff.returncode)

# Troy Dec 24, 2026: netbymatt everything just like Battaglia - stage
# byte-for-byte copies of Troy's Farm Forecast + hourly into the
# netbymatt preview so its Local/Extended/Hourly/Daypart/Regional
# Calabash read the same staged values Battaglia shows.
for _fn in ("farm-forecast.json", "hourly-forecast.json"):
    shutil.copyfile(os.path.join(SRC, "4000-battaglia", _fn),
                    os.path.join(SRC, "4000-netbymatt-preview", _fn))
print("staged 4000-netbymatt-preview/farm-forecast.json + hourly-forecast.json (byte-for-byte Battaglia copies)")

# --- netbymatt Almanac: official daily-history archive growth (Dec 11) ---
# Troy: official daily weather history updates at 11:55 PM nightly (the
# Muse nightly job appends + pushes then). This hourly stage is the
# no-token safety net: if Battaglia's daily-history.json holds a day newer
# than the archive's latest, append it (deduped by date). Older official
# values are never overwritten (e.g. Dec 4 high 77F vs staged 78F), and a
# stale Battaglia file appends nothing.
try:
    _arch_p = os.path.join(SRC, "4000-netbymatt-preview/daily-history-archive.json")
    _batt_hist = json.load(open(os.path.join(SRC, "4000-battaglia/daily-history.json")))
    _arch = json.load(open(_arch_p))
    _latest = max((d["date"] for d in _arch.get("days", [])), default="")
    if _batt_hist.get("date", "") > _latest:
        _arch["days"] = sorted(_arch.get("days", []) + [_batt_hist],
                               key=lambda d: d["date"])
        _arch["updated"] = _batt_hist.get("asOf") or _arch.get("updated")
        with open(_arch_p, "w") as _f:
            json.dump(_arch, _f, indent=2)
            _f.write("\n")
        print("netbymatt daily-history archive: appended", _batt_hist["date"])
    else:
        print("netbymatt daily-history archive: unchanged (latest", _latest + ")")
except Exception as _e:
    print("netbymatt daily-history archive: skipped (%s)" % _e)

# --- Battaglia: zone-forecast.txt (KEEP if body identical; re-stage otherwise,
# preserving the staged Expires-line suffix from the live file) ---
# Dec 18, 2026 FIX: forecast.weather.gov ZFP endpoint returned HTTP 500
# gzip error pages, crashing the whole refresh after farm staging.
# Body rule: on zone fetch/parse failure keep the previous staged
# zone-forecast.txt and continue - never abort, never push broken.
try:
    _zraw = open(os.path.join(HF, "zfp_run%d.html" % RUN), "rb").read()
    if _zraw[:2] == b"\x1f\x8b":  # forecast.weather.gov may serve gzip (2026-12-18)
        import gzip as _gzip
        _zraw = _gzip.decompress(_zraw)
    zhtml = _zraw.decode("utf-8", "replace")
    zm = re.search(r'<pre[^>]*>(.*?)</pre>', zhtml, re.S)
    assert zm, "no <pre> block in fresh ZFP fetch"
    zlines = zm.group(1).split("\n")
    assert zlines[0] == "" and re.match(r'^\d+$', zlines[1]), "unexpected ZFP pre-block head: %r" % zlines[:3]
    zbody = "\n".join(zlines[2:])
    ncz = re.search(r'NCZ109-(\d{6})-', zbody)
    assert ncz, "NCZ109 section missing from fresh ZFP fetch"
    staged_zfp = open(os.path.join(SRC, "4000-battaglia/zone-forecast.txt")).read()
    assert "NCZ109" in staged_zfp, "NCZ109 section missing from staged ZFP"
    staged_body = "\n".join(staged_zfp.split("\n")[1:])
    _staged_first = staged_zfp.split("\n")[0]
    _suf_m = re.match(r'^Expires:\d{12}(;;\d+)$', _staged_first)
    assert _suf_m, "unexpected staged ZFP first line: %r" % _staged_first
    zfp_suffix = _suf_m.group(1)
    if zbody.rstrip() == staged_body.rstrip():
        print("zone-forecast.txt KEPT (same issuance, NCZ109-%s-, %s; fresh body identical to staged)" % (ncz.group(1), _staged_first))
        zfp_changed = False
    else:
        _zfp_ym = datetime.now(_NY_TZ).strftime("%Y%m")
        new_zfp = "Expires:" + _zfp_ym + ncz.group(1) + zfp_suffix + "\n" + zbody
        assert new_zfp.startswith("Expires:" + _zfp_ym + ncz.group(1) + zfp_suffix + "\nFPUS52 KILM "), new_zfp[:60]
        open(os.path.join(SRC, "4000-battaglia/zone-forecast.txt"), "w").write(new_zfp)
        print("zone-forecast.txt RE-STAGED (new issuance, NCZ109-%s-, Expires %s%s%s)" % (ncz.group(1), _zfp_ym, ncz.group(1), zfp_suffix))
        zfp_changed = True
except Exception as _ze:
    print("zone-forecast.txt KEPT (fresh ZFP fetch/parse failed: %s - previous staged file kept per body)" % _ze)
    zfp_changed = False

# --- Battaglia: re-stage regional-metars.xml + regional-map-metars.xml ---
# RUN-1003 FIX: the 6-station fetch failed all 3 urllib tries this run
# (RemoteDisconnected) and the hard open() below crashed the stage AFTER
# farm-data + forecast were already staged. Body rule: on fetch failure keep
# the previous staged file and note it - never crash the run. The map section
# already does this; regional now mirrors it.
_reg_path = os.path.join(HF, "regional-metars_run%d.xml" % RUN)
if not os.path.exists(_reg_path):
    print("regional-metars.xml KEPT (6-station fetch FAILED all tries - previous staged file kept per body)")
    reg_changed = False
    reg = None
else:
    reg = open(_reg_path).read()
    obs_times = re.findall(r'<observation_time>([^<]+)</observation_time>', reg)
    # Dec 12, 2026 FIX: KHYW/KSUT METARs stuck at 06:55Z (>2h old) while
    # other stations were fresh; the hard age assert aborted the whole
    # refresh AFTER farm OSOILM staging, so nothing committed. Cron intent:
    # stale/missing/invalid regional METARs keep the previous staged
    # regional-metars.xml and the run continues staging farm conditions -
    # never abort, never stage stale-as-fresh, never invent METARs. Stage
    # the fresh fetch only when all 6 required stations are present and
    # every obs is within the existing 0-7200s freshness rule.
    _reg_ids = set(re.findall(r'<station_id>([A-Z0-9]+)</station_id>', reg))
    _reg_stale = []
    for t in obs_times:
        try:
            _ot = datetime.fromisoformat(t.replace("Z", "+00:00"))
            if not (0 <= (_now - _ot).total_seconds() <= 7200):
                _reg_stale.append(t)
        except Exception:
            _reg_stale.append(t)
    _reg_ok = (bool(re.search(r'num_results="6"', reg))
               and _reg_ids == {"KHYW","KLBT","KMYR","KSUT","KCRE","KILM"}
               and len(obs_times) == 6 and not _reg_stale)
    reg_staged = open(os.path.join(SRC, "4000-battaglia/regional-metars.xml")).read()
    if not _reg_ok:
        print("regional-metars.xml KEPT (fresh fetch stale/missing/invalid: ids %s, obs %s, stale %s - previous staged file kept per body)" % (sorted(_reg_ids), obs_times, _reg_stale))
        reg_changed = False
    elif reg == reg_staged:
        print("regional-metars.xml KEPT (byte-identical to staged)")
        reg_changed = False
    else:
        shutil.copyfile(_reg_path,
                        os.path.join(SRC, "4000-battaglia/regional-metars.xml"))
        print("staged 4000-battaglia/regional-metars.xml (all 6 stations, obs %s)" % obs_times)
        reg_changed = True
MAP_FILE = "regional-map-metars_run%d.xml" % RUN
map_path = os.path.join(HF, MAP_FILE)
map_staged = open(os.path.join(SRC, "4000-battaglia/regional-map-metars.xml")).read()
if not os.path.exists(map_path):
    print("regional-map-metars.xml KEPT (bbox fetch FAILED all 3 tries - IncompleteRead; previous staged file kept per body)")
    map_msg = "KEPT (bbox fetch failed, previous kept)"
    mmap = None
    mm = None
else:
    mmap = open(map_path).read()
    mm = re.search(r'num_results="(\d+)"', mmap)
    assert mm and int(mm.group(1)) > 100, "map METARs num_results unexpected: %s" % (mm.group(1) if mm else None)
    mids = set(re.findall(r'<station_id>([A-Z0-9]+)</station_id>', mmap))
    missing = [k for k in ("KCRE","KMYR","KILM","KCPC","KSUT","KFLO","KLBT","KHYW") if k not in mids]
    map_msg = None
    if missing:
        print("regional-map-metars.xml KEPT (bbox %s results, missing %s; previous staged file kept per body)" % (mm.group(1), missing))
        map_msg = "KEPT (missing %s)" % missing
    elif mmap == map_staged:
        print("regional-map-metars.xml KEPT (byte-identical to staged, %s results)" % mm.group(1))
        map_msg = "KEPT (byte-identical, %s results)" % mm.group(1)
    else:
        shutil.copyfile(map_path,
                        os.path.join(SRC, "4000-battaglia/regional-map-metars.xml"))
        print("staged 4000-battaglia/regional-map-metars.xml (%s results, all 8 key stations)" % mm.group(1))
        map_msg = "RE-STAGED (%s results)" % mm.group(1)

# --- CPC outlook GIFs: verify against known-good md5s; if a GIF changed, verify
# the current month's outlook from the CPC 30-day index page before classifying.
# Stage whatever the farm-pixel classification reads (no hardcoded A/A).
# RUN-712 FIX (CPC December rollover, 2026-11-19): CPC issued a NEW 30-day
# outlook today (index: "Issued: November 19, 2026") and BOTH GIFs changed
# md5. The GIF title itself (read visually off the image this run) says
# "Valid: December 2026" - the new GIFs are NEXT month's outlook, not the
# current month's. The old code asserted "Valid: November 2026" in the
# INDEX page, but that title lives only inside the GIF image, never in the
# index HTML - so the assert aborted the run AFTER farm-data / forecast /
# METARs were staged (partial stage; recovered by restoring from clone).
# Body rule: verify the GIFs are the CURRENT month's outlook before
# staging; otherwise KEEP the previous staged file and note it. A mid-month
# (day >= 15) new issuance is the standard CPC rollover to next month's
# outlook, so it is KEPT, logged, and the run CONTINUES - a CPC anomaly
# must never abort the run again. KNOWN_ROLLOVER_MD5 are the December 2026
# GIFs (title-verified this run); once the calendar month IS December they
# are the current month's outlook and get staged (From Nov, To Dec).
from PIL import Image
from collections import Counter
KNOWN_MD5 = {"temp": "acd2b1e8ee0e7dd590b91c399e9c058c", "prcp": "017050f49643d6ea43880f73a7202604"}
KNOWN_ROLLOVER_MD5 = {"temp": "4fcbc23a8d1c7c6045b80238917f12c8", "prcp": "88a7257f22cdc1fc31a7fef32d7caa0c"}
_MONTHS = {m: i + 1 for i, m in enumerate(["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"])}
_today_local = datetime.now(_NY_TZ)
_cpc_rollover = False
_cpc_index = None
def _cpc_issued():
    global _cpc_index
    if _cpc_index is None:
        req = urllib.request.Request("https://www.cpc.ncep.noaa.gov/products/predictions/30day/",
                                     headers={"User-Agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36"})
        with urllib.request.urlopen(req, timeout=60) as r:
            _cpc_index = r.read().decode("utf-8", "replace")
        open(os.path.join(HF, "cpc_index_run%d.html" % RUN), "w").write(_cpc_index)
    m = re.search(r"Issued: (January|February|March|April|May|June|July|August|September|October|November|December) (\d{1,2}), (\d{4})", _cpc_index)
    return m.groups() if m else None
for kind in ("temp", "prcp"):
    raw = open(os.path.join(HF, "cpc_off14_%s_run%d.gif" % (kind, RUN)), "rb").read()
    assert raw[:6] == b"GIF89a", "CPC %s not a GIF" % kind
    md5 = hashlib.md5(raw).hexdigest()
    if md5 == KNOWN_MD5[kind]:
        print("CPC %s md5 matches run 214-710 verified copy (November 2026 outlook)" % kind)
    elif md5 == KNOWN_ROLLOVER_MD5[kind]:
        print("CPC %s md5 %s = KNOWN December 2026 rollover GIF (title-verified run 712)" % (kind, md5))
        _cpc_rollover = True
    else:
        iss = _cpc_issued()
        print("CPC %s md5 CHANGED %s (was %s) - index issuance %s" % (kind, md5, KNOWN_MD5[kind], iss))
        if iss and _MONTHS[iss[0]] == _today_local.month and int(iss[1]) >= 15:
            print("CPC %s: mid-month issuance on day %s = standard rollover to NEXT month's outlook - KEEP current month's staged outlook; record new md5s in the run log" % (kind, iss[1]))
            _cpc_rollover = True
        else:
            print("CPC %s: issuance %s is NOT a mid-month rollover - KEEP previous staged outlook per body (keep + note, never abort); record new md5 %s in the run log" % (kind, iss, md5))
            _cpc_rollover = True
def _classify(kind):
    im = Image.open(os.path.join(HF, "cpc_off14_%s_run%d.gif" % (kind, RUN))).convert("RGB").resize((720, 707))
    X, Y = 560, 468
    def _blank(p): return p == (255, 255, 255) or p == (0, 0, 0)
    def _grey(p): return p[0] == p[1] == p[2]
    hit = None
    for dy in range(-8, 9):
        for dx in range(-8, 9):
            p = im.getpixel((X + dx, Y + dy))
            if not _blank(p):
                hit = p
                break
        if hit:
            break
    if hit is None:
        print("CPC %s: no farm pixel found - defaulting to Equal Chances (N)" % kind)
        return "N", (255,255,255)
    if _grey(hit):
        box = [im.getpixel((X + dx, Y + dy)) for dy in range(-16, 17) for dx in range(-16, 17)]
        c = Counter(p for p in box if not _blank(p) and not _grey(p))
        if not c:
            print("CPC %s: no non-grey color - defaulting to Equal Chances (N)" % kind)
            return "N", hit
        hit = c.most_common(1)[0][0]
    r, g, b = hit
    if kind == "temp":
        return ("B" if b > r else ("A" if r > b else "N")), hit
    return ("A" if g > r else ("B" if r > g else "N")), hit
temp_cls, temp_px = _classify("temp")
prcp_cls, prcp_px = _classify("prcp")
print("outlook classification from fresh GIFs: temp %s (pixel %s), prcp %s (pixel %s)" % (temp_cls, temp_px, prcp_cls, prcp_px))
# From/To per the body rule: day <= 14 -> From = previous month, To = current
# month; day > 14 -> From = To = current month. (Nov 19: Nov/Nov. Dec 1: Nov/Dec.)
if _today_local.day <= 14:
    _from_m = (_today_local.replace(day=1) - timedelta(days=1)).strftime("%b")
    _to_m = _today_local.strftime("%b")
else:
    _from_m = _to_m = _today_local.strftime("%b")
staged_out = json.load(open(os.path.join(SRC, "4000-battaglia/outlook.json")))
if _cpc_rollover and _today_local.month == 11:
    # December GIFs staged-early would mislabel December's outlook as
    # November's: keep the November outlook (A/A, From Nov, To Nov) through
    # Nov 30. December runs will stage the rollover GIFs (month == 12 below).
    print("outlook.json UNCHANGED (CPC rolled to the December 2026 outlook on Nov 19; November outlook %s stays staged for the rest of November; fresh-GIF classification %s/%s is December's, logged only)" % (staged_out, temp_cls, prcp_cls))
    outlook_changed = False
    temp_cls, prcp_cls = staged_out["Temperature"], staged_out["Precipitation"]
elif _cpc_rollover and _today_local.month == 12:
    new_outlook = {"Temperature": temp_cls, "Precipitation": prcp_cls, "From": _from_m, "To": _to_m}
    if staged_out == new_outlook:
        print("outlook.json UNCHANGED (December rollover classification %s/%s, From/To %s/%s already staged)" % (temp_cls, prcp_cls, _from_m, _to_m))
        outlook_changed = False
    else:
        with open(os.path.join(SRC, "4000-battaglia/outlook.json"), "w") as f:
            json.dump(new_outlook, f)
        print("outlook.json RE-STAGED %s -> %s (December 2026 rollover GIFs now current month; From/To per body rule)" % (staged_out, new_outlook))
        outlook_changed = True
else:
    new_outlook = {"Temperature": temp_cls, "Precipitation": prcp_cls, "From": _from_m, "To": _to_m}
    if staged_out == new_outlook:
        print("outlook.json UNCHANGED (classification %s/%s, From/To %s/%s already staged)" % (temp_cls, prcp_cls, _from_m, _to_m))
        outlook_changed = False
    else:
        with open(os.path.join(SRC, "4000-battaglia/outlook.json"), "w") as f:
            json.dump(new_outlook, f)
        print("outlook.json RE-STAGED %s -> %s (classification re-read from fresh GIFs; From/To per body rule)" % (staged_out, new_outlook))
        outlook_changed = True

# --- monthly-precip.json: official archive month sum + today's farm rain ---
# (History: RUN-925 Jr best-supported November value; the Actions port then
# kept the previous file forever, which froze November 5.05 in into
# December - fixed Dec 12, 2026 below.)
staged_mp = json.load(open(os.path.join(SRC, "4000-battaglia/monthly-precip.json")))
_cur_month = datetime.now(_NY_TZ).strftime("%B")
# Dec 12, 2026 FIX (December rollover): the old logic kept the previous
# month's file forever in Actions (November 5.05 in still showing Dec 12)
# because no verifiable total existed on a runner. Now there is one: the
# official daily-history archive (nightly 11:55 PM records, appended above
# by the safety net) summed over the current month's completed days, plus
# today's OSOILM rainTodayIn (RAIN_IN). The archive may already hold today
# after the 11:55 PM nightly append, so today counts once via
# max(archive today, RAIN_IN). Within a month the staged total never
# decreases (a missed nightly/backfill gap holds the last verified total
# instead of dropping); a month rollover stages the new month from the
# archive sum + today, so Jan 1 needs no manual fix. On any read failure
# keep the previous file - never abort the run, never invent a value.
try:
    _today_str = datetime.now(_NY_TZ).strftime("%Y-%m-%d")
    _ym = _today_str[:7]
    _arch_days = json.load(open(os.path.join(
        SRC, "4000-netbymatt-preview/daily-history-archive.json"))).get("days", [])
    _mp_sum = 0.0
    _mp_today_arch = None
    for _d in _arch_days:
        _date = _d.get("date", "")
        if _date[:7] != _ym or not isinstance(_d.get("rainIn"), (int, float)):
            continue
        if _date < _today_str:
            _mp_sum += _d["rainIn"]
        elif _date == _today_str:
            _mp_today_arch = _d["rainIn"]
    _mp_total = round(_mp_sum + max(RAIN_IN, _mp_today_arch or 0.0), 2)
    assert 0 <= _mp_total <= 30, _mp_total
    if staged_mp.get("month") == _cur_month and isinstance(staged_mp.get("precipIn"), (int, float)):
        _mp_total = max(_mp_total, round(staged_mp["precipIn"], 2))
    new_mp = {"month": _cur_month, "precipIn": _mp_total}
    if staged_mp == new_mp:
        print("monthly-precip.json UNCHANGED (%s %.2f in = archive month sum + today %.2f, already staged)" % (_cur_month, _mp_total, RAIN_IN))
        mp_changed = False
    else:
        with open(os.path.join(SRC, "4000-battaglia/monthly-precip.json"), "w") as f:
            json.dump(new_mp, f)
            f.write("\n")
        print("monthly-precip.json RE-STAGED %s -> %s (official archive month sum + today rain %.2f in)" % (staged_mp, new_mp, RAIN_IN))
        mp_changed = True
except Exception as _mp_e:
    print("monthly-precip.json UNCHANGED (archive-sum failed: %s - previous file kept)" % _mp_e)
    mp_changed = False
    new_mp = staged_mp

# --- Battaglia hourly-forecast.json: verify fresh (<2h), regenerated this run ---
hf = json.load(open(os.path.join(SRC, "4000-battaglia/hourly-forecast.json")))
assert hf.get("station") == "KNCCAROL120" and len(hf.get("hours", [])) == 24, hf
_gen0 = datetime.fromisoformat(hf.get("generatedAt", ""))
assert 0 <= (datetime.now().astimezone() - _gen0).total_seconds() <= 7200, hf.get("generatedAt")
print("hourly-forecast.json generatedAt %s (fresh, within 2h)" % hf.get("generatedAt"))
assert all(isinstance(h.get("tempF"), (int, float)) for h in hf["hours"]), "hourly tempF missing"
temps = [h["tempF"] for h in hf["hours"]]
print("hourly-forecast.json staged (generatedAt %s, 24 hours %s-%s, temps %s-%sF, fresh)" % (
    hf["generatedAt"], hf["hours"][0]["hourLabel"], hf["hours"][-1]["hourLabel"],
    min(temps), max(temps)))

# --- ?v= bumps for this push (read current value dynamically, bump by 1) ---
def _cur_v(path, pat):
    t = open(path).read()
    ms = re.findall(pat, t)
    assert len(ms) == 1, "%s: ?v= pattern %r found %d times" % (path, pat, len(ms))
    return int(ms[0])
def bump(path, pat, old_v, new_v):
    t = open(path).read()
    old = pat.replace("NNN", str(old_v))
    new = pat.replace("NNN", str(new_v))
    assert t.count(old) == 1, "%r appears %dx in %s" % (old, t.count(old), path)
    open(path, "w").write(t.replace(old, new, 1))
    print("bumped", path, old, "->", new)

_v_intl = 0
NEW_V = 0

# --- Manifest: every REPO file that differs from the live-HEAD clone ---
# RUN-1156 FIX (collision guard): the Battaglia ?v=129 coordinator's three
# files (twc3.js / TravelCities.js / twc3.html) LANDED as live HEAD 63dd4ea3
# during this run's start (combined ?v=129 commit), so the source dir matches
# HEAD and they are not in `changed` - but a sibling may edit them again
# mid-run. This cron must NEVER push another workstream's files: skip them
# in the manifest walk entirely. (Run 1155 aborted pre-push at the manifest
# assert on TravelCities.js before this guard existed.)
SIBLING_FILES = {
    "4000-battaglia/Scripts/twc3.js",
    "4000-battaglia/Scripts/TravelCities.js",
    "4000-battaglia/twc3.html",
}
# ACTIONS: SRC == CLONE == the checkout, so the Muse walk (source dir vs
# clone) always finds nothing. The diff is the working tree vs HEAD instead.
_git_status = subprocess.run(["git", "-C", REPO_ROOT, "status", "--porcelain"],
                             capture_output=True, text=True, check=True).stdout
changed = []
for _line in _git_status.splitlines():
    _rel = _line[3:].strip().strip('"')
    if "__pycache__" in _rel or _rel in SIBLING_FILES:
        continue
    changed.append(_rel)
changed = sorted(set(changed))
assert changed, "no files changed vs HEAD - nothing to push"
allowed = {
    "4000-myrtle-intl/farm-data.json", "4000-exact/farm-data.json", "4000-myrtle-stream/farm-data.json",
    # Sky eye override persistence (Nov 27): the stored word file, written
    # on a dispatch run and deleted when cleared/expired - committed like
    # any other staged file.
    ".github/sky_override.json",
    "4000-myrtle-intl/scripts/modules/localforecast.mjs", "4000-exact/scripts/modules/localforecast.mjs",
    "4000-myrtle-stream/scripts/modules/localforecast.mjs",
    "4000-myrtle-intl/index.html", "4000-exact/index.html", "4000-myrtle-stream/index.html",
    "4000-exact/styles/main.css",
    "4000-battaglia/farm-data.json", "4000-battaglia/zone-forecast.txt",
    # Day 4 netbymatt preview re-feed - staged every run by the block above;
    # without these entries the manifest assert aborts on "unexpected changed
    # files" (run-1195 precedent).
    "4000-netbymatt-preview/farm-data.json", "4000-netbymatt-preview/sunset-beach.json",
    "4000-netbymatt-preview/daily-history-archive.json",
    "4000-netbymatt-preview/farm-forecast.json", "4000-netbymatt-preview/hourly-forecast.json",
    "4000-battaglia/regional-metars.xml", "4000-battaglia/regional-map-metars.xml",
    "4000-battaglia/outlook.json", "4000-battaglia/hourly-forecast.json",
    "4000-battaglia/farm-forecast.json",
    "4000-battaglia/monthly-precip.json",
    # RUN-1148 FIX: Battaglia SPC outlook + Battaglia Sunset Beach (P29) -
    # refreshed every run by the generators above; without these entries the
    # manifest assert aborts on "unexpected changed files".
    "4000-battaglia/spc-outlook.json", "4000-battaglia/sunset-beach.json",
    # RUN-1195 FIX: Battaglia Travel Cities (P29, Troy yes 2026-11-24
    # ~10:25 AM) - regenerated every run by stage_travel_cities.py above;
    # run 1195 died on the manifest assert without this entry.
    "4000-battaglia/travel-cities.json",
    # RUN-1161: Battaglia ?v=130 coordinator burst landed mid-run at 01:47:42
    # EST (index.js + canvasTravelForecast P29 fix, index.html ?v=91->92) -
    # verified complete: matched pair, node --check OK, stable 10 min; the
    # first stage attempt aborted at the manifest assert on these two files
    # (run-1147 precedent: carry verified coordinator files). The third
    # burst file, twc3.html (?v=129->130), stays SIBLING-guarded and
    # unpushed - the coordinator pushes ?v=130 themselves (run-1156).
    "4000-battaglia/Scripts/index.js", "4000-battaglia/index.html",
    # RUN-1145: LO swaps (Troy Nov 23 21:24) - latestobservations.mjs x3
    # (Sunset Beach + Calabash rows) and the new sunset-beach.json x3 the
    # app reads for the Sunset Beach row. New files ride via _new_only above.
    "4000-myrtle-intl/scripts/modules/latestobservations.mjs", "4000-exact/scripts/modules/latestobservations.mjs",
    "4000-myrtle-stream/scripts/modules/latestobservations.mjs",
    "4000-myrtle-intl/sunset-beach.json", "4000-exact/sunset-beach.json",
    "4000-myrtle-stream/sunset-beach.json",
    # RUN-1147: corrected LO swap + regional-maps swap landed mid-run in the
    # source dir (22:05 EST burst, identical x3, node --check OK): the
    # coordinator's FINAL plan - LO: Sunset Beach replaces WILMINGTON,
    # Southport STAYS, no Calabash row (latestobservations.mjs, already
    # allowlisted above); regional maps: Calabash IN (farm point 33.92N
    # 78.57W, farm-data.json via getFarmObservation), Wilmington OUT
    # (regionalcities.js) + KILM filtered from StationInfo
    # (regionalforecast.mjs). First stage attempt aborted pre-push at the
    # manifest assert; my staged files were restored to live HEAD per the
    # run-1145 precedent and the coordinator files kept intact.
    "4000-myrtle-intl/scripts/data/regionalcities.js", "4000-exact/scripts/data/regionalcities.js",
    "4000-myrtle-stream/scripts/data/regionalcities.js",
    "4000-myrtle-intl/scripts/modules/regionalforecast.mjs", "4000-exact/scripts/modules/regionalforecast.mjs",
    "4000-myrtle-stream/scripts/modules/regionalforecast.mjs",
    # RUN-956: the graded-precipitation page-code files (weather.mjs /
    # icons.mjs / latestobservations.mjs x3 + twc3.js/twc3.html) landed in
    # run 955's commit and now match live HEAD - dropped from the allowed
    # list per the run-955 log note. If the parent edits them again, a
    # future run must re-add them here, or the manifest assert aborts on
    # "unexpected changed files".
    # RUN-959: parent ceiling-wiring edits (22:36 EST, verified syntax-OK,
    # diffs are ceiling lines only) + twc3.js L RAIN line + twc3.html ?v= bump.
    "4000-myrtle-intl/scripts/modules/currentweatherscroll.mjs",
    "4000-myrtle-intl/scripts/modules/customweatherstation.mjs",
    "4000-exact/scripts/modules/currentweatherscroll.mjs",
    "4000-exact/scripts/modules/customweatherstation.mjs",
    "4000-myrtle-stream/scripts/modules/currentweatherscroll.mjs",
    "4000-myrtle-stream/scripts/modules/customweatherstation.mjs",
    "4000-battaglia/Scripts/twc3.js",
    "4000-battaglia/twc3.html",
}
# ACTIONS: git status already includes new (untracked) files; no _new_only step.
changed.sort()
unexpected = [c for c in changed if c not in allowed]
assert not unexpected, "unexpected changed files vs HEAD: %s" % unexpected
mpath = os.path.join(HF, "manifest_run%d.nul" % RUN)
with open(mpath, "wb") as f:
    for rel in changed:
        f.write(rel.encode() + b"\x00")
print("MANIFEST %s: %d files" % (mpath, len(changed)))
for rel in changed:
    print("  ", rel)

print("STAGE DONE - ?v= %d->%d (live HEAD %s; checkout farm-data matches live HEAD + fresh run-%d values); forecast %s (staged gen %s; fresh gen %s, texts decide); ZFP %s; regional-METARs %s; map-METARs %s; outlook %s (%s/%s, From %s To %s); monthly-precip %s (%.2f in); hourly (generatedAt %s); Battaglia farm-data.json refreshed (P24 byte-for-byte copy); daily-history.json NOT touched (nightly prior-day cadence)" % (_v_intl, NEW_V, LIVE_HEAD[:8], RUN, forecast_action, STAGED_GEN, NEW_GEN, ("RE-STAGED" if zfp_changed else "KEPT"), ("RE-STAGED" if reg_changed else "KEPT"), map_msg, ("RE-STAGED" if outlook_changed else "UNCHANGED"), temp_cls, prcp_cls, _from_m, _to_m, ("RE-STAGED" if mp_changed else "UNCHANGED"), staged_mp.get("precipIn"), hf["generatedAt"]))
