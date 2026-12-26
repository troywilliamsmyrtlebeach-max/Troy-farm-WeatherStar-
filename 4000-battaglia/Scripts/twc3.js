/// <reference path="jquery-3.1.0.min.js" />
/// <reference path="Timer.js" />

// TROY-FARM (2026-12-14): battaglia.ddns.net went down and every
// hotlinked image (backgrounds, NOAA emblem, icons) became a broken
// image. drawImage() on a broken image THROWS InvalidStateError, so
// the canvas tick died every frame and Troy's page went blank/stuck
// on Loading. Assets are now self-hosted (images/, fonts/), and this
// guard makes any future dead image a no-op instead of a wedge.
(function ()
{
    var _origDrawImage = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function ()
    {
        var img = arguments[0];
        if (img && img instanceof HTMLImageElement && img.complete && img.naturalWidth === 0)
        {
            return;
        }
        try { return _origDrawImage.apply(this, arguments); }
        catch (ex) { return; }
    };
})();

//timemachine.config({
//    dateString: 'February 19, 2017 11:12:59',
//    tick: true,
//});

var _DayShortNames = { 'Sunday': 'Sun', 'Monday': 'Mon', 'Tuesday': 'Tue', 'Wednesday': 'Wed', 'Thursday': 'Thu', 'Friday': 'Fri', 'Saturday': 'Sat' };
var _DayLongNames = { 'Sun': 'Sunday', 'Mon': 'Monday', 'Tue': 'Tuesday', 'Wed': 'Wednesday', 'Thu': 'Thursday', 'Fri': 'Friday', 'Sat': 'Saturday' };
var _MonthShortNames = { 'January': 'Jan', 'February': 'Feb', 'March': 'Mar', 'April': 'Apr', 'May': 'May', 'June': 'Jun', 'July': 'Jul', 'August': 'Aug', 'September': 'Sep', 'October': 'Oct', 'November': 'Nov', 'December': 'Dec' };
var _MonthLongNames = { 'Jan': 'January', 'Feb': 'February', 'Mar': 'March', 'Apr': 'April', 'May': 'May', 'Jun': 'June', 'Jul': 'July', 'Aug': 'August', 'Sep': 'September', 'Oct': 'October', 'Nov': 'November', 'Dec': 'December' };

//var _WEATHER_API_KEY = "6532d6454b8aa370768e63d6ba5a832e";
//var _WEATHER_API_KEY = "21d8a80b3d6b444998a80b3d6b1449d3";
//var _WEATHER_API_KEY = "e1f10a1e78da46f5b10a1e78da96f525";
var _WEATHER_API_KEY = "71f92ea9dd2f4790b92ea9dd2f779061";

var canvasProgress;
var divProgress;

var tblRegionalCurrentMap;
var divRegionalCurrentMap;
var canvasRegionalObservations;

var tblRegionalForecastMap;
var divRegionalForecastMap1;
var divRegionalForecastMap2;
var canvasRegionalForecast1;
var canvasRegionalForecast2;

var tblDopplerRadarMap;
var divDopplerRadarMap;
var canvasLocalRadar;

var btnGetCurrentWeather;
var tblCurrentWeather;
var divTemperature;
var divStation;
var divConditions;
var divHumidity;
var divIcon;
var divDewpoint;
var divCeiling;
var divVisibility;
var divWind;
var divPressure;
var divCloudCover;
var divGust;
var divHeatIndex;
var canvasCurrentWeather;

var tblExtendedForecast;
var divDayShortName1;
var divDayShortName2;
var divDayShortName3;
var divIcon1;
var divIcon2;
var divIcon3;
var divConditions1;
var divConditions2;
var divConditions3;
var divLo1;
var divLo2;
var divLo3;
var divHi1;
var divHi2;
var divHi3;
var canvasExtendedForecast1;
var canvasExtendedForecast2;
var canvasSpcOutlook;
var canvasDaypartForecast;
var canvasSunsetCam;

var tblLocalForecast;
var divLocalForecast1;
var divLocalForecast2;
var divLocalForecast3;
var canvasLocalForecast;

var tblHazards;
var divHazards;
var tblHazardsScroll;
var divHazardsScroll;
var canvasHazards;

var tblSunData;
var divSunriseTodayName;
var divSunsetTomorrowName;
var divSunrise;
var divSunriseToday;
var divSunriseTomorrow;
var divSunset;
var divSunsetToday;
var divSunsetTomorrow;

var tblMoonData;
var divMoonPhase1;
var divMoonPhase2;
var divMoonPhase3;
var divMoonPhase4;
var divMoonDate1;
var divMoonDate2;
var divMoonDate3;
var divMoonDate4;
var canvasAlmanac;
var canvasAlmanacTides;
var canvasOutlook;
var canvasDailyHistory;
var canvasMarineForecast;
var canvasAirQuality;

var canvasHourlyForecast;

var tblTravelCities;
var divTravelCitiesLow;
var divTravelCitiesHigh;
var tblTravelCitiesScroll;
var divTravelCitiesScroll;
var canvasTravelForecast;

var tblOutlook;
var divOutlookTemp;
var cnvOutlookTemp;
var divOutlookPrcp;
var cnvOutlookPrcp;

var tblRegionalObservations;
var divRegionalObservationsCityName;
var divRegionalObservationsTemperature;
var divRegionalObservationsConditions;
var divRegionalObservationsWindDirection;
var divRegionalObservationsWindSpeed;
var canvasLatestObservations;

var _MaximumRegionalStations = 7;


var _WeatherParameters = null;

var _AllowNavigate = true;
var _IsScrollingIntoView = false;
var _LastDateScrolledIntoView = new Date();

var _DopplerRadarInterval = null;
var _DopplerRadarImageIndex = 0;
var _DopplerRadarImageMax = 6;

// ===== TROY-FARM: farm PWS current conditions override =====
// Troy's station KNCCAROL120 (CALABASH-FARM AT BRUNSWICK) is the source of
// truth. farm-data.json is staged every 15 min by the Channel refresh:
// primary = the sibling Channel copy (../4000-myrtle-intl/farm-data.json),
// fallback = farm-data.json in this folder. Whole numbers everywhere
// except pressure (2dp). Wind direction in front of speed; Calm with no
// direction when the wind is 0; no gust wording below 16 mph (Troy's rule).
var _FarmData = null;
var _FarmDataReady = false;
var _FarmDataLoading = false;
var _FarmDataCallbacks = [];
var _FarmStationName = "CALABASH-FARM AT BRUNSWICK";
var LoadFarmData = function (callback)
{
    if (_FarmDataReady == true)
    {
        if (callback) callback(_FarmData);
        return;
    }
    if (callback) _FarmDataCallbacks.push(callback);
    if (_FarmDataLoading == true) return;
    _FarmDataLoading = true;
    var _done = function (data)
    {
        _FarmData = data;
        _FarmDataReady = true;
        _FarmDataLoading = false;
        var cbs = _FarmDataCallbacks;
        _FarmDataCallbacks = [];
        $(cbs).each(function () { this(_FarmData); });
    };
    $.ajax({ type: "GET", url: "farm-data.json",
        dataType: "json", cache: false,
        success: function (data) { _done(data); },
        error: function ()
        {
            $.ajax({ type: "GET", url: "farm-data.json",
                dataType: "json", cache: false,
                success: function (data) { _done(data); },
                error: function () { _done(null); } });
        } });
};
// TROY-FARM P24 (F1): kmhToMph was a LOCAL inside ApplyFarmConditions,
// but _P23BuildFarmRow (global scope) also calls it, so every Latest
// Observations populate threw "ReferenceError: kmhToMph is not defined"
// and the LO screen never appeared (menu "Failed"). Hoisted to a single
// global definition; both callers use it (same 0.621371 km/h -> mph).
var kmhToMph = function (k) { return Math.round(parseFloat(k) * 0.621371); };

var ApplyFarmConditions = function (WeatherParameters)
{
    if (!_FarmData || !WeatherParameters || !WeatherParameters.WeatherCurrentConditions) return;
    var cc = WeatherParameters.WeatherCurrentConditions;
    var f = _FarmData;
    var cToF = function (c) { return Math.round(parseFloat(c) * 9 / 5 + 32); };
    var tempF = cToF(f.temperature);
    var dwmlIcon = (cc.Icon || "").toLowerCase();
    var slash = dwmlIcon.lastIndexOf("/");
    var fname = slash >= 0 ? dwmlIcon.substr(slash + 1) : dwmlIcon;
    // TROY-FARM P19 (2026-11-14): day/night used to come from the DWML
    // icon filename prefix (skc vs nskc), but the NWS current-conditions
    // icon slot can carry a day icon after dark — the 01:03 probe showed
    // "Sunny" with a sun icon at 1 AM. Derive it from the farm-local
    // hour instead (06:00-18:00), the same rule the P15/P18 seeds use;
    // it drives both the sky word (Sunny by day, Clear at night) and
    // the day/night icon variant.
    // TROY-FARM P20 (2026-11-14): farm-local hour in America/New_York — new Date().getHours() is the VIEWER's zone, so a UTC browser read 06:38 as day at 1:38 AM farm time and showed Sunny at night.
    var _p19h = parseInt(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/New_York' }).format(new Date()), 10);
    var isDay = (_p19h >= 6 && _p19h < 18);
    var word = "Clear";
    var ct = parseInt(f.conditionText, 10);
    if (ct === 1) word = "Fair";
    else if (ct === 2) word = "Partly Cloudy";
    else if (ct === 5) word = "Mostly Cloudy";
    else if (ct === 3) word = "Cloudy";
    else if (ct === 4) word = "Variably Cloudy";
    else if (ct === 61) word = "Light Rain";
    else if (ct === 63) word = "Rain";
    else if (ct === 65) word = "Heavy Rain";
    else if (ct === 71) word = "Light Snow";
    else if (ct === 73) word = "Snow";
    else if (ct === 75) word = "Heavy Snow";
    else if (ct === 95 || ct === 99) word = "Thunderstorm";
    else word = isDay ? "Sunny" : "Clear";
    cc.StationName = _FarmStationName;
    cc.Temperature = tempF;
    cc.TemperatureC = Math.round(parseFloat(f.temperature) * 10) / 10;
    cc.DewPoint = cToF(f.dewPoint);
    cc.DewPointC = Math.round(parseFloat(f.dewPoint) * 10) / 10;
    cc.Humidity = Math.round(parseFloat(f.humidity));
    cc.Pressure = parseFloat(parseFloat(f.pressure) * 0.02953).toFixed(2);
    cc.PressureC = ConvertInchesToMillibars(cc.Pressure);
    cc.PressureDirection = f.pressureTrend === "rising" ? "R" : (f.pressureTrend === "falling" ? "F" : "S");
    // TROY-FARM wind rule (Troy 2026-11-16): gust below 16 mph ->
    // show the HIGHER of sustained/gust, direction in front, ONE
    // number, NO gust wording anywhere. Gust 16+ -> sustained (lower)
    // first, then "Gusts to <gust>". Both 0 -> Calm, no direction.
    // f.windSpeed / f.windGust are km/h; kmhToMph rounds to whole mph
    // and the branch is decided on the rounded mph display values.
    var sustMph = kmhToMph(f.windSpeed);
    var gustMph = kmhToMph(f.windGust);
    var sustKmh = Math.round(parseFloat(f.windSpeed || 0) * 10) / 10;
    var gustKmh = Math.round(parseFloat(f.windGust || 0) * 10) / 10;
    if (gustMph >= 16) {
        cc.WindDirection = f.windDirection || "";
        cc.WindSpeed = sustMph;
        cc.WindSpeedC = sustKmh;
        cc.WindGust = gustMph;
        cc.WindGustC = gustKmh;
    } else if (Math.max(sustMph, gustMph) > 0) {
        cc.WindDirection = f.windDirection || "";
        cc.WindSpeed = Math.max(sustMph, gustMph);
        cc.WindSpeedC = Math.max(sustKmh, gustKmh);
        cc.WindGust = "";
        cc.WindGustC = "";
    } else {
        cc.WindDirection = "";
        cc.WindSpeed = "Calm";
        cc.WindSpeedC = 0;
        cc.WindGust = "";
        cc.WindGustC = "";
    }
    cc.Visibility = Math.round(parseFloat(f.visibility) * 0.621371);
    cc.VisibilityC = Math.round(parseFloat(f.visibility) * 10) / 10;
    cc.Ceiling = (f.ceiling != null && f.ceiling !== "" ? parseInt(f.ceiling, 10) : "");
    cc.CeilingC = "";
    // TROY-FARM (2026-12-11): cloud cover % from farm-data.json,
    // shown under Pressure on Current Conditions (Troy approved).
    cc.CloudCover = (f.cloudCover != null && f.cloudCover !== "" && !isNaN(parseFloat(f.cloudCover))) ? Math.max(0, Math.min(100, Math.round(parseFloat(f.cloudCover)))) : "";
    cc.HeatIndex = tempF;
    cc.HeatIndexC = cc.TemperatureC;
    cc.WindChill = "";
    cc.WindChillC = "";
    cc.Conditions = word;
    cc.ShortConditions = word.replaceAll("Partly", "P").replaceAll("Mostly", "M").replaceAll("Few", "F").replaceAll("Thunderstorm", "T'storm").replaceAll(" in ", "").replaceAll("Vicinity", "").replaceAll(" and ", " ").replaceAll("Freezing Rain", "Frz Rn").replaceAll("Freezing", "Frz").replaceAll("Unknown Precip", "").replaceAll("L Snow Fog", "L Snw/Fog").replaceAll(" with ", "/");
    // TROY 2026-12-19: main hero icon matches Extended/Daypart new
    // sky icons (netbymatt regional-maps set), not the flat
    // current-conditions large set. Only the hero changes.
    // On refresh cc.Icon is already a regional .gif path; pass "" so
    // the current sky word (not the old icon) decides the new icon.
    cc.Icon = GetWeatherRegionalIconFromIconLink(dwmlIcon.indexOf(".gif") >= 0 ? "" : dwmlIcon, cc.Conditions, WeatherParameters, !isDay);
};


var LoadStatuses = {
    Loading: 0,
    Loaded: 1,
    Failed: 2,
    NoData: 3,
};

var _LogoImage = null;
var _NoaaImage = null;
var _UpdateWeatherCanvasInterval = null;
//var _UpdateWeatherUpdateMs = 500;
// TROY-FARM perf (2026-12-12, Troy: Travel Cities + other pages
// "running pretty slow" on the live kiosk): overlay redraw was
// every 50ms; 100ms still ticks the clock/ticker smoothly and
// halves the canvas work on every screen.
var _UpdateWeatherUpdateMs = 100;
var canvasBackGroundDateTime = null;
var canvasBackGroundCurrentConditions = null;

var CurrentConditionTypes = {
    Title: 0,
    Conditions: 1,
    Temperature: 2,
    HumidityDewpoint: 3,
    BarometricPressure: 4,
    Wind: 5,
    VisibilityCeiling: 6,
    MonthPrecipitation: 7,
};
var _UpdateWeatherCurrentConditionType = CurrentConditionTypes.Title;
var _UpdateWeatherCurrentConditionCounterMs = 0;

var _UpdateCustomScrollTextMs = 0;
var _UpdateScrollHazardTextMs = 0;


//var _UpdateTravelCitiesInterval = 30;
var _UpdateTravelCitiesInterval = 150;
var _UpdateTravelCitiesCounterMs = 0;
var _UpdateTravelCitiesY = 0;
var _TravelIconMotion = [];

//var _UpdateHazardsInterval = 30;
var _UpdateHazardsInterval = 150;
var _UpdateHazardsCounterMs = 0;
var _UpdateHazardsY = 0;

var _UpdateLocalForecastIndex = 0;
var _UpdateLocalForecastCounterMs = 0;

var CanvasTypes = {
    Progress: 0,
    CurrentWeather: 1,
    LatestObservations: 2,
    HourlyForecast: 3,
    DaypartForecast: 4,
    TravelForecast: 5,
    RegionalForecast1: 6,
    RegionalForecast2: 7,
    RegionalObservations: 8,
    LocalForecast: 9,
    MarineForecast: 10,
    ExtendedForecast1: 11,
    ExtendedForecast2: 12,
    // TROY-FARM SPC outlook screen (2026-11-23): inserted here, between
    // ExtendedForecast2 and Almanac, so manual PREV/NEXT stepping visits
    // it in the same order the auto-play cycle does (cycle slot sits
    // right after ExtendedForecast2). All later types shift by one;
    // every reference is symbolic, so nothing else changes.
    // TROY-FARM Travel Cities (2026-11-23): TravelForecast: 4 above
    // shifts RegionalForecast1 onward by one already; the two inserts
    // compose — final order is Hourly 3, Travel 4, Regional1 5,
    // Regional2 6, RegionalObs 7, Local 8, Marine 9, Ext1 10, Ext2 11,
    // SPC 12, Almanac 13, AlmanacTides 14, AirQuality 15, Outlook 16,
    // DailyHistory 17, LocalRadar 18, Hazards 19.
    SpcOutlook: 13,
    Almanac: 14,
    AlmanacTides: 15,
    AirQuality: 16,
    Outlook: 17,
    DailyHistory: 18,
    LocalRadar: 19,
    // TROY-FARM Sunset Beach cam (2026-12-12): its own page in the
    // cycle, after Local Radar, so the whole emulator stays full
    // size. Hazards shifts to 20; references are symbolic.
    SunsetCam: 20,
    Hazards: 21,
};
var _FirstCanvasType = CanvasTypes.Progress;
var _LastCanvasType = CanvasTypes.Hazards;
var _CurrentCanvasType = _FirstCanvasType;
var _CurrentPosition = 0.0;
var _PreviousPosition = 0.0;

var _IsPlaying = false;
var _PlayIntervalId = null;

var _Url = null;

var _IsAudioPlaying = false;
var _AudioPlayIntervalId = null;
var _AudioPlayInterval = 100;
var _AudioFadeOutIntervalId = null;
var _MusicUrls = [];
var _MusicUrlsTemp = [];
var audMusic = null;
var _AudioContext = null;
var _AudioBufferSource = null;
var _AudioDuration = 0;
var _AudioCurrentTime = 0;
// TROY-FARM ?v=120 (gapless music): _AudioStartTime is the AudioContext
// clock reading when the current track's buffer source started, so the
// end-of-track check measures the TRACK position, not the context age.
// The context runs during the MP3 download+decode, which used to fire
// the 3s fade-out early and cut songs off before the true end.
var _AudioStartTime = 0;
// Pre-decoded next track, fetched while the current track plays, so the
// next song starts the instant the current one ends (no download gap).
var _NextAudioBuffer = null;
var _NextAudioUrl = null;
var _NextAudioLoading = false;
var _AudioGain = null;
var _AudioRefreshIntervalId = null;

var _IsBeepPlaying = false;
var _BeepRefreshIntervalId = null;
var _BeepContext = null;
var _BeepBufferSource = null;
var _BeepDuration = 0;
var _BeepCurrentTime = 0;
var _BeepGain = null;
var audBeep = null;

var _IsSpeaking = false;

var OperatingSystems = {
    Unknown: 0,
    Windows: 1,
    MacOS: 2,
    Linux: 3,
    Unix: 4,
    iOS: 5,
    Andriod: 6,
    WindowsPhone: 7,
};
_OperatingSystem = OperatingSystems.Unknown;
var _UserAgent = window.navigator.userAgent;
if (_UserAgent.indexOf("Win") != -1) _OperatingSystem = OperatingSystems.Windows;
if (_UserAgent.indexOf("Mac") != -1) _OperatingSystem = OperatingSystems.MacOS;
if (_UserAgent.indexOf("X11") != -1) _OperatingSystem = OperatingSystems.Unix;
if (_UserAgent.indexOf("Linux") != -1) _OperatingSystem = OperatingSystems.Linux;
if (_UserAgent.indexOf("iPad") != -1) _OperatingSystem = OperatingSystems.iOS;
if (_UserAgent.indexOf("iPhone") != -1) _OperatingSystem = OperatingSystems.iOS;
if (_UserAgent.indexOf("iPod") != -1) _OperatingSystem = OperatingSystems.iOS;
if (_UserAgent.toLowerCase().indexOf("android") != -1) _OperatingSystem = OperatingSystems.Andriod;
if (_UserAgent.indexOf("Windows Phone") != -1) _OperatingSystem = OperatingSystems.WindowsPhone;
//alert(_UserAgent);

var getParameterByName = function (name, url)
{
    if (!url) url = window.location.href;
    url = decodeURIComponent(url);
    name = name.replace(/[\[\]]/g, "\\$&");
    var regex = new RegExp("[?&]" + name + "(=([^&#]*)|&|#|$)"),
        results = regex.exec(url);
    if (!results) return null;
    if (!results[2]) return '';
    return decodeURIComponent(results[2].replace(/\+/g, " "));
};

// TROY 2026-12-18: Extended Forecast was Failed/skipped because the
// DWML feed (forecast.weather.gov) has no CORS on static hosting.
// Fall back to Open-Meteo daily at the farm point (33.92,-78.57),
// same route that fixed Regional Maps. Builds the same Day[] shape
// PopulateExtendedForecast draws: 6 days, screens 1-2 = 3 + 3.
var GetExtendedForecastOpenMeteo = function (WeatherParameters)
{
    var Url = "https://api.open-meteo.com/v1/forecast?latitude=33.92&longitude=-78.57"
        + "&daily=weather_code,temperature_2m_max,temperature_2m_min"
        + "&timezone=America%2FNew_York&temperature_unit=fahrenheit&forecast_days=7";
    $.ajax({ type: "GET", url: Url, dataType: "json", cache: false,
        success: function (j)
        {
            try
            {
                var days = [];
                for (var i = 0; i < 6 && i < j.daily.time.length; i++)
                {
                    var code = j.daily.weather_code[i];
                    var word, ic;
                    if (code == 0) { word = "Sunny"; ic = "skc"; }
                    else if (code == 1) { word = "Mostly Sunny"; ic = "few"; }
                    else if (code == 2) { word = "Partly Cloudy"; ic = "sct"; }
                    else if (code == 3) { word = "Cloudy"; ic = "ovc"; }
                    else if (code == 45 || code == 48) { word = "Fog"; ic = "fog"; }
                    else if (code >= 51 && code <= 55) { word = "Light Drizzle"; ic = "light_drizzle"; }
                    else if (code == 56 || code == 57) { word = "Freezing Drizzle"; ic = "fzra"; }
                    else if (code == 61) { word = "Light Rain"; ic = "rain"; }
                    else if (code == 63) { word = "Rain"; ic = "rain"; }
                    else if (code == 65) { word = "Heavy Rain"; ic = "rain_showers"; }
                    else if (code == 66 || code == 67) { word = "Freezing Rain"; ic = "fzra"; }
                    else if (code == 71) { word = "Light Snow"; ic = "light_snow"; }
                    else if (code == 73 || code == 77) { word = "Snow"; ic = "snow"; }
                    else if (code == 75) { word = "Heavy Snow"; ic = "snow"; }
                    else if (code == 80) { word = "Light Showers"; ic = "rain_showers"; }
                    else if (code == 81) { word = "Showers"; ic = "rain_showers"; }
                    else if (code == 82) { word = "Heavy Showers"; ic = "rain_showers"; }
                    else if (code == 85 || code == 86) { word = "Snow Showers"; ic = "snow_showers"; }
                    else if (code >= 95) { word = "Thunderstorm"; ic = "tsra"; }
                    else { word = "Partly Cloudy"; ic = "sct"; }
                    var p = j.daily.time[i].split("-");
                    var d = new Date(+p[0], +p[1] - 1, +p[2]);
                    var parts = word.split(" ");
                    days.push({
                        Date: j.daily.time[i],
                        DayName: d.getDayName(),
                        DayShortName: d.getDayShortName(),
                        MaximumTemperature: Math.round(j.daily.temperature_2m_max[i]),
                        MaximumTemperatureC: (j.daily.temperature_2m_max[i] - 32) * 5 / 9,
                        MinimumTemperature: Math.round(j.daily.temperature_2m_min[i]),
                        MinimumTemperatureC: (j.daily.temperature_2m_min[i] - 32) * 5 / 9,
                        Conditions: word,
                        Conditions1: parts[0],
                        Conditions2: parts.slice(1).join(" "),
                        Icon: _P28HourlyIconUrl(ic, true)
                    });
                }
                if (days.length < 6) { throw "short daily"; }
                if (WeatherParameters._FarmForecastActive) { return; }
                WeatherParameters.WeatherExtendedForecast = { Day: days };
                PopulateExtendedForecast(WeatherParameters, 1);
                PopulateExtendedForecast(WeatherParameters, 2);
            }
            catch (e)
            {
                console.error("Extended Open-Meteo parse failed: " + e);
                // TROY 2026-12-20 6:53 PM: a failed FALLBACK must never
                // clobber a loaded (farm) Extended Forecast -- that left
                // FourDayForecast=Failed, Navigate refused to show the
                // Extended canvas, the last Farm Forecast page stayed
                // up, and the Extended icons overlaid it (overlap).
                if (!WeatherParameters._FarmForecastActive &&
                    WeatherParameters.Progress.FourDayForecast != LoadStatuses.Loaded)
                {
                    WeatherParameters.Progress.FourDayForecast = LoadStatuses.Failed;
                }
            }
        },
        error: function ()
        {
            console.error("Extended Open-Meteo failed");
            if (!WeatherParameters._FarmForecastActive &&
                WeatherParameters.Progress.FourDayForecast != LoadStatuses.Loaded)
            {
                WeatherParameters.Progress.FourDayForecast = LoadStatuses.Failed;
            }
        }
    });
};

var GetCurrentWeather = function(WeatherParameters)
{
    var Url = "https://forecast.weather.gov/MapClick.php?FcstType=dwml";
    Url += "&lat=" + WeatherParameters.Latitude.toString();
    Url += "&lon=" + WeatherParameters.Longitude.toString();
    //Url = "cors/?u=" + encodeURIComponent(Url);

    var success = function (xml)
    {
        var $xml = $(xml);
        console.log(xml);
        //console.log($xml);

        WeatherParameters.WeatherDwmlParser = new WeatherDwmlParser($xml);
        console.log(WeatherParameters.WeatherDwmlParser);

        if (WeatherParameters.WeatherDwmlParser.data_current_observations.parameters.conditions_icon.icon_link.length == 0
            || WeatherParameters.WeatherDwmlParser.data_current_observations.parameters.conditions_icon.icon_link[0] == "NULL"
            || WeatherParameters.WeatherDwmlParser.data_current_observations.parameters.temperature_apparent.value[0] == "NA")
        {
            console.error("No current conditions data for '" + WeatherParameters.WeatherDwmlParser.data_current_observations.location.area_description + "'");

            GetClosestCurrentWeather(WeatherParameters);
            return;
        }

        //WeatherParameters.WeatherCurrentConditions = new WeatherCurrentConditions(WeatherParameters.WeatherDwmlParser);
        //console.log(wco);
        //PopulateCurrentConditions(wco);

        if (!WeatherParameters._FarmForecastActive)
        {
            WeatherParameters.WeatherExtendedForecast = new WeatherExtendedForecast(WeatherParameters.WeatherDwmlParser);
            console.log(WeatherParameters.WeatherExtendedForecast);
            //PopulateExtendedForecast(WeatherParameters);
            PopulateExtendedForecast(WeatherParameters, 1);
            PopulateExtendedForecast(WeatherParameters, 2);
        }

        //WeatherParameters.Progress.FourDayForecast = LoadStatuses.Loaded;

        //WeatherParameters.WeatherLocalForecast = new WeatherLocalForecast(WeatherParameters.WeatherDwmlParser);
        //console.log(WeatherParameters.WeatherLocalForecast);
        //PopulateLocalForecast(WeatherParameters.WeatherLocalForecast);

        GetWeatherMetar(WeatherParameters);

        //GetWeatherHazards(WeatherParameters);
    };

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "xml",
        crossDomain: true,
        cache: false,
        success: success,
        error: function (xhr, error, errorThrown)
        {
            if (xhr.readyState == 4 && xhr.status == 200)
            {
                if (error == "parsererror")
                {
                    var source = xhr.responseText;
                    source = source.replaceAll(" & ", " &amp; ");
                    var parser = new DOMParser();
                    var xml = parser.parseFromString(source, "application/xml");
                    success(xml);
                    return;
                }
            }

            console.error("GetCurrentWeather failed: " + errorThrown);
            GetExtendedForecastOpenMeteo(WeatherParameters);
            // TROY-FARM P15 (2026-11-12): the DWML fetch can hang/fail on
            // static hosting, and the farm PWS readings in farm-data.json
            // are enough to render Current Conditions on their own. The
            // stock constructor needs a DWML parser, so seed a plain
            // conditions object (ApplyFarmConditions fills every field from
            // the farm data) and render from the farm instead of leaving
            // the main screen on "Loading" forever. Day/night for the seed
            // icon comes from the local hour; the farm sky word rules.
            var _p15h = new Date().getHours();
            var _p15night = (_p15h < 6 || _p15h >= 18);
            WeatherParameters.WeatherCurrentConditions = {
                Icon: _p15night ? "https://forecast.weather.gov/images/wtf/small/nskc.png" : "https://forecast.weather.gov/images/wtf/small/skc.png",
                StationName: "", Temperature: "", DewPoint: "", Humidity: "",
                Pressure: "", PressureDirection: "S", WindDirection: "", WindSpeed: "",
                WindGust: "", Visibility: "", Ceiling: "", HeatIndex: "", WindChill: "",
                Conditions: ""
            };
            LoadFarmData(function ()
            {
                ApplyFarmConditions(WeatherParameters);
                PopulateCurrentConditions(WeatherParameters);
                GetRegionalStations(_WeatherParameters);
            });
        }
    });
};

// The aviationweather.gov data API rejects bounding box values with more than 6 decimal places.
var GetBoundingBox = function (minLat, minLon, maxLat, maxLon)
{
    return [minLat, minLon, maxLat, maxLon].map(function (value)
    {
        return parseFloat(value).toFixed(4);
    }).join(",");
};

var GetClosestCurrentWeather = function (WeatherParameters, Distance)
{
    var FoundClosetStation = false;

    if (!Distance)
    {
        Distance = 5;
    }

    if (!WeatherParameters.SkipClosestWeatherStationIds)
    {
        WeatherParameters.SkipClosestWeatherStationIds = [];
    }

    // approx 70 miles per degree
    var degreeDistance = (Distance / 2) / 70;
    var lat0 = parseFloat(WeatherParameters.Latitude) - degreeDistance;
    var lon0 = parseFloat(WeatherParameters.Longitude) - degreeDistance;
    var lat1 = parseFloat(WeatherParameters.Latitude) + degreeDistance;
    var lon1 = parseFloat(WeatherParameters.Longitude) + degreeDistance;
    var boundingBox = GetBoundingBox(lat0, lon0, lat1, lon1);

    //// Get the current weather from the next closest station.
    //var Url = "https://aviationweather.gov/api/data/dataserver?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=1";
    //Url += "&boundingBox=" + boundingBox;
    //Url += "&radialDistance=" + Distance.toString();
    //Url += ";" + WeatherParameters.Longitude;
    //Url += "," + WeatherParameters.Latitude;
    ////Url = "cors/?u=" + encodeURIComponent(Url);

    // Get the current weather from the next closest station.
    var Url = "https://aviationweather.gov/api/data/metar?format=xml&hours=1";
    Url += "&bbox=" + boundingBox;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "xml",
        crossDomain: true,
        cache: false,
        success: function (xml)
        {
            var $xml = $(xml);
            //console.log(xml);

            if ($xml.find("response").find("errors").find("error").length != 0)
            {
                console.error($xml.find("response").find("errors").text());
                return;
            }

            var distances = [];

            $xml.find("response").find("data").find("METAR").each(function ()
            {
                var data_METAR = $(this);
                var latitude = parseFloat(data_METAR.find("latitude").text());
                var longitude = parseFloat(data_METAR.find("longitude").text());

                // Calculate distance from the latitude and longitude compared to WeatherParameters.Latitude and WeatherParameters.Longitude
                var distance = getDistanceFromLatLonInMiles(WeatherParameters.Latitude, WeatherParameters.Longitude, latitude, longitude);
                data_METAR.data("distance", distance);
                insertSortedByDistance(distances, data_METAR);
            });

            $(distances).each(function ()
            {
                var data_METAR = $(this);
                var StationId = data_METAR.find("station_id").text();
                //var LatLons = data_METAR.find("latitude").text() + "," + data_METAR.find("longitude").text();
                var Latitude = data_METAR.find("latitude").text();
                var Longitude = data_METAR.find("longitude").text();
                var raw_text = data_METAR.find("raw_text").text();
                var temp_c = data_METAR.find("temp_c").text();

                if (raw_text == "")
                {
                    return true;
                }

                if (temp_c == "")
                {
                    return true;
                }

                if (WeatherParameters.SkipClosestWeatherStationIds.indexOf(StationId) != -1)
                {
                    return true;
                }


                //if (StationId == WeatherParameters.StationId)
                //{
                //    return true;
                //}
                //else if (WeatherParameters.WeatherCurrentRegionalConditions.SkipStationIds.indexOf(StationId) != -1)
                //{
                //    return true;
                //}

                //if (WeatherParameters.WeatherCurrentRegionalConditions.LatLons.indexOf(LatLons) != -1)
                //{
                //    return true;
                //}

                //if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.indexOf(StationId) == -1)
                //{
                //    WeatherParameters.WeatherCurrentRegionalConditions.StationIds.push(StationId);
                //    WeatherParameters.WeatherCurrentRegionalConditions.LatLons.push(LatLons);
                //    WeatherParameters.WeatherCurrentRegionalConditions.WeatherMetarsParser[StationId] = new WeatherMetarsParser($xml, StationId);
                //}

                //if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.length >= Total)
                //{
                //    return false;
                //}

                FoundClosetStation = true;
                WeatherParameters.Latitude = Latitude;
                WeatherParameters.Longitude = Longitude;
                WeatherParameters.SkipClosestWeatherStationIds.push(StationId);

                return false;
            });

            if (FoundClosetStation == true)
            {
                GetCurrentWeather(WeatherParameters);
            }
            else
            {
                // Stop if the distance is at 100 miles.
                if (Distance == 100)
                {
                    //throw "GetClosestCurrentWeather unable to find weather upto 100 miles";
                    console.error("GetClosestCurrentWeather unable to find weather upto 100 miles");

                    GetExtendedForecastOpenMeteo(WeatherParameters);

                    GetWeatherMetar(WeatherParameters);
                    return;
                }

                // Increase distance by 5 miles.
                GetClosestCurrentWeather(WeatherParameters, Distance + 5);
            }

        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetCurrentWeather for closest failed: " + errorThrown);
        }
    });

};

//var GetMonthPrecipitation = function (WeatherParameters)
//{
//    var Now = new Date();
//    var Url = "https://www.wunderground.com/history/airport/";
//    Url += WeatherParameters.StationId + "/";
//    Url += Now.getFullYear().pad() + "/";
//    Url += (Now.getMonth() + 1).pad(2) + "/";
//    Url += Now.getDate().pad(2) + "/";
//    Url += "MonthlyHistory.html";
//    //Url = "cors/?u=" + encodeURIComponent(Url);

//    // Load the xml file using ajax 
//    $.ajaxCORS({
//        type: "GET",
//        url: Url,
//        dataType: "html",
//        crossDomain: true,
//        cache: false,
//        success: function (html)
//        {
//            var $html = $(html);
//            //$html.find("img").attr("src", ""); // Prevents the browser from loading any images on this page.
//            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

//            WeatherParameters.WeatherMonthlyTotalsParser = new WeatherMonthlyTotalsParser($html);
//            console.log(WeatherParameters.WeatherMonthlyTotalsParser);

//            WeatherParameters.WeatherMonthlyTotals = new WeatherMonthlyTotals(WeatherParameters.WeatherMonthlyTotalsParser);
//            console.log(WeatherParameters.WeatherMonthlyTotals);
//            //PopulateCurrentConditions(WeatherParameters.WeatherMonthlyTotals);

//            // Check to see if we need to also parse the Almanac information
//            if (WeatherParameters.Progress.Almanac != LoadStatuses.Loaded)
//            {
//                if (WeatherParameters.WeatherMonthlyTotalsParser.Precipitation == "")
//                {
//                    WeatherParameters.Progress.Almanac = LoadStatuses.NoData;
//                    GetCurrentWeather(WeatherParameters);
//                    ShowRegionalMap(_WeatherParameters);
//                    return;
//                }

//                WeatherParameters.MoonPhasesParser = new MoonPhasesParser2($html);
//                console.log(WeatherParameters.MoonPhasesParser);

//                WeatherParameters.SunRiseSetParserToday = new SunRiseSetParser2($html);
//                console.log(WeatherParameters.SunRiseSetParserToday);

//                var Now = new Date();
//                Now = Now.addDays(1);
//                var Url = "https://www.wunderground.com/history/airport/";
//                Url += WeatherParameters.StationId + "/";
//                Url += Now.getFullYear().pad() + "/";
//                Url += (Now.getMonth() + 1).pad(2) + "/";
//                Url += Now.getDate().pad(2) + "/";
//                Url += "MonthlyHistory.html";
//                //Url = "cors/?u=" + encodeURIComponent(Url);
//                $.ajaxCORS({
//                    type: "GET",
//                    url: Url,
//                    dataType: "html",
//                    crossDomain: true,
//                    cache: false,
//                    success: function (html)
//                    {
//                        var $html = $(html);
//                        $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

//                        WeatherParameters.SunRiseSetParserTomorrow = new SunRiseSetParser2($html);
//                        console.log(WeatherParameters.SunRiseSetParserTomorrow);

//                        WeatherParameters.AlmanacInfo = new AlmanacInfo(WeatherParameters.MoonPhasesParser, WeatherParameters.SunRiseSetParserToday, WeatherParameters.SunRiseSetParserTomorrow);
//                        console.log(WeatherParameters.AlmanacInfo);
//                        //PopulateAlmanacInfo(WeatherParameters);

//                        GetOutlook(WeatherParameters);
//                        //GetTideInfo(WeatherParameters);

//                        //GetCurrentWeather(WeatherParameters);
//                        //ShowRegionalMap(_WeatherParameters);
//                    },
//                    error: function (xhr, error, errorThrown)
//                    {
//                        console.error("Getting SunRiseSetParserTomorrow failed: " + errorThrown);
//                    }
//                });
//            }

//        },
//        error: function (xhr, error, errorThrown)
//        {
//            console.error("GetMonthPrecipitation failed: " + errorThrown);
//        }
//    });
//};

var GetMonthPrecipitation = function (WeatherParameters) {
    //https://api.weather.com/v3/location/near?apiKey=" + _WEATHER_API_KEY + "&geocode=40.83%2C-73.02&product=airport&subproduct=major&format=json
    var Url = "https://api.weather.com/v3/location/near?apiKey=" + _WEATHER_API_KEY + "&geocode=";
    Url += WeatherParameters.Latitude.toString() + "%2C";
    Url += WeatherParameters.Longitude.toString();
    Url += "&product=airport&subproduct=major&format=json";
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json) {
            GetMonthPrecipitationProcessResponse(WeatherParameters, json, 0);
        },
        error: function (xhr, error, errorThrown) {
            console.error("GetMonthPrecipitation failed: " + errorThrown);
            // TROY-FARM P14 (2026-11-12): the weather.com lookup this
            // gates on times out on static hosting, which wedged Current
            // Conditions on "Loading" forever. Fall through to current
            // conditions anyway (the farm override supplies the readings);
            // monthly precipitation / almanac simply shows No Data.
            // TROY-FARM P23: never clobber a locally populated Almanac
            // back to NoData — the stock chain failing late must not
            // re-gate the Tides screen.
            if (!WeatherParameters.AlmanacInfo)
            {
                WeatherParameters.Progress.Almanac = LoadStatuses.NoData;
            }
            GetCurrentWeather(WeatherParameters);
            ShowRegionalMap(_WeatherParameters);
        }
    });

    ////https://api-ak.wunderground.com/api/d8585d80376a429e/history_2018120120181231/lang:EN/units:english/bestfct:1/v:2.0/q/KHWV.json?showObs=0&ttl=120
    //var Url = "https://api-ak.wunderground.com/api/d8585d80376a429e/history_";
    //Url += FirstOfMonth.getFullYear().pad() + (FirstOfMonth.getMonth() + 1).pad(2) + FirstOfMonth.getDate().pad(2);
    //Url += LastOfMonth.getFullYear().pad() + (LastOfMonth.getMonth() + 1).pad(2) + LastOfMonth.getDate().pad(2);
    //Url += "/lang:EN/units:english/bestfct:1/v:2.0/q/" + WeatherParameters.ZipCode + ".json?showObs=0&ttl=120";

    //// Load the xml file using ajax 
    //$.ajaxCORS({
    //    type: "GET",
    //    url: Url,
    //    dataType: "json",
    //    crossDomain: true,
    //    cache: false,
    //    success: function (json) {
    //        WeatherParameters.WeatherMonthlyTotalsParser = new WeatherMonthlyTotalsParser(json);
    //        console.log(WeatherParameters.WeatherMonthlyTotalsParser);

    //        WeatherParameters.WeatherMonthlyTotals = new WeatherMonthlyTotals(WeatherParameters.WeatherMonthlyTotalsParser);
    //        console.log(WeatherParameters.WeatherMonthlyTotals);
    //        //PopulateCurrentConditions(WeatherParameters.WeatherMonthlyTotals);

    //        // Check to see if we need to also parse the Almanac information
    //        if (WeatherParameters.Progress.Almanac != LoadStatuses.Loaded) {
    //            if (WeatherParameters.WeatherMonthlyTotalsParser.Precipitation === "") {
    //                WeatherParameters.Progress.Almanac = LoadStatuses.NoData;
    //                GetCurrentWeather(WeatherParameters);
    //                ShowRegionalMap(_WeatherParameters);
    //                return;
    //            }

    //            //https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=40.81999969%2C-73&days=1&date=20181223&format=json
    //            //This also has the moon and sun data: https://api.weather.com/v3/wx/forecast/daily/3day?language=en-US&apiKey=" + _WEATHER_API_KEY + "&geocode=40.83%2C-73.02&units=e&format=json
    //            var Url = "https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=";
    //            Url += WeatherParameters.Latitude.toString() + "%2C";
    //            Url += WeatherParameters.Longitude.toString();
    //            Url += "&days=1&date=" + Now.getFullYear().pad() + (Now.getMonth() + 1).pad(2) + Now.getDate().pad(2) + "&format=json";

    //            // Load the xml file using ajax 
    //            $.ajaxCORS({
    //                type: "GET",
    //                url: Url,
    //                dataType: "json",
    //                crossDomain: true,
    //                cache: false,
    //                success: function (json) {
    //                    WeatherParameters.MoonPhasesParser = new MoonPhasesParser3(json);
    //                    console.log(WeatherParameters.MoonPhasesParser);

    //                    WeatherParameters.SunRiseSetParserToday = new SunRiseSetParser3(json);
    //                    console.log(WeatherParameters.SunRiseSetParserToday);

    //                    var Now = new Date();
    //                    Now = Now.addDays(1);
    //                    //https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=40.81999969%2C-73&days=1&date=20181223&format=json
    //                    var Url = "https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=";
    //                    Url += WeatherParameters.Latitude.toString() + "%2C";
    //                    Url += WeatherParameters.Longitude.toString();
    //                    Url += "&days=1&date=" + Now.getFullYear().pad() + (Now.getMonth() + 1).pad(2) + Now.getDate().pad(2) + "&format=json";

    //                    $.ajaxCORS({
    //                        type: "GET",
    //                        url: Url,
    //                        dataType: "json",
    //                        crossDomain: true,
    //                        cache: false,
    //                        success: function (json) {
    //                            WeatherParameters.SunRiseSetParserTomorrow = new SunRiseSetParser3(json);
    //                            console.log(WeatherParameters.SunRiseSetParserTomorrow);

    //                            WeatherParameters.AlmanacInfo = new AlmanacInfo(WeatherParameters.MoonPhasesParser, WeatherParameters.SunRiseSetParserToday, WeatherParameters.SunRiseSetParserTomorrow);
    //                            console.log(WeatherParameters.AlmanacInfo);

    //                            GetOutlook(WeatherParameters);
    //                        },
    //                        error: function (xhr, error, errorThrown) {
    //                            console.error("Getting SunRiseSetParserTomorrow failed: " + errorThrown);
    //                        }
    //                    });
    //                },
    //                error: function (xhr, error, errorThrown) {
    //                    console.error("Getting SunRiseSetParserTomorrow failed: " + errorThrown);
    //                }
    //            });

    //        }

    //    },
    //    error: function (xhr, error, errorThrown) {
    //        console.error("GetMonthPrecipitation failed: " + errorThrown);
    //    }
    //});
};

var GetMonthPrecipitationProcessResponse = function (WeatherParameters, json, index)
{
    if (index > json.location.airportName.length - 1)
    {
        // TROY-FARM P23: same guard as the error path above.
        if (!WeatherParameters.AlmanacInfo)
        {
            WeatherParameters.Progress.Almanac = LoadStatuses.NoData;
        }
        GetCurrentWeather(WeatherParameters);
        ShowRegionalMap(_WeatherParameters);
        return;
    }

    var Now = new Date();
    var FirstOfMonth = new Date(Now.getFullYear(), Now.getMonth(), 1);
    var LastOfMonth = new Date(Now.getFullYear(), Now.getMonth() + 1, 1).addDays(-1);

    var AirportName = json.location.airportName[index];
    var AirportCode = json.location.iataCode[index];
    WeatherParameters.AirportCode = AirportCode;

    if (AirportCode === null)
    {
        GetMonthPrecipitationProcessResponse(WeatherParameters, json, index + 1);
        return;
    }

    //https://forecast.weather.gov/product.php?site=NWS&issuedby=ISP&product=CLI&format=txt&version=1&glossary=1&highlight=off
    var Url = "https://forecast.weather.gov/product.php?site=NWS&issuedby=";
    Url += AirportCode;
    Url += "&product=CLI&format=txt&version=1&glossary=1&highlight=off";
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "text",
        crossDomain: true,
        cache: false,
        success: function (text)
        {
            WeatherParameters.WeatherMonthlyTotalsParser = new WeatherMonthlyTotalsParser(text);
            console.log(WeatherParameters.WeatherMonthlyTotalsParser);

            // TROY-FARM P23: the staged monthly-precip.json value is the
            // FARM's own month-to-date total (summed from his station);
            // the CLI total here is the nearest airport's. Keep the farm
            // value when one was staged.
            if (!WeatherParameters._P23MonthlyPrecipStaged)
            {
                WeatherParameters.WeatherMonthlyTotals = new WeatherMonthlyTotals(WeatherParameters.WeatherMonthlyTotalsParser);
            }
            console.log(WeatherParameters.WeatherMonthlyTotals);

            // Check to see if we need to also parse the Almanac information
            if (WeatherParameters.Progress.Almanac != LoadStatuses.Loaded)
            {
                if (WeatherParameters.WeatherMonthlyTotalsParser.Precipitation === "")
                {
                    GetMonthPrecipitationProcessResponse(WeatherParameters, json, index + 1);
                    return;
                }

                //https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=40.81999969%2C-73&days=1&date=20181223&format=json
                //This also has the moon and sun data: https://api.weather.com/v3/wx/forecast/daily/3day?language=en-US&apiKey=" + _WEATHER_API_KEY + "&geocode=40.83%2C-73.02&units=e&format=json
                var Url = "https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=";
                Url += WeatherParameters.Latitude.toString() + "%2C";
                Url += WeatherParameters.Longitude.toString();
                Url += "&days=1&date=" + Now.getFullYear().pad() + (Now.getMonth() + 1).pad(2) + Now.getDate().pad(2) + "&format=json";

                // Load the xml file using ajax 
                $.ajaxCORS({
                    type: "GET",
                    url: Url,
                    dataType: "json",
                    crossDomain: true,
                    cache: false,
                    success: function (json)
                    {
                        WeatherParameters.MoonPhasesParser = new MoonPhasesParser3(json);
                        console.log(WeatherParameters.MoonPhasesParser);

                        WeatherParameters.SunRiseSetParserToday = new SunRiseSetParser3(json);
                        console.log(WeatherParameters.SunRiseSetParserToday);

                        var Now = new Date();
                        Now = Now.addDays(1);
                        //https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=40.81999969%2C-73&days=1&date=20181223&format=json
                        var Url = "https://api.weather.com/v2/astro?apiKey=" + _WEATHER_API_KEY + "&geocode=";
                        Url += WeatherParameters.Latitude.toString() + "%2C";
                        Url += WeatherParameters.Longitude.toString();
                        Url += "&days=1&date=" + Now.getFullYear().pad() + (Now.getMonth() + 1).pad(2) + Now.getDate().pad(2) + "&format=json";

                        $.ajaxCORS({
                            type: "GET",
                            url: Url,
                            dataType: "json",
                            crossDomain: true,
                            cache: false,
                            success: function (json)
                            {
                                WeatherParameters.SunRiseSetParserTomorrow = new SunRiseSetParser3(json);
                                console.log(WeatherParameters.SunRiseSetParserTomorrow);

                                WeatherParameters.AlmanacInfo = new AlmanacInfo(WeatherParameters.MoonPhasesParser, WeatherParameters.SunRiseSetParserToday, WeatherParameters.SunRiseSetParserTomorrow);
                                console.log(WeatherParameters.AlmanacInfo);

                                GetOutlook(WeatherParameters);
                            },
                            error: function (xhr, error, errorThrown)
                            {
                                console.error("Getting SunRiseSetParserTomorrow failed: " + errorThrown);
                            }
                        });
                    },
                    error: function (xhr, error, errorThrown)
                    {
                        console.error("Getting SunRiseSetParserTomorrow failed: " + errorThrown);
                    }
                });
            }
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetMonthPrecipitation failed: " + errorThrown);
        }
    });
};

var GetTideInfo = function (WeatherParameters)
{
    var Url = "https://tidesandcurrents.noaa.gov/tide_predictions.html?type=Tide+Predictions&searchfor="; //[Latitude]%2C[Longitude]";
    Url += WeatherParameters.Latitude + "%2C";
    Url += WeatherParameters.Longitude;
    //Url = "cors/?u=" + encodeURIComponent(Url);

    var MaxStationCount = 2;
    var StationCount = 0;
    var TideInfoCount = 0;

    WeatherParameters.WeatherTides = null;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "html",
        crossDomain: true,
        cache: false,
        success: function (html)
        {
            var $html = $(html);
            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

            var StationIds = $html.find("a[href*='Stationid=']");

            if (StationIds.length == 0)
            {
                // No tide stations available for this location.

                PopulateAlmanacInfo(_WeatherParameters);
                GetCurrentWeather(WeatherParameters);
                ShowRegionalMap(_WeatherParameters);
                //GetMarineForecast(_WeatherParameters);
                
                return;
            }

            StationIds.each(function ()
            {
                var Link = $(this);
                var StationName = Link.text();
                var Href = Link.attr("href");
                var StationId = Href.substr(Href.indexOf("Stationid=") + 10);

                //var Url = "https://tidesandcurrents.noaa.gov/stationhome.html?id="
                var Url = "https://tidesandcurrents.noaa.gov/noaatidepredictions/NOAATidesFacade.jsp?Stationid="
                Url += StationId;
                //Url = "cors/?u=" + encodeURIComponent(Url);

                if (WeatherParameters.WeatherTides == null)
                {
                    WeatherParameters.WeatherTides = [];
                }

                var WeatherTide = {
                    StationId: StationId,
                };
                WeatherTide.StationName = StationName;
                WeatherParameters.WeatherTides.push(WeatherTide);

                // Load the xml file using ajax 
                $.ajaxCORS({
                    type: "GET",
                    url: Url,
                    dataType: "html",
                    crossDomain: true,
                    cache: false,
                    success: function (html)
                    {
                        var $html = $(html);
                        $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

                        var TideTypes = [];
                        var TideTimes = [];
                        var TideDays = [];

                        $html.find(".hilow").find("tr").each(function (Index)
                        {
                            if (Index > 3)
                            {
                                return false;
                            }

                            var TideRow = $(this);
                            var TideHeight = $(TideRow.find("td")[3]).text().trim();

                            if (TideHeight.indexOf("H") != -1)
                            {
                                TideTypes.push("high");
                            }
                            else
                            {
                                TideTypes.push("low");
                            }

                            TideTimes.push($(TideRow.find("td")[2]).text().trim());
                            TideDays.push($(TideRow.find("td")[1]).text());
                        });

                        $(TideTimes).each(function(Index)
                        {
                            var TideTime = this.toString();
                            TideTime = TideTime.replaceAll(" AM", "am");
                            TideTime = TideTime.replaceAll(" PM", "pm");

                            if (TideTime.startsWith("0") == true)
                            {
                                TideTime = TideTime.substr(1);
                            }

                            TideTimes[Index] = TideTime;
                        });

                        WeatherTide.TideTypes = TideTypes;
                        WeatherTide.TideTimes = TideTimes;
                        WeatherTide.TideDays = TideDays;

                        TideInfoCount++;
                        if (TideInfoCount >= MaxStationCount)
                        {
                            PopulateTideInfo(WeatherParameters);

                            PopulateAlmanacInfo(_WeatherParameters);
                            GetCurrentWeather(WeatherParameters);
                            ShowRegionalMap(_WeatherParameters);
                            //GetMarineForecast(_WeatherParameters);
                        }
                    },
                    error: function (xhr, error, errorThrown)
                    {
                        console.error("GetTideInfo failed: " + errorThrown);
                    }
                });

                StationCount++;
                if (StationCount >= MaxStationCount)
                {
                    return false;
                }
            });

            //WeatherParameters.WeatherTideParser = new WeatherTideParser($html);
            //console.log(WeatherParameters.WeatherTideParser);

            //PopulateTideInfo(WeatherParameters);

        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetTideInfo failed: " + errorThrown);
        }
    });
};

var GetTideInfo2 = function (WeatherParameters) {
    // TROY-FARM: fixed tide stations — Calabash River (Dunn Sound, Little
    // River Inlet, station 8660148, the tide station at the Calabash River
    // mouth) and Sunset Beach Bridge (8659899). The stock search returned
    // Little River stations. Predictions come from the CO-OPS prod
    // datagetter (CORS-enabled), today + tomorrow, first 4 hi/lo events.
    var _TideStations = [
        { stationId: "8660148", name: "Calabash River" },
        { stationId: "8659899", name: "Sunset Beach" },
    ];

    var MaxStationCount = 2;
    var StationCount = 0;
    var TideInfoCount = 0;
    // TROY-FARM P22 (2026-11-14): called directly from the P12 farm branch
    // now (it used to be reachable only via the weather.com astro chain),
    // so run at most once per boot.
    if (WeatherParameters._TideInfo2Started) { return; }
    WeatherParameters._TideInfo2Started = true;

    var _TideChainAdvanced = false;

    WeatherParameters.WeatherTides = null;

    var TideStationDone = function ()
    {
        TideInfoCount++;
        if (TideInfoCount >= MaxStationCount && _TideChainAdvanced == false)
        {
            _TideChainAdvanced = true;
            PopulateTideInfo(WeatherParameters);
            PopulateAlmanacInfo(_WeatherParameters);
            GetCurrentWeather(WeatherParameters);
            ShowRegionalMap(_WeatherParameters);
        }
    };

    var Today = new Date();
    var Tomorrow = Today.addDays(1);

    $(_TideStations).each(function () {
        var StationName = this.name;
        var StationId = this.stationId;

                //https://tidesandcurrents.noaa.gov/api/datagetter?product=predictions&application=NOS.COOPS.TAC.WL&begin_date=20181228&end_date=20181229&datum=MLLW&station=9410840&time_zone=lst_ldt&units=english&interval=hilo&format=json
                var Url = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&application=NOS.COOPS.TAC.WL";
                Url += "&begin_date=" + Today.getFullYear().pad() + (Today.getMonth() + 1).pad(2) + Today.getDate().pad(2);
                Url += "&end_date=" + Tomorrow.getFullYear().pad() + (Tomorrow.getMonth() + 1).pad(2) + Tomorrow.getDate().pad(2);
                Url += "&datum=MLLW&station=" + StationId;
                Url += "&time_zone=lst_ldt&units=english&interval=hilo&format=json";

                if (WeatherParameters.WeatherTides == null) {
                    WeatherParameters.WeatherTides = [];
                }

                var WeatherTide = {
                    StationId: StationId,
                };
                WeatherTide.StationName = StationName;
                WeatherParameters.WeatherTides.push(WeatherTide);

                // Load the xml file using ajax 
                $.ajaxCORS({
                    type: "GET",
                    url: Url,
                    dataType: "json",
                    crossDomain: true,
                    cache: false,
                    success: function (json) {

                        if (json.error)
                        {
                            console.error(json.error);
                        }

                        var TideTypes = [];
                        var TideTimes = [];
                        var TideDays = [];

                        var Predictions = json.predictions;

                        var Index = 0;

                        $(Predictions).each(function () {
                            if (Index > 3) {
                                return false;
                            }

                            var Now = new Date();
                            var date = new Date(this.t);

                            // Skip elements that are less than the current time.
                            if (date.getTime() < Now.getTime())
                            {
                                return true;
                            }

                            var TideHeight = this.v;

                            switch (this.type)
                            {
                                case "H":
                                    TideTypes.push("high");
                                    break;
                                default:
                                    TideTypes.push("low");
                                    break;
                            }

                            TideTimes.push(date.toTimeAMPM());
                            TideDays.push(date.getDayShortName());

                            Index++;
                        });

                        $(TideTimes).each(function (Index) {
                            var TideTime = this.toString();
                            TideTime = TideTime.replaceAll(" AM", "am");
                            TideTime = TideTime.replaceAll(" PM", "pm");

                            if (TideTime.startsWith("0") == true) {
                                TideTime = TideTime.substr(1);
                            }

                            TideTimes[Index] = TideTime;
                        });

                        WeatherTide.TideTypes = TideTypes;
                        WeatherTide.TideTimes = TideTimes;
                        WeatherTide.TideDays = TideDays;

                        TideStationDone();
                    },
                    error: function (xhr, error, errorThrown) {
                        console.error("GetTideInfo failed: " + errorThrown);
                        TideStationDone();
                    }
                });

                StationCount++;
                if (StationCount >= MaxStationCount) {
                    return false;
                }
            });

};

var PopulateTideInfo = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.Almanac != LoadStatuses.Loaded))
    {
        return;
    }

    var AlmanacInfo = WeatherParameters.AlmanacInfo;
    var WeatherTides = WeatherParameters.WeatherTides;

    // Draw canvas
    var canvas = canvasAlmanacTides[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    BackGroundImage.onload = function ()
    {
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        DrawTitleText(context, "Almanac", "Tides");

        var Sunrise = "";
        // TROY-FARM P22 (2026-11-14): AlmanacInfo is null when the astro
        // fetch fails; treat that like the stock NaN-times case ("None").
        if (!AlmanacInfo || isNaN(AlmanacInfo.TodaySunRise) == true)
        {
            Sunrise = "None";
        }
        else
        {
            Sunrise = AlmanacInfo.TodaySunRise.getFormattedTime();
            Sunrise = Sunrise.replaceAll(" am", "am");
            Sunrise = Sunrise.replaceAll(" pm", "pm");
        }
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 115, 375, "Sunrise " + Sunrise, 2);

        var Sunset = "";
        // TROY-FARM P22 (2026-11-14): same null guard as sunrise above.
        if (!AlmanacInfo || isNaN(AlmanacInfo.TodaySunSet) == true)
        {
            Sunset = "None";
        }
        else
        {
            Sunset = AlmanacInfo.TodaySunSet.getFormattedTime();
            Sunset = Sunset.replaceAll(" am", "am");
            Sunset = Sunset.replaceAll(" pm", "pm");
        }
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 360, 375, "Set " + Sunset, 2);

        var y = 140;
        var x = 0;
        $(WeatherTides).each(function ()
        {
            var WeatherTide = this;

            DrawText(context, "Star4000", "24pt", "#FFFFFF", 315, y, (WeatherTide.StationName + " Tides").substr(0, 32), 2, "center");
            y += 40;

            DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, y, "Lows:", 2);
            x = 360;
            $(WeatherTide.TideTypes).each(function (Index)
            {
                var TideType = this.toString();

                if (TideType != "low")
                {
                    return true;
                }

                var TideTime = WeatherTide.TideTimes[Index];
                var TideDay = WeatherTide.TideDays[Index];

                if (_Units == Units.Metric)
                {
                    TideTime = ConvertTimeTo24Hour(TideTime);
                }

                DrawText(context, "Star4000", "24pt", "#FFFFFF", x, y, TideTime + " " + TideDay, 2, "right");
                x += 200;
            });
            y += 40;

            DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, y, "Highs:", 2);
            x = 360;
            $(WeatherTide.TideTypes).each(function (Index)
            {
                var TideType = this.toString();

                if (TideType != "high")
                {
                    return true;
                }

                var TideTime = WeatherTide.TideTimes[Index];
                var TideDay = WeatherTide.TideDays[Index];

                if (_Units == Units.Metric)
                {
                    TideTime = ConvertTimeTo24Hour(TideTime);
                }

                DrawText(context, "Star4000", "24pt", "#FFFFFF", x, y, TideTime + " " + TideDay, 2, "right");
                x += 200;
            });
            y += 40;

        });

        //WeatherParameters.Progress.Almanac = LoadStatuses.Loaded;
        
        UpdateWeatherCanvas(WeatherParameters, canvasAlmanacTides);
    };
    //BackGroundImage.src = "images/BackGround1_1.png";
    //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";
    BackGroundImage.src = "images/BackGround1_1.png";
};

var GetOutlook = function (WeatherParameters)
{
    WeatherParameters.Outlook = null;

    // No current support for HI and AK.
    if (WeatherParameters.State == "HI" || WeatherParameters.State == "AK")
    {
        GetTideInfo2(WeatherParameters);
        return;
    }

    var ImagesLoadedCounter = 0;
    var ImagesLoadedMax = 2;

    var ImageOnError = function ()
    {
        GetTideInfo2(WeatherParameters);
    };

    var ImageOnLoad = function ()
    {
        ImagesLoadedCounter++;
        if (ImagesLoadedCounter < ImagesLoadedMax)
        {
            return;
        }

        var Outlook = {};

        var now = new Date();
        var CurrentMonth = new Date(now.getYear(), now.getMonth(), 1);
        if (now.getDate() <= 14)
        {
            CurrentMonth = CurrentMonth.addMonths(-1);
        }
        Outlook.From = CurrentMonth.getMonthShortName();
        CurrentMonth = CurrentMonth.addMonths(1);
        Outlook.To = CurrentMonth.getMonthShortName();

        var cnvOutlookTempId = "cnvOutlookTemp";
        var contextTemp;

        if (_DontLoadGifs == false)
        {
            // Clear the current image.
            divOutlookTemp.empty();

            divOutlookTemp.html("<canvas id='" + cnvOutlookTempId + "' />");
            cnvOutlookTemp = $("#" + cnvOutlookTempId);
            cnvOutlookTemp.attr("width", "719"); // For Chrome.
            cnvOutlookTemp.attr("height", "707"); // For Chrome.
        }
        cnvOutlookTemp = $("#" + cnvOutlookTempId);
        contextTemp = cnvOutlookTemp[0].getContext("2d", { willReadFrequently: true });
        contextTemp.drawImage(TempImage, 0, 0);

        var TempColor = GetOutlookColor(WeatherParameters, contextTemp);
        var Temperature = GetOutlookTemperatureIndicator(TempColor);
        Outlook.Temperature = Temperature;

        var cnvOutlookPrcpId = "cnvOutlookPrcp";
        var contextPrcp;

        if (_DontLoadGifs == false)
        {
            // Clear the current image.
            divOutlookPrcp.empty();

            divOutlookPrcp.html("<canvas id='" + cnvOutlookPrcpId + "' />");
            cnvOutlookPrcp = $("#" + cnvOutlookPrcpId);
            cnvOutlookPrcp.attr("width", "719"); // For Chrome.
            cnvOutlookPrcp.attr("height", "707"); // For Chrome.
        }
        cnvOutlookPrcp = $("#" + cnvOutlookPrcpId);
        contextPrcp = cnvOutlookPrcp[0].getContext("2d", { willReadFrequently: true });
        contextPrcp.drawImage(PrcpImage, 0, 0);

        var PrcpColor = GetOutlookColor(WeatherParameters, contextPrcp);
        var Precipitation = GetOutlookPrecipitationIndicator(PrcpColor);
        Outlook.Precipitation = Precipitation;

        WeatherParameters.Outlook = Outlook;

        PopulateOutlook(WeatherParameters);

        GetTideInfo2(WeatherParameters);
    };

    var TempUrl = "https://www.cpc.ncep.noaa.gov/products/predictions/30day/off14_temp.gif";
    TempUrl = "cors/?u=" + encodeURIComponent(TempUrl);
    var TempImage = new Image();
    TempImage.onload = ImageOnLoad;
    TempImage.onerror = ImageOnError;
    TempImage.src = TempUrl;

    var PrcpUrl = "https://www.cpc.ncep.noaa.gov/products/predictions/30day/off14_prcp.gif";
    PrcpUrl = "cors/?u=" + encodeURIComponent(PrcpUrl);
    var PrcpImage = new Image();
    PrcpImage.onload = ImageOnLoad;
    TempImage.onerror = ImageOnError;
    PrcpImage.src = PrcpUrl;

};

var GetOutlookColor = function (WeatherParameters, context)
{
    var X = 0;
    var Y = 0;
    var PixelColor = "";
    var Latitude = WeatherParameters.Latitude;
    var Longitude = WeatherParameters.Longitude;

    // The height is in the range of latitude 75'N (top) - 15'N (bottom)
    Y = ((75 - Latitude) / 53) * 707;

    if (Latitude < 48.83)
    {
        Y -= Math.abs(48.83 - Latitude) * 2.9;
    }
    if (Longitude < -100.46)
    {
        Y -= Math.abs(-100.46 - Longitude) * 1.7;
    }
    else
    {
        Y -= Math.abs(-100.46 - Longitude) * 1.7;
    }

    // The width is in the range of the longitude ???
    X = ((-155 - Longitude) / -110) * 719; // -155 - -40

    if (Longitude < -100.46)
    {
        X -= Math.abs(-100.46 - Longitude) * 1;

        if (Latitude > 40)
        {
            X += Math.abs(40 - Latitude) * 4;
        }
        else
        {
            X -= Math.abs(40 - Latitude) * 4;
        }
    }
    else
    {
        X += Math.abs(-100.46 - Longitude) * 2;

        if (Latitude < 36 && Longitude > -90)
        {
            X += Math.abs(36 - Latitude) * 8;
        }
        else
        {
            X -= Math.abs(36 - Latitude) * 6;
        }
    }

    // The further left and right from lat 45 and lon -97 the y increases
    X = Math.round(X);
    Y = Math.round(Y);

    // Determine if there is any "non-white" colors around the area.
    // Search a 16x16 region.
    var FoundColor = false;
    for (var ColorX = X - 8; ColorX <= X + 8; ColorX++)
    {
        for (var ColorY = Y - 8; ColorY <= Y + 8; ColorY++)
        {
            PixelColor = GetPixelColor(context, ColorX, ColorY);

            if (PixelColor != "#FFFFFF" && PixelColor != "#000000")
            {
                FoundColor = true;
            }

            if (FoundColor == true)
            {
                break;
            }
        }

        if (FoundColor == true)
        {
            break;
        }
    }

    return PixelColor;
};

var GetOutlookTemperatureIndicator = function (PixelColor)
{
    var RGB = HexToRgb(PixelColor);

    if (RGB.b > RGB.r)
    {
        return "B";
    }
    else if (RGB.r > RGB.b)
    {
        return "A";
    }
    else
    {
        return "N";
    }
};

var GetOutlookPrecipitationIndicator = function (PixelColor)
{
    var RGB = HexToRgb(PixelColor);

    if (RGB.g > RGB.r)
    {
        return "A";
    }
    else if (RGB.r > RGB.g)
    {
        return "B";
    }
    else
    {
        return "N";
    }

    //switch (PixelColor)
    //{
    //    case "B3D9AB":
    //    case "94CD7E":
    //    case "48AE38":
    //    case "397C5E":
    //    case "008E40":
    //    case "28553D":
    //    case "285517":
    //        return "A";

    //    case "F0D493":
    //    case "D8A74E":
    //    case "BB6D33":
    //    case "9B5031":
    //    case "934639":
    //    case "804000":
    //    case "4F2F2F":
    //        return "B";

    //    default:
    //        return "N";
    //}
};

var GetPixelColor = function (context, x, y)
{
    var PixelData = context.getImageData(x, y, 1, 1).data;
    var R = PixelData[0];
    var G = PixelData[1];
    var B = PixelData[2];
    var A = PixelData[3];
    return "#" + ("000000" + RgbToHex(R, G, B)).slice(-6);
};

var RgbToHex = function (r, g, b)
{
    if (r > 255 || g > 255 || b > 255)
        throw "Invalid color component";
    return ((r << 16) | (g << 8) | b).toString(16).toUpperCase();
};
var HexToRgb = function (h)
{
    var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(h);
    return result ? {
        r: parseInt(result[1], 16),
        g: parseInt(result[2], 16),
        b: parseInt(result[3], 16)
    } : null;
};

var PopulateOutlook = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.Almanac != LoadStatuses.Loaded))
    {
        return;
    }

    var Outlook = WeatherParameters.Outlook;

    // Draw canvas
    var canvas = canvasOutlook[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    BackGroundImage.onload = function ()
    {
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        DrawTitleText(context, "Almanac", "Outlook");

        DrawText(context, "Star4000", "24pt", "#FFFFFF", 320, 180, "30 Day Outlook", 2, "center");

        var DateRange = "MID-" + Outlook.From.toUpperCase() + " TO MID-" + Outlook.To.toUpperCase();
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 320, 220, DateRange, 2, "center");

        var Temperature = GetOutlookDescription(Outlook.Temperature);
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, 300, "Temperatures:  " + Temperature, 2);

        var Precipitation = GetOutlookDescription(Outlook.Precipitation);
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, 380, "Precipitation: " + Precipitation, 2);

        UpdateWeatherCanvas(WeatherParameters, canvasOutlook);
    };
    //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";
    BackGroundImage.src = "images/BackGround1_1.png";
};

var GetOutlookDescription = function (OutlookIndicator)
{
    switch (OutlookIndicator)
    {
        case "N":
            return "Normal";
        case "A":
            return "Above Normal";
        case "B":
            return "Below Normal";
    }
};

var GetMarineForecast = function (WeatherParameters)
{

    // mjb 08/28/19 Begin
    //// mjb 08/02/19 Begin
    ////// mjb 05/19/19 Begin
    //////var Url = "https://www.wunderground.com/cgi-bin/findweather/getForecast?query="; //Montauk%2C+NY
    //////Url += encodeURIComponent(WeatherParameters.City) + "%2C";
    //////Url += WeatherParameters.State;
    //////Url += "&hdf=1"; // mjb 08/15/18

    ////var Url = "https://www.wunderground.com/weather/us/"; //ny/shirley
    ////Url += WeatherParameters.State + "/";
    ////Url += encodeURIComponent(WeatherParameters.City);
    ////// mjb 05/19/19 End

    //var Url = "https://www.wunderground.com/cgi-bin/marineRedirect?zip=";
    //Url += WeatherParameters.ZipCode;
    //// mjb 08/02/19 End

        // TROY-FARM P23 (item 4): l-36.com is CORS-blocked (no ACAO header)
    // and has no fallback, so MarineForecast never populated and the
    // screen never appeared in 45 stepped screens. Skip it: the farm's
    // marine zone is AMZ254 ("Coastal waters from Little River Inlet to
    // Murrells Inlet SC out 20 NM") — the zone l-36.com itself returns
    // FIRST for the farm coordinates (verified 2026-11-14) — and
    // shmrn.php sends ACAO: *, so the direct fetch works on static
    // hosting. The stock shmrn.php parser below is unchanged (it still
    // reads the live page's font headers, which the current page keeps).
    var MarineZoneId = "AMZ254";
    WeatherParameters.MarineZoneId = MarineZoneId;
    WeatherParameters.MarineForecast = null;
    var Url = "https://forecast.weather.gov/shmrn.php?mz=" + MarineZoneId;

            // Load the xml file using ajax 
            $.ajaxCORS({
                type: "GET",
                url: Url,
                dataType: "html",
                crossDomain: true,
                cache: false,
                success: function (html)
                {
                    var $html = $(html);
                    $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

                    if ($html.text().indexOf("No Current Marine Product for Zone ") != -1)
                    {
                        //PopulateAlmanacInfo(_WeatherParameters);
                        //GetCurrentWeather(WeatherParameters);
                        //ShowRegionalMap(_WeatherParameters);

                        GetWeatherForecast(_WeatherParameters);

                        return;
                    }

                    var MarineForecast = {};

                    MarineForecast.Warning = "";
                    //var spanWarn = $html.find(".warn");
                    //if (spanWarn.length != 0)
                    //{
                    //    MarineForecast.Warning = spanWarn.text().trim();
                    //    MarineForecast.Warning = MarineForecast.Warning.replace(" For Hazardous Seas", "");
                    //}
                    var fontWarning = $html.find("font[size='+1'][color='#FF0000']");
                    if (fontWarning.length != 0)
                    {
                        MarineForecast.Warning = fontWarning.text().trim();
                        //MarineForecast.Warning = MarineForecast.Warning.replace(" For Hazardous Seas", "");

                        var Index = MarineForecast.Warning.indexOf(" FOR HAZARDOUS SEAS");
                        if (Index != -1)
                        {
                            MarineForecast.Warning = MarineForecast.Warning.substr(0, Index);
                        }

                        var Index = MarineForecast.Warning.indexOf(" IN EFFECT");
                        if (Index != -1)
                        {
                            MarineForecast.Warning = MarineForecast.Warning.substr(0, Index);
                        }

                        MarineForecast.Warning = MarineForecast.Warning.capitalize();
                    }

                    MarineForecast.SeasOrWaves = "SEAS";
                    
                    var fontForecast = $html.find("font[size='+1'][color='#800000']");
                    fontForecast.each(function (DayIndex)
                    {
                        var Day = $(this);
                        var ForecastText = $(Day.parent()[0].nextSibling).text().trim().toUpperCase();
                        ForecastText = ForecastText.replaceAll("\n", "").replaceAll(String.fromCharCode(160), " ");

                        var DayName = Day.text().trim().capitalize();
                        if (_DayLongNames.hasOwnProperty(DayName) == true)
                        {
                            DayName = _DayLongNames[DayName];
                        }
                        else if (DayName == "Overnight")
                        {
                            DayName = "Tonight";
                        }
                        DayName = DayName.replaceAll("Rest Of ", "");

                        var WindSpeedLow = 0;
                        var WindSpeedHigh = 0;
                        var WindSpeedLowC = 0;
                        var WindSpeedHighC = 0;
                        var WindDirection = "";
                        var TideLow = 0;
                        var TideHigh = 0;
                        var TideLowC = 0;
                        var TideHighC = 0;
                        var TideConditions = "";
                        var Index = 0;
                        var Index2 = 0;
                        var Offset = 0;

                        if (ForecastText.indexOf("N WINDS ") != -1 || ForecastText.indexOf("N WIND ") != -1 || ForecastText.indexOf("NORTH WINDS ") != -1 || ForecastText.indexOf("NORTH WIND ") != -1)
                        {
                            WindDirection = "N";
                        }
                        else if (ForecastText.indexOf("S WINDS ") != -1 || ForecastText.indexOf("S WIND ") != -1 || ForecastText.indexOf("SOUTH WINDS ") != -1 || ForecastText.indexOf("SOUTH WIND ") != -1)
                        {
                            WindDirection = "S";
                        }
                        else if (ForecastText.indexOf("E WINDS ") != -1 || ForecastText.indexOf("E WIND ") != -1 || ForecastText.indexOf("EAST WINDS ") != -1 || ForecastText.indexOf("EAST WIND ") != -1)
                        {
                            WindDirection = "E";
                        }
                        else if (ForecastText.indexOf("W WINDS ") != -1 || ForecastText.indexOf("W WIND ") != -1 || ForecastText.indexOf("WEST WINDS ") != -1 || ForecastText.indexOf("WEST WIND ") != -1)
                        {
                            WindDirection = "W";
                        }
                        if (ForecastText.indexOf("NE WINDS ") != -1 || ForecastText.indexOf("NE WIND ") != -1 || ForecastText.indexOf("NORTHEAST WINDS ") != -1 || ForecastText.indexOf("NORTHEAST WIND ") != -1)
                        {
                            WindDirection = "NE";
                        }
                        else if (ForecastText.indexOf("SE WINDS ") != -1 || ForecastText.indexOf("SE WIND ") != -1 || ForecastText.indexOf("SOUTHEAST WINDS ") != -1 || ForecastText.indexOf("SOUTHEAST WIND ") != -1)
                        {
                            WindDirection = "SE";
                        }
                        else if (ForecastText.indexOf("NW WINDS ") != -1 || ForecastText.indexOf("NW WIND ") != -1 || ForecastText.indexOf("NORTHWEST WINDS ") != -1 || ForecastText.indexOf("NORTHWEST WIND ") != -1)
                        {
                            WindDirection = "NW";
                        }
                        else if (ForecastText.indexOf("SW WINDS ") != -1 || ForecastText.indexOf("SW WIND ") != -1 || ForecastText.indexOf("SOUTHWEST WINDS ") != -1)
                        {
                            WindDirection = "SW";
                        }

                        Index = -1;
                        if (Index == -1) { Index = ForecastText.indexOf(" WINDS AROUND "); Offset = 14; }
                        if (Index == -1) { Index = ForecastText.indexOf(" WIND TO "); Offset = 9; }
                        if (Index != -1)
                        {
                            Index += Offset;
                            Index2 = ForecastText.indexOf(" KT", Index);
                            if (Index2 == -1) Index2 = ForecastText.indexOf(" KNOT", Index);
                            WindSpeedHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                        }
                        else
                        {
                            Index = -1;
                            if (Index == -1) { Index = ForecastText.indexOf(" WINDS "); Offset = 6; }
                            if (Index == -1) { Index = ForecastText.indexOf(" WIND "); Offset = 5;}
                            if (Index != -1)
                            {
                                Index += Offset;

                                Index2 = ForecastText.indexOf(" TO ", Index);
                                if (Index2 == -1)
                                {
                                    Index2 = ForecastText.indexOf(" KT", Index);
                                    if (Index2 == -1) Index2 = ForecastText.indexOf(" KNOT", Index);
                                    WindSpeedHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                                    WindSpeedLow = WindSpeedHigh;
                                }
                                else
                                {
                                    WindSpeedLow = parseInt(ForecastText.substr(Index, Index2 - Index));
                                    Index = Index2 + 4;
                                    Index2 = ForecastText.indexOf(" KT", Index);
                                    if (Index2 == -1) Index2 = ForecastText.indexOf(" KNOT", Index);
                                    WindSpeedHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                                    
                                    if (isNaN(WindSpeedLow) == true)
                                    {
                                        WindSpeedLow = WindSpeedHigh;
                                    }
                                    else if (isNaN(WindSpeedHigh) == true)
                                    {
                                        WindSpeedHigh = WindSpeedLow
                                    }
                                }
                            }
                        }

                        Index = -1;
                        if (Index == -1) { Index = ForecastText.indexOf("SEAS AROUND "); Offset = 12; }
                        if (Index == -1) { Index = ForecastText.indexOf("WAVES AROUND "); Offset = 13; MarineForecast.SeasOrWaves = "WAVES"; }
                        if (Index != -1)
                        {
                            Index += Offset;
                            Index2 = ForecastText.indexOf(" FT", Index);
                            TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                            TideLow = TideHigh;
                        }
                        else
                        {
                            Index = -1;
                            if (Index == -1) { Index = ForecastText.indexOf("SEAS 1 FT OR LESS"); }
                            if (Index == -1) { Index = ForecastText.indexOf("SEAS LESS THAN 1 FT"); }
                            if (Index == -1) { Index = ForecastText.indexOf("WAVES 1 FT OR LESS"); MarineForecast.SeasOrWaves = "WAVES"; }
                            if (Index == -1) { Index = ForecastText.indexOf("WAVES LESS THAN 1 FT"); MarineForecast.SeasOrWaves = "WAVES"; }
                            if (Index != -1)
                            {
                                TideHigh = 1;
                            }
                            else
                            {
                                Index = -1;
                                if (Index == -1) { Index = ForecastText.indexOf("SEAS "); Offset = 5; }
                                if (Index == -1) { Index = ForecastText.indexOf("WAVES "); Offset = 6; MarineForecast.SeasOrWaves = "WAVES"; }
                                if (Index != -1)
                                {
                                    Index += Offset;

                                    Index2 = ForecastText.indexOf(" FT OR LESS", Index);
                                    if (Index2 != -1)
                                    {
                                        TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                                        TideLow = 0;
                                    }
                                    else
                                    {
                                        Index2 = ForecastText.indexOf(" TO ", Index);
                                        if (Index2 == -1)
                                        {
                                            Index2 = ForecastText.indexOf(" FT", Index);
                                            TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                                            TideLow = TideHigh;
                                        }
                                        else
                                        {
                                            TideLow = parseInt(ForecastText.substr(Index, Index2 - Index));
                                            Index = Index2 + 4;
                                            Index2 = ForecastText.indexOf(" FT", Index);
                                            if (Index2 == -1) { Index2 = ForecastText.indexOf(" FEET", Index); }
                                            TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                                        }

                                        if (isNaN(TideLow) == true)
                                        {
                                            TideLow = TideHigh;
                                        }
                                        else if (isNaN(TideHigh) == true)
                                        {
                                            TideHigh = TideLow
                                        }
                                    }
                                }
                            }

                            //Index = ForecastText.indexOf("SEAS ");
                            //else
                            //{
                            //    Index = ForecastText.indexOf("SEAS 1 FT OR LESS");
                            //    if (Index != -1)
                            //    {
                            //        TideHigh = 1;
                            //    }
                            //    else
                            //    {
                            //        Index = ForecastText.indexOf("WAVES AROUND ");
                            //        if (Index != -1)
                            //        {
                            //            Index += 12;
                            //            Index2 = ForecastText.indexOf(" FT", Index);
                            //            TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                            //            MarineForecast.SeasOrWaves = "WAVES";
                            //        }
                            //        else
                            //        {
                            //            Index = ForecastText.indexOf("WAVES 1 FT OR LESS");
                            //            if (Index != -1)
                            //            {
                            //                TideHigh = 1;
                            //                MarineForecast.SeasOrWaves = "WAVES";
                            //            }
                            //            else
                            //            {
                            //                Index = ForecastText.indexOf("WAVES ");
                            //                if (Index != -1)
                            //                {
                            //                    Index += 4;
                            //                    Index2 = ForecastText.indexOf(" TO ", Index);
                            //                    TideLow = parseInt(ForecastText.substr(Index, Index2 - Index));
                            //                    Index = Index2 + 4;
                            //                    Index2 = ForecastText.indexOf(" FT", Index);
                            //                    TideHigh = parseInt(ForecastText.substr(Index, Index2 - Index));
                            //                    MarineForecast.SeasOrWaves = "WAVES";
                            //                }
                            //            }
                            //        }
                            //    }
                            //}
                        }

                        TideConditions = "LIGHT";
                        ////TideConditions = "";
                        //if (ForecastText.toLowerCase().indexOf(" light ") != -1)
                        //{
                        //    TideConditions = "LIGHT";
                        //}
                        //else if (ForecastText.toLowerCase().indexOf(" rough") != -1)
                        //{
                        //    TideConditions = "ROUGH";
                        //}
                        //else if (ForecastText.toLowerCase().indexOf(" chop") != -1)
                        //{
                        //    TideConditions = "CHOPPY";
                        //}
                        if (TideHigh > 7)
                        {
                            TideConditions = "ROUGH";
                        }
                        else if (TideHigh > 4)
                        {
                            TideConditions = "CHOPPY";
                        }

                        TideHighC = ConvertFeetToMeters(TideHigh);
                        TideLowC = ConvertFeetToMeters(TideLow);
                        WindSpeedHighC = WindSpeedHigh;
                        WindSpeedLowC = WindSpeedLow;

                        if (TideHighC == 0 && TideHigh > 0)
                        {
                            TideHighC = 1;
                        }

                        switch (DayIndex)
                        {
                            case 0:
                                // Today/Tonight
                                MarineForecast.TodayDayName = DayName;
                                MarineForecast.TodayWindSpeedHigh = WindSpeedHigh;
                                MarineForecast.TodayWindSpeedLow = WindSpeedLow;
                                MarineForecast.TodayWindDirection = WindDirection;
                                MarineForecast.TodayTideLow = TideLow;
                                MarineForecast.TodayTideHigh = TideHigh;
                                MarineForecast.TodayTideConditions = TideConditions;
                                MarineForecast.TodayTideHighC = TideHighC;
                                MarineForecast.TodayTideLowC = TideLowC;
                                MarineForecast.TodayWindSpeedHighC = WindSpeedHighC;
                                MarineForecast.TodayWindSpeedLowC = WindSpeedLowC;
                                return true;

                            case 1:
                                // Tomorrow
                                MarineForecast.TomorrowDayName = DayName;
                                MarineForecast.TomorrowWindSpeedHigh = WindSpeedHigh;
                                MarineForecast.TomorrowWindSpeedLow = WindSpeedLow;
                                MarineForecast.TomorrowWindDirection = WindDirection;
                                MarineForecast.TomorrowTideLow = TideLow;
                                MarineForecast.TomorrowTideHigh = TideHigh;
                                MarineForecast.TomorrowTideConditions = TideConditions;
                                MarineForecast.TomorrowTideHighC = TideHighC;
                                MarineForecast.TomorrowTideLowC = TideLowC;
                                MarineForecast.TomorrowWindSpeedHighC = WindSpeedHighC;
                                MarineForecast.TomorrowWindSpeedLowC = WindSpeedLowC;
                                return false;
                        }
                    });

                    if (MarineForecast.TodayWindSpeedHigh != undefined)
                    {
                        WeatherParameters.MarineForecast = MarineForecast;

                        PopulateMarineForecast(WeatherParameters);
                    }

                    //PopulateAlmanacInfo(_WeatherParameters);
                    //GetCurrentWeather(WeatherParameters);
                    //ShowRegionalMap(_WeatherParameters);

                    GetWeatherForecast(_WeatherParameters);

                },
                error: function (xhr, error, errorThrown)
                {
                    // TROY-FARM P23: one retry — a transient shmrn.php
                    // failure must not lose the whole Marine screen.
                    if (!WeatherParameters._P23MarineRetried)
                    {
                        WeatherParameters._P23MarineRetried = true;
                        window.setTimeout(function () { GetMarineForecast(WeatherParameters); }, 5000);
                        return;
                    }
                    console.error("GetMarineForecast failed: " + errorThrown);
                }
            });
};

var PopulateMarineForecast = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded))
    {
        return;
    }

    var MarineForecast = WeatherParameters.MarineForecast;

    // Draw canvas
    var canvas = canvasMarineForecast[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    BackGroundImage.onload = function ()
    {
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);

        DrawTitleText(context, "Marine Forecast");

        // Warning Message
        if (MarineForecast.Warning != "")
        {
            DrawBorder(context, "#000000", 4, 100, 135, 440, 40);
            color = "#ffff00";
            DrawText(context, "Star4000", "24pt", "#ffffff", 320, 165, MarineForecast.Warning, true, "center");
        }

        DrawText(context, "Star4000", "24pt", "#ffffff", 80, 250, "WINDS:", true);
        DrawText(context, "Star4000", "24pt", "#ffffff", 80, 360, MarineForecast.SeasOrWaves + ":", true);

        // Today's Forecast
        DrawText(context, "Star4000", "24pt", "#ffff00", 280, 210, MarineForecast.TodayDayName, true, "center");
        DrawText(context, "Star4000", "24pt", "#ffffff", 280, 250, MarineForecast.TodayWindDirection, true, "center");

        var TodayWindSpeedHigh = 0;
        var TodayWindSpeedLow = 0;
        switch (_Units)
        {
            case Units.English:
                TodayWindSpeedHigh = MarineForecast.TodayWindSpeedHigh;
                TodayWindSpeedLow = MarineForecast.TodayWindSpeedLow;
                break;
            case Units.Metric:
                TodayWindSpeedHigh = MarineForecast.TodayWindSpeedHighC;
                TodayWindSpeedLow = MarineForecast.TodayWindSpeedLowC;
                break;
        }

        var TodayWindSpeed = TodayWindSpeedHigh.toString() + "kts";
        //if (TodayWindSpeedLow > 0)
        if (TodayWindSpeedLow != TodayWindSpeedHigh)
        {
            TodayWindSpeed = TodayWindSpeedLow.toString() + " - " + TodayWindSpeed;
        }
        DrawText(context, "Star4000", "24pt", "#ffffff", 280, 285, TodayWindSpeed, true, "center");

        DrawBorder(context, "rgb(172, 165, 251)", "4", 205, 305, 150, 90);

        var TodayTideHigh = 0;
        var TodayTideLow = 0;
        var TideUnit = "";
        switch (_Units)
        {
            case Units.English:
                TodayTideHigh = MarineForecast.TodayTideHigh;
                TodayTideLow = MarineForecast.TodayTideLow;
                TideUnit = "'";
                break;
            case Units.Metric:
                TodayTideHigh = MarineForecast.TodayTideHighC;
                TodayTideLow = MarineForecast.TodayTideLowC;
                TideUnit = "m";
                break;
        }

        var TodayTide = "";
        if (TodayTideHigh > 0)
        {
            TodayTide = TodayTideHigh.toString() + TideUnit;
            //if (TodayTideLow > 0)
            if (TodayTideLow != TodayTideHigh)
            {
                TodayTide = TodayTideLow.toString() + TideUnit + " - " + TodayTide;
            }
        }
        DrawText(context, "Star4000", "24pt", "#ffffff", 280, 340, TodayTide, true, "center");

        DrawText(context, "Star4000", "24pt", "#ffffff", 280, 390, MarineForecast.TodayTideConditions, true, "center");

        //DrawWaves(context, 240, 340, "rgb(172, 165, 251)", "ROUGH");
        DrawWaves(context, 240, 340, "rgb(172, 165, 251)", MarineForecast.TodayTideConditions);

        // Tomorrow's Forecast
        DrawText(context, "Star4000", "24pt", "#ffff00", 490, 210, MarineForecast.TomorrowDayName, true, "center");
        DrawText(context, "Star4000", "24pt", "#ffffff", 490, 250, MarineForecast.TomorrowWindDirection, true, "center");

        var TomorrowWindSpeedHigh = 0;
        var TomorrowWindSpeedLow = 0;
        switch (_Units)
        {
            case Units.English:
                TomorrowWindSpeedHigh = MarineForecast.TomorrowWindSpeedHigh;
                TomorrowWindSpeedLow = MarineForecast.TomorrowWindSpeedLow;
                break;
            case Units.Metric:
                TomorrowWindSpeedHigh = MarineForecast.TomorrowWindSpeedHighC;
                TomorrowWindSpeedLow = MarineForecast.TomorrowWindSpeedLowC;
                break;
        }

        var TomorrowWindSpeed = TomorrowWindSpeedHigh.toString() + "kts";
        //if (TomorrowWindSpeedLow > 0)
        if (TomorrowWindSpeedLow != TomorrowWindSpeedHigh)
        {
            TomorrowWindSpeed = TomorrowWindSpeedLow.toString() + " - " + TomorrowWindSpeed;
        }
        DrawText(context, "Star4000", "24pt", "#ffffff", 490, 285, TomorrowWindSpeed, true, "center");

        DrawBorder(context, "rgb(172, 165, 251)", "4", 410, 305, 150, 90);

        var TomorrowTideHigh = 0;
        var TomorrowTideLow = 0;
        var TideUnit = "";
        switch (_Units)
        {
            case Units.English:
                TomorrowTideHigh = MarineForecast.TomorrowTideHigh;
                TomorrowTideLow = MarineForecast.TomorrowTideLow;
                TideUnit = "'";
                break;
            case Units.Metric:
                TomorrowTideHigh = MarineForecast.TomorrowTideHighC;
                TomorrowTideLow = MarineForecast.TomorrowTideLowC;
                TideUnit = "m";
                break;
        }

        var TomorrowTide = "";
        if (TomorrowTideHigh > 0)
        {
            TomorrowTide = TomorrowTideHigh.toString() + TideUnit;
            //if (TomorrowTideLow > 0)
            if (TomorrowTideLow != TomorrowTideHigh)
            {
                TomorrowTide = TomorrowTideLow.toString() + TideUnit + " - " + TomorrowTide;
            }
        }
        DrawText(context, "Star4000", "24pt", "#ffffff", 490, 340, TomorrowTide, true, "center");

        DrawText(context, "Star4000", "24pt", "#ffffff", 490, 390, MarineForecast.TomorrowTideConditions, true, "center");

        DrawWaves(context, 445, 340, "rgb(172, 165, 251)", MarineForecast.TomorrowTideConditions);

        //WeatherParameters.Progress.Almanac = LoadStatuses.Loaded;

        UpdateWeatherCanvas(WeatherParameters, canvasMarineForecast);
    };
    BackGroundImage.src = "images/BackGround8_1.png";
    //BackGroundImage.src = "images/BackGround8_" + _Themes.toString() + ".png";

};

var DrawWaves = function (context, x, y, color, conditions)
{
    //http://www.w3schools.com/tags/canvas_arc.asp

    switch (conditions)
    {
        case "LIGHT":
            y -= 10;
            context.beginPath();
            context.arc(x, y, 35, Math.PI * .3, Math.PI * .7);
            context.strokeStyle = color;
            context.lineWidth = 4;
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 35, Math.PI * .3, Math.PI * .7);
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 35, Math.PI * .3, Math.PI * .7);
            context.stroke();
            break;

        case "CHOPPY":
            context.beginPath();
            context.arc(x, y, 25, Math.PI * .2, Math.PI * .8);
            context.strokeStyle = color;
            context.lineWidth = 4;
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 25, Math.PI * .2, Math.PI * .8);
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 25, Math.PI * .2, Math.PI * .8);
            context.stroke();
            break;

        case "ROUGH":
            context.beginPath();
            context.arc(x, y, 20, Math.PI * .1, Math.PI * .9);
            context.strokeStyle = color;
            context.lineWidth = 4;
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 20, Math.PI * .1, Math.PI * .9);
            context.stroke();
            context.beginPath();
            x += 40;
            context.arc(x, y, 20, Math.PI * .1, Math.PI * .9);
            context.stroke();
            break;
    }

};

var GetAirQuality = function (WeatherParameters)
{
    //http://airquality.weather.gov/probe_aq_data.php?latitude=40.850043&longitude=-72.971293
    var Url = "http://airquality.weather.gov/probe_aq_data.php?latitude=";
    Url += encodeURIComponent(WeatherParameters.Latitude) + "&longitude=";
    Url += encodeURIComponent(WeatherParameters.Longitude);

    WeatherParameters.AirQuality = null;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "html",
        crossDomain: true,
        cache: false,
        success: function (html)
        {
            var $html = $(html);
            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

            var tdDate = $($html.find("td[bgcolor='#E1E2FE']")[0]);
            var tdPpb = $($html.find("td[bgcolor='CCCCCC']")[1]);
            var date = new Date();
            var ppb = tdPpb.text();
            var h3 = $html.find("h3");
            var CityAndState = h3.text().replaceAll("Air Quality Forecast Guidance for ", "");
            var CityAndStateArray = CityAndState.split(", ");
            var City = CityAndStateArray[0];
            var State = CityAndStateArray[1];
            var IndexValue = 0;

            var AirQuality = {};
            
            if (tdDate.text().indexOf("Tomorrow") != -1)
            {
                date = date.addDays(1);
            }

            IndexValue = AQIOzone8hr(ppb);

            AirQuality.City = City;
            AirQuality.State = State;
            AirQuality.Date = date;
            AirQuality.Ppb = parseInt(ppb);
            AirQuality.IndexValue = IndexValue;
            
            WeatherParameters.AirQuality = AirQuality;

            PopulateAirQuality(WeatherParameters);

            GetMarineForecast(WeatherParameters);
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetAirQuality failed: " + errorThrown);

            GetMarineForecast(WeatherParameters);
        }
    });
};

var AQIOzone8hr = function (Concentration)
{
    var Conc = parseFloat(Concentration);
    var c;
    var AQI;
    c = (Math.floor(Conc)) / 1000;

    if (c >= 0 && c < .055)
    {
        AQI = Linear(50, 0, 0.054, 0, c);
    }
    else if (c >= .055 && c < .071)
    {
        AQI = Linear(100, 51, .070, .055, c);
    }
    else if (c >= .071 && c < .086)
    {
        AQI = Linear(150, 101, .085, .071, c);
    }
    else if (c >= .086 && c < .106)
    {
        AQI = Linear(200, 151, .105, .086, c);
    }
    else if (c >= .106 && c < .201)
    {
        AQI = Linear(300, 201, .200, .106, c);
    }
    else if (c >= .201 && c < .605)
    {
        AQI = "O3message";
    }
    else
    {
        AQI = "Out of Range";
    }
    return AQI;
};

var Linear = function (AQIhigh, AQIlow, Conchigh, Conclow, Concentration)
{
    var linear;
    var Conc = parseFloat(Concentration);
    var a;
    a = ((Conc - Conclow) / (Conchigh - Conclow)) * (AQIhigh - AQIlow) + AQIlow;
    linear = Math.round(a);
    return linear;
};

var GetAirQuality2 = function (WeatherParameters)
{
    //https://airnow.gov/index.cfm?action=airnow.local_city&zipcode=11763


    if (!WeatherParameters.ZipCode)
    {
        GetMarineForecast(WeatherParameters);
        return;
    }

    var ZipCode = WeatherParameters.ZipCode;
    switch (WeatherParameters.City)
    {
        case "Salt Lake City":
            ZipCode = "84105";
            break;
    }

    var Url = "https://airnow.gov/index.cfm?action=airnow.local_city&zipcode=";
    Url += encodeURIComponent(ZipCode);

    WeatherParameters.AirQuality = null;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "html",
        crossDomain: true,
        cache: false,
        success: function (html)
        {
            var $html = $(html);
            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.

            var City = $html.find(".ActiveCity").text().trim();

            if (City.length == 0)
            {
                GetMarineForecast(WeatherParameters);
                return;
            }

            var date = new Date();
            var Offset = 0;
            if (date.getHours() >= 12)
            {
                Offset = 1;
                date = date.addDays(1);
            }

            //var IndexValue = $($($($html.find(".AQData")[2]).find("tr")[3]).find("td")[Offset]).text().trim();
            //var Description = $($($($html.find(".AQData")[2]).find("tr")[3]).find("td")[Offset + 1]).text().trim();
            //$(".AQILegendText")
            var Description = $($html.find(".AQILegendText")[Offset]).text().trim();
            var IndexValue = $($html.find(".AQILegendText")[Offset]).prev().text().trim();

            if (IndexValue == "")
            {
                IndexValue = GetAqiIndexValue(Description);
            }
            else
            {
                IndexValue = parseInt(IndexValue);
            }

            var AirQuality = {};

            AirQuality.City = City;
            AirQuality.Date = date;
            AirQuality.IndexValue = IndexValue;

            WeatherParameters.AirQuality = AirQuality;

            PopulateAirQuality(WeatherParameters);

            GetMarineForecast(WeatherParameters);
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetAirQuality failed: " + errorThrown);

            GetMarineForecast(WeatherParameters);
        }
    });
};

var GetAirQualityDateString = function (date)
{
    var Month = (date.getMonth() + 1).toString();
    var Day = date.getDate().toString();
    var Year = (date.getFullYear() % 100).toString();

    if (Month.length < 2) Month = "0" + Month;
    if (Day.length < 2) Day = "0" + Day;
    if (Year.length < 2) Year = "0" + Year;

    return Month + "/" + Day + "/" + Year;
};

var GetAirQualityISODateString = function (date)
{
    var Month = (date.getMonth() + 1).toString();
    var Day = date.getDate().toString();

    if (Month.length < 2) Month = "0" + Month;
    if (Day.length < 2) Day = "0" + Day;

    return date.getFullYear() + "-" + Month + "-" + Day;
};

var SetAirQuality = function (WeatherParameters, City, date, IndexValue)
{
    var AirQuality = {};

    AirQuality.City = City ? City.replace(/\s+Region\s*$/i, "") : City;
    AirQuality.Date = date;
    AirQuality.IndexValue = IndexValue;

    WeatherParameters.AirQuality = AirQuality;

    PopulateAirQuality(WeatherParameters);

    GetMarineForecast(WeatherParameters);
};

var GetAirQuality3 = function (WeatherParameters)
{
    // The airnowapi.org web service was retired on October 1, 2026.
    // This is the v2 service that airnow.gov itself uses.
    // https://airnowgovapi.com/v2/reportingarea/get?latitude=40.85&longitude=-72.97&maxDistance=50


    if (!WeatherParameters.ZipCode)
    {
        GetMarineForecast(WeatherParameters);
        return;
    }

    var date = new Date();
    if (date.getHours() >= 12)
    {
        date = date.addDays(1);
    }

    if (!WeatherParameters.Latitude || !WeatherParameters.Longitude)
    {
        GetAirQualityFromOpenMeteo(WeatherParameters, date);
        return;
    }

    var Url = "https://airnowgovapi.com/v2/reportingarea/get?maxDistance=50";
    Url += "&latitude=" + encodeURIComponent(WeatherParameters.Latitude);
    Url += "&longitude=" + encodeURIComponent(WeatherParameters.Longitude);

    WeatherParameters.AirQuality = null;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            var TargetDate = GetAirQualityDateString(date);
            var maxAQI = 0;
            var City = "";

            $(json).each(function ()
            {
                if (this.dataType != "F" || this.validDate != TargetDate)
                {
                    return true;
                }

                if (this.aqi > maxAQI)
                {
                    City = this.reportingArea;
                    maxAQI = this.aqi;
                }
            });

            if (maxAQI == 0)
            {
                GetAirQualityFromOpenMeteo(WeatherParameters, date);
                return;
            }

            SetAirQuality(WeatherParameters, City, date, maxAQI);
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetAirQuality failed: " + errorThrown);

            GetAirQualityFromOpenMeteo(WeatherParameters, date);
        }
    });
};

var GetAirQualityFromOpenMeteo = function (WeatherParameters, date)
{
    if (!WeatherParameters.Latitude || !WeatherParameters.Longitude)
    {
        GetMarineForecast(WeatherParameters);
        return;
    }

    var Url = "https://air-quality-api.open-meteo.com/v1/air-quality?hourly=us_aqi&forecast_days=3&timezone=auto";
    Url += "&latitude=" + encodeURIComponent(WeatherParameters.Latitude);
    Url += "&longitude=" + encodeURIComponent(WeatherParameters.Longitude);

    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            var TargetDate = GetAirQualityISODateString(date);
            var maxAQI = 0;

            if (json.hourly && json.hourly.time && json.hourly.us_aqi)
            {
                $(json.hourly.time).each(function (index)
                {
                    if (this.substring(0, 10) != TargetDate)
                    {
                        return true;
                    }

                    var AQI = json.hourly.us_aqi[index];

                    if (AQI != null && AQI > maxAQI)
                    {
                        maxAQI = AQI;
                    }
                });
            }

            if (maxAQI == 0)
            {
                GetMarineForecast(WeatherParameters);
                return;
            }

            SetAirQuality(WeatherParameters, WeatherParameters.City, date, Math.round(maxAQI));
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetAirQualityFromOpenMeteo failed: " + errorThrown);

            GetMarineForecast(WeatherParameters);
        }
    });
};


var PopulateAirQuality = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded))
    {
        return;
    }

    var AirQuality = WeatherParameters.AirQuality;

    // Draw canvas
    var canvas = canvasAirQuality[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    BackGroundImage.onload = function ()
    {
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 640, 399, _SideColor1, _SideColor2);

        // Title
        var DayName = AirQuality.Date.getDayName();
        DrawTitleText(context, "Air Quality", "For " + DayName);

        // Hazardous
        DrawBox(context, "#FF0000", 320, 90, 320, 309);
        DrawTriangle(context, "#FF0000", 300, 90, 320, 90, 320, 110);
        DrawText(context, "Star4000 Small", "20pt", "#FFFFFF", 320, 105, "HAZARDOUS", 1);

        // Very Unhealthy
        DrawBox(context, "#FF8000", 320, 110, 230, 289);
        DrawTriangle(context, "#FF8000", 300, 110, 320, 110, 320, 130);
        DrawTriangle(context, "#FF0000", 530, 110, 550, 110, 550, 130);
        DrawText(context, "Star4000 Small", "20pt", "#FFFFFF", 320, 125, "VERY UNHEALTHY", 1);

        // Unhealthy
        DrawBox(context, "#FFB000", 320, 130, 160, 269);
        DrawTriangle(context, "#FFB000", 300, 130, 320, 130, 320, 150);
        DrawTriangle(context, "#FF8000", 460, 130, 480, 130, 480, 150);
        DrawText(context, "Star4000 Small", "20pt", "#FFFFFF", 320, 145, "UNHEALTHY", 1);

        // Good
        DrawBox(context, "#FFFF00", 320, 150, 70, 249);
        DrawTriangle(context, "#FFFF00", 300, 150, 320, 150, 320, 170);
        DrawTriangle(context, "#FFB000", 370, 150, 390, 150, 390, 170);
        DrawText(context, "Star4000 Small", "20pt", "#FFFFFF", 320, 165, "GOOD", 1);

        // City Name
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 240, 280, AirQuality.City, 2, "right");

        // Air Quality Value
        DrawText(context, "Star4000", "24pt", "#FFFFFF", 310, 280, AirQuality.IndexValue.toString(), 2, "right");

        // Draw Bar
        var BarWidth = GetAqiWidth(AirQuality.IndexValue);
        DrawHorizontalGradient(context, 315, 245, 315 + BarWidth, 295, "#404040", "#B0B0B0");
        DrawBox(context, "#000000", 315 + BarWidth - 2, 245, 2, 50);
        DrawBox(context, "#FFFFFF", 315, 245, BarWidth, 2);
        DrawBox(context, "#FFFFFF", 315, 245, 2, 50);
        DrawBox(context, "#000000", 315, 293, BarWidth, 2);

        UpdateWeatherCanvas(WeatherParameters, canvasAirQuality);
    };
    BackGroundImage.src = "images/BackGround9_1.png";
    //BackGroundImage.src = "images/BackGround9_" + _Themes.toString() + ".png";

};

var GetAqiWidth = function (IndexValue)
{
    var BarWidth = 0;

    if (IndexValue <= 100)
    {
        BarWidth = (IndexValue * 70) / 100;
    }
    else if (IndexValue <= 200)
    {
        //BarWidth = 70 + ((IndexValue - 100) * 160) / 200;
        BarWidth = 70 + ((IndexValue - 100) * 90) / 100;
    }
    else if (IndexValue <= 300)
    {
        //BarWidth = 160 + ((IndexValue - 200) * 230) / 300;
        BarWidth = 160 + ((IndexValue - 200) * 70) / 100;
    }
    else if (IndexValue <= 500)
    {
        //BarWidth = 230 + ((IndexValue - 300) * 320) / 500;
        BarWidth = 230 + ((IndexValue - 300) * 90) / 200;
    }
    BarWidth = Math.round(BarWidth);

    return BarWidth;
};

var GetAqiDescription = function (IndexValue)
{
    var Description = "unknown";

    if (IndexValue <= 100)
    {
        Description = "good";
    }
    else if (IndexValue <= 200)
    {
        Description = "unhealthy";
    }
    else if (IndexValue <= 300)
    {
        Description = "very unhealthy";
    }
    else if (IndexValue <= 500)
    {
        Description = "hazardous";
    }

    return Description;
};

var GetAqiIndexValue = function (Description)
{
    var IndexValue = 0;

    switch (Description.toLowerCase())
    {
        case "good":
            IndexValue = 0;
            break;
        case "moderate":
            IndexValue = 51;
            break;
        case "unhealthy for sensitive groups":
            IndexValue = 101;
            break;
        case "unhealthy":
            IndexValue = 151;
            break;
        case "very unhealthy":
            IndexValue = 201;
            break;
        case "hazardous":
            IndexValue = 301;
            break;
    }

    return IndexValue;
};

String.prototype.capitalize = function ()
{
    return this.toLowerCase().replace(/\b[a-z]/g, function (letter)
    {
        return letter.toUpperCase();
    });
};

var ConvertTimeTo24Hour = function (Time)
{
    var AMPM = Time.substr(Time.length - 2);
    var HH = Time.split(":")[0];
    var MM = Time.split(":")[1].substr(0, 2);
    var FormatedTime = "";

    switch (AMPM.toLowerCase())
    {
        case "am":
            if (HH == "12")
            {
                HH = "0";
            }
            break;

        case "pm":
            if (HH != "12")
            {
                HH = (parseInt(HH) + 12).toString();
            }
            break;
    }

    FormatedTime = HH + ":" + MM;

    return FormatedTime;
};

var GetTimeZone = function (WeatherParameters)
{
    var Now = new Date();

    jeoquery.getGeoNames(
        "timezone",
        { lat: WeatherParameters.Latitude.toString(), lng: WeatherParameters.Longitude.toString() },
        function (data)
        {
            WeatherParameters.TimeZoneOffsetDst = data.dstOffset;
            WeatherParameters.TimeZoneOffsetGmt = data.gmtOffset;

            GetMoonPhases(WeatherParameters);
        },
        function (errorThrown)
        {
            console.error("GetTimeZone failed: " + errorThrown);
            // TROY-FARM P23: same guard — a late astro failure must not
            // clobber a locally populated Almanac back to Failed.
            if (!WeatherParameters.AlmanacInfo)
            {
                WeatherParameters.Progress.Almanac = LoadStatuses.Failed;
            }
        });

};

var GetMoonPhases = function (WeatherParameters)
{
    var Done = function ()
    {
        //WeatherParameters.TravelCities = _TravelCities

        //GetRegionalStations(WeatherParameters);
        //GetTravelWeather(WeatherParameters); //_TravelCities);
        //GetCurrentWeather(WeatherParameters);
        //GetMonthPrecipitation(WeatherParameters);
        //ShowRegionalMap(WeatherParameters);
        //ShowRegionalMap(WeatherParameters, true);
        //ShowDopplerMap(WeatherParameters);
        //GetWeatherHazards3(WeatherParameters);
    };

    var Now = new Date();
    var tz = WeatherParameters.TimeZoneOffsetGmt;
    if (Now.dst() == true)
    {
        tz = WeatherParameters.TimeZoneOffsetDst;
    }

    var Url = "http://api.usno.navy.mil/moon/phase?nump=4&date=";
    Url += (Now.getMonth() + 1).pad(2) + "/";
    Url += Now.getDate().pad(2) + "/";
    Url += Now.getFullYear().pad();
    Url += "&tz=" + tz.toString();
    //Url = "cors/?u=" + encodeURIComponent(Url);

    // Load the xml file using ajax 
    $.ajax({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            console.log(json);

            WeatherParameters.MoonPhasesParser = new MoonPhasesParser(json);
            console.log(WeatherParameters.MoonPhasesParser);

            //WeatherParameters.WeatherMonthlyTotals = new WeatherMonthlyTotals(WeatherParameters.WeatherMonthlyTotalsParser);
            //console.log(WeatherParameters.WeatherMonthlyTotals);
            //PopulateCurrentConditions(WeatherParameters.WeatherMonthlyTotals);

            GetSunRiseSets(WeatherParameters);
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetMoonPhases failed: " + errorThrown);
            // TROY-FARM P23: same guard — a late astro failure must not
            // clobber a locally populated Almanac back to Failed.
            if (!WeatherParameters.AlmanacInfo)
            {
                WeatherParameters.Progress.Almanac = LoadStatuses.Failed;
            }

            //GetSunRiseSets(WeatherParameters);
            Done();
        }
    });
};

var GetSunRiseSets = function (WeatherParameters, Tomorrow)
{
    var Done = function ()
    {
        //WeatherParameters.TravelCities = _TravelCities

        //GetRegionalStations(WeatherParameters);
        //GetTravelWeather(WeatherParameters); //_TravelCities);
        //GetCurrentWeather(WeatherParameters);
        //GetMonthPrecipitation(WeatherParameters);
        //ShowRegionalMap(WeatherParameters);
        //ShowRegionalMap(WeatherParameters, true);
        //ShowDopplerMap(WeatherParameters);
        //GetWeatherHazards3(WeatherParameters);
    };

    var Now = new Date();
    var tz = WeatherParameters.TimeZoneOffsetGmt;

    if (Tomorrow)
    {
        Now = Now.addDays(1);
    }

    if (Now.dst() == true)
    {
        tz = WeatherParameters.TimeZoneOffsetDst;
    }

    var Url = "http://api.usno.navy.mil/rstt/oneday?coords=";
    Url += (WeatherParameters.Latitude < 0 ? (WeatherParameters.Latitude * -1).toString() + "S" : WeatherParameters.Latitude.toString() + "N") + ",";
    Url += (WeatherParameters.Longitude < 0 ? (WeatherParameters.Longitude * -1).toString() + "W" : WeatherParameters.Longitude.toString() + "E") + "&";
    Url += "date=";
    Url += (Now.getMonth() + 1).pad(2) + "/";
    Url += Now.getDate().pad(2) + "/";
    Url += Now.getFullYear().pad();
    Url += "&tz=" + tz.toString();
    //Url = "cors/?u=" + encodeURIComponent(Url);

    // Load the xml file using ajax 
    $.ajax({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            console.log(json);

            if (Tomorrow)
            {
                WeatherParameters.SunRiseSetParserTomorrow = new SunRiseSetParser(json);
                console.log(WeatherParameters.SunRiseSetParserTomorrow);

                WeatherParameters.AlmanacInfo = new AlmanacInfo(WeatherParameters.MoonPhasesParser, WeatherParameters.SunRiseSetParserToday, WeatherParameters.SunRiseSetParserTomorrow);
                console.log(WeatherParameters.AlmanacInfo);
                PopulateAlmanacInfo(WeatherParameters);
                //WeatherParameters.Progress.Almanac = LoadStatuses.Loaded;

                //WeatherParameters.TravelCities = _TravelCities

                //GetRegionalStations(WeatherParameters);
                //GetTravelWeather(WeatherParameters); //_TravelCities);
                //GetCurrentWeather(WeatherParameters);
                //GetMonthPrecipitation(WeatherParameters);
                //ShowRegionalMap(WeatherParameters);
                //ShowRegionalMap(WeatherParameters, true);
                //ShowDopplerMap(WeatherParameters);
                //GetWeatherHazards3(WeatherParameters);
                Done();
            }
            else
            {
                WeatherParameters.SunRiseSetParserToday = new SunRiseSetParser(json);
                console.log(WeatherParameters.SunRiseSetParserToday);

                GetSunRiseSets(WeatherParameters, true);
            }
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetSunRiseSets failed: " + errorThrown);
            // TROY-FARM P23: same guard — a late astro failure must not
            // clobber a locally populated Almanac back to Failed.
            if (!WeatherParameters.AlmanacInfo)
            {
                WeatherParameters.Progress.Almanac = LoadStatuses.Failed;
            }
            Done();
        }
    });
};

Date.prototype.stdTimezoneOffset = function ()
{
    var jan = new Date(this.getFullYear(), 0, 1);
    var jul = new Date(this.getFullYear(), 6, 1);
    return Math.max(jan.getTimezoneOffset(), jul.getTimezoneOffset());
};

Date.prototype.dst = function ()
{
    return this.getTimezoneOffset() < this.stdTimezoneOffset();
};

//var GetWeatherHazards = function (WeatherParameters)
//{
//    var Hazards = WeatherParameters.WeatherDwmlParser.data_forecast.parameters.hazards.hazards_conditions;

//    divHazards.empty();

//    if (Hazards.length == 0)
//    {
//        //WeatherParameters.Progress.Hazards = LoadStatuses.Loaded;
//        WeatherParameters.Progress.Hazards = LoadStatuses.NoData;
//        return;
//    }

//    var Url = Hazards[0].hazardTextURL;

//    // Load the xml file using ajax 
//    $.ajax({
//        type: "GET",
//        url: Url,
//        dataType: "html",
//        crossDomain: true,
//        cache: false,
//        success: function (html)
//        {
//            var $html = $(html);
//            //$html.find("img").attr("src", ""); // Prevents the browser from loading any images on this page.
//            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.
//            //console.log(html);

//            WeatherParameters.WeatherHazardsParser = new WeatherHazardsParser($html);
//            console.log(WeatherParameters.WeatherHazardsParser);

//            WeatherParameters.WeatherHazardConditions = new WeatherHazardConditions(WeatherParameters.WeatherHazardsParser, WeatherParameters);
//            console.log(WeatherParameters.WeatherHazardConditions);
//            PopulateHazardConditions(WeatherParameters);
//            //WeatherParameters.Progress.Hazards = LoadStatuses.Loaded;
//        },
//        error: function (xhr, error, errorThrown)
//        {
//            console.error("GetWeatherHazards failed: " + errorThrown);
//            WeatherParameters.Progress.Hazards = LoadStatuses.Failed;
//        }
//    });
//};

//var GetWeatherHazards2 = function (WeatherParameters)
//{
//    var RadarId = WeatherParameters.RadarId;
//    var ZoneId = WeatherParameters.ZoneId;

//    var Url = "http://www2.ehs.niu.edu/emulator/" + RadarId + "/";
//    //Url = "cors/?u=" + encodeURIComponent(Url);

//    // Load the xml file using ajax 
//    $.ajaxCORS({
//        type: "GET",
//        url: Url,
//        dataType: "html",
//        crossDomain: true,
//        cache: false,
//        success: function (html)
//        {
//            var $html = $(html);
//            //$html.find("img").attr("src", ""); // Prevents the browser from loading any images on this page.
//            $html.find("[src]").attr("src", ""); // Prevents the browser from loading any images on this page.
//            //console.log(html);

//            // Load the latest text from the server
//            var TextFile = $html.find("a").last().text();
//            var Url = "http://www2.ehs.niu.edu/emulator/" + RadarId + "/" + TextFile;

//            //WeatherParameters.WeatherHazardsParser = new WeatherHazardsParser($html);
//            //console.log(WeatherParameters.WeatherHazardsParser);

//            //WeatherParameters.WeatherHazardConditions = new WeatherHazardConditions(WeatherParameters.WeatherHazardsParser, WeatherParameters);
//            //console.log(WeatherParameters.WeatherHazardConditions);
//            //PopulateHazardConditions(WeatherParameters.WeatherHazardConditions);
//            //WeatherParameters.Progress.Hazards = LoadStatuses.Loaded;

//            GetWeatherForecast(WeatherParameters);
//        },
//        error: function (xhr, error, errorThrown)
//        {
//            console.error("GetWeatherHazards2 failed: " + errorThrown);
//            WeatherParameters.Progress.Hazards = LoadStatuses.Failed;

//            GetWeatherForecast(WeatherParameters);
//        }
//    });
//};

var GetWeatherHazards3 = function (WeatherParameters)
{
    var ZoneId = WeatherParameters.ZoneId;

    WeatherParameters.WeatherHazardConditions = 
    {
        ZoneId: WeatherParameters.ZoneId,
        Headline: "",
        Hazards: [],
    };

    var Url = "https://api.weather.gov/alerts/active?zone=" + ZoneId;
    //Url = "cors/?u=" + encodeURIComponent(Url);

    // Load the alerts using ajax
    // TROY-FARM P23 (side note): cache:false makes jQuery append a
    // "_=<timestamp>" cache-buster, and api.weather.gov rejects unknown
    // query params with HTTP 400 — the direct alerts fetch failed on
    // every boot (the ZFP fallback covered Hazards). cache:true drops
    // the buster; the URL has no other params to break.
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "json",
        crossDomain: true,
        cache: true,
        success: function (json)
        {
            console.log(json);

            var Now = new Date();
            var Features = (json != null && json.features != null) ? json.features : [];

            // The NWS headline of the first alert is displayed on the first screen of the local forecast.
            var Headline = "";
            var FirstProperties = (Features.length > 0) ? Features[0].properties : null;
            if (FirstProperties != null && FirstProperties.parameters != null &&
                FirstProperties.parameters.NWSheadline != null && FirstProperties.parameters.NWSheadline.length > 0)
            {
                Headline = FirstProperties.parameters.NWSheadline[0];
            }

            $(Features).each(function ()
            {
                var Properties = this.properties;

                // Ignore everything that isn't an alert or an update.
                // TROY-FARM P24 (F3): NWS re-issues an active warning as
                // messageType "Update" — the Freeze Warning in effect now
                // IS an Update, not an Alert — so the old filter dropped
                // it, Hazards[] stayed empty, and the Hazards screen read
                // "No Data" with a warning in effect. The ZFP fallback
                // below is unchanged.
                if (Properties == null || (Properties.messageType != "Alert" && Properties.messageType != "Update"))
                {
                    return true;
                }

                var Effective = (Properties.effective != null) ? new Date(Properties.effective) : null;

                // Alerts without an ending date fall back to the expiration date.
                var EndDate = (Properties.ends != null) ? Properties.ends : Properties.expires;
                var Ends = (EndDate != null) ? new Date(EndDate) : null;

                // Ignore alerts that aren't currently in effect.
                if (Effective != null && Now < Effective)
                {
                    return true;
                }

                if (Ends != null && Now >= Ends)
                {
                    return true;
                }

                if (Properties.description != null)
                {
                    WeatherParameters.WeatherHazardConditions.Hazards.push(Properties.description);
                }
            });

            WeatherParameters.WeatherHazardConditions.Headline = Headline;

            PopulateHazardConditions(WeatherParameters);
            console.log(WeatherParameters.WeatherHazardConditions);

            // The local forecast may have already been drawn without the headline, so draw it again.
            if (WeatherParameters.Progress.WordedForecast == LoadStatuses.Loaded)
            {
                PopulateLocalForecast(WeatherParameters);
            }
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetWeatherHazards3 failed: " + errorThrown);
            // TROY-FARM P22 (2026-11-14): the alerts API answers 200 from
            // the browser (in-page fetch returned the Freeze Warning), so
            // a boot-minute failure is transient (shared-egress
            // rate-limit/timeout). Retry once; on a second failure fall
            // back to the headline already parsed from the staged
            // zone-forecast.txt so the warning still shows.
            WeatherParameters._HazardsRetries = (WeatherParameters._HazardsRetries || 0) + 1;
            if (WeatherParameters._HazardsRetries <= 1)
            {
                window.setTimeout(function () { GetWeatherHazards3(WeatherParameters); }, 10000);
                return;
            }
            var _p22alerts = (WeatherParameters.WeatherLocalForecast && WeatherParameters.WeatherLocalForecast.Alerts) || "";
            if (_p22alerts)
            {
                WeatherParameters.WeatherHazardConditions.Headline = _p22alerts;
                WeatherParameters.WeatherHazardConditions.Hazards = [_p22alerts];
                PopulateHazardConditions(WeatherParameters);
                WeatherParameters.Progress.Hazards = LoadStatuses.Loaded;
                if (WeatherParameters.Progress.WordedForecast == LoadStatuses.Loaded)
                {
                    PopulateLocalForecast(WeatherParameters);
                }
                return;
            }
            WeatherParameters.Progress.Hazards = LoadStatuses.Failed;
        }
    });
};

//var parseResponse = function (data)
////{
////    console.log(data);
////};

var GetWeatherMetar = function (WeatherParameters)
{
    //var Url = "https://aviationweather.gov/api/data/dataserver?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=3";
    //Url += "&stationString=" + WeatherParameters.StationId;
    var Url = "https://aviationweather.gov/api/data/metar?format=xml&hours=3";
    // TROY-FARM P13: the METAR fetch needs a real aviation station, so
    // it uses MetarStationId (KCRE) when set; the displayed StationId
    // is Troy's own KNCCAROL120.
    Url += "&ids=" + (WeatherParameters.MetarStationId || WeatherParameters.StationId);

    //Url += "," + (new Date().getTime()); // Prevents caching
    //Url = "https://crossorigin.me/" + Url; // Need to do this for Chrome and CORS
    //Url = "cors/?u=" + encodeURIComponent(Url);

    //<script type="application/javascript"
    //    src="http://server.example.com/Users/1234?callback=parseResponse">
    //</script>
    //$("body").append("<script type='text/html' scr='" + Url + "?callback=parseResponse'></script>");

    //var s = document.createElement("script");
    //s.type = "text/javascript";
    //s.src = Url + "?callback=parseResponse";
    //$("head").append(s);
    //return;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "xml",
        crossDomain: true,
        //cache: false,
        success: function (xml)
        {
            var $xml = $(xml);
            console.log(xml);
            //console.log($xml);

            WeatherParameters.WeatherMetarsParser = new WeatherMetarsParser($xml);
            console.log(WeatherParameters.WeatherMetarsParser);

            WeatherParameters.WeatherCurrentConditions = new WeatherCurrentConditions(WeatherParameters.WeatherDwmlParser, WeatherParameters.WeatherMetarsParser);
            console.log(WeatherParameters.WeatherCurrentConditions);

            // TROY-FARM: farm PWS values win over the METAR/DWML values.
            LoadFarmData(function ()
            {
                ApplyFarmConditions(WeatherParameters);
                PopulateCurrentConditions(WeatherParameters);
                GetRegionalStations(_WeatherParameters);
            });
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetWeatherMetar failed: " + errorThrown);
            // TROY-FARM: aviationweather.gov sends no CORS headers, so the
            // METAR fetch fails on static hosting. Build current conditions
            // from the DWML (NWS point data) and override with the farm PWS
            // instead of failing the screen.
            WeatherParameters.WeatherCurrentConditions = new WeatherCurrentConditions(WeatherParameters.WeatherDwmlParser, null);
            LoadFarmData(function ()
            {
                ApplyFarmConditions(WeatherParameters);
                PopulateCurrentConditions(WeatherParameters);
                GetRegionalStations(_WeatherParameters);
            });
        }
    });
};


// TROY'S FARM FORECAST (Dec 20, 2026, Troy approved): Local + Extended
// Forecast written for CALABASH-FARM AT BRUNSWICK from farm-point model
// guidance corrected hourly by his own station (stage_farm_forecast.py
// stages farm-forecast.json each hourly run). Loaded FIRST; the NWS
// zone text / raw model word below are fallback only if the staged
// file is missing or unparseable. A failed refresh keeps the last
// good farm forecast on screen -- pages never vanish on stale data.
var _LoadFarmForecast = function (WeatherParameters, done)
{
    $.ajaxCORS({ type: "GET", url: "farm-forecast.json", dataType: "json",
        crossDomain: true, cache: false,
        success: function (json)
        {
            try
            {
                if (!json || json.station !== "KNCCAROL120" ||
                    !json.periods || json.periods.length < 4 ||
                    !json.days || json.days.length < 6) { throw "shape"; }
                var gen = new Date(json.generatedAt);
                if (isNaN(gen.getTime())) { throw "generatedAt"; }
                if (!WeatherParameters._FarmForecastActive &&
                    (new Date() - gen) > 48 * 3600 * 1000) { throw "stale48h"; }
                if (WeatherParameters._FarmForecastGen === json.generatedAt)
                {
                    if (done) done(true);
                    return;
                }
                WeatherParameters._FarmForecastGen = json.generatedAt;
                WeatherParameters._FarmForecastActive = true;
                WeatherParameters.WeatherLocalForecast = {
                    Alerts: "", AlertsC: "",
                    Conditions: json.periods.map(function (per)
                    {
                        return { DayName: per.name, Text: per.text,
                                 TextC: ConvertConditionsToMetric(per.text) };
                    })
                };
                WeatherParameters.WeatherExtendedForecast = { Day: json.days.map(function (d)
                {
                    // TROY 2026-12-22 10:52 PM: Extended says
                    // "Few Showers", not "A Few Showers" (also maps
                    // already-staged JSON until the next hourly
                    // stage; Local wording keeps "A Few Showers").
                    var _cond = (d.conditions === "A Few Showers") ? "Few Showers" : d.conditions;
                    var parts = _cond.split(" ");
                    var c2 = parts.slice(1).join(" ");
                    // TROY 2026-12-20 6:25 PM: Extended ALWAYS shows
                    // chance of rain, whole % 0-100, every day incl.
                    // Sunny/Fair (Sunny 0%, never blank).
                    var _pct = Math.max(0, Math.min(100, Math.round((d.precipChance || 0) / 10) * 10)); // Troy Dec 20 6:37 PM: nearest 10% (90/100/30)
                    // TROY 2026-12-22 10:52 PM: rain % moved UP to
                    // where the sky icon is (drawn above the icon in
                    // PopulateExtendedForecast), no longer appended
                    // to Conditions2 down by Lo/Hi.
                    return {
                        Date: d.date, DayName: d.dayName, DayShortName: d.dayShortName,
                        MaximumTemperature: d.highF,
                        MaximumTemperatureC: (d.highF - 32) * 5 / 9,
                        MinimumTemperature: d.lowF,
                        MinimumTemperatureC: (d.lowF - 32) * 5 / 9,
                        Conditions: _cond, Conditions1: parts[0],
                        Conditions2: c2, RainPct: _pct + "%",
                        Icon: _P28HourlyIconUrl(d.icon, true)
                    };
                }) };
                PopulateLocalForecast(WeatherParameters);
                PopulateExtendedForecast(WeatherParameters, 1);
                PopulateExtendedForecast(WeatherParameters, 2);
                // Farm Extended data is in hand now; do not let a
                // slow/failed background image or fallback race leave
                // FourDayForecast un-Loaded and the page unshowable.
                WeatherParameters.Progress.FourDayForecast = LoadStatuses.Loaded;
                if (!WeatherParameters._FarmForecastTimer)
                {
                    WeatherParameters._FarmForecastTimer = window.setInterval(function ()
                    {
                        _LoadFarmForecast(WeatherParameters, null);
                    }, 10 * 60 * 1000);
                }
                if (done) done(true);
            }
            catch (ex)
            {
                console.error("Farm forecast parse failed: " + ex);
                if (done) done(!!WeatherParameters._FarmForecastActive);
            }
        },
        error: function ()
        {
            if (done) done(!!WeatherParameters._FarmForecastActive);
        } });
};

var GetWeatherForecast = function (WeatherParameters)
{
    if (WeatherParameters._FarmForecastActive) { return; }
    if (!WeatherParameters._FarmForecastTried)
    {
        WeatherParameters._FarmForecastTried = true;
        _LoadFarmForecast(WeatherParameters, function (ok)
        {
            if (!ok) { GetWeatherForecast(WeatherParameters); }
        });
        return;
    }
    // TROY-FARM: staged zone text first (NCZ109, Inland Brunswick) —
    // tgftp sends no CORS headers, so the live fetch fails on static
    // hosting. If the staged file is missing, fetch the live ZFP product
    // (forecast.weather.gov sends CORS *) and extract this zone's section.
    var Url = "zone-forecast.txt";
    var _LiveForecastUrl = "https://tgftp.nws.noaa.gov/data/forecasts/zone/";
    _LiveForecastUrl += WeatherParameters.ZoneId.substr(0, 2).toLowerCase() + "/";
    _LiveForecastUrl += WeatherParameters.ZoneId.toLowerCase() + ".txt";
    var _ZfpUrl = "https://forecast.weather.gov/product.php?site=ILM&issuedby=ILM&product=ZFP&format=CI&version=1&glossary=0";
    var _TriedZfp = false;
    var _ExtractZone = function (text, zoneId)
    {
        var lines = text.split("\n");
        var out = [];
        var inZone = false;
        for (var i = 0; i < lines.length; i++)
        {
            var L = lines[i];
            if (L.indexOf(zoneId + "-") === 0) { inZone = true; out.push(L); continue; }
            if (inZone)
            {
                if (/^[A-Z]{2}Z[0-9]{3}-/.test(L)) break;
                out.push(L);
                if (L.indexOf("$$") === 0) break;
            }
        }
        return out.join("\n");
    };
    var _ParseForecastText = function (text)
    {
        WeatherParameters._LastZoneForecastText = text;
        // TROY-FARM P19 (2026-11-14): a throw in the parser or in
        // PopulateLocalForecast used to escape the $.ajaxCORS success
        // handler as an uncaught exception and leave WordedForecast at
        // Loading forever (blocking auto-play). Fail the item instead.
        try
        {
            WeatherParameters.WeatherForecastParser = new WeatherForecastParser(text);
            WeatherParameters.WeatherLocalForecast = new WeatherLocalForecast(WeatherParameters.WeatherForecastParser);
            PopulateLocalForecast(WeatherParameters);
        }
        catch (ex)
        {
            console.error("GetWeatherForecast parse failed: " + ex);
            WeatherParameters.Progress.WordedForecast = LoadStatuses.Failed;
        }
    };
    //Url += "," + (new Date().getTime()); // Prevents caching
    //Url = "https://crossorigin.me/" + Url; // Need to do this for Chrome and CORS
    //Url = "cors/?u=" + encodeURIComponent(Url);

    //var Count = 0;

    //var DoAjax = function ()
    //{
    //    // Load the xml file using ajax 
    //    $.ajax({
    //        type: "GET",
    //        url: Url,
    //        dataType: "text",
    //        crossDomain: true,
    //        cache: false,
    //        success: function (text)
    //        {
    //            //console.log(text);

    //            WeatherParameters.WeatherForecastParser = new WeatherForecastParser(text);
    //            console.log(WeatherParameters.WeatherForecastParser);

    //            WeatherParameters.WeatherLocalForecast = new WeatherLocalForecast(WeatherParameters.WeatherForecastParser);
    //            console.log(WeatherParameters.WeatherLocalForecast);
    //            PopulateLocalForecast(WeatherParameters);
    //            //WeatherParameters.Progress.WordedForecast = LoadStatuses.Loaded;
    //        },
    //        error: function (xhr, error, errorThrown)
    //        {
    //            console.error("GetWeatherForecast failed: " + errorThrown);

    //            Count++;
    //            if (Count == 1)
    //            {
    //                Url = "http://tgftp.nws.noaa.gov/data/forecasts/zone/";
    //                Url += WeatherParameters.ZoneId.substr(0, 2).toLowerCase() + "/";
    //                Url += WeatherParameters.ZoneId.toLowerCase() + ".txt";
    //                //Url = "cors/?u=" + encodeURIComponent(Url);
    //                Url = "https://crossorigin.me/" + Url; // Need to do this for Chrome and CORS

    //                DoAjax();
    //                return;
    //            }
    //            WeatherParameters.Progress.WordedForecast = LoadStatuses.Failed;
    //        }
    //    });
    //};
    //DoAjax();

    // Troy 2026-12-12: Local Forecast updates when NWS updates it.
    // Every 15 minutes fetch the live ILM ZFP, extract Troy's zone
    // (NCZ109), and re-draw only when the text changed. Failure
    // keeps the staged forecast. Conditions stay hourly :31 OSOILM.
    if (!WeatherParameters._LiveForecastRefreshTimer)
    {
        WeatherParameters._LiveForecastRefreshTimer = window.setInterval(function ()
        {
            $.ajaxCORS({ type: "GET", url: _ZfpUrl, dataType: "text",
                crossDomain: true, cache: false,
                success: function (zfpText)
                {
                    var zoneText = _ExtractZone(zfpText, WeatherParameters.ZoneId);
                    if (zoneText && zoneText.indexOf(".") !== -1 && zoneText !== WeatherParameters._LastZoneForecastText)
                    {
                        _ParseForecastText(zoneText);
                    }
                },
                error: function () { /* staged forecast stays */ } });
        }, 15 * 60 * 1000);
    }

    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "text",
        crossDomain: true,
        cache: false,
        success: function (text)
        {
            _ParseForecastText(text);
        },
        error: function (xhr, error, errorThrown)
        {
            if (_TriedZfp == false)
            {
                _TriedZfp = true;
                $.ajaxCORS({ type: "GET", url: _ZfpUrl, dataType: "text",
                    crossDomain: true, cache: false,
                    success: function (zfpText)
                    {
                        var zoneText = _ExtractZone(zfpText, WeatherParameters.ZoneId);
                        if (zoneText && zoneText.indexOf(".") !== -1)
                        {
                            _ParseForecastText(zoneText);
                        }
                        else
                        {
                            console.error("GetWeatherForecast failed: zone not found in ZFP");
                            WeatherParameters.Progress.WordedForecast = LoadStatuses.Failed;
                        }
                    },
                    error: function (xhr2, error2, errorThrown2)
                    {
                        console.error("GetWeatherForecast failed: " + errorThrown2);
                        WeatherParameters.Progress.WordedForecast = LoadStatuses.Failed;
                    } });
                return;
            }
            console.error("GetWeatherForecast failed: " + errorThrown);
            WeatherParameters.Progress.WordedForecast = LoadStatuses.Failed;
        }
    });
};

setTimeout(() =>
    $(function ()
    {
        canvasBackGroundDateTime = $("#canvasBackGroundDateTime");
        canvasBackGroundCurrentConditions = $("#canvasBackGroundCurrentConditions");
        canvasProgress = $("#canvasProgress");
        divProgress = $("#divProgress");

        tblDopplerRadarMap = $("#tblDopplerRadarMap");
        divDopplerRadarMap = $("#divDopplerRadarMap");
        canvasLocalRadar = $("#canvasLocalRadar");

        tblRegionalForecastMap = $("#tblRegionalForecastMap");
        divRegionalForecastMap1 = $("#divRegionalForecastMap1");
        divRegionalForecastMap2 = $("#divRegionalForecastMap2");
        canvasRegionalForecast1 = $("#canvasRegionalForecast1");
        canvasRegionalForecast2 = $("#canvasRegionalForecast2");

        tblRegionalCurrentMap = $("#tblRegionalCurrentMap");
        divRegionalCurrentMap = $("#divRegionalCurrentMap");
        canvasRegionalObservations = $("#canvasRegionalObservations");

        btnGetCurrentWeather = $("#btnGetCurrentWeather");
        tblCurrentWeather = $("#tblCurrentWeather");
        divTemperature = $("#divTemperature");
        divStation = $("#divStation");
        divConditions = $("#divConditions");
        divHumidity = $("#divHumidity");
        divIcon = $("#divIcon");
        divDewpoint = $("#divDewpoint");
        divCeiling = $("#divCeiling");
        divVisibility = $("#divVisibility");
        divWind = $("#divWind");
        divPressure = $("#divPressure");
        divCloudCover = $("#divCloudCover");
        divGust = $("#divGust");
        divHeatIndex = $("#divHeatIndex");
        canvasCurrentWeather = $("#canvasCurrentWeather");

        tblExtendedForecast = $("#tblExtendedForecast");
        divDayShortName1 = $("#divDayShortName1");
        divDayShortName2 = $("#divDayShortName2");
        divDayShortName3 = $("#divDayShortName3");
        divIcon1 = $("#divIcon1");
        divIcon2 = $("#divIcon2");
        divIcon3 = $("#divIcon3");
        divConditions1 = $("#divConditions1");
        divConditions2 = $("#divConditions2");
        divConditions3 = $("#divConditions3");
        divLo1 = $("#divLo1");
        divLo2 = $("#divLo2");
        divLo3 = $("#divLo3");
        divHi1 = $("#divHi1");
        divHi2 = $("#divHi2");
        divHi3 = $("#divHi3");
        canvasExtendedForecast1 = $("#canvasExtendedForecast1");
        canvasExtendedForecast2 = $("#canvasExtendedForecast2");
        canvasSpcOutlook = $("#canvasSpcOutlook");
        canvasDaypartForecast = $("#canvasDaypartForecast");
        canvasSunsetCam = $("#canvasSunsetCam");

        tblLocalForecast = $("#tblLocalForecast");
        divLocalForecast1 = $("#divLocalForecast1");
        divLocalForecast2 = $("#divLocalForecast2");
        divLocalForecast3 = $("#divLocalForecast3");
        canvasLocalForecast = $("#canvasLocalForecast");

        tblHazards = $("#tblHazards");
        divHazards = $("#divHazards");
        tblHazardsScroll = $("#tblHazardsScroll");
        divHazardsScroll = $("#divHazardsScroll");
        canvasHazards = $("#canvasHazards");

        tblSunData = $("#tblSunData");
        divSunriseTodayName = $("#divSunriseTodayName");
        divSunsetTomorrowName = $("#divSunsetTomorrowName");
        divSunrise = $("#divSunrise");
        divSunriseToday = $("#divSunriseToday");
        divSunriseTomorrow = $("#divSunriseTomorrow");
        divSunset = $("#divSunset");
        divSunsetToday = $("#divSunsetToday");
        divSunsetTomorrow = $("#divSunsetTomorrow");
        canvasAlmanac = $("#canvasAlmanac");
        canvasAlmanacTides = $("#canvasAlmanacTides");
        canvasOutlook = $("#canvasOutlook");
        canvasDailyHistory = $("#canvasDailyHistory");
        canvasMarineForecast = $("#canvasMarineForecast");
        canvasAirQuality = $("#canvasAirQuality");

        tblOutlook = $("#tblOutlook");
        divOutlookTemp = $("#divOutlookTemp");
        divOutlookPrcp = $("#divOutlookPrcp");

        canvasHourlyForecast = $("#canvasHourlyForecast");

        tblTravelCities = $("#tblTravelCities");
        divTravelCitiesHigh = $("#divTravelCitiesHigh");
        divTravelCitiesLow = $("#divTravelCitiesLow");
        tblTravelCitiesScroll = $("#tblTravelCitiesScroll");
        divTravelCitiesScroll = $("#divTravelCitiesScroll");
        canvasTravelForecast = $("#canvasTravelForecast");

        tblRegionalObservations = $("#tblRegionalObservations");
        divRegionalObservationsCityName = $("#divRegionalObservationsCityName");
        divRegionalObservationsTemperature = $("#divRegionalObservationsTemperature");
        divRegionalObservationsConditions = $("#divRegionalObservationsConditions");
        divRegionalObservationsWindDirection = $("#divRegionalObservationsWindDirection");
        divRegionalObservationsWindSpeed = $("#divRegionalObservationsWindSpeed");
        canvasLatestObservations = $("#canvasLatestObservations");

        audMusic = $("#audMusic");
        PopulateMusicUrls();
        //audMusic[0].onerror = audMusic_OnError;
        //audMusic[0].ontimeupdate = AudioOnTimeUpdate;
        //audMusic[0].onplay = RefreshStateOfMusicAudio;
        //audMusic[0].onpause = RefreshStateOfMusicAudio;
        //audMusic[0].onplaying = RefreshStateOfMusicAudio;

        audBeep = $("#audBeep");

        canvasProgress.mousemove(canvasProgress_mousemove);
        canvasProgress.click(canvasProgress_click);

        _WeatherParameters = {};

        _WeatherParameters.WeatherHazardConditions = {};

        var WeatherCanvases = [];
        WeatherCanvases.push(canvasProgress);
        WeatherCanvases.push(canvasCurrentWeather);
        WeatherCanvases.push(canvasLatestObservations);
        WeatherCanvases.push(canvasHourlyForecast);
        WeatherCanvases.push(canvasDaypartForecast);
        WeatherCanvases.push(canvasTravelForecast);
        WeatherCanvases.push(canvasRegionalForecast1);
        WeatherCanvases.push(canvasRegionalForecast2);
        WeatherCanvases.push(canvasRegionalObservations);
        WeatherCanvases.push(canvasAlmanac);
        WeatherCanvases.push(canvasAlmanacTides);
        WeatherCanvases.push(canvasOutlook);
        WeatherCanvases.push(canvasDailyHistory);
        WeatherCanvases.push(canvasMarineForecast);
        WeatherCanvases.push(canvasAirQuality);
        WeatherCanvases.push(canvasLocalForecast);
        WeatherCanvases.push(canvasExtendedForecast1);
        WeatherCanvases.push(canvasExtendedForecast2);
        WeatherCanvases.push(canvasSpcOutlook);
        WeatherCanvases.push(canvasHazards);
        WeatherCanvases.push(canvasLocalRadar);
        WeatherCanvases.push(canvasSunsetCam);
        _WeatherParameters.WeatherCanvases = WeatherCanvases;

        $(WeatherCanvases).each(function ()
        {
            var WeatherCanvas = $(this);
            // TROY 2026-12-26 HD TV look: render every page at the
            // stream's real 960x720 instead of drawing 640x480 and
            // stretching it (the soft computerized look). Bitmap
            // 960x720, CSS stays 640x480, context scaled 1.5 so all
            // existing 640x480 drawing coordinates are unchanged;
            // text/icons now rasterize at TV resolution.
            var _hdEl = WeatherCanvas[0];
            if (_hdEl && _hdEl.width === 640 && _hdEl.height === 480)
            {
                _hdEl.width = 960;
                _hdEl.height = 720;
                _hdEl.style.width = "640px";
                _hdEl.style.height = "480px";
                var _hdCtx = _hdEl.getContext("2d", { willReadFrequently: true });
                _hdCtx.scale(1.5, 1.5);
                _hdCtx.imageSmoothingEnabled = true;
                _hdCtx.imageSmoothingQuality = "high";
            }
            WeatherCanvas.css("position", "absolute");
            WeatherCanvas.css("top", "0px");
            WeatherCanvas.css("left", "0px");
            WeatherCanvas.hide();
        });
        canvasProgress.show();
        _P28DrawSunsetCam();

        _WeatherParameters.TravelCities = _TravelCities;


        var GetWeatherIntervalId = null;
        var GetWeather = function ()
        {
            if (!_Url)
            {
                // TROY-FARM (2026-12-14): the parent's iframe load-event
                // handshake can miss GetLatLng (double LoadTwcData race),
                // leaving _Url null and every screen on Loading forever.
                // This page is Troy's farm page -- default to the farm
                // instead of wedging. A later parent search reloads the
                // iframe, so this cannot hijack another location.
                _Url = "cors/?u=" + encodeURIComponent("https://forecast.weather.gov/MapClick.php?lat=33.92&lon=-78.57");
            }
            window.clearInterval(GetWeatherIntervalId);

            // TROY-FARM P12 (2026-11-12): GitHub Pages has no cors/ proxy,
            // so the MapClick.php scrape below can never succeed here and
            // the app wedges on "Loading" with blank Station/Zone IDs.
            // For Troy's farm area, resolve the IDs directly from the
            // known farm values and run the same downstream chain as the
            // scrape's success path. Any other location falls through to
            // the original MapClick scrape unchanged.
            var _farmLat = getParameterByName("lat", _Url);
            var _farmLon = getParameterByName("lon", _Url);
            var _farmLatF = parseFloat(_farmLat);
            var _farmLonF = parseFloat(_farmLon);
            if (!isNaN(_farmLatF) && !isNaN(_farmLonF)
                && Math.abs(_farmLatF - 33.92) < 0.05
                && Math.abs(_farmLonF - (-78.57)) < 0.05)
            {
                _WeatherParameters.Latitude = _farmLat;
                _WeatherParameters.Longitude = _farmLon;
                _WeatherParameters.ZoneId = "NCZ109";
                _WeatherParameters.RadarId = "KLTX";
                // TROY-FARM P13 (2026-11-12): the main station shown is
                // Troy's own KNCCAROL120, not KCRE. KCRE stays behind the
                // scenes as the METAR station (MetarStationId) for the
                // airport ceiling/visibility the app needs.
                _WeatherParameters.StationId = "KNCCAROL120";
                _WeatherParameters.MetarStationId = "KCRE";
                _WeatherParameters.City = "Calabash";
                _WeatherParameters.State = "NC";
                _WeatherParameters.TimeZone = new Date().toLocaleTimeString("en-US", { timeZone: "America/New_York", timeZoneName: "short" }).split(" ").pop();

                // TROY-FARM P16 (2026-11-12): the P12 reverse-geocode to
                // geocode.arcgis.com was the boot wedge -- a plain JSONP
                // $.ajax with NO timeout and NO .fail(), and the entire
                // downstream chain lived only inside its .done(). When the
                // ArcGIS request hangs/times out (net::ERR_TIMED_OUT in
                // the P15 probe), .done() never runs and nothing loads.
                // The geocode only supplied ZipCode + Country, both known
                // for the farm (28467 / US), so skip it entirely and run
                // the chain directly. P15's timeouts downstream still
                // apply to the weather.com / DWML fetches.
                _WeatherParameters.ZipCode = "28467";
                _WeatherParameters.Country = "US";

                {
                    GetMonthPrecipitation(_WeatherParameters);
                    _P28LoadStagedHourlyForecast(_WeatherParameters);
                    _P28LoadStagedSunsetBeach(_WeatherParameters);
                    _P28LoadStagedSpcOutlook(_WeatherParameters);
                    _P29LoadStagedTravelCities(_WeatherParameters);
                    //GetAirQuality2(_WeatherParameters);
                    GetAirQuality3(_WeatherParameters);
                    ShowRegionalMap(_WeatherParameters, true);
                    ShowRegionalMap(_WeatherParameters, false, true);
                    //ShowDopplerMap(_WeatherParameters);
                    ShowDopplerMap2(_WeatherParameters);
                    GetWeatherHazards3(_WeatherParameters);
                    // TROY-FARM P19 (2026-11-14): Local Forecast never
                    // loaded because GetWeatherForecast was reachable only
                    // at the end of the marine/air-quality waterfall
                    // (GetAirQuality3 -> ... -> GetMarineForecast), and
                    // both GetMarineForecast error handlers drop the call
                    // without ever running it — so WordedForecast stayed
                    // at Loading forever and auto-play (which needs
                    // GetTotalPercentage() == 100) never started. Fetch
                    // the staged zone-forecast.txt directly, in parallel
                    // with the other calls; the waterfall may still call
                    // it later, and PopulateLocalForecast is idempotent.
                    GetWeatherForecast(_WeatherParameters);
                    // TROY-FARM P22 (2026-11-14): tides were reachable only
                    // through the weather.com astro chain (GetMonthPrecipitation
                    // -> astro -> GetOutlook -> GetTideInfo2), so a weather.com
                    // failure left Tides [] forever. The CO-OPS datagetter is
                    // CORS-enabled — fetch tides directly, in parallel.
                    GetTideInfo2(_WeatherParameters);
                    // TROY-FARM P23 (2026-11-14): decouple the Almanac
                    // from the dead weather.com monthly chain — compute
                    // sun/moon locally, load staged monthly precip +
                    // outlook, and open the Tides screen whenever tides
                    // are populated (item 1); also arm the first-tap
                    // audio unlock (item 6).
                    _P23PopulateLocalAlmanac(_WeatherParameters);
                    _P23InstallAudioUnlock();

                    if (_UpdateWeatherCanvasInterval)
                    {
                        window.clearInterval(_UpdateWeatherCanvasInterval);
                    }
                    _UpdateWeatherCanvasInterval = window.setInterval(function ()
                    {
                        UpdateWeatherCanvases(_WeatherParameters);
                    }, _UpdateWeatherUpdateMs);

                    // TROY-FARM P19 (2026-11-14): last-resort net. Any
                    // progress item still at Loading 60s after boot is a
                    // wedge this run will never clear (a hung image, a
                    // dead upstream, a missed error path) — mark it Failed
                    // so GetTotalPercentage() can still reach 100 and the
                    // screens that DID load can play. Failed counts the
                    // same as Loaded for the total; a late success still
                    // overwrites Failed with Loaded.
                    window.setTimeout(function ()
                    {
                        var _p19Names = ["CurrentConditions", "WordedForecast", "FourDayForecast", "HourlyForecast", "TravelForecast", "NearbyConditions", "CurrentRegionalMap", "TomorrowsRegionalMap", "Almanac", "DailyHistory", "DopplerRadar", "Hazards", "SpcOutlook"];
                        $(_p19Names).each(function ()
                        {
                            if (_WeatherParameters.Progress[this] == LoadStatuses.Loading)
                            {
                                console.warn("P19 watchdog: " + this + " still Loading after 60s; marking Failed so auto-play can start.");
                                _WeatherParameters.Progress[this] = LoadStatuses.Failed;
                            }
                        });
                    }, 60000);

                    if (_CallBack) _CallBack({ Status: "WEATHERPARAMETERS", WeatherParameters: _WeatherParameters, });
                }
                return;
            }

            $.ajax({
                type: "GET",
                url: _Url,
                dataType: "html",
                crossDomain: true,
                cache: false,
                success: function (html)
                {
                    //"http://forecast.weather.gov/MapClick.php?lat=40.8224&lon=-72.9847"
                    //var RadarId = getParameterByName("site", ResponseURL);

                    var Latitude = getParameterByName("lat", _Url);
                    var Longitude = getParameterByName("lon", _Url);

                    //divLat.html("Latitude: " + Latitude);
                    //divLng.html("Longitude: " + Longitude);

                    //MapClick.php?zoneid=NYZ078
                    var Index1 = html.indexOf("MapClick.php?zoneid=");
                    var ZoneId = html.substr(Index1 + 20, 6);

                    if (Index1 == -1)
                    {
                        Index1 = html.indexOf("MapClick.php%3Fzoneid%3D");
                        ZoneId = html.substr(Index1 + 24, 6);
                    }

                    ////obhistory/KHWV.html
                    //var Index2 = html.indexOf("obhistory/");
                    //var StationId = html.substr(Index2 + 10, 4);
                    var Index2_1 = html.indexOf(")</h2>");
                    var Index2 = html.lastIndexOf("(", Index2_1);
                    var StationId = html.substr(Index2 + 1, Index2_1 - (Index2 + 1));

                    //a:"OKX"
                    var Index3 = html.indexOf("a:\"");
                    var RadarId = html.substr(Index3 + 3, 3).toUpperCase();

                    //<div id="about_forecast">
                    //<div class="fullRow">
                    //                <div class="left">Point Forecast:</div>
                    //                <div class="right">Medford NY<br>&nbsp;40.81&deg;N 72.99&deg;W (Elev. 79 ft)</div>
                    //                    </div>
                    var Index4 = html.indexOf("<div id=\"about_forecast\">");
                    var Index5 = html.substr(Index4).indexOf("<br>");
                    var Index6 = html.substr(Index4, Index5).lastIndexOf("<div") + Index4;
                    var City = html.substr(Index6 + 19, (Index5 + Index4 - 3) - (Index6 + 19));
                    var State = html.substr(Index6 + 19 + City.length + 1, (Index5 + Index4) - (Index6 + 19 + City.length + 1));

                    ////<div class="fullRow">
                    ////    <div class="left"><a target="_blank" href="http://www.weather.gov/glossary/index.php?word=Last+update">Last Update</a>: </div>
                    ////    <div class="right">6:01 pm HST Dec 25, 2016</div>
                    ////</div>
                    //var Index7 = html.indexOf("Last Update</a>");
                    //var Index8 = html.substr(Index7).indexOf("<div class=\"right\">");
                    //var Index9 = html.substr(Index7 + Index8).indexOf("</div>");
                    //var TimeZone = html.substr(Index7 + Index8 + 19, (Index7 + Index8 + Index9) - (Index7 + Index8 + 19)).split(' ')[2];

                    //<div class="fullRow">
                    //    <div class="left"><a target="_blank" href="//www.weather.gov/glossary/index.php?word=forecast+valid+for">Forecast Valid</a>: </div>
                    //    <div class="right">8am EST Nov 1, 2020-6pm EST Nov 7, 2020</div>
                    //</div>
                    var Index7 = html.indexOf("Forecast Valid</a>: ");
                    var Index8 = html.substr(Index7).indexOf("<div class=\"right\">");
                    var Index9 = html.substr(Index7 + Index8).indexOf("</div>");
                    var TimeZone = html.substr(Index7 + Index8 + 19, (Index7 + Index8 + Index9) - (Index7 + Index8 + 19)).split(' ')[1];

                    //_WeatherParameters = {
                    //    Latitude: Latitude,
                    //    Longitude: Longitude,
                    //    ZoneId: ZoneId,
                    //    RadarId: RadarId,
                    //    StationId: StationId,
                    //    City: City,
                    //    State: State,
                    //    TimeZone: TimeZone,
                    //};

                    if (StationId in _StationInfo)
                    {
                        City = _StationInfo[StationId].City;
                        City = City.split("/")[0];
                        State = _StationInfo[StationId].State;
                    }

                    _WeatherParameters.Latitude = Latitude;
                    _WeatherParameters.Longitude = Longitude;
                    _WeatherParameters.ZoneId = ZoneId;
                    _WeatherParameters.RadarId = RadarId;
                    _WeatherParameters.StationId = StationId;
                    _WeatherParameters.City = City;
                    _WeatherParameters.State = State;
                    _WeatherParameters.TimeZone = TimeZone;
                    //alert(_WeatherParameters.TimeZone);

                    //http://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=-72.971293%2C+40.850043&f=pjson
                    request = $.ajax({
                        url: location.protocol + '//geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode',
                        data: {
                            location: Longitude + "," + Latitude,
                            distance: 1000, // Find location upto 1 KM.
                            f: 'json',
                            featureTypes: 'postal',
                        },
                        jsonp: 'callback',
                        dataType: 'jsonp'
                    });
                    request.done(function (data)
                    {
                        console.log(data);

                        if (!("error" in data))
                        {
                            var ZipCode = data.address.Postal;
                            var Country = data.address.CountryCode;

                            switch (ZipCode)
                            {
                                case "88888": // The North Pole.
                                    ZipCode = "20001";
                                    break;
                            }

                            _WeatherParameters.ZipCode = ZipCode;
                            _WeatherParameters.Country = Country;
                        }

                        GetMonthPrecipitation(_WeatherParameters);
                        _P28LoadStagedHourlyForecast(_WeatherParameters);
                        _P28LoadStagedSunsetBeach(_WeatherParameters);
                        _P28LoadStagedSpcOutlook(_WeatherParameters);
                        _P29LoadStagedTravelCities(_WeatherParameters);
                        //GetAirQuality2(_WeatherParameters);
                        GetAirQuality3(_WeatherParameters);
                        ShowRegionalMap(_WeatherParameters, true);
                        ShowRegionalMap(_WeatherParameters, false, true);
                        //ShowDopplerMap(_WeatherParameters);
                        ShowDopplerMap2(_WeatherParameters);
                        GetWeatherHazards3(_WeatherParameters);

                        if (_UpdateWeatherCanvasInterval)
                        {
                            window.clearInterval(_UpdateWeatherCanvasInterval);
                        }
                        _UpdateWeatherCanvasInterval = window.setInterval(function ()
                        {
                            UpdateWeatherCanvases(_WeatherParameters);
                        }, _UpdateWeatherUpdateMs);

                        if (_CallBack) _CallBack({ Status: "WEATHERPARAMETERS", WeatherParameters: _WeatherParameters, });
                    });

                    //////GetMoonPhases(_WeatherParameters);
                    ////GetTimeZone(_WeatherParameters);

                    ////GetCurrentWeather(_WeatherParameters);
                    //GetMonthPrecipitation(_WeatherParameters);
                    ////GetRegionalStations(_WeatherParameters);
                    //GetTravelWeather(_WeatherParameters); //_TravelCities);
                    //GetAirQuality(_WeatherParameters);
                    ////GetMarineForecast(_WeatherParameters);
                    ////GetWeatherForecast(_WeatherParameters);
                    ////ShowRegionalMap(_WeatherParameters);
                    //ShowRegionalMap(_WeatherParameters, true);
                    //ShowDopplerMap(_WeatherParameters);
                    //GetWeatherHazards3(_WeatherParameters);

                    //if (_UpdateWeatherCanvasInterval)
                    //{
                    //    window.clearInterval(_UpdateWeatherCanvasInterval);
                    //}
                    //_UpdateWeatherCanvasInterval = window.setInterval(function ()
                    //{
                    //    UpdateWeatherCanvases(_WeatherParameters);
                    //}, _UpdateWeatherUpdateMs);

                    //if (_CallBack) _CallBack({ Status: "WEATHERPARAMETERS", WeatherParameters: _WeatherParameters, });

                },
                error: function (xhr, error, errorThrown)
                {
                    console.error("GetLatLng failed: " + errorThrown);
                }
            });
        };

        _WeatherParameters.Progress = new Progress({
            WeatherParameters: _WeatherParameters,
            OnLoad: function ()
            {
                GetWeatherIntervalId = window.setInterval(function () { GetWeather(); }, 100);
                GetWeather();
            },
        });

        // TROY-FARM ?v=120 (gapless music): soft weather refresh for the
        // parent's auto-refresh timer. Re-fetches the staged data and
        // re-renders WITHOUT reloading the iframe — a reload destroys
        // the iframe's AudioContext and cuts the current song off
        // halfway. The farm-data cache is reset first so the fresh
        // farm-data.json is picked up; GetWeather re-runs the fetch
        // chain (forecast, hourly, radar, tides) and the canvas tick
        // re-renders from the refreshed parameters. Audio is untouched.
        window.TwcRefreshWeatherData = function ()
        {
            _FarmDataReady = false;
            _FarmData = null;
            _FarmDataLoading = false;
            GetWeather();
        };
    }), 250);

var NavigateMenu = function ()
{
    if (_IsPlaying == true)
    {
        NavigatePlayToggle();
    }
    Navigate(0);
    _PlayMs = 0;
};
var NavigateNext = function ()
{
    //if (_IsPlaying == true)
    //{
    //    _PlayMs += 10000;
    //}
    //else
    //{
    //    Navigate(1);
    //}

    if (_CurrentCanvasType == CanvasTypes.Progress)
    {
        _PlayMs = 0;
    }
    else if (_CurrentCanvasType == CanvasTypes.SunsetCam)
    {
        // 18s cam slot: one NEXT tap leaves the page
        _PlayMs = _PlayMsOffsets.SunsetCam_End;
    }
    else
    {
        _PlayMs += 8000;
    }

    _IsSpeaking = false; // Force navigation

    UpdatePlayPosition();
};
var NavigatePrevious = function ()
{
    //if (_IsPlaying == true)
    //{
    //    _PlayMs -= 10000;
    //}
    //else
    //{
    //    Navigate(-1);
    //}

    if (_CurrentCanvasType == CanvasTypes.SunsetCam)
    {
        _PlayMs = _PlayMsOffsets.LocalRadar_Start;
    }
    else if (_CurrentCanvasType == CanvasTypes.Progress)
    {
        _PlayMs = _PlayMsOffsets.End - 8000;
    }
    else
    {
        _PlayMs -= 8000;
    }

    _IsSpeaking = false; // Force navigation

    UpdatePlayPosition();
};
var NavigateReset = function ()
{
    Navigate();
};
var Navigate = function (Offset)
{
    var LocalForecastScreenTexts = _WeatherParameters.LocalForecastScreenTexts;
    var Hazards = _WeatherParameters.WeatherHazardConditions.Hazards;
    var cnvTravelCitiesScroll = $("#cnvTravelCitiesScroll");
    var cnvHazardsScroll = $("#cnvHazardsScroll");

    if (Offset == 0)
    {
        _CurrentCanvasType = _FirstCanvasType;
    }
    else if (Offset != undefined)
    {
        switch (Offset)
        {
            case 1:
                switch (_CurrentCanvasType)
                {
                    case CanvasTypes.LocalForecast:
                        if (_WeatherParameters.Progress.WordedForecast == LoadStatuses.Loaded)
                        {
                            if (LocalForecastScreenTexts)
                            {
                                if (_UpdateLocalForecastIndex < LocalForecastScreenTexts.length - 1)
                                {
                                    UpdateLocalForecast(1);
                                    return;
                                }
                            }
                        }
                        break;


                    case CanvasTypes.TravelForecast:
                        if (_WeatherParameters.Progress.TravelForecast == LoadStatuses.Loaded)
                        {
                            if (_UpdateTravelCitiesY < cnvTravelCitiesScroll.height() - 289)
                            {
                                UpdateTravelCities(1);
                                return;
                            }
                        }
                        break;

                    case CanvasTypes.Hazards:
                        if (_WeatherParameters.Progress.Hazards == LoadStatuses.Loaded && Hazards.length > 0)
                        {
                            if (_UpdateHazardsY < cnvHazardsScroll.height())
                            {
                                UpdateHazards(1);
                                return;
                            }
                        }
                        break;

                    case CanvasTypes.LocalRadar:
                        if (_WeatherParameters.Progress.DopplerRadar == LoadStatuses.Loaded)
                        {
                            if (_DopplerRadarImageIndex > 0)
                            {
                                UpdateDopplarRadarImage(1);
                                return;
                            }
                        }
                        break;
                }

                break;

            case -1:
                switch (_CurrentCanvasType)
                {
                    case CanvasTypes.LocalForecast:
                        if (_WeatherParameters.Progress.WordedForecast == LoadStatuses.Loaded)
                        {
                            if (LocalForecastScreenTexts)
                            {
                                if (_UpdateLocalForecastIndex > 0)
                                {
                                    UpdateLocalForecast(-1);
                                    return;
                                }
                            }
                        }
                        break;


                    case CanvasTypes.TravelForecast:
                        if (_WeatherParameters.Progress.TravelForecast == LoadStatuses.Loaded)
                        {
                            if (_UpdateTravelCitiesY > 0)
                            {
                                UpdateTravelCities(-1);
                                return;
                            }
                        }
                        break;

                    case CanvasTypes.Hazards:
                        if (_WeatherParameters.Progress.Hazards == LoadStatuses.Loaded && Hazards.length > 0)
                        {
                            if (_UpdateHazardsY > 0)
                            {
                                UpdateHazards(-1);
                                return;
                            }
                        }
                        break;

                    case CanvasTypes.LocalRadar:
                        if (_WeatherParameters.Progress.DopplerRadar == LoadStatuses.Loaded)
                        {
                            if (_DopplerRadarImageIndex < (_DopplerRadarImageMax - 1))
                            {
                                UpdateDopplarRadarImage(-1);
                                return;
                            }
                        }
                        break;
                }

                break;
        }

        _CurrentCanvasType += Offset;
        if (_CurrentCanvasType > _LastCanvasType)
        {
            _CurrentCanvasType = _FirstCanvasType;
        }
        else if (_CurrentCanvasType < _FirstCanvasType)
        {
            _CurrentCanvasType = _LastCanvasType;
        }

    }

    //window.location.hash = "";

    switch (_CurrentCanvasType)
    {
        case CanvasTypes.Progress:
            //window.location.hash = "aProgress";
            canvasProgress.scrollIntoView();
            break;
        case CanvasTypes.CurrentWeather:
            if (_WeatherParameters.Progress.CurrentConditions != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aCurrentWeather";
            //canvasCurrentWeather[0].scrollIntoView();
            //canvasCurrentWeather[0].scrollIntoView(true);
            //$("body").scrollTop(canvasCurrentWeather.offset().top);
            //canvasCurrentWeather[0].parentNode.scrollTop = canvasCurrentWeather[0].offsetTop;
            canvasCurrentWeather.scrollIntoView();
            break;
        case CanvasTypes.LatestObservations:
            // TROY-FARM P25 (item 2): the click handler lets the tap
            // through when the LO table exists, so Navigate must too —
            // in P24 this second gate silently swallowed the tap even
            // when the menu row was (correctly) tapped.
            if (!_P25LoReady())
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aLatestObservations";
            canvasLatestObservations.scrollIntoView();
            break;
        case CanvasTypes.HourlyForecast:
            if (_WeatherParameters.Progress.HourlyForecast != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aHourlyForecast";
            canvasHourlyForecast.scrollIntoView();
            break;
        case CanvasTypes.DaypartForecast:
            if (_WeatherParameters.Progress.HourlyForecast != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasDaypartForecast.scrollIntoView();
            break;
        case CanvasTypes.TravelForecast:
            if (_WeatherParameters.Progress.TravelForecast != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            if (Offset == 1)
            {
                UpdateTravelCities(0);
            }
            else if (Offset == -1)
            {
                UpdateTravelCities(Infinity);
            }
            //window.location.hash = "aTravelForecast";
            canvasTravelForecast.scrollIntoView();
            break;
        case CanvasTypes.RegionalForecast1:
            if (_WeatherParameters.Progress.TomorrowsRegionalMap != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aRegionalForecast";
            canvasRegionalForecast1.scrollIntoView();
            break;
        case CanvasTypes.RegionalForecast2:
            if (_WeatherParameters.Progress.TomorrowsRegionalMap != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aRegionalForecast";
            canvasRegionalForecast2.scrollIntoView();
            break;
        case CanvasTypes.RegionalObservations:
            if (_WeatherParameters.Progress.CurrentRegionalMap != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aRegionalObservations";
            canvasRegionalObservations.scrollIntoView();
            break;
        case CanvasTypes.LocalForecast:
            if (_WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            if (Offset == 1)
            {
                UpdateLocalForecast(0);
            }
            else if (Offset == -1)
            {
                UpdateLocalForecast(Infinity);
            }
            //window.location.hash = "aLocalForecast";
            canvasLocalForecast.scrollIntoView();
            break;
        case CanvasTypes.MarineForecast:
            if (_WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded && _WeatherParameters.MarineForecast)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasMarineForecast.scrollIntoView();
            break;
        case CanvasTypes.AirQuality:
            if (_WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded && _WeatherParameters.AirQuality)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasAirQuality.scrollIntoView();
            break;
        case CanvasTypes.ExtendedForecast1:
            if (_WeatherParameters.Progress.FourDayForecast != LoadStatuses.Loaded && !_WeatherParameters._FarmForecastActive)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aExtendedForecast";
            canvasExtendedForecast1.scrollIntoView();
            break;
        case CanvasTypes.ExtendedForecast2:
            if (_WeatherParameters.Progress.FourDayForecast != LoadStatuses.Loaded && !_WeatherParameters._FarmForecastActive)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aExtendedForecast";
            canvasExtendedForecast2.scrollIntoView();
            break;
        case CanvasTypes.SpcOutlook:
            if (_WeatherParameters.Progress.SpcOutlook != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasSpcOutlook.scrollIntoView();
            break;
        case CanvasTypes.Almanac:
            if (_WeatherParameters.Progress.Almanac != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aAlmanac";
            canvasAlmanac.scrollIntoView();
            break;
        case CanvasTypes.AlmanacTides:
            if (_WeatherParameters.Progress.Almanac != LoadStatuses.Loaded && _WeatherParameters.WeatherTides)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            //window.location.hash = "aAlmanac";
            canvasAlmanacTides.scrollIntoView();
            break;
        case CanvasTypes.Outlook:
            if (_WeatherParameters.Progress.Almanac != LoadStatuses.Loaded && _WeatherParameters.Outlook)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasOutlook.scrollIntoView();
            break;
        case CanvasTypes.DailyHistory:
            if (_WeatherParameters.Progress.DailyHistory != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            canvasDailyHistory.scrollIntoView();
            break;
        case CanvasTypes.LocalRadar:
            if (_WeatherParameters.Progress.DopplerRadar != LoadStatuses.Loaded)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            if (Offset == 1)
            {
                UpdateDopplarRadarImage(0);
            }
            else if (Offset == -1)
            {
                UpdateDopplarRadarImage(Infinity);
            }
            //window.location.hash = "aLocalRadar";
            canvasLocalRadar.scrollIntoView();
            break;
        case CanvasTypes.SunsetCam:
            canvasSunsetCam.scrollIntoView();
            break;
        case CanvasTypes.Hazards:
            if (_WeatherParameters.Progress.Hazards != LoadStatuses.Loaded || Hazards.length == 0)
            {
                if (Offset) { Navigate(Offset); } return;
            }
            if (Offset == 1)
            {
                UpdateHazards(0);
            }
            else if (Offset == -1)
            {
                UpdateHazards(Infinity);
            }
            //window.location.hash = "aHazards";
            canvasHazards.scrollIntoView();
            break;
    }

    if (Math.floor(_CurrentPosition) != _CurrentCanvasType)
    {
        _CurrentPosition = _CurrentCanvasType;
    }

    if (_PreviousPosition != _CurrentPosition)
    {
        _PreviousPosition = _CurrentPosition;
    }

};

var _SyncIconOverlay = function (div, canvasEl)
{
    if (!div || !canvasEl) return;
    var r = canvasEl.getBoundingClientRect();
    if (!r.width) return;
    div.style.left = (r.left + window.scrollX) + "px";
    div.style.top = (r.top + window.scrollY) + "px";
    div.style.transform = "scale(" + (r.width / 640) + ")";
};
// TROY 2026-12-19: icon overlays (Hourly/Daypart/Travel/Extended) are
// absolutely positioned over a scrolling canvas column; without a
// periodic re-sync they drift out of place during scroll transitions
// and can vanish after a data refresh repopulates them. Re-sync every
// 250ms and show each overlay only while its own canvas is the
// current screen — icons stay in their spots, never leak or blink.
if (!window._IconOverlaySyncTimer)
{
    window._IconOverlaySyncTimer = window.setInterval(function ()
    {
        var _pairs = [
            ["divHourlyIcons", "canvasHourlyForecast", CanvasTypes.HourlyForecast],
            ["divDaypartIcons", "canvasDaypartForecast", CanvasTypes.DaypartForecast],
            ["divTravelIcons", "canvasTravelForecast", CanvasTypes.TravelForecast],
            ["divExtendedIcons1", "canvasExtendedForecast1", CanvasTypes.ExtendedForecast1],
            ["divExtendedIcons2", "canvasExtendedForecast2", CanvasTypes.ExtendedForecast2]
        ];
        for (var _i = 0; _i < _pairs.length; _i++)
        {
            var _div = document.getElementById(_pairs[_i][0]);
            var _can = document.getElementById(_pairs[_i][1]);
            if (!_div || !_can) continue;
            var _show = (typeof _CurrentCanvasType !== "undefined" && _CurrentCanvasType == _pairs[_i][2] &&
                _can.style.display != "none" && window.getComputedStyle(_can).display != "none");
            _div.style.display = _show ? "block" : "none";
            if (_show) _SyncIconOverlay(_div, _can);
        }
    }, 250);
}
$.fn.scrollIntoView = function ()
{
    var _self = this;

    // TROY-FARM Sunset Beach cam overlay: the YouTube iframe sits over
    // the cam canvas only while that page is showing; src loads lazily
    // on first visit and then keeps playing.
    var _hIcons = document.getElementById("divHourlyIcons");
    if (_hIcons) { _hIcons.style.display = (_self[0] && _self[0].id == "canvasHourlyForecast") ? "block" : "none"; _SyncIconOverlay(_hIcons, document.getElementById("canvasHourlyForecast")); }
    var _dIcons = document.getElementById("divDaypartIcons");
    if (_dIcons) { _dIcons.style.display = (_self[0] && _self[0].id == "canvasDaypartForecast") ? "block" : "none"; _SyncIconOverlay(_dIcons, document.getElementById("canvasDaypartForecast")); }
    var _tIcons = document.getElementById("divTravelIcons");
    if (_tIcons) { _tIcons.style.display = (_self[0] && _self[0].id == "canvasTravelForecast") ? "block" : "none"; _SyncIconOverlay(_tIcons, document.getElementById("canvasTravelForecast")); }
    var _e1Icons = document.getElementById("divExtendedIcons1");
    if (_e1Icons) { _e1Icons.style.display = (_self[0] && _self[0].id == "canvasExtendedForecast1") ? "block" : "none"; _SyncIconOverlay(_e1Icons, document.getElementById("canvasExtendedForecast1")); }
    var _e2Icons = document.getElementById("divExtendedIcons2");
    if (_e2Icons) { _e2Icons.style.display = (_self[0] && _self[0].id == "canvasExtendedForecast2") ? "block" : "none"; _SyncIconOverlay(_e2Icons, document.getElementById("canvasExtendedForecast2")); }
    var _camOverlay = document.getElementById("divSunsetCam");
    if (_camOverlay)
    {
        var _isCam = (_self[0] && _self[0].id == "canvasSunsetCam");
        _camOverlay.style.display = _isCam ? "block" : "none";
        if (_isCam)
        {
            // Kiosk/stream: YouTube bot-checks the stream computer and
            // the embed broadcasts a sign-in prompt (2026-12-12). There
            // show the official live thumbnail still, refreshed 10s;
            // phone/browser keeps the working embed.
            if (/[?&]kiosk=true/.test(window.location.search))
            {
                var _camFrame2 = document.getElementById("iframeSunsetCam");
                if (_camFrame2) _camFrame2.remove();
                var _still = document.getElementById("imgSunsetCamStill");
                if (_still)
                {
                    _still.style.display = "block";
                    var _refreshStill = function () { _still.src = "https://i.ytimg.com/vi/8e3gfzRQNqA/maxresdefault_live.jpg?t=" + Date.now(); };
                    _refreshStill();
                    if (!window._sunsetStillTimer) window._sunsetStillTimer = setInterval(_refreshStill, 10000);
                }
            }
            else
            {
                var _camFrame = document.getElementById("iframeSunsetCam");
                if (_camFrame && !_camFrame.getAttribute("src"))
                {
                    _camFrame.setAttribute("src", "https://www.youtube-nocookie.com/embed/8e3gfzRQNqA?autoplay=1&mute=1&playsinline=1&rel=0");
                }
            }
        }
    }
    var date = new Date();
    var OkToFadeOut = true;

    //if ((date.getTime() - _LastDateScrolledIntoView.getTime()) < 600)
    //{
    //    OkToFadeOut = false;
    //}
    //_LastDateScrolledIntoView = date;

    //$("body").scrollTop(this.offset().top);

    $(_WeatherParameters.WeatherCanvases).each(function ()
    {
        var WeatherCanvas = $(this);

        if (WeatherCanvas[0] != _self[0])
        {
            if (WeatherCanvas.css("display") != "none")
            {
                // TROY 2026-12-20 6:53 PM: hard cut, no fade. The
                // fadeOut left the previous page (last Farm Forecast
                // page) ghosting over the next (Extended) -- Troy
                // saw them overlapped. Previous page hides instantly.
                WeatherCanvas.stop(true, false);
                WeatherCanvas.css("z-index", "");
                WeatherCanvas.css("opacity", "");
                WeatherCanvas.hide();
            }
        }
        else
        {
            if (WeatherCanvas.css("display") == "none")
            {
                WeatherCanvas.css("z-index", "");
                WeatherCanvas.show();
                //WeatherCanvas.show({
                //    progress: function ()
                //    {
                //        UpdateWeatherCanvas(_WeatherParameters, WeatherCanvas);
                //    },
                //});
            }
            WeatherCanvas.stop();
            WeatherCanvas.css("opacity", "");
            UpdateWeatherCanvas(_WeatherParameters, WeatherCanvas);
        }
    });

    // Re-sync icon overlays now the target canvas is visible: the
    // sync at the top ran while it was still display:none (rect
    // width 0), leaving icons misplaced for the first ~250ms.
    [["divHourlyIcons", "canvasHourlyForecast"],
     ["divDaypartIcons", "canvasDaypartForecast"],
     ["divTravelIcons", "canvasTravelForecast"],
     ["divExtendedIcons1", "canvasExtendedForecast1"],
     ["divExtendedIcons2", "canvasExtendedForecast2"]].forEach(function (_pr)
    {
        var _d = document.getElementById(_pr[0]);
        if (_d && _self[0] && _self[0].id == _pr[1])
        {
            _d.style.display = "block";
            _SyncIconOverlay(_d, document.getElementById(_pr[1]));
        }
    });

    _RefreshGifs = true;
    window.setTimeout(function () { _RefreshGifs = false; }, 200);

};


var _PlayInterval = 100;
var _PlayMs = 0;
// TROY 2026-12-22 smooth Hourly/Travel scroll: the play clock ticks
// every 100ms, so scrolling pages stepped 5-6px at 10fps. Each tick
// stamps its play position + wall time; a requestAnimationFrame loop
// (below NavigatePlayToggle) interpolates between ticks at the same
// speeds, so rows glide ~1px/frame instead of stepping.
var _SmoothTickPlayMs = null;
var _SmoothTickAt = 0;
var _PlayMsOffsets = {
    Start: 0,
    End: 0,
    Length: 0,
    CurrentWeather_Start: 0,
    CurrentWeather_End: 13000,
    CurrentWeather_Length: 13000,
    CurrentWeather_Loaded: false,
    LatestObservations_Start: 0,
    LatestObservations_End: 0,
    LatestObservations_Length: 13000,
    LatestObservations_Loaded: false,
    HourlyForecast_Start: 0,
    HourlyForecast_End: 0,
    HourlyForecast_Length: 34600,
    HourlyForecast_Loaded: false,
    DaypartForecast_Start: 0,
    DaypartForecast_End: 0,
    DaypartForecast_Length: 13000,
    DaypartForecast_Loaded: false,
    TravelForecast_Start: 0,
    TravelForecast_End: 0,
    // TROY-FARM (2026-11-23): 60s, not 8s — the restored scroll (3s wait,
    // then 3px/100ms over a 1,439px list) needs ~51s to show all 24
    // cities; at 8s only the first ~6 would ever appear and the list
    // restarts each cycle. The pre-P28 slot was 60s. Other screens
    // keep their 8s dwell.
    TravelForecast_Length: 30000,
    TravelForecast_Loaded: false,
    RegionalForecast1_Start: 0,
    RegionalForecast1_End: 0,
    RegionalForecast1_Length: 13000,
    RegionalForecast1_Loaded: false,
    RegionalForecast2_Start: 0,
    RegionalForecast2_End: 0,
    RegionalForecast2_Length: 13000,
    RegionalForecast2_Loaded: false,
    RegionalObservations_Start: 0,
    RegionalObservations_End: 0,
    RegionalObservations_Length: 13000,
    RegionalObservations_Loaded: false,
    LocalForecast_Start: 0,
    LocalForecast_End: 0,
    LocalForecast_Length: 0,
    LocalForecast_Loaded: false,
    MarineForecast_Start: 0,
    MarineForecast_End: 0,
    MarineForecast_Length: 13000,
    MarineForecast_Loaded: false,
    AirQuality_Start: 0,
    AirQuality_End: 0,
    AirQuality_Length: 13000,
    AirQuality_Loaded: false,
    ExtendedForecast1_Start: 0,
    ExtendedForecast1_End: 0,
    ExtendedForecast1_Length: 13000,
    ExtendedForecast1_Loaded: false,
    ExtendedForecast2_Start: 0,
    ExtendedForecast2_End: 0,
    ExtendedForecast2_Length: 13000,
    ExtendedForecast2_Loaded: false,
    SpcOutlook_Start: 0,
    SpcOutlook_End: 0,
    SpcOutlook_Length: 13000,
    SpcOutlook_Loaded: false,
    Almanac_Start: 0,
    Almanac_End: 0,
    Almanac_Length: 13000,
    Almanac_Loaded: false,
    AlmanacTides_Start: 0,
    AlmanacTides_End: 0,
    AlmanacTides_Length: 13000,
    AlmanacTides_Loaded: false,
    Outlook_Start: 0,
    Outlook_End: 0,
    Outlook_Length: 13000,
    Outlook_Loaded: false,
    DailyHistory_Start: 0,
    DailyHistory_End: 0,
    DailyHistory_Length: 13000,
    DailyHistory_Loaded: false,
    LocalRadar_Start: 0,
    LocalRadar_End: 0,
    LocalRadar_Length: 12000,
    LocalRadar_Loaded: false,
    SunsetCam_Start: 0,
    SunsetCam_End: 0,
    SunsetCam_Length: 18000,
    SunsetCam_Loaded: false,
    Hazards_Start: 0,
    Hazards_End: 0,
    Hazards_Length: 0,
    Hazards_Loaded: false,
}

var AssignPlayMsOffsets = function (CalledFromProgress)
{
    var LocalForecastScreenTexts = _WeatherParameters.LocalForecastScreenTexts;
    var cnvTravelCitiesScroll = $("#cnvTravelCitiesScroll");
    var cnvHazardsScroll = $("#cnvHazardsScroll");
    var Hazards = _WeatherParameters.WeatherHazardConditions.Hazards;
    var Progress = _WeatherParameters.Progress;

    //CurrentWeather
    _PlayMsOffsets.CurrentWeather_Start = 0
    if (Progress.CurrentConditions == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.LatestObservations_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.LatestObservations_Length = 0;
    }
    _PlayMsOffsets.CurrentWeather_End = _PlayMsOffsets.CurrentWeather_Start + _PlayMsOffsets.LatestObservations_Length;

    //LatestObservations
    _PlayMsOffsets.LatestObservations_Start = _PlayMsOffsets.CurrentWeather_End;
    // TROY-FARM P25 (item 2): give LO its cycle slot whenever the
    // table exists, not only when progress says Loaded.
    if (_P25LoReady())
    {
        _PlayMsOffsets.LatestObservations_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.LatestObservations_Length = 0;
    }
    _PlayMsOffsets.LatestObservations_End = _PlayMsOffsets.LatestObservations_Start + _PlayMsOffsets.LatestObservations_Length;

    //HourlyForecast
    _PlayMsOffsets.HourlyForecast_Start = _PlayMsOffsets.LatestObservations_End;
    if (Progress.HourlyForecast == LoadStatuses.Loaded)
    {
        // TROY-FARM P28 rebuild: hourly list scrolls continuously (see
        // _P28DrawHourly); slot 30s (was 36s) — TROY 2026-11-22 speed-up,
        // like Channel/International.
        _PlayMsOffsets.HourlyForecast_Length = 34600;
    }
    else
    {
        _PlayMsOffsets.HourlyForecast_Length = 0;
    }
    _PlayMsOffsets.HourlyForecast_End = _PlayMsOffsets.HourlyForecast_Start + _PlayMsOffsets.HourlyForecast_Length;

    //DaypartForecast (Troy 2026-12-18, like netbymatt, after Hourly)
    _PlayMsOffsets.DaypartForecast_Start = _PlayMsOffsets.HourlyForecast_End;
    _PlayMsOffsets.DaypartForecast_Length = (Progress.HourlyForecast == LoadStatuses.Loaded) ? 13000 : 0;
    _PlayMsOffsets.DaypartForecast_End = _PlayMsOffsets.DaypartForecast_Start + _PlayMsOffsets.DaypartForecast_Length;

    //TravelForecast
    _PlayMsOffsets.TravelForecast_Start = _PlayMsOffsets.DaypartForecast_End;
    if (Progress.TravelForecast == LoadStatuses.Loaded)
    {
        // TROY-FARM (2026-11-23): 60s so the full 24-city scroll fits
        // (see the defaults comment above); 0 when not loaded.
        _PlayMsOffsets.TravelForecast_Length = 30000;
    }
    else
    {
        _PlayMsOffsets.TravelForecast_Length = 0;
    }
    _PlayMsOffsets.TravelForecast_End = _PlayMsOffsets.TravelForecast_Start + _PlayMsOffsets.TravelForecast_Length;

    //RegionalForecast1
    _PlayMsOffsets.RegionalForecast1_Start = _PlayMsOffsets.TravelForecast_End;
    if (Progress.TomorrowsRegionalMap == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.RegionalForecast1_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.RegionalForecast1_Length = 0;
    }
    _PlayMsOffsets.RegionalForecast1_End = _PlayMsOffsets.RegionalForecast1_Start + _PlayMsOffsets.RegionalForecast1_Length;

    //RegionalForecast2
    _PlayMsOffsets.RegionalForecast2_Start = _PlayMsOffsets.RegionalForecast1_End;
    if (Progress.TomorrowsRegionalMap == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.RegionalForecast2_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.RegionalForecast2_Length = 0;
    }
    _PlayMsOffsets.RegionalForecast2_End = _PlayMsOffsets.RegionalForecast2_Start + _PlayMsOffsets.RegionalForecast2_Length;

    //RegionalObservations
    _PlayMsOffsets.RegionalObservations_Start = _PlayMsOffsets.RegionalForecast2_End;
    if (Progress.CurrentRegionalMap == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.RegionalObservations_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.RegionalObservations_Length = 0;
    }
    _PlayMsOffsets.RegionalObservations_End = _PlayMsOffsets.RegionalObservations_Start + _PlayMsOffsets.RegionalObservations_Length;

    //LocalForecast
    _PlayMsOffsets.LocalForecast_Start = _PlayMsOffsets.RegionalObservations_End;
    if (Progress.WordedForecast == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.LocalForecast_Length = LocalForecastScreenTexts.length * 13000;
    }
    else
    {
        _PlayMsOffsets.LocalForecast_Length = 0;
    }
    _PlayMsOffsets.LocalForecast_End = _PlayMsOffsets.LocalForecast_Start + _PlayMsOffsets.LocalForecast_Length;

    //Marine Forecast
    _PlayMsOffsets.MarineForecast_Start = _PlayMsOffsets.LocalForecast_End;
    if (Progress.WordedForecast == LoadStatuses.Loaded && _WeatherParameters.MarineForecast)
    {
        _PlayMsOffsets.MarineForecast_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.MarineForecast_Length = 0;
    }
    _PlayMsOffsets.MarineForecast_End = _PlayMsOffsets.MarineForecast_Start + _PlayMsOffsets.MarineForecast_Length;

    //Air Quality
    _PlayMsOffsets.AirQuality_Start = _PlayMsOffsets.MarineForecast_End;
    if (Progress.WordedForecast == LoadStatuses.Loaded && _WeatherParameters.AirQuality)
    {
        _PlayMsOffsets.AirQuality_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.AirQuality_Length = 0;
    }
    _PlayMsOffsets.AirQuality_End = _PlayMsOffsets.AirQuality_Start + _PlayMsOffsets.AirQuality_Length;

    //ExtendedForecast1
    _PlayMsOffsets.ExtendedForecast1_Start = _PlayMsOffsets.AirQuality_End;
    if (Progress.FourDayForecast == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.ExtendedForecast1_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.ExtendedForecast1_Length = 0;
    }
    _PlayMsOffsets.ExtendedForecast1_End = _PlayMsOffsets.ExtendedForecast1_Start + _PlayMsOffsets.ExtendedForecast1_Length;

    //ExtendedForecast2
    _PlayMsOffsets.ExtendedForecast2_Start = _PlayMsOffsets.ExtendedForecast1_End;
    if (Progress.FourDayForecast == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.ExtendedForecast2_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.ExtendedForecast2_Length = 0;
    }
    _PlayMsOffsets.ExtendedForecast2_End = _PlayMsOffsets.ExtendedForecast2_Start + _PlayMsOffsets.ExtendedForecast2_Length;

    //SpcOutlook
    _PlayMsOffsets.SpcOutlook_Start = _PlayMsOffsets.ExtendedForecast2_End;
    if (Progress.SpcOutlook == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.SpcOutlook_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.SpcOutlook_Length = 0;
    }
    _PlayMsOffsets.SpcOutlook_End = _PlayMsOffsets.SpcOutlook_Start + _PlayMsOffsets.SpcOutlook_Length;

    //Almanac
    _PlayMsOffsets.Almanac_Start = _PlayMsOffsets.SpcOutlook_End;
    if (Progress.Almanac == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.Almanac_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.Almanac_Length = 0;
    }
    _PlayMsOffsets.Almanac_End = _PlayMsOffsets.Almanac_Start + _PlayMsOffsets.Almanac_Length;

    //Almanac (Tides)
    _PlayMsOffsets.AlmanacTides_Start = _PlayMsOffsets.Almanac_End;
    if (Progress.Almanac == LoadStatuses.Loaded && _WeatherParameters.WeatherTides)
    {
        _PlayMsOffsets.AlmanacTides_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.AlmanacTides_Length = 0;
    }
    _PlayMsOffsets.AlmanacTides_End = _PlayMsOffsets.AlmanacTides_Start + _PlayMsOffsets.AlmanacTides_Length;

    //Outlook
    _PlayMsOffsets.Outlook_Start = _PlayMsOffsets.AlmanacTides_End;
    if (Progress.Almanac == LoadStatuses.Loaded && _WeatherParameters.Outlook)
    {
        _PlayMsOffsets.Outlook_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.Outlook_Length = 0;
    }
    _PlayMsOffsets.Outlook_End = _PlayMsOffsets.Outlook_Start + _PlayMsOffsets.Outlook_Length;

    //DailyHistory
    _PlayMsOffsets.DailyHistory_Start = _PlayMsOffsets.Outlook_End;
    if (Progress.DailyHistory == LoadStatuses.Loaded && _WeatherParameters.DailyHistory)
    {
        _PlayMsOffsets.DailyHistory_Length = 13000;
    }
    else
    {
        _PlayMsOffsets.DailyHistory_Length = 0;
    }
    _PlayMsOffsets.DailyHistory_End = _PlayMsOffsets.DailyHistory_Start + _PlayMsOffsets.DailyHistory_Length;

    //LocalRadar
    _PlayMsOffsets.LocalRadar_Start = _PlayMsOffsets.DailyHistory_End;
    if (Progress.DopplerRadar == LoadStatuses.Loaded)
    {
        _PlayMsOffsets.LocalRadar_Length = 12000;
    }
    else
    {
        _PlayMsOffsets.LocalRadar_Length = 0;
    }
    _PlayMsOffsets.LocalRadar_End = _PlayMsOffsets.LocalRadar_Start + _PlayMsOffsets.LocalRadar_Length;

    //SunsetCam — always in the cycle, 18s dwell (Troy 2026-12-12)
    _PlayMsOffsets.SunsetCam_Start = _PlayMsOffsets.LocalRadar_End;
    _PlayMsOffsets.SunsetCam_Length = 18000;
    _PlayMsOffsets.SunsetCam_End = _PlayMsOffsets.SunsetCam_Start + _PlayMsOffsets.SunsetCam_Length;

    //Hazards
    _PlayMsOffsets.Hazards_Start = _PlayMsOffsets.SunsetCam_End;
    if (Progress.Hazards == LoadStatuses.Loaded && Hazards.length > 0)
    {
        _PlayMsOffsets.Hazards_Length = (((385 + cnvHazardsScroll.height()) / 385) * 13000) + 3000;
    }
    else
    {
        _PlayMsOffsets.Hazards_Length = 0;
    }
    _PlayMsOffsets.Hazards_End = _PlayMsOffsets.Hazards_Start + _PlayMsOffsets.Hazards_Length;

    //Global offsets
    _PlayMsOffsets.Start = 0;
    _PlayMsOffsets.End = _PlayMsOffsets.Hazards_End;
    _PlayMsOffsets.Length = _PlayMsOffsets.Hazards_End;

    // Update the Play Position
    if (CalledFromProgress)
    {
        if (Progress.CurrentConditions == LoadStatuses.Loaded && _PlayMsOffsets.CurrentWeather_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.CurrentWeather_End)
            //if (_PlayMs <= _PlayMsOffsets.CurrentWeather_Start
            //if (_PlayMs < _PlayMsOffsets.CurrentWeather_End)
            if (_CurrentCanvasType > CanvasTypes.CurrentWeather)
            {
                _PlayMs += _PlayMsOffsets.CurrentWeather_Length;
            }
            _PlayMsOffsets.CurrentWeather_Loaded = true;
        }
        // TROY-FARM P25 (item 2): same ready check as the offsets
        // above — a late-arriving LO table still earns its slot.
        if (_P25LoReady() && _PlayMsOffsets.LatestObservations_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.LatestObservations_End)
            //if (_PlayMs <= _PlayMsOffsets.LatestObservations_Start)
            //if (_PlayMs < _PlayMsOffsets.LatestObservations_End)
            if (_CurrentCanvasType > CanvasTypes.LatestObservations)
            {
                _PlayMs += _PlayMsOffsets.LatestObservations_Length;
            }
            _PlayMsOffsets.LatestObservations_Loaded = true;
        }
        if (Progress.HourlyForecast == LoadStatuses.Loaded && _PlayMsOffsets.HourlyForecast_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.HourlyForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.HourlyForecast_Start)
            //if (_PlayMs < _PlayMsOffsets.HourlyForecast_End)
            if (_CurrentCanvasType > CanvasTypes.HourlyForecast)
            {
                _PlayMs += _PlayMsOffsets.HourlyForecast_Length;
            }
            _PlayMsOffsets.HourlyForecast_Loaded = true;
        }
        if (Progress.TravelForecast == LoadStatuses.Loaded && _PlayMsOffsets.TravelForecast_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.TravelForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.TravelForecast_Start)
            //if (_PlayMs < _PlayMsOffsets.TravelForecast_End)
            if (_CurrentCanvasType > CanvasTypes.TravelForecast)
            {
                _PlayMs += _PlayMsOffsets.TravelForecast_Length;
            }
            _PlayMsOffsets.TravelForecast_Loaded = true;
        }
        if (Progress.TomorrowsRegionalMap == LoadStatuses.Loaded && _PlayMsOffsets.RegionalForecast1_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.RegionalForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.RegionalForecast_Start)
            //if (_PlayMs < _PlayMsOffsets.RegionalForecast_End)
            if (_CurrentCanvasType > CanvasTypes.RegionalForecast1)
            {
                _PlayMs += _PlayMsOffsets.RegionalForecast1_Length;
            }
            _PlayMsOffsets.RegionalForecast1_Loaded = true;
        }
        if (Progress.TomorrowsRegionalMap == LoadStatuses.Loaded && _PlayMsOffsets.RegionalForecast2_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.RegionalForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.RegionalForecast_Start)
            //if (_PlayMs < _PlayMsOffsets.RegionalForecast_End)
            if (_CurrentCanvasType > CanvasTypes.RegionalForecast2)
            {
                _PlayMs += _PlayMsOffsets.RegionalForecast2_Length;
            }
            _PlayMsOffsets.RegionalForecast2_Loaded = true;
        }
        if (Progress.CurrentRegionalMap == LoadStatuses.Loaded && _PlayMsOffsets.RegionalObservations_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.RegionalObservations_End)
            //if (_PlayMs <= _PlayMsOffsets.RegionalObservations_Start)
            //if (_PlayMs < _PlayMsOffsets.RegionalObservations_End)
            if (_CurrentCanvasType > CanvasTypes.RegionalObservations)
            {
                _PlayMs += _PlayMsOffsets.RegionalObservations_Length;
            }
            _PlayMsOffsets.RegionalObservations_Loaded = true;
        }
        if (Progress.WordedForecast == LoadStatuses.Loaded && _PlayMsOffsets.LocalForecast_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.LocalForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.LocalForecast_Start)
            //if (_PlayMs < _PlayMsOffsets.LocalForecast_Start)
            if (_CurrentCanvasType > CanvasTypes.LocalForecast)
            {
                _PlayMs += _PlayMsOffsets.LocalForecast_Length;
            }
            _PlayMsOffsets.LocalForecast_Loaded = true;
        }
        if (Progress.WordedForecast == LoadStatuses.Loaded && _PlayMsOffsets.MarineForecast_Loaded == false && _WeatherParameters.MarineForecast)
        {
            if (_CurrentCanvasType > CanvasTypes.MarineForecast)
            {
                _PlayMs += _PlayMsOffsets.MarineForecast_Length;
            }
            _PlayMsOffsets.MarineForecast_Loaded = true;
        }
        if (Progress.WordedForecast == LoadStatuses.Loaded && _PlayMsOffsets.AirQuality_Loaded == false && _WeatherParameters.AirQuality)
        {
            if (_CurrentCanvasType > CanvasTypes.AirQuality)
            {
                _PlayMs += _PlayMsOffsets.AirQuality_Length;
            }
            _PlayMsOffsets.AirQuality_Loaded = true;
        }
        if (Progress.FourDayForecast == LoadStatuses.Loaded && _PlayMsOffsets.ExtendedForecast1_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.ExtendedForecast_End)
            //if (_PlayMs <= _PlayMsOffsets.ExtendedForecast_Start)
            //if (_PlayMs > _PlayMsOffsets.ExtendedForecast_Start)
            if (_CurrentCanvasType > CanvasTypes.ExtendedForecast1)
            {
                _PlayMs += _PlayMsOffsets.ExtendedForecast1_Length;
            }
            _PlayMsOffsets.ExtendedForecast1_Loaded = true;
        }
        if (Progress.FourDayForecast == LoadStatuses.Loaded && _PlayMsOffsets.ExtendedForecast2_Loaded == false)
        {
            if (_CurrentCanvasType > CanvasTypes.ExtendedForecast2)
            {
                _PlayMs += _PlayMsOffsets.ExtendedForecast2_Length;
            }
            _PlayMsOffsets.ExtendedForecast2_Loaded = true;
        }
        if (Progress.SpcOutlook == LoadStatuses.Loaded && _PlayMsOffsets.SpcOutlook_Loaded == false)
        {
            if (_CurrentCanvasType > CanvasTypes.SpcOutlook)
            {
                _PlayMs += _PlayMsOffsets.SpcOutlook_Length;
            }
            _PlayMsOffsets.SpcOutlook_Loaded = true;
        }
        if (Progress.Almanac == LoadStatuses.Loaded && _PlayMsOffsets.Almanac_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.Almanac_End)
            //if (_PlayMs <= _PlayMsOffsets.Almanac_Start)
            //if (_PlayMs > _PlayMsOffsets.Almanac_Start)
            if (_CurrentCanvasType > CanvasTypes.Almanac)
            {
                _PlayMs += _PlayMsOffsets.Almanac_Length;
            }
            _PlayMsOffsets.Almanac_Loaded = true;
        }
        if (Progress.Almanac == LoadStatuses.Loaded && _PlayMsOffsets.AlmanacTides_Loaded == false && _WeatherParameters.WeatherTides)
        {
            if (_CurrentCanvasType > CanvasTypes.AlmanacTides)
            {
                _PlayMs += _PlayMsOffsets.AlmanacTides_Length;
            }
            _PlayMsOffsets.AlmanacTides_Loaded = true;
        }
        if (Progress.Almanac == LoadStatuses.Loaded && _PlayMsOffsets.Outlook_Loaded == false && _WeatherParameters.Outlook)
        {
            if (_CurrentCanvasType > CanvasTypes.Outlook)
            {
                _PlayMs += _PlayMsOffsets.Outlook_Length;
            }
            _PlayMsOffsets.Outlook_Loaded = true;
        }
        if (Progress.DailyHistory == LoadStatuses.Loaded && _PlayMsOffsets.DailyHistory_Loaded == false && _WeatherParameters.DailyHistory)
        {
            if (_CurrentCanvasType > CanvasTypes.DailyHistory)
            {
                _PlayMs += _PlayMsOffsets.DailyHistory_Length;
            }
            _PlayMsOffsets.DailyHistory_Loaded = true;
        }
        if (Progress.DopplerRadar == LoadStatuses.Loaded && _PlayMsOffsets.LocalRadar_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.LocalRadar_End)
            //if (_PlayMs <= _PlayMsOffsets.LocalRadar_Start)
            //if (_PlayMs > _PlayMsOffsets.LocalRadar_Start)
            if (_CurrentCanvasType > CanvasTypes.LocalRadar)
            {
                _PlayMs += _PlayMsOffsets.LocalRadar_Length;
            }
            _PlayMsOffsets.LocalRadar_Loaded = true;
        }
        if (Progress.Hazards == LoadStatuses.Loaded && _PlayMsOffsets.Hazards_Loaded == false)
        {
            //if (_PlayMs > _PlayMsOffsets.Hazards_End)
            //if (_PlayMs <= _PlayMsOffsets.Hazards_Start)
            //if (_PlayMs > _PlayMsOffsets.Hazards_Start)
            if (_CurrentCanvasType > CanvasTypes.Hazards)
            {
                _PlayMs += _PlayMsOffsets.Hazards_Length;
            }
            _PlayMsOffsets.Hazards_Loaded = true;
        }
    }
    else
    {
        switch (_CurrentCanvasType)
        {
            case CanvasTypes.Progress:
                _PlayMs = 0;
                break;
            case CanvasTypes.CurrentWeather:
                _PlayMs = _PlayMsOffsets.CurrentWeather_Start;
                break;
            case CanvasTypes.LatestObservations:
                _PlayMs = _PlayMsOffsets.LatestObservations_Start;
                break;
            case CanvasTypes.HourlyForecast:
                _PlayMs = _PlayMsOffsets.HourlyForecast_Start;
                break;
            case CanvasTypes.DaypartForecast:
                _PlayMs = _PlayMsOffsets.DaypartForecast_Start;
                break;
            case CanvasTypes.TravelForecast:
                _PlayMs = _PlayMsOffsets.TravelForecast_Start;
                break;
            case CanvasTypes.RegionalForecast1:
                _PlayMs = _PlayMsOffsets.RegionalForecast1_Start;
                break;
            case CanvasTypes.RegionalForecast2:
                _PlayMs = _PlayMsOffsets.RegionalForecast2_Start;
                break;
            case CanvasTypes.RegionalObservations:
                _PlayMs = _PlayMsOffsets.RegionalObservations_Start;
                break;
            case CanvasTypes.LocalForecast:
                _PlayMs = _PlayMsOffsets.LocalForecast_Start;
                break;
            case CanvasTypes.MarineForecast:
                _PlayMs = _PlayMsOffsets.MarineForecast_Start;
                break;
            case CanvasTypes.AirQuality:
                _PlayMs = _PlayMsOffsets.AirQuality_Start;
                break;
            case CanvasTypes.ExtendedForecast1:
                _PlayMs = _PlayMsOffsets.ExtendedForecast1_Start;
                break;
            case CanvasTypes.ExtendedForecast2:
                _PlayMs = _PlayMsOffsets.ExtendedForecast2_Start;
                break;
            case CanvasTypes.SpcOutlook:
                _PlayMs = _PlayMsOffsets.SpcOutlook_Start;
                break;
            case CanvasTypes.Almanac:
                _PlayMs = _PlayMsOffsets.Almanac_Start;
                break;
            case CanvasTypes.AlmanacTides:
                _PlayMs = _PlayMsOffsets.AlmanacTides_Start;
                break;
            case CanvasTypes.Outlook:
                _PlayMs = _PlayMsOffsets.Outlook_Start;
                break;
            case CanvasTypes.DailyHistory:
                _PlayMs = _PlayMsOffsets.DailyHistory_Start;
                break;
            case CanvasTypes.LocalRadar:
                _PlayMs = _PlayMsOffsets.LocalRadar_Start;
                break;
            case CanvasTypes.SunsetCam:
                _PlayMs = _PlayMsOffsets.SunsetCam_Start;
                break;
            case CanvasTypes.Hazards:
                _PlayMs = _PlayMsOffsets.Hazards_Start;
                break;
        }
    }

};

var UpdatePlayPosition = function ()
{
    var LocalForecastScreenTexts = _WeatherParameters.LocalForecastScreenTexts;
    var cnvTravelCitiesScroll = $("#cnvTravelCitiesScroll");
    var cnvHazardsScroll = $("#cnvHazardsScroll");
    var Hazards = _WeatherParameters.WeatherHazardConditions.Hazards;
    var Progress = _WeatherParameters.Progress;
    var SubMs;

    var PrevPlayMs = _PlayMs;
    var PrevCanvasType = _CurrentCanvasType;
    var PrevPosition = _CurrentPosition;
    var PrevUpdateLocalForecastIndex = _UpdateLocalForecastIndex;

    if (_PlayMs < _PlayMsOffsets.Start)
    {
        _PlayMs = _PlayMsOffsets.End + _PlayMs;
    }
    else if (_PlayMs >= _PlayMsOffsets.End)
    {
        _PlayMs = _PlayMs - _PlayMsOffsets.End;
    }

    if (_PlayMs >= _PlayMsOffsets.CurrentWeather_Start && _PlayMs < _PlayMsOffsets.CurrentWeather_End)
    {
        _CurrentCanvasType = CanvasTypes.CurrentWeather;
        _CurrentPosition = _CurrentCanvasType;

    }
    else if (_PlayMs >= _PlayMsOffsets.LatestObservations_Start && _PlayMs < _PlayMsOffsets.LatestObservations_End)
    {
        _CurrentCanvasType = CanvasTypes.LatestObservations;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.HourlyForecast_Start && _PlayMs < _PlayMsOffsets.HourlyForecast_End)
    {
        _CurrentCanvasType = CanvasTypes.HourlyForecast;
        _CurrentPosition = _CurrentCanvasType;
        SubMs = _PlayMs - _PlayMsOffsets.HourlyForecast_Start;

        // TROY 2026-12-24: smooth-scroll loop owns Hourly drawing;
        // the 100ms tick redrawing behind it made rows step back.
    }
    else if (_PlayMs >= _PlayMsOffsets.DaypartForecast_Start && _PlayMs < _PlayMsOffsets.DaypartForecast_End)
    {
        _CurrentCanvasType = CanvasTypes.DaypartForecast;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.TravelForecast_Start && _PlayMs < _PlayMsOffsets.TravelForecast_End)
    {
        _CurrentCanvasType = CanvasTypes.TravelForecast;
        _CurrentPosition = _CurrentCanvasType;
        SubMs = _PlayMs - _PlayMsOffsets.TravelForecast_Start;

        // Wait 3 seconds and then start scrolling.
        if (SubMs < 3000)
        {
            _UpdateTravelCitiesY = 0;
        }
        if (SubMs >= 3000)
        {
            //y += 1;
            // TROY-FARM perf (2026-12-12, Troy: Travel Cities
            // "running pretty slow"): 6px/tick = 60px/s, same
            // crawl as Hourly Forecast (was 30px/s over a 60s slot).
            _UpdateTravelCitiesY = 6 * ((SubMs - 3000) / _PlayInterval);
        }
        if (_UpdateTravelCitiesY > cnvTravelCitiesScroll.height() - 289)
        {
            _UpdateTravelCitiesY = cnvTravelCitiesScroll.height() - 289;

            // Wait 10 seconds and start all over.
        }

        //_CurrentPosition += Math.floor(_UpdateTravelCitiesY / 72) / 10;

        // TROY 2026-12-24: smooth-scroll loop owns Travel drawing;
        // tick redraw behind it froze/stepped the rows.
    }
    else if (_PlayMs >= _PlayMsOffsets.RegionalForecast1_Start && _PlayMs < _PlayMsOffsets.RegionalForecast1_End)
    {
        _CurrentCanvasType = CanvasTypes.RegionalForecast1;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.RegionalForecast2_Start && _PlayMs < _PlayMsOffsets.RegionalForecast2_End)
    {
        _CurrentCanvasType = CanvasTypes.RegionalForecast2;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.RegionalObservations_Start && _PlayMs < _PlayMsOffsets.RegionalObservations_End)
    {
        _CurrentCanvasType = CanvasTypes.RegionalObservations;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.LocalForecast_Start && _PlayMs < _PlayMsOffsets.LocalForecast_End)
    {
        _CurrentCanvasType = CanvasTypes.LocalForecast;
        _CurrentPosition = _CurrentCanvasType;
        SubMs = _PlayMs - _PlayMsOffsets.LocalForecast_Start;

        _UpdateLocalForecastIndex = Math.floor(SubMs / 13000);
        _CurrentPosition += _UpdateLocalForecastIndex / 10;

        if (_IsSpeaking == true)
        {
            if (_UpdateLocalForecastIndex != PrevUpdateLocalForecastIndex)
            {
                _UpdateLocalForecastIndex = PrevUpdateLocalForecastIndex;
                _CurrentPosition = _CurrentCanvasType;
                _CurrentPosition += _UpdateLocalForecastIndex / 10;
            }
        }

        UpdateLocalForecast();
    }
    else if (_PlayMs >= _PlayMsOffsets.MarineForecast_Start && _PlayMs < _PlayMsOffsets.MarineForecast_End)
    {
        _CurrentCanvasType = CanvasTypes.MarineForecast;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.AirQuality_Start && _PlayMs < _PlayMsOffsets.AirQuality_End)
    {
        _CurrentCanvasType = CanvasTypes.AirQuality;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.ExtendedForecast1_Start && _PlayMs < _PlayMsOffsets.ExtendedForecast1_End)
    {
        _CurrentCanvasType = CanvasTypes.ExtendedForecast1;
        _CurrentPosition = _CurrentCanvasType;

    }
    else if (_PlayMs >= _PlayMsOffsets.ExtendedForecast2_Start && _PlayMs < _PlayMsOffsets.ExtendedForecast2_End)
    {
        _CurrentCanvasType = CanvasTypes.ExtendedForecast2;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.SpcOutlook_Start && _PlayMs < _PlayMsOffsets.SpcOutlook_End)
    {
        _CurrentCanvasType = CanvasTypes.SpcOutlook;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.Almanac_Start && _PlayMs < _PlayMsOffsets.Almanac_End)
    {
        _CurrentCanvasType = CanvasTypes.Almanac;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.AlmanacTides_Start && _PlayMs < _PlayMsOffsets.AlmanacTides_End)
    {
        _CurrentCanvasType = CanvasTypes.AlmanacTides;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.Outlook_Start && _PlayMs < _PlayMsOffsets.Outlook_End)
    {
        _CurrentCanvasType = CanvasTypes.Outlook;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.DailyHistory_Start && _PlayMs < _PlayMsOffsets.DailyHistory_End)
    {
        _CurrentCanvasType = CanvasTypes.DailyHistory;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.LocalRadar_Start && _PlayMs < _PlayMsOffsets.LocalRadar_End)
    {
        _CurrentCanvasType = CanvasTypes.LocalRadar;
        _CurrentPosition = _CurrentCanvasType;

        SubMs = _PlayMs - _PlayMsOffsets.LocalRadar_Start;

        SubMs = SubMs % 4500;

        if (SubMs < 2000)
        {
            _DopplerRadarImageIndex = 0;
        }
        else
        {
            _DopplerRadarImageIndex = (_DopplerRadarImageMax - 1) - (Math.floor((SubMs - 2000) / 500));
        }

        //_CurrentPosition += _DopplerRadarImageIndex / 10;

        // TROY 2026-12-24: radar was skipping/sputtering. The merge
        // below walks every pixel, so only redraw when the radar
        // frame actually changes (every 500ms), not every tick.
        if (window._LastDopplerRadarIndexDrawn !== _DopplerRadarImageIndex)
        {
            window._LastDopplerRadarIndexDrawn = _DopplerRadarImageIndex;
            UpdateDopplarRadarImage();
        }
    }
    else if (_PlayMs >= _PlayMsOffsets.SunsetCam_Start && _PlayMs < _PlayMsOffsets.SunsetCam_End)
    {
        _CurrentCanvasType = CanvasTypes.SunsetCam;
        _CurrentPosition = _CurrentCanvasType;
    }
    else if (_PlayMs >= _PlayMsOffsets.Hazards_Start && _PlayMs < _PlayMsOffsets.Hazards_End)
    {
        _CurrentCanvasType = CanvasTypes.Hazards;
        _CurrentPosition = _CurrentCanvasType;

        SubMs = _PlayMs - _PlayMsOffsets.Hazards_Start;

        // Wait 3 seconds and then start scrolling.
        if (SubMs < 3000)
        {
            _UpdateHazardsY = -385;
        }
        if (SubMs >= 3000)
        {
            //y += 1;
            _UpdateHazardsY = (3 * ((SubMs - 3000) / _PlayInterval)) - 385;
        }
        if (_UpdateHazardsY > cnvHazardsScroll.height())
        {
            _UpdateHazardsY = cnvHazardsScroll.height();

            // Wait 10 seconds and start all over.
        }

        //_CurrentPosition += Math.round(_UpdateHazardsY / 385) / 10;

        UpdateHazards();
    }

    if (_IsSpeaking == true)
    {
        if (_CurrentCanvasType != PrevCanvasType)
        {
            _CurrentCanvasType = PrevCanvasType;
            _CurrentPosition = PrevPosition;
            _PlayMs = PrevPlayMs - _PlayInterval;
        }
    }
    //console.log("_PlayMs=" + _PlayMs);


    Navigate();

    //_PlayMs += _PlayInterval;


    //switch (_CurrentCanvasType)
    //{
    //    case CanvasTypes.HourlyForecast:
    //        // Wait 3 seconds and then start scrolling.
    //        if (_PlayMs < 3000)
    //        {
    //            _UpdateTravelCitiesY = 0;
    //        }
    //        if (_PlayMs >= 3000)
    //        {
    //            //y += 1;
    //            _UpdateTravelCitiesY = 3 * ((_PlayMs - 3000) / _PlayInterval);
    //        }
    //        if (_PlayMs >= 60000)
    //        {
    //            _PlayMs = 0;
    //            Navigate(1);
    //        }
    //        if (_UpdateTravelCitiesY > cnvTravelCitiesScroll.height() - 289)
    //        {
    //            _UpdateTravelCitiesY = cnvTravelCitiesScroll.height() - 289;

    //            // Wait 10 seconds and start all over.
    //        }

    //        UpdateTravelCities(-1);
    //        break;

    //    default:
    //        if (_PlayMs >= 10000)
    //        {
    //            _PlayMs = 0;
    //            Navigate(1);
    //        }
    //        break;
    //}


    //if (_CurrentCanvasType == CanvasTypes.Progress)
    //{
    //    _PlayMs = 0;
    //    Navigate(1);
    //}
            

    //NavigateNext();
};

var NavigatePlayToggle = function ()
{

    _IsPlaying = !(_IsPlaying);

    if (_PlayIntervalId)
    {
        window.clearInterval(_PlayIntervalId);
        _PlayIntervalId = null;
    }

    if (_IsPlaying == true)
    {

        _PlayIntervalId = window.setInterval(function ()
        {
            // TROY-FARM P25 (item 3): the first tick can fire before
            // Progress is constructed (one TypeError seen in P24 run
            // 1 of 5) — guard so a missing Progress just waits.
            if (!_WeatherParameters || !_WeatherParameters.Progress || _WeatherParameters.Progress.GetTotalPercentage() != 100)
            {
                return;
            }

            _SmoothTickPlayMs = _PlayMs;
            _SmoothTickAt = performance.now();
            UpdatePlayPosition();
            _PlayMs += _PlayInterval;

        }, _PlayInterval);
        //NavigateNext();
    }
    else
    {
        //if (_PlayIntervalId)
        //{
        //    window.clearInterval(_PlayIntervalId);
        //    _PlayIntervalId = null;
        //}
    }

    if (_CallBack) _CallBack({ Status: "ISPLAYING", Value: _IsPlaying });

};

var IsPlaying = function ()
{
    return _IsPlaying;
};

// TROY 2026-12-22: smooth-scroll interpolation for the Hourly and
// Travel pages only. The 100ms play clock still owns page timing and
// pace (Hourly 50px/s, Travel 60px/s, same 3s hold before scrolling);
// this loop redraws those two pages every animation frame at the
// clock position interpolated between ticks, so the rows and their
// icons glide instead of stepping 5-6px ten times a second. Every
// other page is untouched. Travel icons are positioned here too
// (replacing the Dec 18 exponential chase, whose speed pulsed with
// each 6px tick jump).
if (!window._smoothScrollRaf)
{
    window._smoothScrollRaf = true;
    var _smoothLastOverlaySync = 0;
    var _smoothLastDrawAt = 0;
    var _smoothScrollTick = function ()
    {
        requestAnimationFrame(_smoothScrollTick);
        // Troy 2026-12-24: cap redraws at ~20fps. Full-canvas redraw
        // every animation frame starved the stream computer (encoder
        // sharing 1.5 CPU) and Hourly/Travel lagged behind on his TV.
        var _nowDraw = performance.now();
        if (_nowDraw - _smoothLastDrawAt < 66) return;
        _smoothLastDrawAt = _nowDraw;
        if (typeof _CurrentCanvasType === "undefined") return;

        var _effPlayMs = null;
        if (_IsPlaying && _SmoothTickPlayMs !== null)
        {
            var _elapsed = performance.now() - _SmoothTickAt;
            if (_elapsed < 0) _elapsed = 0;
            if (_elapsed > _PlayInterval) _elapsed = _PlayInterval;
            _effPlayMs = _SmoothTickPlayMs + _elapsed;
        }

        if (_CurrentCanvasType == CanvasTypes.HourlyForecast)
        {
            if (_effPlayMs === null || !_WeatherParameters || typeof _P28DrawHourly !== "function") return;
            var _hSubMs = _effPlayMs - _PlayMsOffsets.HourlyForecast_Start;
            if (_hSubMs >= 0 && _hSubMs < _PlayMsOffsets.HourlyForecast_Length)
            {
                _P28DrawHourly(_WeatherParameters, _hSubMs);
            }
            return;
        }

        if (_CurrentCanvasType != CanvasTypes.TravelForecast) return;
        var _scrollCanvas = document.getElementById("cnvTravelCitiesScroll");
        var _travelCanvas = document.getElementById("canvasTravelForecast");
        if (!_scrollCanvas || !_travelCanvas || !_scrollCanvas.height) return;

        var _dy;
        if (_effPlayMs !== null)
        {
            var _tSubMs = _effPlayMs - _PlayMsOffsets.TravelForecast_Start;
            if (_tSubMs < 0 || _tSubMs >= _PlayMsOffsets.TravelForecast_Length) return;
            _dy = (_tSubMs < 3000) ? 0 : 6 * ((_tSubMs - 3000) / _PlayInterval);
            var _maxY = _scrollCanvas.height / 1.5 - 289; // HD strip bitmap is 1.5x
            if (_dy > _maxY) _dy = _maxY;
            if (_dy < 0) _dy = 0;
            _UpdateTravelCitiesY = _dy;
        }
        else
        {
            // Paused/manual: keep rows and icons aligned at the
            // manually chosen offset.
            _dy = _UpdateTravelCitiesY;
        }

        var _tContext = _travelCanvas.getContext("2d", { willReadFrequently: true });
        _tContext.drawImage(_scrollCanvas, 0, _dy * 1.5, 960, 433.5, 0, 110, 640, 289);

        var _tDiv = document.getElementById("divTravelIcons");
        if (_tDiv)
        {
            if (_tDiv.style.display !== "block") _tDiv.style.display = "block";
            var _nowMs = performance.now();
            if (_nowMs - _smoothLastOverlaySync > 500)
            {
                _smoothLastOverlaySync = _nowMs;
                _SyncIconOverlay(_tDiv, _travelCanvas);
            }
            for (var _ti2 = 0; _ti2 < _TravelIconMotion.length; _ti2++)
            {
                var _tImg = _tDiv.children[_ti2];
                if (!_tImg)
                {
                    _tImg = document.createElement("img");
                    _tImg.style.cssText = "position:absolute;left:330px;top:0px;width:47px;height:40px;object-fit:contain;pointer-events:none;will-change:transform;";
                    _tDiv.appendChild(_tImg);
                }
                // TROY 2026-12-24: hide offscreen travel icons so
                // ~24 animated GIFs are not all animating at once;
                // only the ~5 in the window stay live.
                var _tTop = 110 + _TravelIconMotion[_ti2].y - _dy;
                if (_tTop < 70 || _tTop > 400)
                {
                    if (_tImg.style.display !== "none") _tImg.style.display = "none";
                    continue;
                }
                if (_tImg.getAttribute("src") !== _TravelIconMotion[_ti2].icon) _tImg.src = _TravelIconMotion[_ti2].icon;
                if (_tImg.style.display === "none") _tImg.style.display = "";
                _tImg.style.transform = "translateY(" + _tTop + "px)";
            }
            for (var _tx = _TravelIconMotion.length; _tx < _tDiv.children.length; _tx++)
            {
                if (_tDiv.children[_tx].style.display !== "none") _tDiv.children[_tx].style.display = "none";
            }
        }
    };
    requestAnimationFrame(_smoothScrollTick);
}

var canvasProgress_mousemove = function (e)
{
    canvasProgress.css("cursor", "");

    var RatioX = canvasProgress.width() / 640;
    var RatioY = canvasProgress.height() / 480;

    if (e.offsetX >= (70 * RatioX) && e.offsetX <= (565 * RatioX))
    {
        //if (e.offsetY >= (105 * RatioY) && e.offsetY <= (350 * RatioY))
        if (e.offsetY >= (100 * RatioY) && e.offsetY <= (397 * RatioY))
        {
            // Show hand cursor.
            canvasProgress.css("cursor", "pointer");
        }
    }
};
var canvasProgress_click = function (e)
{
    var Hazards = _WeatherParameters.WeatherHazardConditions.Hazards;

    var RatioX = canvasProgress.width() / 640;
    var RatioY = canvasProgress.height() / 480;

    if (e.offsetX >= (70 * RatioX) && e.offsetX <= (565 * RatioX))
    {
        if (e.offsetY >= (100 * RatioY) && e.offsetY < (127 * RatioY))
        {
            if (_WeatherParameters.Progress.CurrentConditions == LoadStatuses.Loaded)
            {
                // Current Conditions
                _CurrentCanvasType = CanvasTypes.CurrentWeather;
                AssignPlayMsOffsets();
                //window.location.hash = "#aCurrentWeather";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (127 * RatioY) && e.offsetY < (154 * RatioY))
        {
            // Latest Observations
            // TROY-FARM P25 (item 2): navigate whenever the LO table
            // exists, not only when progress says Loaded (see
            // _P25LoReady — progress lagged the data in P24).
            if (_P25LoReady())
            {
                _CurrentCanvasType = CanvasTypes.LatestObservations;
                AssignPlayMsOffsets();
                //window.location.hash = "#aLatestObservations";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (154 * RatioY) && e.offsetY < (181 * RatioY))
        {
            // Hourly Forecast
            if (_WeatherParameters.Progress.HourlyForecast == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.HourlyForecast;
                AssignPlayMsOffsets();
                //window.location.hash = "#aHourlyForecast";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (181 * RatioY) && e.offsetY < (208 * RatioY))
        {
            // Regional Forecast
            if (_WeatherParameters.Progress.TomorrowsRegionalMap == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.RegionalForecast1;
                //window.location.hash = "#aRegionalForecast";
                AssignPlayMsOffsets();
                NavigateReset();
            }
        }
        else if (e.offsetY >= (208 * RatioY) && e.offsetY < (235 * RatioY))
        {
            if (_WeatherParameters.Progress.CurrentRegionalMap == LoadStatuses.Loaded)
            {
                // Regional Observations
                _CurrentCanvasType = CanvasTypes.RegionalObservations;
                AssignPlayMsOffsets();
                //window.location.hash = "#aRegionalObservations";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (235 * RatioY) && e.offsetY < (262 * RatioY))
        {
            // Local Forecast
            if (_WeatherParameters.Progress.WordedForecast == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.LocalForecast;
                UpdateLocalForecast(0);
                AssignPlayMsOffsets();
                //window.location.hash = "#aLocalForecast";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (262 * RatioY) && e.offsetY < (289 * RatioY))
        {
            // Extended Forecast
            if (_WeatherParameters.Progress.FourDayForecast == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.ExtendedForecast1;
                AssignPlayMsOffsets();
                //window.location.hash = "#aExtendedForecast";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (289 * RatioY) && e.offsetY < (316 * RatioY))
        {
            // Almanac
            if (_WeatherParameters.Progress.Almanac == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.Almanac;
                AssignPlayMsOffsets();
                //window.location.hash = "#aAlmanac";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (316 * RatioY) && e.offsetY < (343 * RatioY))
        {
            // Daily History
            if (_WeatherParameters.Progress.DailyHistory == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.DailyHistory;
                AssignPlayMsOffsets();
                //window.location.hash = "#aDailyHistory";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (343 * RatioY) && e.offsetY < (370 * RatioY))
        {
            // Local Radar
            if (_WeatherParameters.Progress.DopplerRadar == LoadStatuses.Loaded)
            {
                _CurrentCanvasType = CanvasTypes.LocalRadar;
                UpdateDopplarRadarImage(0);
                AssignPlayMsOffsets();
                //window.location.hash = "#aLocalRadar";
                NavigateReset();
            }
        }
        else if (e.offsetY >= (370 * RatioY) && e.offsetY < (397 * RatioY))
        {
            // Hazards
            if (_WeatherParameters.Progress.Hazards == LoadStatuses.Loaded && Hazards.length > 0)
            {
                _CurrentCanvasType = CanvasTypes.Hazards;
                UpdateHazards(0);
                AssignPlayMsOffsets();
                //window.location.hash = "#aHazards";
                NavigateReset();
            }
        }


    }
};

// See: http://www.nws.noaa.gov/mdl/XML/Design/MDL_XML_Design.htm
//<dwml xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" version="1.0" xsi:noNamespaceSchemaLocation="http://graphical.weather.gov/xml/DWMLgen/schema/DWML.xsd">
var WeatherDwmlParser = function (xml)
{
    //this._self = this;

    var dwml = xml.find("dwml");

    this.xmlns_xsd = dwml.attr("xmlns:xsd");
    this.xmlns_xsi = dwml.attr("xmlns:xsi");
    this.version = dwml.attr("version");
    this.xsi_noNamespaceSchemaLocation = dwml.attr("xsi:noNamespaceSchemaLocation");

    this.head = new DwmlHead(dwml.find("head"));
    this.data_current_observations = new DwmlData(dwml.find("data[type='current observations']"));
    this.data_forecast = new DwmlData(dwml.find("data[type='forecast']"));
};

//<head>
//</head>
var DwmlHead = function (head)
{
    this.product = new DwmlHeadProduct(head.find("product"));
    this.source = new DwmlHeadSource(head.find("source"));
};

//<product concise-name="dwmlByDay" operational-mode="developmental" srsName="WGS 1984">
//<creation-date refresh-frequency="PT1H">2016-09-08T22:27:56-04:00</creation-date>
//<category>current observations and forecast</category>
//</product>
var DwmlHeadProduct = function (product)
{
    this.concise_name = product.attr("concise-name");
    this.operational_mode = product.attr("operational-mode");
    this.srsName = product.attr("srsName");

    this.creation_date = new DwmlHeadProductCreationDate(product.find("creation-date"));
    //this.category = new DwmlHeadProductCategory(product.find("category"));
    this.category = product.find("category").text();
};
var DwmlHeadProductCreationDate = function (creation_date)
{
    this.refresh_frequency = creation_date.attr("refresh-frequency");
    this.value = creation_date.text();
};
//var DwmlHeadProductCategory = function (category)
//{
//    this.value = category.text();
//};

//<source>
//<production-center>Baltimore, MD/Washington, D.C.</production-center>
//<credit>http://www.weather.gov/lwx</credit>
//<more-information>http://www.nws.noaa.gov/forecasts/xml/</more-information>
//</source>
var DwmlHeadSource = function (source)
{
    this.production_center = source.find("production-center").text();
    this.credit = source.find("credit").text();
    this.more_information = source.find("more-information").text();
};
//var DwmlHeadSourceProductionCenter = function (production_center)
//{
//    this.value = production_center.text();
//};
//var DwmlHeadSourceCredit = function (credit)
//{
//    this.value = credit.text();
//};
//var DwmlHeadSourceMoreInformation = function (more_information)
//{
//    this.value = more_information.text();
//};


//<data type="current observations">
var DwmlData = function (data)
{
    var applicable_location;
    var time_layout;

    this.location = new DwmlDataLocation(data.find("location"));

    applicable_location = this.location.location_key; //.value;

    this.moreWeatherInformation = new DwmlDataMoreWeatherInformation(data.find("moreWeatherInformation[applicable-location='" + applicable_location + "']"));

    //this.time_layout = new DwmlDataTimeLayout(data.find("time-layout"));
    var _self = this;
    this.time_layout = [];
    data.find("time-layout").each(function ()
    {
        _self.time_layout.push(new DwmlDataTimeLayout($(this)));
    });

    this.parameters = new DwmlDataParameters(data.find("parameters[applicable-location='" + applicable_location + "']"));
};

//<location>
//<location-key>point1</location-key>
//<point latitude="39.4" longitude="-77.98"/>
//<area-description>Eastern WV Regional Airport/Shepherd Field, WV</area-description>
//<height datum="mean sea level" height-units="feet">538</height>
//</location>
//<location-key>point1</location-key>
//<description>Medford, NY</description>
//<point latitude="40.84" longitude="-72.99"/>
//<city state="NY">Medford</city>
//<height datum="mean sea level">128</height>
var DwmlDataLocation = function (location)
{
    //this.location_key = new DwmlDataLocationLocationKey(location.find("location-key"));
    this.location_key = location.find("location-key").text();
    this.point = new DwmlDataLocationPoint(location.find("point"));
    this.height = new DwmlDataLocationHeight(location.find("height"));

    // Current Observations Only
    //this.area_description = new DwmlDataLocationAreaDescription(location.find("area-description"));
    this.area_description = location.find("area-description").text();

    // Forecast Only
    //this.description = new DwmlDataLocationDescription(location.find("description"));
    this.description = location.find("description").text();
    this.city = new DwmlDataLocationCity(location.find("city"));
};
//var DwmlDataLocationLocationKey = function (location_key)
//{
//    this.value = location_key.text();
//};
var DwmlDataLocationPoint = function (point)
{
    this.latitude = point.attr("latitude");
    this.longitude = point.attr("longitude");
};
var DwmlDataLocationHeight = function (height)
{
    this.datum = height.attr("datum");
    this.height_units = height.attr("height-units");
    this.value = height.text();
};
//var DwmlDataLocationAreaDescription = function (area_description)
//{
//    this.value = area_description.text();
//};
//var DwmlDataLocationDescription = function (description)
//{
//    this.value = description.text();
//};
var DwmlDataLocationCity = function (city)
{
    this.state = city.attr("state");
    this.value = city.text();
};

//<moreWeatherInformation applicable-location="point1">http://www.nws.noaa.gov/data/obhistory/KMRB.html</moreWeatherInformation>
var DwmlDataMoreWeatherInformation = function (moreWeatherInformation)
{
    this.applicable_location = moreWeatherInformation.attr("applicable-location");
    this.value = moreWeatherInformation.text();
};

//<time-layout time-coordinate="local">
//<layout-key>k-p1h-n1-1</layout-key>
//<start-valid-time period-name="current">2016-09-08T22:53:00-04:00</start-valid-time>
//</time-layout>
var DwmlDataTimeLayout = function (time_layout)
{
    this.time_coordinate = time_layout.attr("time-coordinate");
    this.summarization = time_layout.attr("summarization");

    //this.layout_key = new DwmlDataTimeLayoutLayoutKey(time_layout.find("layout-key"));
    this.layout_key = time_layout.find("layout-key").text();

    var _self = this;
    this.start_valid_time = [];
    time_layout.find("start-valid-time").each(function ()
    {
        _self.start_valid_time.push(new DwmlDataTimeLayoutStartValidTime($(this)));
    });
};
//var DwmlDataTimeLayoutLayoutKey = function (layout_key)
//{
//    this.value = layout_key.text();
//};
var DwmlDataTimeLayoutStartValidTime = function (start_valid_time)
{
    this.period_name = start_valid_time.attr("period-name");
    this.value = start_valid_time.text();
};

//<parameters applicable-location="point1">
//<temperature type="apparent" units="Fahrenheit" time-layout="k-p1h-n1-1">
//<value>73</value>
//</temperature>
//<temperature type="dew point" units="Fahrenheit" time-layout="k-p1h-n1-1">
//<value>71</value>
//</temperature>
//<humidity type="relative" time-layout="k-p1h-n1-1">
//<value>94</value>
//</humidity>
var DwmlDataParameters = function (parameters)
{
    this.applicable_location = parameters.attr("applicable-location");
    this.weather = new DwmlDataParametersWeather(parameters.find("weather"));
    this.conditions_icon = new DwmlDataParametersConditionsIcon(parameters.find("conditions-icon"));

    // Current Observations Only
    this.temperature_apparent = new DwmlDataParametersTemperature(parameters.find("temperature[type='apparent']"));
    this.temperature_dew_point = new DwmlDataParametersTemperature(parameters.find("temperature[type='dew point']"));
    this.humidity = new DwmlDataParametersHumidity(parameters.find("humidity"));
    this.direction = new DwmlDataParametersDirection(parameters.find("direction"));
    this.wind_speed_gust = new DwmlDataParametersWindSpeed(parameters.find("wind-speed[type='gust']"));
    this.wind_speed_sustained = new DwmlDataParametersWindSpeed(parameters.find("wind-speed[type='sustained']"));
    this.pressure = new DwmlDataParametersPressure(parameters.find("pressure"));

    // Forecast Only
    this.temperature_maximum = new DwmlDataParametersTemperature(parameters.find("temperature[type='maximum']"));
    this.temperature_minimum = new DwmlDataParametersTemperature(parameters.find("temperature[type='minimum']"));
    this.probability_of_precipitation = new DwmlDataParametersProbabilityOfPrecipitation(parameters.find("probability-of-precipitation"));
    this.wordedForecast = new DwmlDataParametersWordedForecast(parameters.find("wordedForecast"));
    this.hazards = new DwmlDataParametersHazards(parameters.find("hazards"));
};
var DwmlDataParametersTemperature = function (temperature)
{
    this.type = temperature.attr("type");
    this.units = temperature.attr("units");
    this.time_layout = temperature.attr("time-layout");

    var _self = this;
    this.value = [];
    temperature.find("value").each(function ()
    {
        _self.value.push($(this).text());
    });

    // Forecast Only
    this.name = temperature.find("name").text();
};
var DwmlDataParametersHumidity = function (humidity)
{
    this.type = humidity.attr("type");
    this.time_layout = humidity.attr("time-layout");
    this.value = humidity.find("value").text();
};
//<weather time-layout="k-p1h-n1-1">
//<name>Weather Type, Coverage, Intensity</name>
//<weather-conditions weather-summary=" Fog/Mist"/>
//<weather-conditions>
//<value>
//<visibility units="statute miles">6.00</visibility>
//</value>
//</weather-conditions>
//</weather>
var DwmlDataParametersWeather = function (weather)
{
    this.time_layout = weather.attr("time-layout");
    this.name = weather.find("name").text();

    var _self = this;
    this.weather_conditions = [];
    weather.find("weather-conditions").each(function ()
    {
        _self.weather_conditions.push(new DwmlDataParametersWeatherWeatherConditions($(this)));
    });
};
var DwmlDataParametersWeatherWeatherConditions = function (weather_conditions)
{
    this.weather_summary = weather_conditions.attr("weather-summary");
    this.visibility = new DwmlDataParametersWeatherWeatherConditionsVisibility(weather_conditions.find("value").find("visibility"));
};
var DwmlDataParametersWeatherWeatherConditionsVisibility = function (visibility)
{
    this.units = visibility.attr("units");
    this.value = visibility.text();
};
//<conditions-icon type="forecast-NWS" time-layout="k-p1h-n1-1">
//<name>Conditions Icon</name>
//<icon-link>
//http://forecast.weather.gov/newimages/medium/nfg.png
//</icon-link>
//</conditions-icon>
var DwmlDataParametersConditionsIcon = function (conditions_icon)
{
    this.type = conditions_icon.attr("type");
    this.time_layout = conditions_icon.attr("time-layout");
    this.name = conditions_icon.find("name").text();

    var _self = this;
    this.icon_link = [];
    conditions_icon.find("icon-link").each(function ()
    {
        _self.icon_link.push($(this).text());
    });
};
//<direction type="wind" units="degrees true" time-layout="k-p1h-n1-1">
//<value>180</value>
//</direction>
var DwmlDataParametersDirection = function (direction)
{
    this.type = direction.attr("type");
    this.units = direction.attr("units");
    this.time_layout = direction.attr("time-layout");
    this.value = direction.find("value").text();
};
//<wind-speed type="gust" units="knots" time-layout="k-p1h-n1-1">
//<value>NA</value>
//</wind-speed>
//<wind-speed type="sustained" units="knots" time-layout="k-p1h-n1-1">
//<value>5</value>
//</wind-speed>
var DwmlDataParametersWindSpeed = function (wind_speed)
{
    this.type = wind_speed.attr("type");
    this.units = wind_speed.attr("units");
    this.time_layout = wind_speed.attr("time-layout");
    this.value = wind_speed.find("value").text();
};
//<pressure type="barometer" units="inches of mercury" time-layout="k-p1h-n1-1">
//<value>29.85</value>
//</pressure>
var DwmlDataParametersPressure = function (pressure)
{
    this.type = pressure.attr("type");
    this.units = pressure.attr("units");
    this.time_layout = pressure.attr("time-layout");
    this.value = pressure.find("value").text();
};
//<probability-of-precipitation type="12 hour" units="percent" time-layout="k-p12h-n15-1">
//<name>12 Hourly Probability of Precipitation</name>
//<value>30</value>
//<value>30</value>
//<value>20</value>
//<value>20</value>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//<value xsi:nil="true"/>
//</probability-of-precipitation>
var DwmlDataParametersProbabilityOfPrecipitation = function (probability_of_precipitation)
{
    this.type = probability_of_precipitation.attr("type");
    this.units = probability_of_precipitation.attr("units");
    this.time_layout = probability_of_precipitation.attr("time-layout");

    var _self = this;
    this.value = [];
    probability_of_precipitation.find("value").each(function ()
    {
        _self.value.push($(this).text());
    });

    // Forecast Only
    this.name = probability_of_precipitation.find("name").text();
};
//<wordedForecast time-layout="k-p12h-n15-1" dataSource="lwxNetcdf" wordGenerator="markMitchell">
//<name>Text Forecast</name>
//<text>
//Scattered showers and thunderstorms. Partly sunny, with a high near 93. West wind around 7 mph. Chance of precipitation is 30%.
//</text>
//<text>
//Scattered showers and thunderstorms before midnight, then a slight chance of showers between midnight and 3am. Patchy fog after 2am. Otherwise, mostly cloudy, with a low around 71. Northwest wind around 5 mph becoming calm in the evening. Chance of precipitation is 30%.
//</text>
//<text>
//A slight chance of showers and thunderstorms after 2pm. Patchy fog before 8am. Otherwise, partly sunny, with a high near 94. Southwest wind 3 to 8 mph. Chance of precipitation is 20%.
//</text>
//<text>
//A slight chance of showers and thunderstorms before 8pm, then a slight chance of showers and thunderstorms after 2am. Mostly cloudy, with a low around 68. South wind 6 to 8 mph becoming west after midnight. Chance of precipitation is 20%.
//</text>
//<text>
//Mostly sunny, with a high near 82. Northwest wind 8 to 11 mph.
//</text>
//<text>Clear, with a low around 57.</text>
//<text>Sunny, with a high near 82.</text>
//<text>Mostly clear, with a low around 61.</text>
//<text>Mostly sunny, with a high near 85.</text>
//<text>Mostly clear, with a low around 64.</text>
//<text>Mostly sunny, with a high near 85.</text>
//<text>Partly cloudy, with a low around 56.</text>
//<text>Sunny, with a high near 77.</text>
//<text>Partly cloudy, with a low around 56.</text>
//<text>Mostly sunny, with a high near 78.</text>
//</wordedForecast>
var DwmlDataParametersWordedForecast = function (wordedForecast)
{
    this.time_layout = wordedForecast.attr("time-layout");
    this.dataSource = wordedForecast.attr("dataSource");
    this.wordGenerator = wordedForecast.attr("wordGenerator");
    this.name = wordedForecast.find("name").text();

    var _self = this;
    this.text = [];
    wordedForecast.find("text").each(function ()
    {
        _self.text.push($(this).text());
    });
};
//<hazards time-layout="">
//<name>Watches, Warnings, and Advisories</name>
//<hazard-conditions>
//<hazard headline="Short Term Forecast">
//<hazardTextURL>
//    http://forecast.weather.gov/showsigwx.php?warnzone=FLZ045&warncounty=FLC095&firewxzone=FLZ045&local_place1=2+Miles+N+Orlando+FL&product1=Short+Term+Forecast
//</hazardTextURL>
//</hazard>
//</hazard-conditions>
//</hazards>
var DwmlDataParametersHazards = function (hazards)
{
    this.time_layout = hazards.attr("time-layout");
    this.name = hazards.find("name").text();

    var _self = this;
    this.hazards_conditions = [];
    hazards.find("hazard-conditions").each(function ()
    {
        _self.hazards_conditions.push(new DwmlDataParametersHazardsHazardConditions($(this)));
    });
};
var DwmlDataParametersHazardsHazardConditions = function (hazards_conditions)
{
    this.headline = hazards_conditions.find("hazard").attr("headline");
    this.hazardTextURL = hazards_conditions.find("hazard").find("hazardTextURL").text();
};
//</parameters>

// See: http://www.moratech.com/aviation/metar-class/metar.html
//<response xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XML-Schema-instance" version="1.2" xsi:noNamespaceSchemaLocation="http://aviationweather.gov/adds/schema/metar1_2.xsd">
//<request_index>293913582</request_index>
//<data_source name="metars"/>
//<request type="retrieve"/>
//<errors/>
//<warnings/>
//<time_taken_ms>3</time_taken_ms>
var WeatherMetarsParser = function (xml, StationId)
{
    //this._self = this;

    var response = xml.find("response");

    this.xmlns_xsd = response.attr("xmlns:xsd");
    this.xmlns_xsi = response.attr("xmlns:xsi");
    this.version = response.attr("version");
    this.xsi_noNamespaceSchemaLocation = response.attr("xsi:noNamespaceSchemaLocation");

    this.request_index = response.find("request_index").text();
    this.data_source_name = response.find("data_source").attr("name");
    this.request_type = response.find("request").attr("type");
    this.errors = response.find("errors").text();
    this.warnings = response.find("warnings").text();
    this.time_taken_ms = response.find("time_taken_ms").text();

    if (StationId)
    {
        this.data_METAR = new ResponseDataMetar(response.find("data").find("METAR").find("station_id:contains(" + StationId + ")").parent().first());
    }
    else
    {
        this.data_METAR = new ResponseDataMetar(response.find("data").find("METAR").first());
    }
    
};

//var WeatherRegionalMetarsParser = function (xml)
//{
//    var _self = this;

//    var response = xml.find("response");

//    this.xmlns_xsd = response.attr("xmlns:xsd");
//    this.xmlns_xsi = response.attr("xmlns:xsi");
//    this.version = response.attr("version");
//    this.xsi_noNamespaceSchemaLocation = response.attr("xsi:noNamespaceSchemaLocation");

//    this.request_index = response.find("request_index").text();
//    this.data_source_name = response.find("data_source").attr("name");
//    this.request_type = response.find("request").attr("type");
//    this.errors = response.find("errors").text();
//    this.warnings = response.find("warnings").text();
//    this.time_taken_ms = response.find("time_taken_ms").text();

//    this.data_METAR = [];
//    response.find("data").find("METAR").each(function()
//    {
//        var DataMetar = new ResponseDataMetar($(this));
//        _self.data_METAR.push(DataMetar);
//    });

    
//};

//http://www.moratech.com/aviation/metar-class/metar-pg10-sky.html
//<raw_text>
//KHWV 120156Z AUTO 36010KT 10SM CLR 22/08 A3011 RMK AO2 SLP196 T02170083 TSNO
//</raw_text>
//<station_id>KHWV</station_id>
//<observation_time>2016-09-12T01:56:00Z</observation_time>
//<latitude>40.82</latitude>
//<longitude>-72.87</longitude>
//<temp_c>21.7</temp_c>
//<dewpoint_c>8.3</dewpoint_c>
//<wind_dir_degrees>360</wind_dir_degrees>
//<wind_speed_kt>10</wind_speed_kt>
//<visibility_statute_mi>10.0</visibility_statute_mi>
//<altim_in_hg>30.109253</altim_in_hg>
//<sea_level_pressure_mb>1019.6</sea_level_pressure_mb>
//<quality_control_flags>
//<auto>TRUE</auto>
//<auto_station>TRUE</auto_station>
//<lightning_sensor_off>TRUE</lightning_sensor_off>
//</quality_control_flags>
//<sky_condition sky_cover="CLR"/>
//<sky_condition sky_cover="FEW" cloud_base_ft_agl="1600"/>
//<sky_condition sky_cover="SCT" cloud_base_ft_agl="2200"/>
//<sky_condition sky_cover="SCT" cloud_base_ft_agl="3000"/>
//<flight_category>VFR</flight_category>
//<three_hr_pressure_tendency_mb>1.1</three_hr_pressure_tendency_mb>
//<metar_type>METAR</metar_type>
//<elevation_m>21.0</elevation_m>
var ResponseDataMetar = function (METAR)
{
    this.raw_text = METAR.find("raw_text").text();
    this.station_id = METAR.find("station_id").text();
    this.observation_time = METAR.find("observation_time").text();
    this.latitude = METAR.find("latitude").text();
    this.longitude = METAR.find("longitude").text();
    this.temp_c = METAR.find("temp_c").text();
    this.dewpoint_c = METAR.find("dewpoint_c").text();
    this.wind_dir_degrees = METAR.find("wind_dir_degrees").text();
    this.wind_speed_kt = METAR.find("wind_speed_kt").text();
    this.wind_gust_kt = METAR.find("wind_gust_kt").text();
    this.visibility_statute_mi = METAR.find("visibility_statute_mi").text();
    this.altim_in_hg = METAR.find("altim_in_hg").text();
    this.sea_level_pressure_mb = METAR.find("sea_level_pressure_mb").text();
    this.flight_category = METAR.find("flight_category").text();
    this.metar_type = METAR.find("metar_type").text();
    this.elevation_m = METAR.find("elevation_m").text();

    this.three_hr_pressure_tendency_mb = METAR.parent().find("METAR:has('> three_hr_pressure_tendency_mb')").find("three_hr_pressure_tendency_mb").text();

    this.sea_level_pressure_mb_prev = METAR.parent().find("sea_level_pressure_mb").eq(1).text();
    this.altim_in_hg_prev = METAR.parent().find("altim_in_hg").eq(1).text();

    this.quality_control_flags = new ResponseDataMetarQualityControlFlags(METAR.find("quality_control_flags"));

    var _self = this;
    this.sky_condition = [];
    METAR.find("sky_condition").each(function ()
    {
        _self.sky_condition.push(new ResponseDataMetarSkyCondition($(this)));
    });
};
var ResponseDataMetarQualityControlFlags = function (quality_control_flags)
{
    this.auto = quality_control_flags.find("auto").text();
    this.auto_station = quality_control_flags.find("auto_station").text();
    this.lightning_sensor_off = quality_control_flags.find("lightning_sensor_off").text();
};
var ResponseDataMetarSkyCondition = function(sky_condition)
{
    this.sky_cover = sky_condition.attr("sky_cover");
    this.cloud_base_ft_agl = sky_condition.attr("cloud_base_ft_agl");
};
//</response>


var WeatherCurrentConditions = function (WeatherDwmlParser, WeatherMetarsParser)
{
    // TROY-FARM P18 (2026-11-14): the METAR fetch fails on static hosting
    // (aviationweather.gov sends no CORS headers), so the error path in
    // GetWeatherMetar calls this constructor with WeatherMetarsParser ===
    // null — and the stock code dereferenced MetarData.station_id with no
    // guard (twc3.js:5910:32), throwing before LoadFarmData/ApplyFarm-
    // Conditions/PopulateCurrentConditions could run, so Current Conditions
    // stayed "Loading" forever. Normalize both parsers here so the
    // constructor can never throw on a missing parser or a partial DWML:
    // missing fields seed safe placeholders and ApplyFarmConditions
    // overwrites every field from farm-data.json.
    var CurrentObservations = (WeatherDwmlParser && WeatherDwmlParser.data_current_observations) || null;
    var MetarData = (WeatherMetarsParser ? WeatherMetarsParser.data_METAR :  null);
    if (!CurrentObservations)
    {
        // No DWML at all (or a null parser): seed the full shape the body
        // below reads. Icon URL follows the P15 seed (day/night by local hour).
        var _p18h = new Date().getHours();
        var _p18night = (_p18h < 6 || _p18h >= 18);
        CurrentObservations = {
            location: { area_description: "", point: { latitude: "", longitude: "" } },
            moreWeatherInformation: { value: "" },
            parameters: {
                temperature_apparent: { value: [""] },
                temperature_dew_point: { value: [""] },
                humidity: { value: "" },
                weather: { weather_conditions: [ { weather_summary: "" }, { visibility: { value: "" } } ] },
                conditions_icon: { icon_link: [ _p18night ? "https://forecast.weather.gov/images/wtf/small/nskc.png" : "https://forecast.weather.gov/images/wtf/small/skc.png" ] },
                pressure: { value: "" },
                direction: { value: "" },
                wind_speed_sustained: { value: "NA" },
                wind_speed_gust: { value: "NA" }
            }
        };
    }
    else
    {
        // DWML present but possibly partial: fill any missing nested
        // structure the body below reads. Real values are never replaced.
        CurrentObservations.location = CurrentObservations.location || { area_description: "", point: { latitude: "", longitude: "" } };
        CurrentObservations.location.point = CurrentObservations.location.point || { latitude: "", longitude: "" };
        CurrentObservations.moreWeatherInformation = CurrentObservations.moreWeatherInformation || { value: "" };
        var _p18p = CurrentObservations.parameters = CurrentObservations.parameters || {};
        _p18p.temperature_apparent = _p18p.temperature_apparent || { value: [""] };
        if (!_p18p.temperature_apparent.value || !_p18p.temperature_apparent.value.length) _p18p.temperature_apparent.value = [""];
        _p18p.temperature_dew_point = _p18p.temperature_dew_point || { value: [""] };
        if (!_p18p.temperature_dew_point.value || !_p18p.temperature_dew_point.value.length) _p18p.temperature_dew_point.value = [""];
        _p18p.humidity = _p18p.humidity || { value: "" };
        _p18p.weather = _p18p.weather || {};
        _p18p.weather.weather_conditions = _p18p.weather.weather_conditions || [];
        if (!_p18p.weather.weather_conditions[0]) _p18p.weather.weather_conditions[0] = { weather_summary: "" };
        if (!_p18p.weather.weather_conditions[1]) _p18p.weather.weather_conditions[1] = { visibility: { value: "" } };
        _p18p.weather.weather_conditions[0].weather_summary = _p18p.weather.weather_conditions[0].weather_summary || "";
        _p18p.weather.weather_conditions[1].visibility = _p18p.weather.weather_conditions[1].visibility || { value: "" };
        _p18p.conditions_icon = _p18p.conditions_icon || { icon_link: [] };
        if (!_p18p.conditions_icon.icon_link || !_p18p.conditions_icon.icon_link[0])
        {
            var _p18h2 = new Date().getHours();
            _p18p.conditions_icon.icon_link = [ (_p18h2 < 6 || _p18h2 >= 18) ? "https://forecast.weather.gov/images/wtf/small/nskc.png" : "https://forecast.weather.gov/images/wtf/small/skc.png" ];
        }
        _p18p.pressure = _p18p.pressure || { value: "" };
        _p18p.direction = _p18p.direction || { value: "" };
        _p18p.wind_speed_sustained = _p18p.wind_speed_sustained || { value: "NA" };
        _p18p.wind_speed_gust = _p18p.wind_speed_gust || { value: "NA" };
    }

    if (CurrentObservations.location.area_description && CurrentObservations.location.area_description != ", ")
    {
        this.StationName = CurrentObservations.location.area_description;
    }
    else
    {
        // TROY-FARM P18: MetarData is null when the METAR fetch fails.
        this.StationName = (MetarData && MetarData.station_id) || "";
    }
    //this.StationId = GetStationIdFromUrl(CurrentObservations.moreWeatherInformation.value);
    // TROY-FARM P18: MetarData is null when the METAR fetch fails; the
    // StationId must stay a string — `undefined in _StationInfo` below throws.
    this.StationId = ((MetarData && MetarData.station_id) || GetStationIdFromUrl(CurrentObservations.moreWeatherInformation.value) || "");
    this.Latitude = CurrentObservations.location.point.latitude;
    this.Longitude = CurrentObservations.location.point.longitude;

    if (this.StationId in _StationInfo)
    {
        this.StationName = _StationInfo[this.StationId].City;
        this.StationName = this.StationName.split("/")[0];
    }

    // TROY-FARM (2026-11-16, Troy's words, corrected ~00:59 EST):
    // KCRE reads "North Myrtle Beach" on Latest Observations — the
    // plain name, at the same 24pt size as every other row. The stock
    // stations.js City for KCRE is the truncated "North Myrtle Bea" —
    // override the display name here so every row built for KCRE (DWML
    // or METAR-only) reads "North Myrtle Beach". Scoped to the row
    // label: the Regional map still reads City from stations.js, and
    // ApplyFarmConditions overwrites the farm object's StationName, so
    // neither the map nor Current Conditions is affected. "North Myrtle
    // Beach" measures 273.7 canvas px at 24pt — wider than the 230px
    // name column — so every Latest Observations label shares 19pt
    // (216.6px for this name), one size for all rows, no per-row
    // shrink and no truncation.
    if (this.StationId === "KCRE")
    {
        this.StationName = "North Myrtle Beach";
    }

    ////this.DateTime = ConvertXmlDateToJsDate(CurrentObservations.time_layout[0].start_valid_time[0].value);
    //this.DateTime = ConvertXmlDateToJsDate(MetarData.observation_time);

    if (MetarData && MetarData.raw_text && MetarData.temp_c)
    {
        this.Temperature = ConvertCelsiusToFahrenheit(MetarData.temp_c);
        this.DewPoint = ConvertCelsiusToFahrenheit(MetarData.dewpoint_c);
        this.Humidity = CalculateRelativeHumidity(MetarData.temp_c, MetarData.dewpoint_c);
    }
    else
    {
        this.Temperature = CurrentObservations.parameters.temperature_apparent.value[0];
        this.DewPoint = CurrentObservations.parameters.temperature_dew_point.value[0];
        this.Humidity = CurrentObservations.parameters.humidity.value;
    }
    this.HeatIndex = CalculateHeatIndex(this.Temperature, this.Humidity);

    this.TemperatureC = ConvertFahrenheitToCelsius(this.Temperature);
    this.DewPointC = ConvertFahrenheitToCelsius(this.DewPoint);
    this.HeatIndexC = ConvertFahrenheitToCelsius(this.HeatIndex);

    this.Conditions = "";
    if (CurrentObservations.parameters.weather.weather_conditions[0].weather_summary.trim() != "")
    {
        this.Conditions = CurrentObservations.parameters.weather.weather_conditions[0].weather_summary.trim();
    }
    else if (MetarData && MetarData.raw_text)
    {
        this.Conditions = ParseMetarCurrentObservations(MetarData.raw_text);
    }

    this.Conditions = this.Conditions.replaceAll("A ", "");
    this.Conditions = this.Conditions.replaceAll(" and ", "/");
    //this.Conditions = this.Conditions.replaceAll("Light", "Lt");
    //this.Conditions = this.Conditions.replaceAll("Heavy", "Hvy");
    //this.Conditions = this.Conditions.replaceAll("Partly", "Ptly");
    this.ShortConditions = this.Conditions;
    this.ShortConditions = this.ShortConditions.replaceAll("Light", "L");
    this.ShortConditions = this.ShortConditions.replaceAll("Heavy", "H");
    this.ShortConditions = this.ShortConditions.replaceAll("Partly", "P");
    this.ShortConditions = this.ShortConditions.replaceAll("Mostly", "M");
    this.ShortConditions = this.ShortConditions.replaceAll("Few", "F");
    this.ShortConditions = this.ShortConditions.replaceAll("Thunderstorm", "T'storm");
    this.ShortConditions = this.ShortConditions.replaceAll(" in ", "");
    this.ShortConditions = this.ShortConditions.replaceAll("Vicinity", "");
    this.ShortConditions = this.ShortConditions.replaceAll(" and ", " ");
    this.ShortConditions = this.ShortConditions.replaceAll("Freezing Rain", "Frz Rn");
    this.ShortConditions = this.ShortConditions.replaceAll("Freezing", "Frz");
    this.ShortConditions = this.ShortConditions.replaceAll("Unknown Precip", "");
    this.ShortConditions = this.ShortConditions.replaceAll("L Snow Fog", "L Snw/Fog");
    this.ShortConditions = this.ShortConditions.replaceAll(" with ", "/");

    this.Icon = CurrentObservations.parameters.conditions_icon.icon_link[0];
    //this.Icon = GetWeatherIconFromIconLink(this.Icon);
    //this.Icon = GetWeatherIconFromIconLink(this.Icon, this.Conditions, _WeatherParameters);
    this.Icon = GetWeatherIcon2FromIconLink(this.Icon, this.Conditions, _WeatherParameters);

    if (MetarData && MetarData.visibility_statute_mi)
    {
        this.Visibility = MetarData.visibility_statute_mi;
    }
    else
    {
        this.Visibility = CurrentObservations.parameters.weather.weather_conditions[1].visibility.value;
    }
    this.VisibilityC = "";
    if (this.Visibility) this.VisibilityC = ConvertMilesToKilometers(this.Visibility);

    //this.Ceiling = "";
    this.Ceiling = "";
    this.CeilingC = "";
    var _self = this;
    if (MetarData && MetarData.sky_condition)
    {
        $(MetarData.sky_condition).each(function ()
        {
            switch (this.sky_cover)
            {
                case "BKN":
                case "OVC":
                case "VV":
                    if (_self.Ceiling != "" && parseInt(this.cloud_base_ft_agl) < parseInt(_self.Ceiling))
                    {
                        _self.Ceiling = this.cloud_base_ft_agl;
                    }
                    else
                    {
                        _self.Ceiling = this.cloud_base_ft_agl;
                    }

                    break;
            }
        });
    }
    if (this.Ceiling) this.CeilingC = ConvertFeetToMeters(this.Ceiling);

    if (MetarData && MetarData.altim_in_hg)
    {
        this.Pressure = Math.round2(parseFloat(MetarData.altim_in_hg), 2);
    }
    else
    {
        this.Pressure = CurrentObservations.parameters.pressure.value;
    }
    this.Pressure = parseFloat(Math.round(this.Pressure * 100) / 100).toFixed(2);
    this.PressureC = ConvertInchesToMillibars(this.Pressure);

    if (MetarData && MetarData.raw_text)
    {
        //var pressure_tendency = parseFloat(MetarData.three_hr_pressure_tendency_mb);
        //var pressure_tendency = parseFloat(MetarData.sea_level_pressure_mb_prev);
        var pressure_tendency = 0;
        if (MetarData.sea_level_pressure_mb_prev != "" && MetarData.sea_level_pressure_mb != "")
        {
            pressure_tendency = parseFloat(MetarData.sea_level_pressure_mb) - parseFloat(MetarData.sea_level_pressure_mb_prev);
        }
        else
        {
            pressure_tendency = parseFloat(MetarData.altim_in_hg) - parseFloat(MetarData.altim_in_hg_prev);
        }
        if (pressure_tendency > 0)
        {
            this.PressureDirection = "R";
        }
        else if (pressure_tendency < 0)
        {
            this.PressureDirection = "F";
        }
        else
        {
            this.PressureDirection = "S";
        }
    }
    else
    {
        this.PressureDirection = "";
    }

    if (MetarData && MetarData.raw_text)
    {
        this.WindDirection = ConvertDirectionToNSEW(MetarData.wind_dir_degrees);
        this.WindSpeed = "Calm";
        //if (CurrentObservations.parameters.wind_speed_sustained.value != "0")
        if (MetarData.wind_speed_kt != "" && MetarData.wind_speed_kt != "0")
        {
            this.WindSpeed = ConvertKnotsToMph(MetarData.wind_speed_kt);
        }
        else if (MetarData.wind_speed_kt == "")
        {
            this.WindSpeed = "NA";
            this.WindDirection = "";
        }
        else
        {
            this.WindDirection = "";
        }

        this.WindGust = "";
        //if (CurrentObservations.parameters.wind_speed_gust.value != "NA")
        if (MetarData.wind_gust_kt != "" && MetarData.wind_gust_kt != "0")
        {
            this.WindGust = ConvertKnotsToMph(MetarData.wind_gust_kt);
        }
    }
    else
    {
        this.WindDirection = ConvertDirectionToNSEW(CurrentObservations.parameters.direction.value);
        this.WindSpeed = "Calm";
        if (CurrentObservations.parameters.wind_speed_sustained.value != "NA" && CurrentObservations.parameters.wind_speed_sustained.value != "0")
        {
            this.WindSpeed = ConvertKnotsToMph(CurrentObservations.parameters.wind_speed_sustained.value);
        }
        else if (CurrentObservations.parameters.wind_speed_sustained.value == "NA")
        {
            this.WindSpeed = "NA";
            this.WindDirection = "";
        }
        else
        {
            this.WindDirection = "";
        }

        this.WindGust = "";
        if (CurrentObservations.parameters.wind_speed_gust.value != "NA")
        {
            this.WindGust = ConvertKnotsToMph(CurrentObservations.parameters.wind_speed_gust.value);
        }
    }
    this.WindSpeedC = "";
    if (this.WindSpeed == "Calm")
    {
        this.WindSpeedC = "Calm";
    }
    else if (this.WindSpeed == "NA")
    {
        this.WindSpeedC = "NA";
    }
    else
    {
        this.WindSpeedC = ConvertMphToKph(this.WindSpeed);
    }
    this.WindGustC = "";
    if (this.WindGust) this.WindGustC = ConvertMphToKph(this.WindGust);

    //this.WindChill = CalculateWindChill(CurrentObservations.parameters.temperature_apparent.value[0], ConvertKnotsToMph(CurrentObservations.parameters.wind_speed_sustained.value));
    this.WindChill = CalculateWindChill(this.Temperature, this.WindSpeed);
    this.WindChillC = ConvertFahrenheitToCelsius(this.WindChill);
};

var ParseMetarCurrentObservations = function (raw_text)
{
    // See: https://math.la.asu.edu/~eric/workshop/METAR.html
    // "KSEM 272315Z AUTO 02006KT 3SM -TSRA FEW005 BKN018 OVC060 21/20 A3003 RMK AO2 LTG DSNT ALQDS"
    // "KISP 272256Z 00000KT 10SM OVC070 11/08 A2997 RMK AO2 SLP148 T01060078"

    var parsedMetar = parseMETAR(raw_text);
    var result = "";

    var intensity = "";
    var descriptor = "";
    var precipitation = "";
    var obscuration = "";

    var found_few = false;
    var found_overcast = false;
    var found_broken = false;
    var found_scat = false;

    if (parsedMetar.weather)
    {
        $(parsedMetar.weather).each(function ()
        {
            var info = this;

            switch (info.abbreviation)
            {
                case "-":
                    intensity = "Light";
                    break;
                case "+":
                    intensity = "Heavy";
                    break;

                case "TS":
                    descriptor = "Thunderstorm";
                    break;
                case "FZ":
                    descriptor = "Freezing";
                    break;
                case "SH":
                    descriptor = "Shower";
                    break;

                case "DZ":
                    precipitation = "Drizzle";
                    break;
                case "RA":
                    precipitation = "Rain";
                    break;
                case "SN":
                    precipitation = "Snow";
                    break;
                case "SG":
                    precipitation = "Snow";
                    break;
                case "IC":
                    precipitation = "Ice Crystals";
                    break;
                case "PE":
                    precipitation = "Ice Pellets";
                    break;
                case "GR":
                    precipitation = "Hail";
                    break;
                case "GS":
                    precipitation = "Hail";
                    break;

                case "BR":
                    obscuration = "Mist";
                    break;
                case "FG":
                    obscuration = "Fog";
                    break;
                case "FU":
                    obscuration = "Smoke";
                    break;
                case "VA":
                    obscuration = "Volcanic Ash";
                    break;
                case "DU":
                    obscuration = "Dust";
                    break;
                case "SA":
                    obscuration = "Sand";
                    break;
                case "HZ":
                    obscuration = "Haze";
                    break;
                case "PY":
                    obscuration = "Spray";
                    break;
            }
        });


        if (descriptor != "")
        {
            if (result != "")
            {
                result += " ";
            }
            result += descriptor;
        }
        if (intensity != "")
        {
            if (result != "")
            {
                result += " ";
            }
            result += intensity;
        }
        if (precipitation != "")
        {
            if (result != "")
            {
                result += " ";
            }
            result += precipitation;
        }
        if (obscuration != "")
        {
            if (result != "")
            {
                result += " / ";
            }
            result += obscuration;
        }
    }
    else if (parsedMetar.clouds)
    {
        $(parsedMetar.clouds).each(function ()
        {
            var info = this;

            switch (info.abbreviation)
            {
                case "CLR":
                case "SKC":
                    if (found_overcast == true || found_broken == true || found_scat == true || found_few == true)
                    {
                        return true;
                    }
                    result = "Clear";
                    break;

                case "FEW":
                    if (found_overcast == true || found_broken == true || found_scat == true)
                    {
                        return true;
                    }
                    result = "Few Clouds";
                    found_few = true;
                    break;

                case "SCT":
                    if (found_overcast == true || found_broken == true)
                    {
                        return true;
                    }
                    result = "Partly Cloudy";
                    found_scat = true;
                    break;

                case "BKN":
                    if (found_overcast == true)
                    {
                        return true;
                    }
                    result = "Mostly Cloudy";
                    found_broken = true;
                    break;

                case "OVC":
                    result = "Overcast";
                    found_overcast = true;
                    break;

            }
        });

    }

    return result;
};

Math.round2 = function(value, decimals)
{
    return Number(Math.round(value + 'e' + decimals) + 'e-' + decimals);
}

var ConvertKnotsToMph = function (Knots)
{
    return Math.round(parseFloat(Knots) * 1.15078);
};
var ConvertKontsToKph = function (Knots)
{
    return Math.round(parseFloat(Knots) * 1.852);
};
var ConvertMphToKph = function (Mph)
{
    return Math.round(parseFloat(Mph) * 1.60934);
};

var ConvertCelsiusToFahrenheit = function (Celsius)
{
    return Math.round(parseFloat(Celsius) * 9 / 5 + 32);
};
var ConvertFahrenheitToCelsius = function (Fahrenheit)
{
    return  Math.round2(((parseFloat(Fahrenheit) - 32) * 5) / 9, 1);
};

var ConvertMilesToKilometers = function (Miles)
{
    return Math.round(parseFloat(Miles) * 1.60934);
};
var ConvertFeetToMeters = function (Feet)
{
    return Math.round(parseFloat(Feet) * 0.3048);
};

var ConvertInchesToMillibars = function (Inches)
{
    return Math.round2(parseFloat(Inches) / 0.0295301, 1);
};

var ConvertInchesToCentimeters = function (Inches)
{
    return Math.round2(parseFloat(Inches) * 2.54, 2);
};

var ConvertDirectionToNSEW = function (Direction)
{
    var val = Math.floor((Direction / 22.5) + 0.5);
    var arr = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
    return arr[(val % 16)];
};

var GetStationIdFromUrl = function (Url)
{
    var txt = Url;

    var re1 = '.*?';	// Non-greedy match on filler
    var re2 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re3 = '.*?';	// Non-greedy match on filler
    var re4 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re5 = '.*?';	// Non-greedy match on filler
    var re6 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re7 = '.*?';	// Non-greedy match on filler
    var re8 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re9 = '.*?';	// Non-greedy match on filler
    var re10 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re11 = '.*?';	// Non-greedy match on filler
    var re12 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re13 = '.*?';	// Non-greedy match on filler
    var re14 = '(?:[a-z][a-z]+)';	// Uninteresting: word
    var re15 = '.*?';	// Non-greedy match on filler
    var re16 = '((?:[a-z][a-z]+))';	// Word 1

    var p = new RegExp(re1 + re2 + re3 + re4 + re5 + re6 + re7 + re8 + re9 + re10 + re11 + re12 + re13 + re14 + re15 + re16, ["i"]);
    var m = p.exec(txt);
    if (m != null)
    {
        var word1 = m[1];
        return word1.replace(/</, "&lt;");
    }
};

var ConvertXmlDateToJsDate = function (XmlDate)
{
    var bits = XmlDate.split(/[-T:+]/g);

    if (bits[5] === undefined)
    {
        console.log("bit[5] is undefined");
    }

    bits[5] = bits[5].replace("Z", "");
    var d = new Date(bits[0], bits[1] - 1, bits[2]);
    d.setHours(bits[3], bits[4], bits[5]);

    // Case for when no time zone offset if specified
    if (bits.length < 8)
    {
        bits.push("00");
        bits.push("00");
    }

    // Get supplied time zone offset in minutes
    var offsetMinutes = bits[6] * 60 + Number(bits[7]);
    var sign = /\d\d-\d\d:\d\d$/.test(XmlDate) ? '-' : '+';

    // Apply the sign
    offsetMinutes = 0 + (sign == '-' ? -1 * offsetMinutes : offsetMinutes);

    // Apply offset and local timezone
    d.setMinutes(d.getMinutes() - offsetMinutes - d.getTimezoneOffset())

    // d is now a local time equivalent to the supplied time
    return d;
};

var CalculateRelativeHumidity = function (Temperature, DewPoint)
{
    var T = parseFloat(Temperature);
    var TD = parseFloat(DewPoint);

    return Math.round(100 * (Math.exp((17.625 * TD) / (243.04 + TD)) / Math.exp((17.625 * T) / (243.04 + T))));
};

var CalculateHeatIndex = function (Temperature, RelativeHumidity)
{
    // See: http://www.wpc.ncep.noaa.gov/html/heatindex_equation.shtml
    var T = parseFloat(Temperature);
    var RH = parseFloat(RelativeHumidity);
    var HI = 0.5 * (T + 61.0 + ((T - 68.0) * 1.2) + (RH * 0.094));
    var ADJUSTMENT;

    if (T >= 80)
    {
        HI = -42.379 + 2.04901523 * T + 10.14333127 * RH - .22475541 * T * RH - .00683783 * T * T - .05481717 * RH * RH + .00122874 * T * T * RH + .00085282 * T * RH * RH - .00000199 * T * T * RH * RH;

        if (RH < 13 && (T > 80 && T < 112))
        {
            ADJUSTMENT = ((13 - RH) / 4) * Math.sqrt((17 - Math.abs(T - 95)) / 17);
            HI -= ADJUSTMENT;
        }
        else if (RH > 85 && (T > 80 && T < 87))
        {
            ADJUSTMENT = ((RH - 85) / 10) * ((87 - T) / 5);
            HI += ADJUSTMENT;
        }
    }

    if (HI < Temperature)
    {
        HI = Temperature;
    }

    return Math.round(HI);
};

var CalculateWindChill = function (Temperature, WindSpeed)
{
    // See: http://www.calculator.net/wind-chill-calculator.html

    if (WindSpeed == "0" || WindSpeed == "Calm" || WindSpeed == "NA")
    {
        return "";
    }

    var T = parseFloat(Temperature);
    var V = parseFloat(WindSpeed);
    var WC = 35.74 + (0.6215 * T) - (35.75 * Math.pow(V, 0.16)) + (0.4275 * T * Math.pow(V, 0.16));

    return Math.round(WC);
};

var PopulateCurrentConditions = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.CurrentConditions != LoadStatuses.Loaded))
    {
        return;
    }

    var WeatherCurrentConditions = WeatherParameters.WeatherCurrentConditions;

    var Temperature;
    var DewPoint;
    var Ceiling;
    var CeilingUnit;
    var WindSpeed;
    var Pressure;
    var Visibility;
    var VisibilityUnit;
    var HeatIndex;
    var WindChill;
    var WindGust;
    var Humidity;

    switch (_Units)
    {
        case Units.English:
            Temperature = WeatherCurrentConditions.Temperature;
            DewPoint = WeatherCurrentConditions.DewPoint;
            Ceiling = WeatherCurrentConditions.Ceiling;
            CeilingUnit = "ft.";
            Visibility = WeatherCurrentConditions.Visibility;
            VisibilityUnit = " mi.";
            WindSpeed = WeatherCurrentConditions.WindSpeed;
            Pressure = WeatherCurrentConditions.Pressure;
            HeatIndex = WeatherCurrentConditions.HeatIndex;
            WindChill = WeatherCurrentConditions.WindChill;
            WindGust = WeatherCurrentConditions.WindGust;
            Humidity = WeatherCurrentConditions.Humidity;
            break;

        case Units.Metric:
            Temperature = WeatherCurrentConditions.TemperatureC;
            DewPoint = WeatherCurrentConditions.DewPointC;
            Ceiling = WeatherCurrentConditions.CeilingC;
            CeilingUnit = "m.";
            Visibility = WeatherCurrentConditions.VisibilityC;
            VisibilityUnit = " km.";
            WindSpeed = WeatherCurrentConditions.WindSpeedC;
            Pressure = WeatherCurrentConditions.PressureC;
            HeatIndex = WeatherCurrentConditions.HeatIndexC;
            WindChill = WeatherCurrentConditions.WindChillC;
            WindGust = WeatherCurrentConditions.WindGustC;
            Humidity = WeatherCurrentConditions.Humidity;
            break;
    }

    // TROY-FARM (2026-12-12, Troy's choice "Everything on screen
    // capital"): every letter on the Current Conditions screen is a
    // CAPITAL LETTER. _caps is applied at every render point below
    // (table + canvas) so live farm-data words cannot leak lower
    // case. Numbers and symbols are unchanged.
    var _caps = function (v) { return String(v).toUpperCase(); };
    divTemperature.html(WeatherCurrentConditions.Temperature + "&deg;");
    divStation.html(_caps(WeatherCurrentConditions.StationName));
    divConditions.html(_caps(WeatherCurrentConditions.Conditions));
    divHumidity.html("HUMIDITY: " + WeatherCurrentConditions.Humidity + "%");
    divDewpoint.html("DEWPOINT: " + WeatherCurrentConditions.DewPoint + "&deg;");
    divCeiling.html("CEILING: " + (WeatherCurrentConditions.Ceiling == "" ? "UNLIMITED" : WeatherCurrentConditions.Ceiling + " FT."));
    divVisibility.html("VISIBILITY: " + parseInt(WeatherCurrentConditions.Visibility) + " MI.");
    divWind.html("WIND: " + _caps(WeatherCurrentConditions.WindDirection + " " + WeatherCurrentConditions.WindSpeed));
    divPressure.html("PRESSURE: " + WeatherCurrentConditions.Pressure + " " + _caps(WeatherCurrentConditions.PressureDirection));
    divCloudCover.html(WeatherCurrentConditions.CloudCover === "" || WeatherCurrentConditions.CloudCover == null ? "" : "CLOUD COVER: " + WeatherCurrentConditions.CloudCover + "%");
    
    //switch (WeatherCurrentConditions.PressureDirection)
    //{
    //    case "R": //&uarr;
    //        divPressure.html(divPressure.html() + " &uarr;");
    //        break;
    //    case "F": //&darr;
    //        divPressure.html(divPressure.html() + " &darr;");
    //        break;
    //}

    divHeatIndex.empty();
    if (WeatherCurrentConditions.HeatIndex != WeatherCurrentConditions.Temperature)
    {
        divHeatIndex.html("HEAT INDEX: " + WeatherCurrentConditions.HeatIndex + "&deg;");
    }

    divGust.empty();
    if (WeatherCurrentConditions.WindGust != "")
    {
        divGust.html("GUST TO " + WeatherCurrentConditions.WindGust);
    }

    divIcon.html("<img src='" + WeatherCurrentConditions.Icon + "' />");

    // Draw canvas
    var canvas = canvasCurrentWeather[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var DrawCurrentConditions = function ()
    {
        var BackGroundImage = new Image();
        var _DrawCurrentConditions = function (_p19Loaded)
        {
            if (_p19Loaded) { context.drawImage(BackGroundImage, 0, 0); }
            DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
            DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
            DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
            DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

            DrawTitleText(context, "CURRENT", "CONDITIONS");

            DrawText(context, "Star4000 Large", "24pt", "#FFFFFF", 170, 135, Temperature + String.fromCharCode(176), 2);

            var Conditions = WeatherCurrentConditions.Conditions;
            if (Conditions.length > 15)
            {
                Conditions = WeatherCurrentConditions.ShortConditions;
                if (Conditions.length > 15)
                {
                    Conditions = Conditions.substr(0, 15);
                }
            }
            //DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 190, 170, WeatherCurrentConditions.Conditions, 2, "center");
            //DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 190, 170, WeatherCurrentConditions.ShortConditions, 2, "center");
            //Conditions = "12345679012345";
            DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 195, 170, _caps(Conditions), 2, "center");

            //gifIcon.get_canvas().width = gifIcon.get_canvas().width * 0.75;

            DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 80, 330, "WIND:", 2);
            //DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 205, 330, WeatherCurrentConditions.WindDirection, 2, "center");
            DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 300, 330, _caps(WeatherCurrentConditions.WindDirection + " " + WindSpeed), 2, "right");

            //WeatherCurrentConditions.WindGust = 10;
            if (WindGust != "")
            {
                DrawText(context, "Star4000 Extended", "24pt", "#FFFFFF", 80, 375, "GUSTS TO " + WindGust, 2);
            }

            // TROY-FARM: show the full farm name; shrink the font when it
            // is longer than the stock 20-character field.
            var _StationName = WeatherCurrentConditions.StationName;
            var _StationFont = _StationName.length > 20 ? "bold 12pt" : "bold 16pt";
            DrawText(context, "Star4000 Large", _StationFont, "#FFFF00", 315, 120, _caps(_StationName), 2);

            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 165, "HUMIDITY:", 2);
            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 165, Humidity + "%", 2, "right");

            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 205, "DEWPOINT:", 2);
            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 205, DewPoint + String.fromCharCode(176), 2, "right");

            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 245, "CEILING:", 2);
            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 245, (Ceiling == "" ? "UNLIMITED" : Ceiling + CeilingUnit.toUpperCase()), 2, "right");

            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 285, "VISIBILITY:", 2);
            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 285, parseInt(Visibility) + _caps(VisibilityUnit), 2, "right");

            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 325, "PRESSURE:", 2);
            DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 535, 325, Pressure, 2, "right");
            //WeatherCurrentConditions.PressureDirection = "R";
            switch (WeatherCurrentConditions.PressureDirection)
            {
                case "R":
                    // Shadow
                    DrawTriangle(context, "#000000", 552, 302, 542, 312, 562, 312);
                    DrawBox(context, "#000000", 549, 312, 6, 15);

                    // Border
                    DrawTriangle(context, "#000000", 550, 300, 540, 310, 560, 310);
                    DrawBox(context, "#000000", 547, 310, 6, 15);

                    // Fill
                    DrawTriangle(context, "#FFFF00", 550, 301, 541, 309, 559, 309);
                    DrawBox(context, "#FFFF00", 548, 309, 4, 15);
                    break;
                case "F":
                    // Shadow
                    DrawTriangle(context, "#000000", 552, 327, 542, 317, 562, 317);
                    DrawBox(context, "#000000", 549, 302, 6, 15);

                    // Border
                    DrawTriangle(context, "#000000", 550, 325, 540, 315, 560, 315);
                    DrawBox(context, "#000000", 547, 300, 6, 15);

                    // Fill
                    DrawTriangle(context, "#FFFF00", 550, 324, 541, 314, 559, 314);
                    DrawBox(context, "#FFFF00", 548, 301, 4, 15);
                    break;
            }

            // TROY-FARM (2026-12-11): Cloud Cover directly under
            // Pressure (y 365, the row below Pressure at y 325).
            // Farm HeatIndex is staged equal to temperature, so this
            // row is otherwise empty on the farm screen.
            if (WeatherCurrentConditions.CloudCover !== "" && WeatherCurrentConditions.CloudCover != null)
            {
                DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 365, "CLOUD COVER: " + WeatherCurrentConditions.CloudCover + "%", 2);
            }

            //WeatherCurrentConditions.HeatIndex = "100";
            if (HeatIndex != Temperature)
            {
                DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 365, "HEAT INDEX:", 2);
                DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 365, HeatIndex + String.fromCharCode(176), 2, "right");
            }
            else if (WindChill != "" && WindChill < Temperature)
            {
                DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 340, 365, "WIND CHILL:", 2);
                DrawText(context, "Star4000 Large", "bold 16pt", "#FFFFFF", 560, 365, WindChill + String.fromCharCode(176), 2, "right");
            }

            // TROY-FARM P21 (2026-11-14): repaint the icon. The moon
            // is a STATIC 1-frame GIF (Clear.gif) while the sun is a
            // 7-frame animation (Sunny.gif). libgif's putFrame() never
            // redraws a 1-frame GIF after its first draw (battery-saver
            // early return: first_time == false && _RefreshGifs == false
            // && frames.length == 1), so the photo background painted
            // above erased the moon for good — the sun kept repainting
            // itself every step, which is why it drew. Mirror the stock
            // Extended Forecast pattern: reset the player's first-time
            // flag so its next step (<=100ms later; the loop runs forever
            // because overrideLoopMode defaults to 'auto') repaints the
            // icon on top of the background. Guarded: in the no-gif path
            // (_DontLoadGifs / empty Icon) gifIcon is never created.
            if (typeof gifIcon !== "undefined" && gifIcon && gifIcon.setFirstTime)
            {
                gifIcon.setFirstTime();
            }

            // TROY-FARM 2026-11-23 (icons in motion): a 1-frame icon
            // (tonight: Cloudy.gif) never repaints, so it sits still
            // while the sun/shower icons around it move. Hand the live
            // player + background to the still-icon ticker: every
            // 100ms while this screen shows it repaints the icon box
            // from the photo + the GIF's own frame, then draws the
            // motion for this icon's kind on top. Multi-frame GIFs are
            // untouched (SuperGif moves them). One interval for the
            // life of the page; a data refresh only swaps the state.
            _HeroMotionState = {
                gifIcon: (typeof gifIcon !== "undefined" ? gifIcon : null),
                bgImage: BackGroundImage,
                bgLoaded: _p19Loaded,
                canvas: canvas,
                context: context,
                kind: _StillIconKindFromIconUrl(WeatherCurrentConditions.Icon)
            };
            if (_HeroMotionInterval === null)
            {
                _HeroMotionInterval = window.setInterval(_HeroMotionTick, 100);
            }

            WeatherParameters.Progress.CurrentConditions = LoadStatuses.Loaded;

            UpdateWeatherCanvas(WeatherParameters, canvasCurrentWeather);
        };
        // TROY-FARM P19 (2026-11-14): same hung-image gate as E6 — the
        // photo background is hotlinked from battaglia.ddns.net (hung
        // PENDING 119s in the P16 probe). Proceed exactly once on load,
        // error, or an 8s timeout; draw the photo only if it loaded.
        var _p19CurrentConditionsDone = false;
        var _p19CurrentConditionsProceed = function (_loaded) { if (_p19CurrentConditionsDone) return; _p19CurrentConditionsDone = true; _DrawCurrentConditions(_loaded); };
        BackGroundImage.onload = function () { _p19CurrentConditionsProceed(true); };
        BackGroundImage.onerror = function () { _p19CurrentConditionsProceed(false); };
        window.setTimeout(function () { _p19CurrentConditionsProceed(false); }, 8000);
        BackGroundImage.src = "images/BackGround1_1.png";
        //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";
    };

    // TROY 2026-12-19 (hero blink): every data refresh created a NEW
    // SuperGif hero player without stopping the old one. Both kept
    // drawing to the same canvas box, so when the sky changed
    // (Sunny -> Partly Cloudy) the old sun and new sun/cloud took
    // turns painting — the icon blinked on Troy's TV. Stop the
    // previous player and ignore stale load callbacks so exactly
    // one hero player ever draws.
    window._HeroGifGeneration = (window._HeroGifGeneration || 0) + 1;
    var _heroGen = window._HeroGifGeneration;
    if (window._HeroGifIcon && window._HeroGifIcon.pause)
    {
        try { window._HeroGifIcon.pause(); } catch (e) { }
    }
    window._HeroGifIcon = null;
    var _DrawCurrentConditionsOnce = function ()
    {
        if (_heroGen !== window._HeroGifGeneration) return;
        DrawCurrentConditions();
    };
    if (_DontLoadGifs == true || WeatherCurrentConditions.Icon == "")
    {
        _DrawCurrentConditionsOnce();
    }
    else
    {
        // TROY 2026-12-21: clear-night hero is the large moon-and-
        // stars disc from his screenshot (black circular disc (transparent corners, no square box), yellow crescent,
        // stars), scaled large on Current Conditions. Embedded as a
        // data URI so no binary asset push is needed. Other night
        // moon icons (partly/mostly clear) also scale up to 140 wide;
        // sun/day icons keep the 126 hero box.
        var _heroBase = (WeatherCurrentConditions.Icon || "").split("/").pop().toLowerCase();
        var _isMoonStars = (_heroBase === "clear-1992.gif");
        var _isNightMoon = _isMoonStars || _heroBase.indexOf("partly-clear") >= 0 || _heroBase.indexOf("mostly-clear") >= 0 || _heroBase.indexOf("partly-cloudy-night") >= 0;
        var _heroW = _isNightMoon ? 140 : 126;
        var _heroX = _isNightMoon ? 130 : 140;
        var _heroY = _isNightMoon ? 170 : 175;
        window._HeroIconX = _heroX;
        window._HeroIconY = _heroY;
        var gifIcon = new SuperGif({
            src: _isMoonStars ? "data:image/gif;base64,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" : WeatherCurrentConditions.Icon,
            loop_delay: 100,
            auto_play: true,
            canvas: canvas,
            x: _heroX,
            y: _heroY,
            max_width: _heroW,
            target_width: _heroW,
        });
        window._HeroGifIcon = gifIcon;
        gifIcon.load(_DrawCurrentConditionsOnce);
    }
};


var WeatherExtendedForecast = function (WeatherParser)
{
    //var _Today = new Date();
    //var _NextDay = _Today.addDays(2);
    var Today = new Date();
    //var _Days = [1, 2, 3];
    //var _Days = [0, 1, 2, 3, 4, 5];
    var _Days = [0, 1, 2, 3, 4, 5, 6];
    //if (Today.getHours() >= 12)
    //if (Today.getHours() >= 15)
    //{
    //    //_Days = [2, 3, 4];
    //    var _Days = [1, 2, 3, 4, 5, 6];
    //}
    Today.setHours(0, 0, 0, 0);

    var _LayoutKey;
    var _PeriodIndex = [];
    //var _Days = [];
    var _Dates = [];
    var _Day = {};
    //var _DayName;

    var _self = this;
    this.Day = [];

    //$([2, 3, 4]).each(function ()
    //{
    //    var DayName = Today.addDays(this).getDayName();

    //    $(WeatherParser.data_forecast.time_layout).each(function ()
    //    {
    //        _LayoutKey = this.layout_key;

    //        $(this.start_valid_time).each(function (Index, Value)
    //        {
    //            if (this.period_name == DayName || this.period_name == DayName + " Night")
    //            {
    //                _PeriodIndex[DayName + "_" + _LayoutKey] = Index;
    //                return false;
    //            }
    //        });
    //    });

    //    _Days.push(DayName);
    //});

    $(_Days).each(function ()
    {
        var NewDate = Today.addDays(this);
        var Date = NewDate.getYYYYMMDD();
        var DayName = NewDate.getDayName();

        $(WeatherParser.data_forecast.time_layout).each(function ()
        {
            _LayoutKey = this.layout_key;

            $(this.start_valid_time).each(function (Index, Value)
            {
                if (this.value.indexOf(Date) != -1)
                {
                    _PeriodIndex[Date + "_" + _LayoutKey] = Index;
                    return false;
                }
            });
        });

        _Dates.push({
            Date: Date,
            DayName: DayName,
        });
    });


    //$(WeatherParser.data_forecast.time_layout).each(function ()
    //{
    //    //if (this.layout_key != "k-p24h-n7-2")
    //    //if (this.layout_key != "k-p24h-n7-1")
    //    if (this.layout_key.startsWith("k-p24h-") == false)
    //    {
    //        return true;
    //    }

    //    if (this.start_valid_time[1].period_name.endsWith("Night") == true)
    //    {
    //        return true;
    //    }

    //    _Days.push(this.start_valid_time[1].period_name);
    //    _Days.push(this.start_valid_time[2].period_name);
    //    _Days.push(this.start_valid_time[3].period_name);

    //    return false;
    //});

    ////_Days.push(_Today.addDays(2));
    ////_Days.push(_Today.addDays(3));
    ////_Days.push(_Today.addDays(4));

    $(_Dates).each(function ()
    {
        //_PeriodIndex = [];
        _Day = {};
        var Date = this.Date;
        var DayName = this.DayName;

        //$(WeatherParser.data_forecast.time_layout).each(function ()
        //{
        //    _LayoutKey = this.layout_key;

        //    $(this.start_valid_time).each(function (Index, Value)
        //    {
        //        if (this.period_name == DayName || this.period_name == DayName + " Night")
        //        {
        //            _PeriodIndex[_LayoutKey] = Index;
        //            return false;
        //        }
        //    });
        //});

        _Day.Date = Date;
        _Day.DayName = DayName;
        _Day.DayShortName = _DayShortNames[DayName];

        _LayoutKey = WeatherParser.data_forecast.parameters.temperature_maximum.time_layout;
        _Day.MaximumTemperature = WeatherParser.data_forecast.parameters.temperature_maximum.value[_PeriodIndex[Date + "_" + _LayoutKey]];
        _Day.MaximumTemperatureC = ConvertFahrenheitToCelsius(_Day.MaximumTemperature);
        if (!_Day.MaximumTemperature)
        {
            return true;
        }
        else if ($.isNumeric(_Day.MaximumTemperature) == false)
        {
            //return true;
            _Day.MaximumTemperature = "?";
        }

        _LayoutKey = WeatherParser.data_forecast.parameters.temperature_minimum.time_layout;
        _Day.MinimumTemperature = WeatherParser.data_forecast.parameters.temperature_minimum.value[_PeriodIndex[Date + "_" + _LayoutKey]];
        _Day.MinimumTemperatureC = ConvertFahrenheitToCelsius(_Day.MinimumTemperature);
        if (!_Day.MinimumTemperature)
        {
            return true;
        }
        else if ($.isNumeric(_Day.MinimumTemperature) == false)
        {
            //return true;
            _Day.MinimumTemperature = "?";
        }

        _LayoutKey = WeatherParser.data_forecast.parameters.weather.time_layout;
        _Day.Conditions = WeatherParser.data_forecast.parameters.weather.weather_conditions[_PeriodIndex[Date + "_" + _LayoutKey]].weather_summary.trim();
        _Day.Conditions = _Day.Conditions.replaceAll(" and ", " ");
        _Day.Conditions = _Day.Conditions.replaceAll("Slight ", "");
        _Day.Conditions = _Day.Conditions.replaceAll("Chance ", "");
        _Day.Conditions = _Day.Conditions.replaceAll("Very ", "");
        _Day.Conditions = _Day.Conditions.replaceAll("Patchy ", "");
        _Day.Conditions = _Day.Conditions.replaceAll("Areas ", "");
        _Day.Conditions = _Day.Conditions.replaceAll("Dense ", "");

        var Conditions = _Day.Conditions.split(" ");
        if (_Day.Conditions.indexOf("then") != -1)
        {
            Conditions = _Day.Conditions.split(" then ");
            Conditions = Conditions[1].split(" ");
        }

        _Day.Conditions1 = Conditions[0].substr(0, 10);
        _Day.Conditions2 = "";
        if (Conditions[1])
        {
            if (_Day.Conditions1.endsWith(".") == false)
            {
                _Day.Conditions2 = Conditions[1].substr(0, 10);
            }
            else
            {
                _Day.Conditions1 = Conditions1.replaceAll(".", "");
            }

            if (_Day.Conditions2 == "Blowing")
            {
                _Day.Conditions2 = "";
            }
        }
        _Day.Conditions = _Day.Conditions1;
        if (_Day.Conditions2 != "")
        {
            _Day.Conditions += " " + _Day.Conditions2;
        }

        _LayoutKey = WeatherParser.data_forecast.parameters.conditions_icon.time_layout;
        _Day.Icon = WeatherParser.data_forecast.parameters.conditions_icon.icon_link[_PeriodIndex[Date + "_" + _LayoutKey]];
        //_Day.Icon = GetWeatherIconFromIconLink(_Day.Icon);
        //_Day.Icon = GetWeatherIconFromIconLink(_Day.Icon, _Day.Conditions);
        _Day.Icon = GetWeatherIcon2FromIconLink(_Day.Icon, _Day.Conditions);

        _self.Day.push(_Day);
    });


};

Date.prototype.addHours = function (hours)
{
    var dat = new Date(this.valueOf());
    dat.setHours(dat.getHours() + hours);
    return dat;
};
Date.prototype.addDays = function (days)
{
    var dat = new Date(this.valueOf());
    dat.setDate(dat.getDate() + days);
    return dat;
};
Date.prototype.addMonths = function (months)
{
    var dat = new Date(this.valueOf());
    dat.setMonth(dat.getMonth() + months);
    return dat;
};
Date.prototype.getMonthName = function ()
{
    var months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return months[this.getMonth()];
};
Date.prototype.getMonthShortName = function ()
{
    var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return months[this.getMonth()];
};
Date.prototype.getDayName = function ()
{
    var days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    return days[this.getDay()];
};
Date.prototype.getDayShortName = function ()
{
    var days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    return days[this.getDay()];
};
Date.prototype.getYYYYMMDD = function ()
{
    return this.toISOString().split('T')[0];
};
Date.prototype.getYYYYMMDDSlashed = function ()
{
    //return this.toISOString().split('T')[0].replaceAll("-", "/");
    return this.getFullYear() + "/" + (this.getMonth() + 1).pad(2) + "/" + this.getDate().pad(2);
};
Date.prototype.getUTCYYYYMMDDSlashed = function () {
    return this.getUTCFullYear() + "/" + (this.getUTCMonth() + 1).pad(2) + "/" + this.getUTCDate().pad(2);
};

var PopulateExtendedForecast = function (WeatherParameters, ScreenIndex)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.FourDayForecast != LoadStatuses.Loaded))
    {
        return;
    }

    var WeatherExtendedForecast = WeatherParameters.WeatherExtendedForecast;

    $(WeatherExtendedForecast.Day).each(function (Index, Day)
    {
        $("#divDayShortName" + (Index + 1)).html(Day.DayShortName.toUpperCase());
        $("#divConditions" + (Index + 1)).html(Day.Conditions);
        $("#divIcon" + (Index + 1)).html("<img src='" + Day.Icon + "' />");
        $("#divLo" + (Index + 1)).html("Lo<br />" + Day.MinimumTemperature);
        $("#divHi" + (Index + 1)).html("Hi<br />" + Day.MaximumTemperature);
    });

    // Draw canvas
    //var canvas = canvasExtendedForecast[0];
    var canvas = null;
    var LBound;
    var UBound;
    switch (ScreenIndex)
    {
        case 1:
            LBound = 0;
            UBound = 2;
            canvas = canvasExtendedForecast1[0];
            break;
        case 2:
            LBound = 3;
            UBound = 5;
            canvas = canvasExtendedForecast2[0];
            break;
    }
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var Counter = 0;
    //var MaxIcons = WeatherExtendedForecast.Day.length;
    var MaxIcons = 3;

    var gifIcons = [];

    var DrawExtendedForecast = function ()
    {
        var BackGroundImage = new Image();
        var _extBgDone = false;
        var _extBgProceed = function ()
        {
            if (_extBgDone) return; _extBgDone = true;
            if (BackGroundImage.complete && BackGroundImage.naturalWidth) { context.drawImage(BackGroundImage, 0, 0); } else { DrawBox(context, "rgb(33, 40, 90)", 0, 0, 640, 480); }
            DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
            DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
            DrawHorizontalGradientSingle(context, 0, 90, 640, 399, _SideColor1, _SideColor2);
            if (BackGroundImage.complete && BackGroundImage.naturalWidth) {
            context.drawImage(BackGroundImage, 38, 100, 174, 297, 38, 100, 174, 297);
            context.drawImage(BackGroundImage, 232, 100, 174, 297, 232, 100, 174, 297);
            context.drawImage(BackGroundImage, 426, 100, 174, 297, 426, 100, 174, 297);
            }

            DrawTitleText(context, "Extended", "Forecast");

            var x = 100;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                var Day = this;
                DrawText(context, "Star4000", "24pt", "#FFFF00", x, 135, Day.DayShortName.toUpperCase(), 2);
                x += 195;
            });

            var x = 85;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                var Day = this;
                DrawText(context, "Star4000", "24pt", "#8080FF", x, 345, "Lo", 2, "center");
                x += 195;
            });

            var x = 165;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                var Day = this;
                DrawText(context, "Star4000", "24pt", "#FFFF00", x, 345, "Hi", 2, "center");
                x += 195;
            });

            var x = 85;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                var Day = this;

                var MinimumTemperature;

                switch (_Units)
                {
                    case Units.English:
                        MinimumTemperature = Day.MinimumTemperature;
                        break;

                    case Units.Metric:
                        MinimumTemperature = Math.round(Day.MinimumTemperatureC);
                        break;
                }

                DrawText(context, "Star4000 Large", "24pt", "#FFFFFF", x, 385, MinimumTemperature, 2, "center");
                x += 195;
            });

            var x = 165;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                var Day = this;

                var MaximumTemperature;

                switch (_Units)
                {
                    case Units.English:
                        MaximumTemperature = Day.MaximumTemperature;
                        break;

                    case Units.Metric:
                        MaximumTemperature = Math.round(Day.MaximumTemperatureC);
                        break;
                }

                DrawText(context, "Star4000 Large", "24pt", "#FFFFFF", x, 385, MaximumTemperature, 2, "center");
                x += 195;
            });

            var x = 120;
            $(WeatherExtendedForecast.Day).each(function (Index)
            {
                if (Index < LBound || Index > UBound) return true;

                //var Day = this;
                //var Conditions = Day.Conditions.split(" ");

                //if (Day.Conditions.indexOf("then") != -1)
                //{
                //    Conditions = Day.Conditions.split(" then ");
                //    Conditions = Conditions[1].split(" ");
                //}

                //var Conditions1 = Conditions[0].substr(0, 10);
                //var Conditions2 = "";
                //if (Conditions[1])
                //{
                //    if (Conditions1.endsWith(".") == false)
                //    {
                //        Conditions2 = Conditions[1].substr(0, 10);
                //    }
                //    else
                //    {
                //        Conditions1 = Conditions1.replaceAll(".", "");
                //    }

                //    //if (Conditions2.indexOf("then") != -1)
                //    //{
                //    //    Conditions2 = "";
                //    //}
                //}

                var Day = this;
                var Conditions1 = Day.Conditions1;
                var Conditions2 = Day.Conditions2;

                // TROY 2026-12-22 10:52 PM: with the rain % moved
                // up by the icon, full sky words (Partly Cloudy,
                // Mostly Cloudy, Variably Cloudy, Few Showers)
                // get the room -- shrink a long line just enough
                // to fit its 174px column, never clip/abbreviate.
                var _fitSize = function (t)
                {
                    var s = 24;
                    context.font = s + "pt 'Star4000'";
                    while (s > 14 && context.measureText(t || "").width > 168)
                    {
                        s -= 2;
                        context.font = s + "pt 'Star4000'";
                    }
                    return s + "pt";
                };
                DrawText(context, "Star4000", _fitSize(Conditions1), "#FFFFFF", x, 270, Conditions1, 2, "center");
                DrawText(context, "Star4000", _fitSize(Conditions2), "#FFFFFF", x, 310, Conditions2, 2, "center");
                x += 195;
            });

            // TROY 2026-12-18: animated GIF <img> icons in fixed-size
            // DOM overlay boxes (Hourly/Travel/Daypart pattern) —
            // steady in their own column, no SuperGif canvas repaint
            // blink, shown only on this screen.
            var _eDiv = document.getElementById("divExtendedIcons" + ScreenIndex);
            if (_eDiv)
            {
                _eDiv.innerHTML = "";
                var _eShow = (typeof _CurrentCanvasType !== "undefined" &&
                    _CurrentCanvasType == (ScreenIndex == 1 ? CanvasTypes.ExtendedForecast1 : CanvasTypes.ExtendedForecast2));
                _eDiv.style.display = _eShow ? "block" : "none";
                _SyncIconOverlay(_eDiv, canvas);
                var _eX = 125;
                $(WeatherExtendedForecast.Day).each(function (Index)
                {
                    if (Index < LBound || Index > UBound) return true;
                    var img = document.createElement("img");
                    img.src = this.Icon;
                    // TROY 2026-12-22 10:52 PM: icon nudged down a
                    // touch so the rain % sits up where the sky icon
                    // is, centered right above the cloud, readable
                    // and not hiding the icon. Day name baseline is
                    // y135, % occupies 140-170, icon 172-244,
                    // Conditions1 baseline y270 -- no overlaps.
                    img.style.cssText = "position:absolute;left:" + (_eX - 55) + "px;top:172px;width:110px;height:72px;object-fit:contain;pointer-events:none;";
                    _eDiv.appendChild(img);
                    if (this.RainPct)
                    {
                        var pct = document.createElement("div");
                        pct.textContent = this.RainPct;
                        pct.style.cssText = "position:absolute;left:" + (_eX - 55) + "px;top:140px;width:110px;height:30px;line-height:30px;text-align:center;font-family:'Star4000';font-size:30px;color:#FFFF00;text-shadow:2px 2px 0 #000000,-1px -1px 0 #000000,1px -1px 0 #000000,-1px 1px 0 #000000;pointer-events:none;";
                        _eDiv.appendChild(pct);
                    }
                    _eX += 194;
                });
            }

            if (ScreenIndex == 1)
            {
                WeatherParameters.Progress.FourDayForecast1 = LoadStatuses.Loaded;
            }
            else if (ScreenIndex == 2)
            {
                WeatherParameters.Progress.FourDayForecast2 = LoadStatuses.Loaded;
            }

            //WeatherParameters.Progress.FourDayForecast = LoadStatuses.Loaded;
            if (WeatherParameters.Progress.FourDayForecast1 == LoadStatuses.Loaded && WeatherParameters.Progress.FourDayForecast2 == LoadStatuses.Loaded)
            {
                WeatherParameters.Progress.FourDayForecast = LoadStatuses.Loaded;
            }

            UpdateWeatherCanvas(WeatherParameters, $(canvas));
        };
        BackGroundImage.onload = _extBgProceed;
        BackGroundImage.onerror = _extBgProceed;
        window.setTimeout(_extBgProceed, 8000);
        BackGroundImage.src = "images/BackGround2_1.png";
        //BackGroundImage.src = "images/BackGround2_" + _Themes.toString() + ".png";

    };

    DrawExtendedForecast();
};


var WeatherForecastParser = function (text)
{
    var Lines = text.split("\n");
    var Index;
    var InCondition = false;
    var InAlert = false;
    var _self = this;

    this.Alert = "";
    this.Text = [];

    $(Lines).each(function ()
    {
        var Line = this.toString();

        if (Line == "")
        {
            InCondition = false;
            return true;
        }

        if (Line.startsWith(".") == false)
        {
            if (InCondition == true)
            {
                _self.Text[_self.Text.length - 1] += " " + Line;
            }
            else if (InAlert == true)
            {
                _self.Alert += " " + Line;
            }

            return true;
        }

        if (Line.startsWith("...") == true)
        {

            if (_self.Alert != "")
            {
                var skipAlert = false;
                if (Line.indexOf("...COASTAL FLOOD ADVISORY") == 0)
                {
                    skipAlert = true;
                }
                else if (Line.indexOf("...COASTAL FLOOD WARNING") == 0)
                {
                    skipAlert = true;
                }
                else if (Line.indexOf("...COASTAL FLOOD WATCH") == 0)
                {
                    skipAlert = true;
                }

                if (skipAlert == true)
                {
                    InAlert = false;
                    return true;
                }
            }

            // Line is an alert.
            InAlert = true;
            _self.Alert = Line;
            return true;
        }

        InAlert = false;
        InCondition = true;

        _self.Text.push(Line.toString());

        //Index = Line.indexOf("...");
        //_self.Conditions.push({
        //    DayName: Line.substr(1, Index - 1),
        //    Text: Line.substr(Index + 3),
        //});
    });

};

//var WeatherLocalForecast = function (WeatherParser)
//{
//    var _self = this;

//    this.Conditions = [];

//    $(WeatherParser.data_forecast.time_layout).each(function ()
//    {
//        if (this.layout_key.startsWith("k-p12h-") == false)
//        {
//            return true;
//        }

//        $(this.start_valid_time).each(function (Index, start_valid_time)
//        {
//            if (Index > 2)
//            {
//                return false;
//            }

//            _self.Conditions.push({
//                DayName: start_valid_time.period_name,
//                Text: WeatherParser.data_forecast.parameters.wordedForecast.text[Index],
//            });
//        });

//        return false;
//    });

//};

var WeatherLocalForecast = function (WeatherForecastParser)
{
    var Index2;
    var _self = this;

    this.Alerts = "";
    this.AlertsC = "";
    if (WeatherForecastParser.Alert != "")
    {
        //this.Alerts = "*** " + WeatherForecastParser.Alert + " ***";
        this.Alerts = WeatherForecastParser.Alert;
        this.AlertsC = ConvertConditionsToMetric(WeatherForecastParser.Alert);
    }

    this.Conditions = [];

    $(WeatherForecastParser.Text).each(function (Index, Text)
    {
        //if (Index > 2)
        if (Index > 5)
        {
            return false;
        }

        Index2 = Text.indexOf("...");

        var DayName = Text.substr(1, Index2 - 1);
        var Condition = Text.substr(Index2 + 3);
        Condition = Condition.replaceAll("  ", " ");
        var ConditionC = ConvertConditionsToMetric(Condition);

        _self.Conditions.push({
            DayName: DayName,
            Text: Condition,
            TextC: ConditionC,
        });
    });

};

var ConvertConditionsToMetric = function (Condition)
{
    var Words = Condition.toUpperCase().split(' ');
    var Word;
    var Metric = "";

    // X TO Y MPH.
    for (var Index = 0; Index <= Words.length - 1; Index++)
    {
        Word = Words[Index];

        try {
            if (Word.startsWith("MPH") == true) {
                if ($.isNumeric(Words[Index - 1]) == true) {
                    Words[Index - 1] = ConvertMphToKph(Words[Index - 1]);
                }
                if (Words[Index - 2] == "TO") {
                    if ($.isNumeric(Words[Index - 3]) == true) {
                        Words[Index - 3] = ConvertMphToKph(Words[Index - 3]);
                    }
                }

                Words[Index] = Word.replaceAll("MPH", "KPH");
            }

                // X TO Y INCH[ES].
            else if (Word.startsWith("INCH") == true) {
                //if (Words[Index - 1] == "AN")

                if ($.isNumeric(Words[Index - 1]) == true) {
                    Words[Index - 1] = Math.round(ConvertInchesToCentimeters(Words[Index - 1]));
                }
                if (Words[Index - 2] == "TO") {
                    if ($.isNumeric(Words[Index - 3]) == true) {
                        Words[Index - 3] = Math.round(ConvertInchesToCentimeters(Words[Index - 3]));
                    }
                }

                Words[Index] = Words[Index].replaceAll("INCHES", "CMS");
                Words[Index] = Words[Index].replaceAll("INCH", "CM");
            }

                // X TO Y FEET.
            else if (Word.startsWith("FEET") == true) {
                if ($.isNumeric(Words[Index - 1]) == true) {
                    Words[Index - 1] = ConvertFeetToMeters(Words[Index - 1]);
                }
                if (Words[Index - 2] == "TO") {
                    if ($.isNumeric(Words[Index - 3]) == true) {
                        Words[Index - 3] = ConvertFeetToMeters(Words[Index - 3]);
                    }
                }

                Words[Index] = Word.replaceAll("FEET", "METERS");
            }

                // X TO Y MILE[S].
            else if (Word.startsWith("MILE") == true) {
                if ($.isNumeric(Words[Index - 1]) == true) {
                    Words[Index - 1] = ConvertMilesToKilometers(Words[Index - 1]);
                }
                if (Words[Index - 2] == "TO") {
                    if ($.isNumeric(Words[Index - 3]) == true) {
                        Words[Index - 3] = ConvertMilesToKilometers(Words[Index - 3]);
                    }
                }

                Words[Index] = Word.replaceAll("MILE", "KM");
            }

                // X AM.
            else if (Word.startsWith("AM") == true) {
                if ($.isNumeric(Words[Index - 1]) == true) {
                    var HH = parseInt(Words[Index - 1]);
                    if (HH == 12) {
                        HH = 0;
                    }
                    Words[Index - 1] = HH.toString() + ":00";
                    Words[Index] = Word.replaceAll("AM", "?");
                }
            }

                // X PM.
            else if (Word.startsWith("PM") == true) {
                if ($.isNumeric(Words[Index - 1]) == true) {
                    var HH = parseInt(Words[Index - 1]);
                    if (HH < 12) {
                        HH += 12;
                    }
                    Words[Index - 1] = HH.toString() + ":00";
                    Words[Index] = Word.replaceAll("PM", "?");
                }
            }

                //// LOWS|HIGHS IN THE MID|UPPER|LOWER XS.
                //else if (Word == "MID" || Word == "UPPER" || Word == "LOWER")
                //{
                //    var TempF = parseInt(Words[Index + 1]);
                //    var TempC = TempF;

                //    switch (Word)
                //    {
                //        case "MID":
                //            TempC += 5;
                //            break;
                //        case "UPPER":
                //            TempC += 9;
                //            break;
                //        case "LOWER":
                //            TempC += 1;
                //            break;
                //    }
                //    TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                //    Words[Index + 1] = Words[Index + 1].replaceAll(TempF.toString() + "S", TempC.toString());
                //    Words[Index] = "NEAR";
                //}

                // LOWS|HIGHS IN THE [MID|UPPER|LOWER] XS.
                // LOWS|HIGHS NEAR XS.
            else if (Word == "LOWS" || Word == "HIGHS") {
                if (Words[Index + 1] == "IN" && Words[Index + 2] == "THE") {
                    if (Words[Index + 3] == "MID" || Words[Index + 3] == "UPPER" || Words[Index + 3] == "LOWER") {
                        var TempF = parseInt(Words[Index + 4]);
                        var TempC = TempF;

                        switch (Words[Index + 3]) {
                            case "MID":
                                TempC += 5;
                                break;
                            case "UPPER":
                                TempC += 9;
                                break;
                            case "LOWER":
                                TempC += 1;
                                break;
                        }
                        TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                        Words[Index + 4] = Words[Index + 4].replaceAll(TempF.toString() + "S", TempC.toString());
                        Words[Index + 3] = "NEAR";

                        if (Words[Index + 5] && Words[Index + 5] == "TO") {
                            var TempF = parseInt(Words[Index + 7]);
                            var TempC = TempF;

                            switch (Words[Index + 6]) {
                                case "MID":
                                    TempC += 5;
                                    break;
                                case "UPPER":
                                    TempC += 9;
                                    break;
                                case "LOWER":
                                    TempC += 1;
                                    break;
                            }
                            TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                            Words[Index + 7] = Words[Index + 7].replaceAll(TempF.toString() + "S", TempC.toString());
                            Words[Index + 6] = "NEAR";
                        }
                    }
                    else if (Words[Index + 3] == "NEAR") {
                        if (Words[Index + 4] == "MID" || Words[Index + 4] == "UPPER" || Words[Index + 4] == "LOWER") {
                            var TempF = parseInt(Words[Index + 5]);
                            var TempC = TempF;

                            switch (Words[Index + 4]) {
                                case "MID":
                                    TempC += 5;
                                    break;
                                case "UPPER":
                                    TempC += 9;
                                    break;
                                case "LOWER":
                                    TempC += 1;
                                    break;
                            }
                            TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                            Words[Index + 5] = Words[Index + 5].replaceAll(TempF.toString() + "S", TempC.toString());
                            Words[Index + 4] = "?";

                        }
                    }
                    else {
                        var TempF = parseInt(Words[Index + 3]);
                        var TempC = TempF;
                        TempC += 5;
                        TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                        Words[Index + 3] = "NEAR " + Words[Index + 3].replaceAll(TempF.toString() + "S", TempC.toString());
                    }
                }
                else if (Words[Index + 1] == "NEAR" || Words[Index + 1] == "AROUND") {
                    var TempF = parseInt(Words[Index + 2]);
                    var TempC = TempF;
                    if (Words[Index + 3].indexOf("BELOW") == 0) {
                        TempC *= -1;
                    }
                    TempC += 1;
                    TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                    Words[Index + 2] = Words[Index + 2].replaceAll(TempF.toString(), TempC.toString());

                    Words[Index + 3] = Words[Index + 3].replaceAll("ABOVE", "?");
                    Words[Index + 3] = Words[Index + 3].replaceAll("BELOW", "?");
                }
                else {
                    var TempF = parseInt(Words[Index + 1]);
                    var TempC = TempF;
                    TempC += 5;
                    TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                    Words[Index + 1] = Words[Index + 1].replaceAll(TempF.toString(), TempC.toString());

                    if (Words[Index + 2] && Words[Index + 2] == "TO") {
                        var TempF = parseInt(Words[Index + 3]);
                        var TempC = TempF;
                        TempC += 5;
                        TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                        Words[Index + 3] = Words[Index + 3].replaceAll(TempF.toString(), TempC.toString());
                    }
                }
            }
            else if (Words[Index] == "LOW" || Words[Index] == "HIGH" || Words[Index + 1] == "AS") {
                var TempF = parseInt(Words[Index + 2]);
                var TempC = TempF;
                if (Words[Index + 3].indexOf("BELOW") == 0) {
                    TempC *= -1;
                }
                TempC += 1;
                TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                Words[Index + 2] = Words[Index + 2].replaceAll(TempF.toString(), TempC.toString());

                Words[Index + 3] = Words[Index + 3].replaceAll("ABOVE", "?");
                Words[Index + 3] = Words[Index + 3].replaceAll("BELOW", "?");
            }
            else if (Word == "MID" || Word == "UPPER" || Word == "LOWER") {
                var TempF = parseInt(Words[Index + 1]);
                var TempC = TempF;

                switch (Word) {
                    case "MID":
                        TempC += 5;
                        break;
                    case "UPPER":
                        TempC += 9;
                        break;
                    case "LOWER":
                        TempC += 1;
                        break;
                }
                TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                Words[Index + 1] = Words[Index + 1].replaceAll(TempF.toString() + "S", TempC.toString());
                Words[Index + 1] = Words[Index + 1].replaceAll(TempF.toString(), TempC.toString());
                Words[Index] = "NEAR";
            }
            else if (Word == "AROUND") {
                if (Words[Index - 1] == "TEMPERATURES") {
                    var TempF = parseInt(Words[Index + 1]);
                    var TempC = TempF;
                    if (Words[Index + 3].indexOf("BELOW") == 0) {
                        TempC *= -1;
                    }
                    TempC += 1;
                    TempC = Math.round(ConvertFahrenheitToCelsius(TempC));

                    Words[Index + 1] = Words[Index + 1].replaceAll(TempF.toString(), TempC.toString());

                    Words[Index + 2] = Words[Index + 2].replaceAll("ABOVE", "?");
                    Words[Index + 2] = Words[Index + 2].replaceAll("BELOW", "?");
                }
            }

            else if (Word.startsWith("-20S") == true) {
                Words[Index] = Word.replace("-20S", "NEAR -25");
            }
            else if (Word.startsWith("-10S") == true) {
                Words[Index] = Word.replace("-10S", "NEAR -20");
            }
            else if (Word.startsWith("0S") == true) {
                Words[Index] = Word.replace("0S", "NEAR -15");
            }
            else if (Word.startsWith("10S") == true) {
                Words[Index] = Word.replace("10S", "NEAR -10");
            }
            else if (Word.startsWith("20S") == true) {
                Words[Index] = Word.replace("20S", "NEAR -5");
            }
            else if (Word.startsWith("30S") == true) {
                Words[Index] = Word.replace("30S", "NEAR 0");
            }
            else if (Word.startsWith("40S") == true) {
                Words[Index] = Word.replace("40S", "NEAR 5");
            }
            else if (Word.startsWith("50S") == true) {
                Words[Index] = Word.replace("50S", "NEAR 12");
            }
            else if (Word.startsWith("60S") == true) {
                Words[Index] = Word.replace("60S", "NEAR 17");
            }
            else if (Word.startsWith("70S") == true) {
                Words[Index] = Word.replace("70S", "NEAR 25");
            }
            else if (Word.startsWith("80S") == true) {
                Words[Index] = Word.replace("80S", "NEAR 30");
            }
            else if (Word.startsWith("90S") == true) {
                Words[Index] = Word.replace("90S", "NEAR 35");
            }
            else if (Word.startsWith("100S") == true) {
                Words[Index] = Word.replace("100S", "NEAR 40");
            }
            else if (Word.startsWith("110S") == true) {
                Words[Index] = Word.replace("110S", "NEAR 45");
            }
            else if (Word.startsWith("120S") == true) {
                Words[Index] = Word.replace("120S", "NEAR 50");
            }
        }
        catch (ex) { }
    }
    
    Metric = Words.join(' ');
    Metric = Metric.replaceAll(" ?", "");

    return Metric;
};

if (!String.prototype.startsWith)
{
    String.prototype.startsWith = function (searchString, position)
    {
        position = position || 0;
        return this.substr(position, searchString.length) === searchString;
    };
}
if (!String.prototype.endsWith) 
{
    String.prototype.endsWith = function(searchString, position)
    {
        var subjectString = this.toString();
        if (typeof position !== 'number' || !isFinite(position) || Math.floor(position) !== position || position > subjectString.length) 
        {
            position = subjectString.length;
        }
        position -= searchString.length;
        var lastIndex = subjectString.lastIndexOf(searchString, position);
        return lastIndex !== -1 && lastIndex === position;
    };
}

var PopulateLocalForecast = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded))
    {
        return;
    }
    
    var WeatherLocalForecast = WeatherParameters.WeatherLocalForecast;

    var DontLoadGifs = _DontLoadGifs;

    // The hazardous weather text of the first screen comes from the NWS headline of the first active alert.
    var AlertText = "";
    if (WeatherParameters.WeatherHazardConditions != null && WeatherParameters.WeatherHazardConditions.Headline != null)
    {
        AlertText = WeatherParameters.WeatherHazardConditions.Headline;
    }

    if (AlertText == "")
    {
        if (_Units == Units.Metric)
        {
            AlertText = WeatherLocalForecast.AlertsC;
        }
        else
        {
            AlertText = WeatherLocalForecast.Alerts;
        }
    }
    AlertText = AlertText.replaceAll("...", "");

    $("#divLocalForecastAlerts").html(AlertText);
    $(WeatherLocalForecast.Conditions).each(function (Index, Condition)
    {
        $("#divLocalForecast" + (Index + 1)).html(Condition.DayName.toUpperCase() + "..." + Condition.Text.toUpperCase());
    });

    // Draw canvas
    var canvas = canvasLocalForecast[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    var _DrawLocalForecast = function (_p19Loaded)
    {
        if (_p19Loaded) { context.drawImage(BackGroundImage, 0, 0); }
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        DrawTitleText(context, WeatherParameters._FarmForecastActive ? "Farm " : "Local ", "Forecast");

        // Max: 7 rows, 32 columns

        var MaxRows = 7;
        var MaxCols = 32;
        var LocalForecastScreenTexts = [];

        var PrependAlert = false;
        //AlertText = "WIND ADVISORY IN EFFECT FROM 2 PM THIS AFTERNOON TO 6 AM EDT SUNDAY";
        //AlertText = "WIND ADVISORY IN EFFECT FROM 2 PM THIS AFTERNOON TO 6 AM EDT SUNDAY WIND ADVISORY IN EFFECT FROM 2 PM THIS AFTERNOON TO 6 AM EDT SUNDAY";
        //AlertText = "WIND ADVISORY IN EFFECT FROM 2 PM THIS AFTERNOON TO 6 AM EDT SUNDAY. THE RED HOUR IS UPON US!  SEEK SHELTER IF YOU DO NOT WANT TO PARTAKE IN THE PARTY. WE RECOMMEND THAT YOU DRESS ACCORDINGLY";
        //AlertText = "WIND ADVISORY IN EFFECT FROM 2 PM THIS AFTERNOON TO 6 AM EDT SUNDAY. THE RED HOUR IS UPON US!  SEEK SHELTER IF YOU DO NOT WANT TO PARTAKE IN THE PARTY. WE RECOMMEND THAT YOU DRESS ACCORDINGLY.  IF YOU DO NOT PARTAKE THEN YOU WILL BE ABSORBED";
        if (AlertText != "")
        {
            var NumberOfRevChars = 5;
            var Text = AlertText.wordWrap(MaxCols - NumberOfRevChars, "\n");
            var Lines = Text.split("\n");
            var LineCount = Lines.length;
            var ScreenText = "";

            for (var Index = 0; Index <= LineCount - 1; Index++)
            {
                if (Index > 0 && Index % MaxRows == 0)
                {
                    LocalForecastScreenTexts.push(ScreenText);
                    ScreenText = "";
                }
                //var Line = Lines[Index].trim();
                //var Line = Lines[Index].centerText((MaxCols - 4));
                var Line = Lines[Index].centerText((MaxCols - NumberOfRevChars));

                //var l = Line.length;
                //var w2 = Math.floor((MaxCols - 4) / 2);
                //var l2 = Math.floor(l / 2);
                //var s = new Array(w2 - l2 + 1).join(" ");
                //Line = s + Line + s;
                //if (Line.length < (MaxCols - 4))
                //{
                //    Line += new Array((MaxCols - 4) - Line.length + 1).join(" ");
                //}

                //ScreenText += "*  " + Line + "*\n";
                ScreenText += "*  " + Line + " *\n";
            }
            ScreenText += "\n";
            LocalForecastScreenTexts.push(ScreenText);
            PrependAlert = true;
        }

        $(WeatherLocalForecast.Conditions).each(function ()
        {
            var Condition = this;

            //var Text = Condition.DayName.toUpperCase() + "..." + Condition.Text.toUpperCase().replaceAll("...", " ");
            var Text = Condition.DayName.toUpperCase() + "...";
            var ConditionText = "";
            if (_Units == Units.English)
            {
                ConditionText = Condition.Text;
            }
            else if (_Units == Units.Metric)
            {
                ConditionText = Condition.TextC;
            }
            Text += ConditionText.toUpperCase().replaceAll("...", " ");

            Text = Text.wordWrap(MaxCols, "\n");
            var Lines = Text.split("\n");
            var LineCount = Lines.length;
            var ScreenText = "";
            var MaxRowCount = MaxRows;
            var RowCount = 0;

            if (PrependAlert == true)
            {
                ScreenText = LocalForecastScreenTexts[LocalForecastScreenTexts.length - 1];
                //MaxRowCount = MaxRows - ScreenText.split("\n").length;
                RowCount = ScreenText.split("\n").length - 1;
                //PrependAlert = false;
            }

            for (var Index = 0; Index <= LineCount - 1; Index++)
            {
                if (Lines[Index] == "")
                {
                    continue;
                }

                if (RowCount > MaxRowCount - 1)
                {
                    if (PrependAlert == true)
                    {
                        LocalForecastScreenTexts[LocalForecastScreenTexts.length - 1] = ScreenText;
                        PrependAlert = false;
                    }
                    else
                    {
                        LocalForecastScreenTexts.push(ScreenText);
                    }
                    ScreenText = "";
                    RowCount = 0;
                }

                ScreenText += Lines[Index] + "\n";
                RowCount++;
            }
            if (PrependAlert == true)
            {
                LocalForecastScreenTexts[LocalForecastScreenTexts.length - 1] = ScreenText;
                PrependAlert = false;
            }
            else
            {
                LocalForecastScreenTexts.push(ScreenText);
            }
        });

        if (DontLoadGifs == false)
        {
            _UpdateLocalForecastIndex = 0;
            _UpdateLocalForecastCounterMs = 0;
        }

        //window.setInterval(function ()
        //{
        //    // Determine which screen text to show.
        //    if (_UpdateLocalForecastCounterMs >= 10000)
        //    {
        //        _UpdateLocalForecastCounterMs = 0;
        //        _UpdateLocalForecastIndex++;
        //        if (_UpdateLocalForecastIndex > LocalForecastScreenTexts.length - 1)
        //        {
        //            _UpdateLocalForecastIndex = 0;
        //        }
        //    }

        //    // Clear the previous text.
        //    DrawBox(context, "rgb(33, 40, 90)", 65, 105, 505, 280);

        //    // Draw the text.
        //    var y = 140;
        //    $(LocalForecastScreenTexts[_UpdateLocalForecastIndex].split("\n")).each(function ()
        //    {
        //        var Text = this.toString();

        //        DrawText(context, "Star4000", "24pt", "#FFFFFF", 75, y, Text, 2);
        //        y += 40;
        //    });
        //}, 500);

        WeatherParameters.LocalForecastScreenTexts = LocalForecastScreenTexts;
        WeatherParameters.Progress.WordedForecast = LoadStatuses.Loaded;

        if (DontLoadGifs == true)
        {
            UpdateLocalForecast();
        }

        UpdateWeatherCanvas(WeatherParameters, canvasLocalForecast);
    };
    // TROY-FARM P19 (2026-11-14): the background is hotlinked from
    // battaglia.ddns.net, which hung PENDING 119s in the P16 probe —
    // with only an onload, a hung/errored image leaves WordedForecast
    // at Loading forever and auto-play never starts. Proceed exactly
    // once on load, error, or an 8s timeout; draw the photo only if it
    // actually loaded (same pattern as P17's DrawProgress fix).
    var _p19LocalForecastDone = false;
    var _p19LocalForecastProceed = function (_loaded) { if (_p19LocalForecastDone) return; _p19LocalForecastDone = true; _DrawLocalForecast(_loaded); };
    BackGroundImage.onload = function () { _p19LocalForecastProceed(true); };
    BackGroundImage.onerror = function () { _p19LocalForecastProceed(false); };
    window.setTimeout(function () { _p19LocalForecastProceed(false); }, 8000);
    BackGroundImage.src = "images/BackGround1_1.png";
    //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";

};

var UpdateLocalForecast = function (Offset)
{
    if (_WeatherParameters == null || (_DontLoadGifs == true && _WeatherParameters.Progress.WordedForecast != LoadStatuses.Loaded))
    {
        return;
    }

    var canvas = canvasLocalForecast[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var LocalForecastScreenTexts = _WeatherParameters.LocalForecastScreenTexts;

    switch (Offset)
    {
        case undefined:
            break;
        case 0:
            _UpdateLocalForecastIndex = 0;
            break;
        case Infinity:
            _UpdateLocalForecastIndex = LocalForecastScreenTexts.length - 1;
            break;
        default:
            _UpdateLocalForecastIndex += Offset;
            if (_UpdateLocalForecastIndex > LocalForecastScreenTexts.length - 1)
            {
                _UpdateLocalForecastIndex = 0;
            }
            else if (_UpdateLocalForecastIndex < 0)
            {
                _UpdateLocalForecastIndex = LocalForecastScreenTexts.length - 1;
            }
            break;
    }

    // Clear the previous text.
    DrawBox(context, "rgb(33, 40, 90)", 65, 105, 505, 280);

    // Draw the text.
    var y = 140;
    $(LocalForecastScreenTexts[_UpdateLocalForecastIndex].split("\n")).each(function ()
    {
        var Text = this.toString();

        DrawText(context, "Star4000", "24pt", "#FFFFFF", 75, y, Text, 2);
        y += 40;
    });
};


String.prototype.centerText = function(numberOfSpaces)
{
    var text = this;
    text = text.trim();
    if (text.length > numberOfSpaces)
    {
        return text;
    }
    var l = text.length;
    var w2 = Math.floor(numberOfSpaces / 2);
    var l2 = Math.floor(l / 2);
    var s = new Array(w2 - l2).join(" ");
    text = s + text + s;
    if (text.length < numberOfSpaces)
    {
        text += new Array(numberOfSpaces - text.length + 1).join(" ");
    }
    return text;
};

var WeatherHazardsParser = function (html)
{
    this.hazards = [];
    var _self = this;

    html.find("h3").each(function ()
    {
        _self.hazards.push({
            head_line: $(this).text(),
            text: $(this).next().text()
        });
    });
};

var WeatherHazardConditions = function (WeatherHazardsParser, WeatherParameters)
{
    this.ZoneId = WeatherParameters.ZoneId;
    this.Hazards = [];
    var _self = this;

    $(WeatherHazardsParser.hazards).each(function ()
    {
        _self.Hazards.push(this.text);
    });
};

var PopulateHazardConditions = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.Hazards != LoadStatuses.Loaded))
    {
        return;
    }

    var WeatherHazardConditions = WeatherParameters.WeatherHazardConditions;
    var ZoneId = WeatherHazardConditions.ZoneId;
    var StateId = WeatherHazardConditions.ZoneId.substr(0, 3);
    var CountyId = WeatherHazardConditions.ZoneId.substr(0, 2) + "C";
    var Text;
    var Line;
    var SkipLine;

    var DontLoadGifs = _DontLoadGifs;

    divHazards.empty();

    // Remove duplicate hazard texts
    WeatherHazardConditions.Hazards = WeatherHazardConditions.Hazards.unique();

    // Reorder hazard texts
    if (WeatherHazardConditions.Hazards.length > 1)
    {
        for (var index = 0; index < WeatherHazardConditions.Hazards.length - 1; index++)
        {
            var text = WeatherHazardConditions.Hazards[index];
            var needToReorder = false;

            if (text.indexOf("...COASTAL FLOOD ADVISORY ") == 0)
            {
                needToReorder = true;
            }
            else if (text.indexOf("...COASTAL FLOOD WARNING ") == 0)
            {
                needToReorder = true;
            }
            else if (text.indexOf("...COASTAL FLOOD WATCH ") == 0)
            {
                needToReorder = true;
            }

            if (needToReorder == true)
            {
                WeatherHazardConditions.Hazards[index] = WeatherHazardConditions.Hazards[WeatherHazardConditions.Hazards.length - 1];
                WeatherHazardConditions.Hazards[WeatherHazardConditions.Hazards.length - 1] = text;
            }
        }
    }

    $(WeatherHazardConditions.Hazards).each(function ()
    {
        //Text = this.replaceAll("\n", "<br/>");
        //divHazards.html(divHazards.html() + "<br/><br/>" + Text);

        Text = this.toString();

        SkipLine = false;

        Text = Text.replaceAll("\n", " ");
        //Text = Text.replaceAll("*** ", "");

        //$(Text.split("\n")).each(function ()
        $(Text.split(" ")).each(function ()
        {
            Line = this.toString();
            Line = Line.toUpperCase();

            if (Line.startsWith("&&") == true)
            {
                return false;
            }
            else if (Line.startsWith("$$") == true)
            {
                return false;
            }
            if (SkipLine == true)
            {
                if (Line == "")
                {
                    SkipLine = false;
                    return true;
                }

                return true;
            }

            if (Line.startsWith(ZoneId) == true)
            {
                SkipLine = true;
                return true;
            }
            //else if (Line.startsWith(StateId) == true)
            //{
            //    SkipLine = true;
            //    return true;
            //}
            //else if (Line.startsWith(CountyId) == true)
            //{
            //    SkipLine = true;
            //    return true;
            //}
            else if (Line.indexOf(">") != -1)
            {
                SkipLine = true;
                return true;
            }
            //else if (Line.indexOf(StateId) != -1)
            //{
            //    SkipLine = true;
            //    return true;
            //}
            else if (Line.indexOf("LAT...LON ") != -1)
            {
                SkipLine = true;
                return true;
            }

            //divHazards.html(divHazards.html() + "<br/>" + Line);
            if (Line.indexOf(".") == 0 || Line.indexOf("*") == 0)
            {
                divHazards.html(divHazards.html() + "<br/><br/>");
                if (Line.indexOf(".") == 0 && Line.indexOf("...") != 0)
                {
                    Line = Line.substr(1);
                }
            }

            divHazards.html(divHazards.html() + Line + " ");

        });

        divHazards.html(divHazards.html() + "<br/><br/>");
    });

    var DrawHazards = function ()
    {
        // Draw canvas
        var canvas = canvasHazards[0];
        var context = canvas.getContext("2d", { willReadFrequently: true });

        var BackGroundImage = new Image();
        BackGroundImage.onload = function ()
        {
            context.drawImage(BackGroundImage, 0, 0);

            var y = -385;

            //window.setInterval(function ()
            //{
            //    context.drawImage(cnvHazardsScroll[0], 0, y, 640, 385, 0, 0, 640, 385);

            //    // Wait until the weather has been loaded.
            //    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
            //    {
            //        return;
            //    }

            //    // Wait 3 seconds and then start scrolling.
            //    if (_UpdateHazardsCounterMs == 0)
            //    {
            //        y = -385;
            //    }
            //    if (_UpdateHazardsCounterMs > 0)
            //    {
            //        //y += 1;
            //        y += 5;
            //    }
            //    if (y > cnvHazardsScroll.height())
            //    {
            //        y = cnvHazardsScroll.height();
            //        _UpdateHazardsCounterMs = 0;
            //    }

            //}, _UpdateHazardsInterval);

            if (DontLoadGifs == true)
            {
                UpdateHazards();
            }

            if (WeatherHazardConditions.Hazards.length > 0)
            {
                WeatherParameters.Progress.Hazards = LoadStatuses.Loaded;
            }
            else
            {
                WeatherParameters.Progress.Hazards = LoadStatuses.NoData;
            }

            UpdateWeatherCanvas(WeatherParameters, canvasHazards);
        };
        BackGroundImage.src = "images/BackGround7.png";
    };

    var HazardsText = divHazards.html();

    //if (_Units == Units.Metric)
    //{
    //    HazardsText = ConvertConditionsToMetric(HazardsText);
    //}

    HazardsText = HazardsText.replaceAll("<br>", "\n");
    HazardsText = HazardsText.replaceAll("<br/>", "\n");
    HazardsText = HazardsText.replaceAll("<br />", "\n");
    HazardsText = HazardsText.replaceAll("<br></br>", "\n");
    //HazardsText = HazardsText.replaceAll("\n\n", "\?");
    //HazardsText = HazardsText.replaceAll("\n", " ");
    //HazardsText = HazardsText.replaceAll("\?", "\n\n");
//    var HazardsWrapped = HazardsText.wordWrap(32);
    //var HazardsWrapped = HazardsText.trim().replace(/(\S(.{0,32}\S)?)\s+/g, '$1\n');
    //HazardsWrapped = HazardsWrapped.replaceAll("\?", "\n");

    WeatherHazardConditions.HazardsText = HazardsText;
    WeatherHazardConditions.HazardsTextC = ConvertConditionsToMetric(HazardsText);
    if (_Units == Units.Metric)
    {
        HazardsText = WeatherHazardConditions.HazardsTextC;
    }

    WeatherHazardConditions.HazardsScrollText = WeatherHazardConditions.HazardsText.replaceAll("\n", " ");
    WeatherHazardConditions.HazardsScrollTextC = WeatherHazardConditions.HazardsText.replaceAll("\n", " ");

    var HazardsWrapped = HazardsText.wordWrap(32);
    //HazardsWrapped = HazardsWrapped.replaceAll("\n ", "\n");

    var cnvHazardsScroll;

    var ShowHazardsScroll = function ()
    {
        var img = new Image();
        var cnvHazardsScrollId;
        var context;
        var Hazards = WeatherParameters.Hazards;

        cnvHazardsScrollId = "cnvHazardsScroll";

        var HazardsWrappedLines = HazardsWrapped.split("\n");
        var MaxHazardsWrappedLines = 365;
        if (_OperatingSystem == OperatingSystems.Andriod)
        {
            MaxHazardsWrappedLines = 92;
        }

        if (HazardsWrappedLines.length > MaxHazardsWrappedLines)
        {
            HazardsWrappedLines = HazardsWrappedLines.splice(0, MaxHazardsWrappedLines - 1);
        }
        var height = 0 + (HazardsWrappedLines.length * 45);

        if (DontLoadGifs == false)
        {
            // Clear the current image.
            divHazardsScroll.empty();
            divHazardsScroll.html("<canvas id='" + cnvHazardsScrollId + "' />");
            cnvHazardsScroll = $("#" + cnvHazardsScrollId);
            cnvHazardsScroll.attr("width", "640"); // For Chrome.
            cnvHazardsScroll.attr("height", height); // For Chrome.
        }
        cnvHazardsScroll = $("#" + cnvHazardsScrollId);
        context = cnvHazardsScroll[0].getContext("2d", { willReadFrequently: true });

        DrawBox(context, "rgb(112, 35, 35)", 0, 0, 640, height);

        //var y = 0;
        var y = 45;

        $(HazardsWrappedLines).each(function ()
        {
            var HazardLine = this.toString();

            DrawText(context, "Star4000", "24pt", "#FFFFFF", 80, y, HazardLine, 1);

            y += 45;
        });

        DrawHazards();
    };
    ShowHazardsScroll();

};

var UpdateHazards = function (Offset)
{
    var canvas = canvasHazards[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var cnvHazardsScroll = $("#cnvHazardsScroll");

    switch (Offset)
    {
        case undefined:
            break;
        case 0:
            _UpdateHazardsY = 0;
            break;
        case Infinity:
            _UpdateHazardsY = cnvHazardsScroll.height();
            break;
        default:
            _UpdateHazardsY += (385 * Offset);
            if (_UpdateHazardsY > cnvHazardsScroll.height())
            {
                _UpdateHazardsY = cnvHazardsScroll.height();
            }
            else if (_UpdateHazardsY < 0)
            {
                _UpdateHazardsY = 0;
            }
            break;
    }

    DrawBox(context, "rgb(112, 35,35)", 0, 0, 640, 385);
    context.drawImage(cnvHazardsScroll[0], 0, _UpdateHazardsY, 640, 385, 0, 0, 640, 385);

    //    // Wait until the weather has been loaded.
    //    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
    //    {
    //        return;
    //    }

    //    // Wait 3 seconds and then start scrolling.
    //    if (_UpdateHazardsCounterMs == 0)
    //    {
    //        y = -385;
    //    }
    //    if (_UpdateHazardsCounterMs > 0)
    //    {
    //        //y += 1;
    //        y += 5;
    //    }
    //    if (y > cnvHazardsScroll.height())
    //    {
    //        y = cnvHazardsScroll.height();
    //        _UpdateHazardsCounterMs = 0;
    //    }
};

String.prototype.wordWrap =  function (intWidth, strBreak, cut)
{
    //  discuss at: http://locutus.io/php/wordwrap/
    // original by: Jonas Raoni Soares Silva (http://www.jsfromhell.com)
    // improved by: Nick Callen
    // improved by: Kevin van Zonneveld (http://kvz.io)
    // improved by: Sakimori
    //  revised by: Jonas Raoni Soares Silva (http://www.jsfromhell.com)
    // bugfixed by: Michael Grier
    // bugfixed by: Feras ALHAEK
    //      note 1: It would be great if this function could be split up to have
    //      note 1: smaller line lengths, less ternary operators, and more readable variable names
    //   example 1: wordwrap('Kevin van Zonneveld', 6, '|', true)
    //   returns 1: 'Kevin |van |Zonnev|eld'
    //   example 2: wordwrap('The quick brown fox jumped over the lazy dog.', 20, '<br />\n')
    //   returns 2: 'The quick brown fox <br />\njumped over the lazy<br />\n dog.'
    //   example 3: wordwrap('Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.')
    //   returns 3: 'Lorem ipsum dolor sit amet, consectetur adipisicing elit, sed do eiusmod \ntempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim \nveniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea \ncommodo consequat.'

    var str = this;

    var m = ((arguments.length >= 1) ? arguments[0] : 75)
    var b = ((arguments.length >= 2) ? arguments[1] : '\n')
    var c = ((arguments.length >= 3) ? arguments[2] : false)

    var i, j, l, s, r

    str += ''

    if (m < 1)
    {
        return str
    }

    for (i = -1, l = (r = str.split(/\r\n|\n|\r/)).length; ++i < l; r[i] += s)
    {
        // @todo: Split this up over many more lines and more semantic variable names
        // so it becomes readable
        for (s = r[i], r[i] = '';
          s.length > m;
          r[i] += s.slice(0, j) + ((s = s.slice(j)).length ? b : ''))
        {
            j = c === 2 || (j = s.slice(0, m + 1).match(/\S*(\s)?$/))[1]
              ? m
              : j.input.length - j[0].length || c === true && m ||
                j.input.length + (j = s.slice(m).match(/^\S*/))[0].length
        }
    }

    return r.join('\n').replaceAll("\n ", "\n");
};

//var wordwrap = function (long_string, max_char)
//{

//    var sum_length_of_words = function (word_array)
//    {
//        var out = 0;
//        if (word_array.length != 0)
//        {
//            for (var i = 0; i < word_array.length; i++)
//            {
//                var word = word_array[i];
//                out = out + word.length;
//            }
//        };
//        return out;
//    }

//    var split_out = [[]];
//    var split_string = long_string.split(' ');
//    for (var i = 0; i < split_string.length; i++)
//    {
//        var word = split_string[i];

//        if ((sum_length_of_words(split_out[split_out.length - 1]) + word.length) > max_char)
//        {
//            split_out = split_out.concat([[]]);
//        }

//        split_out[split_out.length - 1] = split_out[split_out.length - 1].concat(word);
//    }

//    for (var i = 0; i < split_out.length; i++)
//    {
//        split_out[i] = split_out[i].join(" ");
//    }

//    return split_out.join('\n');
//};

//function wordwrap(str, width, brk, cut)
//{

//    brk = brk || 'n';
//    width = width || 75;
//    cut = cut || false;

//    if (!str) { return str; }

//    var regex = '.{1,' + width + '}(\s|$)' + (cut ? '|.{' + width + '}|.+$' : '|\S+?(\s|$)');

//    return str.match(RegExp(regex, 'g')).join(brk);

//}

String.prototype.replaceAll = function (search, replacement)
{
    var target = this;
    return target.split(search).join(replacement);
};

//String.prototype.wordWrap = function (maxWidth)
//{
//    var str = this;
//    var testWhite = function (x)
//    {
//        var white = new RegExp(/^\s$/);
//        return white.test(x.charAt(0));
//    };

//    var newLineStr = "\n"; done = false; res = '';
//    do
//    {
//        found = false;
//        // Inserts new line at first whitespace of the line
//        for (i = maxWidth - 1; i >= 0; i--)
//        {
//            if (testWhite(str.charAt(i)))
//            {
//                res = res + [str.slice(0, i), newLineStr].join('');
//                str = str.slice(i + 1);
//                found = true;
//                break;
//            }
//        }
//        // Inserts new line at maxWidth position, the word is too long to wrap
//        if (!found)
//        {
//            res += [str.slice(0, maxWidth), newLineStr].join('');
//            str = str.slice(maxWidth);
//        }

//        if (str.length < maxWidth)
//            done = true;
//    } while (!done);

//    return res + str;
//}

Array.prototype.unique = function ()
{
    var seen = {};
    return this.filter(function (item)
    {
        return seen.hasOwnProperty(item) ? false : (seen[item] = true);
    });
};

var GetLatLng = function (Url)
{
    //alert(window.maxConnectionsPerServer);
    //window.maxConnectionsPerServer = 100;
    //alert(window.maxConnectionsPerServer);

    //$.ajax({
    //    type: "GET",
    //    url: "1" + Url,
    //    dataType: "html",
    //    crossDomain: true,
    //    cache: false,
    //    success: function (html)
    //    {
    //        //"http://forecast.weather.gov/MapClick.php?lat=40.8224&lon=-72.9847"
    //        //var RadarId = getParameterByName("site", ResponseURL);

    //        var Latitude = getParameterByName("lat", Url);
    //        var Longitude = getParameterByName("lon", Url);

    //        //divLat.html("Latitude: " + Latitude);
    //        //divLng.html("Longitude: " + Longitude);

    //        //MapClick.php?zoneid=NYZ078
    //        var Index1 = html.indexOf("MapClick.php?zoneid=");
    //        var ZoneId = html.substr(Index1 + 20, 6);

    //        ////obhistory/KHWV.html
    //        //var Index2 = html.indexOf("obhistory/");
    //        //var StationId = html.substr(Index2 + 10, 4);
    //        var Index2_1 = html.indexOf(")</h2>");
    //        var Index2 = html.lastIndexOf("(", Index2_1);
    //        var StationId = html.substr(Index2 + 1, Index2_1 - (Index2 + 1));

    //        //a:"OKX"
    //        var Index3 = html.indexOf("a:\"");
    //        var RadarId = html.substr(Index3 + 3, 3).toUpperCase();

    //        //<div id="about_forecast">
    //        //<div class="fullRow">
    //        //                <div class="left">Point Forecast:</div>
    //        //                <div class="right">Medford NY<br>&nbsp;40.81&deg;N 72.99&deg;W (Elev. 79 ft)</div>
    //        //                    </div>
    //        var Index4 = html.indexOf("<div id=\"about_forecast\">");
    //        var Index5 = html.substr(Index4).indexOf("<br>");
    //        var Index6 = html.substr(Index4, Index5).lastIndexOf("<div") + Index4;
    //        var City = html.substr(Index6 + 19, (Index5 + Index4 - 3) - (Index6 + 19));
    //        var State = html.substr(Index6 + 19 + City.length + 1, (Index5 + Index4) - (Index6 + 19 + City.length + 1));

    //        //<div class="fullRow">
    //        //    <div class="left"><a target="_blank" href="http://www.weather.gov/glossary/index.php?word=Last+update">Last Update</a>: </div>
    //        //    <div class="right">6:01 pm HST Dec 25, 2016</div>
    //        //</div>
    //        var Index7 = html.indexOf("Last Update</a>");
    //        var Index8 = html.substr(Index7).indexOf("<div class=\"right\">");
    //        var Index9 = html.substr(Index7 + Index8).indexOf("</div>");
    //        var TimeZone = html.substr(Index7 + Index8 + 19, (Index7 + Index8 + Index9) - (Index7 + Index8 + 19)).split(' ')[2];

    //        //_WeatherParameters = {
    //        //    Latitude: Latitude,
    //        //    Longitude: Longitude,
    //        //    ZoneId: ZoneId,
    //        //    RadarId: RadarId,
    //        //    StationId: StationId,
    //        //    City: City,
    //        //    State: State,
    //        //    TimeZone: TimeZone,
    //        //};

    //        _WeatherParameters.Latitude = Latitude;
    //        _WeatherParameters.Longitude = Longitude;
    //        _WeatherParameters.ZoneId = ZoneId;
    //        _WeatherParameters.RadarId = RadarId;
    //        _WeatherParameters.StationId = StationId;
    //        _WeatherParameters.City = City;
    //        _WeatherParameters.State = State;
    //        _WeatherParameters.TimeZone = TimeZone;
            
    //        _WeatherParameters.Progress = new Progress({
    //            WeatherParameters: _WeatherParameters,
    //            OnLoad: function ()
    //            {
    //                ////GetMoonPhases(_WeatherParameters);
    //                //GetTimeZone(_WeatherParameters);

    //                //GetCurrentWeather(_WeatherParameters);
    //                GetMonthPrecipitation(_WeatherParameters);
    //                //GetRegionalStations(_WeatherParameters);
    //                GetTravelWeather(_WeatherParameters); //_TravelCities);
    //                GetWeatherForecast(_WeatherParameters);
    //                //ShowRegionalMap(_WeatherParameters);
    //                ShowRegionalMap(_WeatherParameters, true);
    //                ShowDopplerMap(_WeatherParameters);
    //                GetWeatherHazards3(_WeatherParameters);
    //            },
    //        });

    //        //var WeatherCanvases = [];
    //        //WeatherCanvases.push(canvasProgress);
    //        //WeatherCanvases.push(canvasCurrentWeather);
    //        //WeatherCanvases.push(canvasLatestObservations);
    //        //WeatherCanvases.push(canvasTravelForecast);
    //        //WeatherCanvases.push(canvasRegionalForecast);
    //        //WeatherCanvases.push(canvasRegionalObservations);
    //        //WeatherCanvases.push(canvasAlmanac);
    //        //WeatherCanvases.push(canvasLocalForecast);
    //        //WeatherCanvases.push(canvasExtendedForecast);
    //        //WeatherCanvases.push(canvasHazards);
    //        //WeatherCanvases.push(canvasLocalRadar);
    //        //_WeatherParameters.WeatherCanvases = WeatherCanvases;

    //        //$(WeatherCanvases).each(function ()
    //        //{
    //        //    var WeatherCanvas = $(this);
    //        //    WeatherCanvas.css("position", "absolute");
    //        //    WeatherCanvas.css("top", "0px");
    //        //    WeatherCanvas.css("left", "0px");
    //        //    WeatherCanvas.hide();
    //        //});
    //        //canvasProgress.show();

    //        //if (_UpdateWeatherCanvasInterval)
    //        //{
    //        //    window.clearInterval(_UpdateWeatherCanvasInterval);
    //        //}
    //        //_UpdateWeatherCanvasInterval = window.setInterval(function ()
    //        //{
    //        //    UpdateWeatherCanvases(_WeatherParameters);
    //        //}, _UpdateWeatherUpdateMs);

    //        //_WeatherParameters.TravelCities = _TravelCities

    //        //////GetMoonPhases(_WeatherParameters);
    //        ////GetTimeZone(_WeatherParameters);

    //        //GetRegionalStations(_WeatherParameters);
    //        //GetTravelWeather(_WeatherParameters); //_TravelCities);
    //        //GetCurrentWeather(_WeatherParameters);
    //        //GetMonthPrecipitation(_WeatherParameters);
    //        //ShowRegionalMap(_WeatherParameters);
    //        //ShowRegionalMap(_WeatherParameters, true);
    //        //ShowDopplerMap(_WeatherParameters);
    //        //GetWeatherHazards3(_WeatherParameters);
    //    },
    //    error: function (xhr, error, errorThrown)
    //    {
    //        console.error("GetLatLng failed: " + errorThrown);
    //    }
    //});

    _Url = Url;



};

//var WeatherMonthlyTotalsParser = function (html)
//{
//    this.Precipitation = html.find("span:contains(Precipitation)").parent().parent().children().eq(4).find(".wx-value").text();
//};
//var WeatherMonthlyTotalsParser = function (json) {
var WeatherMonthlyTotalsParser = function (text) {
    this.Precipitation = "";

    //try {
    //    this.Precipitation = json.history.summary.precip_sum;
    //} catch (ex) { }

    var PrecipitationIndex = text.indexOf("PRECIPITATION (IN)");
    var SubText = text.substr(PrecipitationIndex);
    var MonthIndex = SubText.indexOf("MONTH TO DATE");
    var MonthText = SubText.substr(MonthIndex + 13);
    var MonthArray = MonthText.split(" ");
    var self = this;

    $(MonthArray).each(function () {
        var item = this.toString();
        if (item == "") {
            return true;
        }
        else {
            self.Precipitation = item;
            return false;
        }
    });

};

var WeatherMonthlyTotals = function (WeatherMonthlyTotalsParser)
{
    var Now = new Date();
    this.MonthName = Now.getMonthName();

    this.PrecipitationTotal = WeatherMonthlyTotalsParser.Precipitation;
    this.PrecipitationTotalC = ConvertInchesToCentimeters(this.PrecipitationTotal);
};

Number.prototype.pad = function(size)
{
    var s = String(this);
    while (s.length < (size || 1))
    {
        s = "0" + s;
    }
    return s;
};

var MoonPhasesParser = function (json)
{
    var _self = this;

    this.Phases = [];
    $(json.phasedata).each(function ()
    {
        _self.Phases.push(this);

        if (_self.Phases.length == 4)
        {
            return false;
        }
    });
};

var MoonPhasesParser2 = function (html)
{
    var Now = new Date();

    var _self = this;
    this.Phases = [];

    html.find(".phaseIcon").find("td").each(function()
    {
        var td = $(this);

        var Phase = {
            date: td.find("span").text(),
            time: "12:00:00",
            phase: td.clone().children().remove().end().text().trim(),
        };

        // Skip today
        if (Phase.date == "Today")
        {
            return true;
        }

        // Need to convert date to mm/dd/yyyy
        var MonthNumber = getMonthFromString(Phase.date.split(" ")[0]);
        var DayNumber = parseInt(Phase.date.split(" ")[1]);
        var YearNumber = Now.getFullYear();

        if (MonthNumber - 1 < Now.getMonth())
        {
            YearNumber++;
        }

        Phase.date = MonthNumber.toString() + "/" + DayNumber.toString() + "/" + YearNumber.toString();

        _self.Phases.push(Phase);

        if (_self.Phases.length == 4)
        {
            return false;
        }
    });
};

var MoonPhasesParser3 = function (json) {
    var Now = new Date();

    var _self = this;
    this.Phases = [];

    $(json.astroPhases).each(function () {
        var phase = this;

        //    Url += Now.getFullYear().pad() + "/";
        //    Url += (Now.getMonth() + 1).pad(2) + "/";
        //    Url += Now.getDate().pad(2) + "/";

        var phaseDate = new Date(phase.date);

        var Phase = {
            date: (phaseDate.getMonth() + 1).pad(2) + "/" + phaseDate.getDate().pad(2) + "/" + phaseDate.getFullYear().pad(),
            time: "12:00:00",
            phase: "",
        };

        switch (phase.moonPhase)
        {
            case "WANING_HALF_LAST_QTR":
                Phase.phase = "Last";
                break;
            case "NEW_MOON":
                Phase.phase = "New";
                break;
            case "WAXING_HALF_FIRST_QTR":
                Phase.phase = "First";
                break;
            case "FULL_MOON":
                Phase.phase = "Full";
                break;
        }

        _self.Phases.push(Phase);

        if (_self.Phases.length == 4) {
            return false;
        }
    });
};

function getMonthFromString(mon)
{
    return new Date(Date.parse(mon + " 1, 2012")).getMonth() + 1
}

var SunRiseSetParser = function (json)
{
    var _self = this;

    $(json.sundata).each(function()
    {
        switch (this.phen)
        {
            case "R": // Sunrise
                //_self.SunRiseUTC = this.time;
                _self.SunRise = this.time;
                break;
            case "S": // Sunset
                //_self.SunSetUTC = this.time;
                _self.SunSet = this.time;
                break;
            default:
                return true;
        }
    });
};

var SunRiseSetParser2 = function (html)
{
    var _self = this;
    
    _self.SunRise = html.find("td:contains(Actual Time)").next().text();
    _self.TimeZone = _self.SunRise.split(" ").splice(2, 1).join(" ");
    _self.SunRise = _self.SunRise.split(" ").splice(0, 2).join(" ");
    if (_self.SunRise == "Sun does")
    {
        _self.SunRise = "";
    }
    else
    {
        _self.SunRise = getTimeFromString(_self.SunRise);
    }

    _self.SunSet = html.find("td:contains(Actual Time)").next().next().text();
    _self.SunSet = _self.SunSet.split(" ").splice(0, 2).join(" ");
    if (_self.SunSet == "Sun does")
    {
        _self.SunSet = "";
    }
    else
    {
        _self.SunSet = getTimeFromString(_self.SunSet);
    }
};

var SunRiseSetParser3 = function (json) {
    var _self = this;

    var riseSet = json.astroData[0].sun.riseSet

    //if (riseSet.riseUTC == "Sun rise doesn't exist")
    //{
    //    _self.SunRise = "";
    //}
    //else
    //{
    //    //_self.SunRise = riseSet.riseUTC;
    //    var riseUtcTime = riseSet.riseUTC.split("T")[1].split(":");
    //    _self.SunRise = riseUtcTime[0] + ":" + riseUtcTime[1];
    //}

    //if (riseSet.setUTC == "Sun set doesn't exist")
    //{
    //    _self.SunSet = "";
    //}
    //else
    //{
    //    //_self.SunSet = riseSet.setUTC;
    //    var setUtcTime = riseSet.setUTC.split("T")[1].split(":");
    //    _self.SunSet = setUtcTime[0] + ":" + setUtcTime[1];
    //}

    if (riseSet.rise == "Sun rise doesn't exist" || riseSet.rise == undefined)
    {
        _self.SunRise = "";
    }
    else
    {
        var riseTime = riseSet.rise.split("T")[1].split(":");
        _self.SunRise = riseTime[0] + ":" + riseTime[1];
    }

    if (riseSet.set == "Sun set doesn't exist" || riseSet.set == undefined)
    {    
        _self.SunSet = "";
    }
    else 
    {
        var setTime = riseSet.set.split("T")[1].split(":");
        _self.SunSet = setTime[0] + ":" + setTime[1];
    }

    if (riseSet.riseLocal == "Sun rise doesn't exist" || riseSet.riseLocal == undefined)
    {
        _self.SunRiseLocal = "";
    }
    else
    {
        var riseLocalTime = riseSet.riseLocal.split("T")[1].split(":");
        _self.SunRiseLocal = riseLocalTime[0] + ":" + riseLocalTime[1];
    }

    if (riseSet.setLocal == "Sun set doesn't exist" || riseSet.setLocal == undefined)
    {
        _self.SunSetLocal = "";
    }
    else
    {
        var setLocalTime = riseSet.setLocal.split("T")[1].split(":");
        _self.SunSetLocal = setLocalTime[0] + ":" + setLocalTime[1];
    }

    var tz = parseInt(riseSet.riseLocal.split("-")[3]) * -1;

    var dt = new Date();
    if (dt.dst() == true)
    {
        tz++;
    }

    switch (tz)
    {
        case -5:
            _self.TimeZone = "EST";
            break;
        case -6:
            _self.TimeZone = "CST";
            break;
        case -7:
            _self.TimeZone = "MST";
            break;
        case -8:
            _self.TimeZone = "PST";
            break;
        case -9:
            _self.TimeZone = "AST";
            break;
        case -10:
            _self.TimeZone = "HST";
            break;
    }

};

var getTimeFromString = function (tim)
{
    var time = tim;
    var hours = Number(time.match(/^(\d+)/)[1]);
    var minutes = Number(time.match(/:(\d+)/)[1]);
    var AMPM = time.match(/\s(.*)$/)[1];
    if (AMPM == "PM" && hours < 12) hours = hours + 12;
    if (AMPM == "AM" && hours == 12) hours = hours - 12;
    var sHours = hours.toString();
    var sMinutes = minutes.toString();
    if (hours < 10) sHours = "0" + sHours;
    if (minutes < 10) sMinutes = "0" + sMinutes;
    return sHours + ":" + sMinutes;
};

var AlmanacInfo = function (MoonPhasesParser, SunRiseSetParserToday, SunRiseSetParserTomorrow)
{
    var _self = this;
    //var Today = new Date();
    //var Tomorrow = Today.addDays(1);

    this.MoonPhases = [];
    $(MoonPhasesParser.Phases).each(function ()
    {
        //var date = this.date.split(" ");
        var date = new Date(this.date);
        var time = this.time;
        var phase = this.phase.split(" ");

        _self.MoonPhases.push({
            //Date: date[1] + " " + date[2],
            //Date: GetDateFromUTC(date, time),
            Date: GetDateFromTime(date, time),
            Phase: phase[0],
        });
    });

    //this.TodaySunRise = GetDateFromUTC(new Date(), SunRiseSetParserToday.SunRiseUTC);
    //this.TodaySunSet = GetDateFromUTC(new Date(), SunRiseSetParserToday.SunSetUTC);

    //this.TomorrowSunRise = GetDateFromUTC((new Date()).addDays(1), SunRiseSetParserTomorrow.SunRiseUTC);
    //this.TomorrowSunSet = GetDateFromUTC((new Date()).addDays(1), SunRiseSetParserTomorrow.SunSetUTC);

    this.TodaySunRise = GetDateFromTime(new Date(), SunRiseSetParserToday.SunRiseLocal);
    this.TodaySunSet = GetDateFromTime(new Date(), SunRiseSetParserToday.SunSetLocal);

    this.TomorrowSunRise = GetDateFromTime((new Date()).addDays(1), SunRiseSetParserTomorrow.SunRiseLocal);
    this.TomorrowSunSet = GetDateFromTime((new Date()).addDays(1), SunRiseSetParserTomorrow.SunSetLocal);

    this.TodaySunRiseLocal = GetDateFromTime(new Date(), SunRiseSetParserToday.SunRiseLocal);//, SunRiseSetParserToday.TimeZone);
    this.TodaySunSetLocal = GetDateFromTime(new Date(), SunRiseSetParserToday.SunSetLocal);///, SunRiseSetParserToday.TimeZone);

    this.TomorrowSunRiseLocal = GetDateFromTime((new Date()).addDays(1), SunRiseSetParserTomorrow.SunRiseLocal);//, SunRiseSetParserToday.TimeZone);
    this.TomorrowSunSetLocal = GetDateFromTime((new Date()).addDays(1), SunRiseSetParserTomorrow.SunSetLocal);//, SunRiseSetParserToday.TimeZone);

    //this.TodaySunRise = new Date(SunRiseSetParserToday.SunRise);
    //this.TodaySunSet = new Date(SunRiseSetParserToday.SunSet);

    //this.TomorrowSunRise = new Date(SunRiseSetParserTomorrow.SunRise);
    //this.TomorrowSunSet = new Date(SunRiseSetParserTomorrow.SunSet);

    //this.TodaySunRiseLocal = new Date(SunRiseSetParserToday.SunRiseLocal);
    //this.TodaySunSetLocal = new Date(SunRiseSetParserToday.SunSetLocal);

    //this.TomorrowSunRiseLocal = new Date(SunRiseSetParserTomorrow.SunRiseLocal);
    //this.TomorrowSunSetLocal = new Date(SunRiseSetParserTomorrow.SunSetLocal);

};


// TROY-FARM P23 (2026-11-14, item 1): full Almanac decoupling. The stock
// Almanac chain (GetMonthPrecipitation -> weather.com astro -> GetOutlook
// -> GetTideInfo2) is dead on static hosting, so Progress.Almanac sat at
// NoData forever and the menu, Navigate, and the play cycle all skipped
// the whole Almanac group even though the tide times were populated.
// These functions populate AlmanacInfo locally — NOAA solar math for
// sunrise/sunset, a synodic-month moon-phase calculator, staged monthly
// precipitation and staged 30-day outlook — then call the stock
// PopulateAlmanacInfo, which sets Progress.Almanac = Loaded at the end
// of its image chain and unlocks every gate at once (menu "Press Here",
// canvasProgress_click, Navigate cases, AssignPlayMsOffsets slots).
var _P23SolarTimes = function (date)
{
    // NOAA solar calculator (Meeus, low precision) for the farm
    // (33.92N, 78.57W). Returns { sunrise: "HH:MM", sunset: "HH:MM" }
    // in farm-local time (America/New_York).
    var lat = 33.92, lon = -78.57;
    var rad = Math.PI / 180;
    var noon = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    var julianDay = noon.getTime() / 86400000 + 2440587.5;
    var julianCentury = (julianDay - 2451545) / 36525;
    var geomMeanLongSun = (280.46646 + julianCentury * (36000.76983 + julianCentury * 0.0003032)) % 360;
    var geomMeanAnomSun = 357.52911 + julianCentury * (35999.05029 - 0.0001537 * julianCentury);
    var eccentEarthOrbit = 0.016708634 - julianCentury * (0.000042037 + 0.0000001267 * julianCentury);
    var sunEqOfCtr = Math.sin(rad * geomMeanAnomSun) * (1.914602 - julianCentury * (0.004817 + 0.000014 * julianCentury)) + Math.sin(rad * 2 * geomMeanAnomSun) * (0.019993 - 0.000101 * julianCentury) + Math.sin(rad * 3 * geomMeanAnomSun) * 0.000289;
    var sunTrueLong = geomMeanLongSun + sunEqOfCtr;
    var sunAppLong = sunTrueLong - 0.00569 - 0.00478 * Math.sin(rad * (125.04 - 1934.136 * julianCentury));
    var meanObliqEcliptic = 23 + (26 + ((21.448 - julianCentury * (46.815 + julianCentury * (0.00059 - julianCentury * 0.001813)))) / 60) / 60;
    var obliqCorr = meanObliqEcliptic + 0.00256 * Math.cos(rad * (125.04 - 1934.136 * julianCentury));
    var sunDeclin = Math.asin(Math.sin(rad * obliqCorr) * Math.sin(rad * sunAppLong)) / rad;
    var varY = Math.tan(rad * (obliqCorr / 2)) * Math.tan(rad * (obliqCorr / 2));
    var eqOfTime = 4 * (varY * Math.sin(2 * rad * geomMeanLongSun) - 2 * eccentEarthOrbit * Math.sin(rad * geomMeanAnomSun) + 4 * eccentEarthOrbit * varY * Math.sin(rad * geomMeanAnomSun) * Math.cos(2 * rad * geomMeanLongSun) - 0.5 * varY * varY * Math.sin(4 * rad * geomMeanLongSun) - 1.25 * eccentEarthOrbit * eccentEarthOrbit * Math.sin(2 * rad * geomMeanAnomSun)) / rad;
    var haSunrise = Math.acos(Math.cos(rad * 90.833) / (Math.cos(rad * lat) * Math.cos(rad * sunDeclin)) - Math.tan(rad * lat) * Math.tan(rad * sunDeclin)) / rad;
    var solarNoon = (720 - 4 * lon - eqOfTime) / 1440;
    var sunriseUTC = solarNoon - haSunrise * 4 / 1440;
    var sunsetUTC = solarNoon + haSunrise * 4 / 1440;
    var fmt = function (frac)
    {
        var ms = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) + frac * 86400000;
        return new Intl.DateTimeFormat("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/New_York" }).format(new Date(ms));
    };
    return { sunrise: fmt(sunriseUTC), sunset: fmt(sunsetUTC) };
};

var _P23MoonPhases = function ()
{
    // Next 4 moon phase events from the synodic month (29.530588853 d)
    // counted from the 2000-01-06T18:14:00Z new moon. Returned in the
    // stock MoonPhasesParser.Phases shape ({ date: "M/D/YYYY",
    // time: "12:00:00", phase: "New"|"First"|"Full"|"Last" }) so the
    // stock AlmanacInfo constructor consumes it unchanged. Accurate to
    // ~+/-0.5 day — the screen shows a date + phase name, not a time.
    var synodic = 29.530588853;
    var epoch = Date.UTC(2000, 0, 6, 18, 14, 0);
    var now = Date.now();
    var age = ((now - epoch) / 86400000) % synodic;
    var bounds = [{ at: 0, phase: "New" }, { at: synodic * 0.25, phase: "First" }, { at: synodic * 0.5, phase: "Full" }, { at: synodic * 0.75, phase: "Last" }];
    var out = [];
    var cycleStart = now - age * 86400000;
    for (var i = 0; i < 8 && out.length < 4; i++)
    {
        var b = bounds[i % 4];
        var t = cycleStart + (Math.floor(i / 4) * synodic + b.at) * 86400000;
        if (t < now - 3600000) continue; // only future events (1h grace)
        var d = new Date(t);
        out.push({ date: (d.getMonth() + 1) + "/" + d.getDate() + "/" + d.getFullYear(), time: "12:00:00", phase: b.phase });
    }
    return out;
};

var _P23FarmIsDay = function ()
{
    var h = parseInt(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/New_York" }).format(new Date()), 10);
    return (h >= 6 && h < 18);
};

var _P23PopulateLocalAlmanac = function (WeatherParameters)
{
    if (!WeatherParameters) return;
    try
    {
        var _p23moon = { Phases: _P23MoonPhases() };
        var _p23today = _P23SolarTimes(new Date());
        var _p23tomorrow = _P23SolarTimes(new Date().addDays(1));
        // Feed the STOCK AlmanacInfo constructor with locally computed
        // parsers in exactly its expected shape — the object it builds
        // is what PopulateAlmanacInfo and PopulateTideInfo read.
        WeatherParameters.AlmanacInfo = new AlmanacInfo(_p23moon,
            { SunRiseLocal: _p23today.sunrise, SunSetLocal: _p23today.sunset },
            { SunRiseLocal: _p23tomorrow.sunrise, SunSetLocal: _p23tomorrow.sunset });
        PopulateAlmanacInfo(WeatherParameters);
    }
    catch (ex)
    {
        console.error("P23 local almanac failed: " + ex);
        WeatherParameters.AlmanacInfo = null;
    }
    _P23LoadStagedMonthlyPrecip(WeatherParameters);
    _P23LoadStagedOutlook(WeatherParameters);
    _P26LoadStagedDailyHistory(WeatherParameters);
};

var _P23LoadStagedMonthlyPrecip = function (WeatherParameters)
{
    // monthly-precip.json is staged by the 15-min Channel cron:
    // { "month": "November", "precipIn": 0.02 } — the FARM's own
    // month-to-date total, summed from his station's daily history.
    // Absent, stale, or unverifiable -> leave WeatherMonthlyTotals
    // undefined and keep the P22 F1 blank behavior (never invent it).
    $.ajaxCORS({
        type: "GET",
        url: "monthly-precip.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!json || typeof json.precipIn !== "number" || isNaN(json.precipIn)) return;
            var _p23month = new Date().getMonthName();
            if (json.month && json.month !== _p23month) return;
            WeatherParameters.WeatherMonthlyTotals = { MonthName: _p23month, PrecipitationTotal: json.precipIn.toFixed(2), PrecipitationTotalC: ConvertInchesToCentimeters(json.precipIn.toFixed(2)) };
            WeatherParameters._P23MonthlyPrecipStaged = true;
        },
        error: function () { /* keep the F1 blank behavior */ }
    });
};

var _P23LoadStagedOutlook = function (WeatherParameters)
{
    // outlook.json is staged by the 15-min Channel cron from the CPC
    // 30-day GIFs (farm pixel 560,468; see the P23 report for the
    // recipe): { "Temperature": "A"|"B"|"N", "Precipitation": "A"|"B"|"N",
    // "From": "Nov", "To": "Dec" }. Absent/stale -> Outlook stays null
    // and the screen is skipped, exactly as today.
    $.ajaxCORS({
        type: "GET",
        url: "outlook.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!json || !json.Temperature || !json.Precipitation || !json.From || !json.To) return;
            WeatherParameters.Outlook = { Temperature: json.Temperature, Precipitation: json.Precipitation, From: json.From, To: json.To };
            PopulateOutlook(WeatherParameters);
        },
        error: function () { /* Outlook screen stays skipped, as today */ }
    });
};

// TROY-FARM P26 (2026-11-15): Daily History screen — Troy asked for one
// more screen on his Battaglia: "KNCCAROL120 CALABASH-FARM AT BRUNSWICK
// WEATHER HISTORY FOR THE DAY". It reads daily-history.json, staged by
// the 15-min Channel cron from the WU history API for KNCCAROL120 (see
// stage_daily_history.py in the Battaglia goal): the day's high/low (+hour),
// humidity high/low, dew high/low, peak wind/gust, pressure max/min, rain
// today, sunrise/sunset — all from HIS station, whole numbers except
// pressure/rain (2 decimals). The file's date must be TODAY (farm-local);
// a file for any other day is ignored, so a stale file can never show
// another day's history — the screen then stays Failed and is skipped in
// the cycle, exactly like Outlook when outlook.json is absent.
var _P26LoadStagedDailyHistory = function (WeatherParameters)
{
    $.ajaxCORS({
        type: "GET",
        url: "daily-history.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!_P26ValidateDailyHistory(json))
            {
                console.warn("P26: daily-history.json invalid or older than yesterday; Daily History screen skipped.");
                WeatherParameters.Progress.DailyHistory = LoadStatuses.Failed;
                return;
            }
            WeatherParameters.DailyHistory = json;
            PopulateDailyHistory(WeatherParameters);
        },
        error: function ()
        {
            WeatherParameters.Progress.DailyHistory = LoadStatuses.Failed;
        }
    });
};

var _P26ValidateDailyHistory = function (json)
{
    if (!json || json.station !== "KNCCAROL120") return false;
    // P27 CADENCE (Troy's own words, 2026-11-15 ~02:02 EST): "Update it
    // each night at 11:55 pm and leave that history up until the next
    // night at 11:55 pm every night so you will always know the weather
    // history for the prior day before each day." The screen shows the
    // PRIOR COMPLETED day, not today's running totals. So the staged
    // file is dated yesterday almost all the time (today only in the
    // ~5 minutes between the 11:55 PM staging and midnight). Accept
    // today or yesterday, farm-local (the browser runs in
    // America/New_York); anything older is a missed nightly update and
    // still fails soft. The screen always prints the file's own date
    // (dateShort), so it can never be misread as another day.
    var _today = new Date();
    var _yesterday = new Date(_today.getFullYear(), _today.getMonth(), _today.getDate() - 1);
    var _fmt = function (d)
    {
        return d.getFullYear() + "-" +
            ("0" + (d.getMonth() + 1)).slice(-2) + "-" +
            ("0" + d.getDate()).slice(-2);
    };
    if (json.date !== _fmt(_today) && json.date !== _fmt(_yesterday)) return false;
    // P27: avgTempF + dateShort are required (the Daily Summary screen
    // shows them); peakGustDir is a string, or null when the peak gust
    // is 0 and no direction applies.
    var _nums = ["highF", "lowF", "avgTempF", "humidityHigh", "humidityLow",
        "dewHigh", "dewLow", "peakWindMph", "peakGustMph", "pressureMax",
        "pressureMin", "rainIn"];
    for (var i = 0; i < _nums.length; i++)
    {
        if (typeof json[_nums[i]] !== "number" || isNaN(json[_nums[i]])) return false;
    }
    var _strs = ["dateLabel", "dateShort", "asOfLabel", "highTime", "lowTime", "sunrise", "sunset"];
    for (var j = 0; j < _strs.length; j++)
    {
        if (typeof json[_strs[j]] !== "string" || json[_strs[j]] === "") return false;
    }
    if (json.peakGustDir !== null && typeof json.peakGustDir !== "string") return false;
    if (json.peakGustMph > 0 && !json.peakGustDir) return false;
    return true;
};

var PopulateDailyHistory = function (WeatherParameters)
{
    if (WeatherParameters == null || !WeatherParameters.DailyHistory)
    {
        return;
    }

    var DailyHistory = WeatherParameters.DailyHistory;

    // Draw canvas
    var canvas = canvasDailyHistory[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    // TROY-FARM P23 pattern: proceed once on load, error, or an 8s
    // timeout — a hung/missing background must not wedge the screen.
    var _p26Drawn = false;
    var _p26Draw = function ()
    {
        if (_p26Drawn) return;
        _p26Drawn = true;
        context.drawImage(BackGroundImage, 0, 0);

        // TROY-FARM P27 (2026-11-15): restyled to look like Troy's Daily
        // Summary picture (Sat Oct 3, 2026) — he said "Something similar
        // to that I guess" / "My daily weather history". The reference is
        // 1280x720; this canvas is 640x480, so sizes are halved and the
        // field rows run at 19pt (Star4000 24pt is ~15.2px/char — a
        // two-column 24pt layout collided in P26; 19pt was measured live
        // to fit every row, see the P27 harness). The app still draws its
        // own chrome on top afterwards (logo box, NOAA emblem, ticking
        // clock top-right, ticker strip at the bottom) via
        // UpdateWeatherCanvas, so this draw only fills the middle.
        // Header band: orange gradient like the picture (top #C27328 to
        // bottom #A05A1C), full width, no triangle. Dark-purple backdrop
        // behind the panel (#201247, as in the picture).
        var _hdrGrad = context.createLinearGradient(0, 30, 0, 90);
        _hdrGrad.addColorStop(0, "#C27328");
        _hdrGrad.addColorStop(1, "#A05A1C");
        context.fillStyle = _hdrGrad;
        context.fillRect(0, 30, 640, 60);
        DrawBox(context, "#201247", 0, 90, 640, 315);

        DrawTitleText(context, "Daily", "Summary");

        // Crescent moon icon from the picture: blue disc, white rim,
        // white crescent on the left. Sits between the title ("Summary"
        // ends ~x276) and the NOAA emblem (x356) — no overlap either side.
        context.beginPath();
        context.arc(312, 60, 23, 0, Math.PI * 2);
        context.fillStyle = "#0a2a6b";
        context.fill();
        context.lineWidth = 2;
        context.strokeStyle = "#ffffff";
        context.stroke();
        context.beginPath();
        context.arc(303, 60, 16, 0, Math.PI * 2);
        context.fillStyle = "#ffffff";
        context.fill();
        context.beginPath();
        context.arc(314, 60, 15, 0, Math.PI * 2);
        context.fillStyle = "#0a2a6b";
        context.fill();

        // Blue panel, rounded corners, like the picture (#2438a8 fill).
        var _p27RoundRect = function (x, y, w, h, r)
        {
            context.beginPath();
            context.moveTo(x + r, y);
            context.lineTo(x + w - r, y);
            context.arcTo(x + w, y, x + w, y + r, r);
            context.lineTo(x + w, y + h - r);
            context.arcTo(x + w, y + h, x + w - r, y + h, r);
            context.lineTo(x + r, y + h);
            context.arcTo(x, y + h, x, y + h - r, r);
            context.lineTo(x, y + r);
            context.arcTo(x, y, x + r, y, r);
            context.closePath();
        };
        _p27RoundRect(28, 100, 584, 300, 10);
        context.fillStyle = "#2438a8";
        context.fill();

        // Date (picture format, this day's own date) + farm name in teal.
        // The ticking clock top-right already shows the day/date, so the
        // full date line sits here under the header, as in the picture's
        // panel top.
        DrawText(context, "Star4000", "19pt", "#FFFF00", 320, 132, DailyHistory.dateShort, 2, "center");
        DrawText(context, "Star4000", "24pt", "#68bde4", 320, 162, "CALABASH-FARM AT BRUNSWICK", 2, "center");

        // Two-column fields, exactly the picture's fields and order.
        // Temps and dewpoint carry the degree symbol, as in the picture
        // ("84°") — Star4000 DOES have the glyph: measured live
        // 2026-11-15, "84°" is 45.6px vs "84" 30.4px at 24pt (the P26
        // claim that it has none was wrong). Whole numbers except
        // pressure/rain (2 decimals), per Troy's rules. 0 wind reads Calm;
        // 0 gust reads None (his standing rules); a gust over 0 shows its
        // direction from the same WU history row that held the peak gust.
        // Values use the picture's lowercase "mph".
        var _wind = (DailyHistory.peakWindMph === 0) ? "Calm" : DailyHistory.peakWindMph + " mph";
        var _gust = (DailyHistory.peakGustMph === 0) ? "None" :
            DailyHistory.peakGustDir + " " + DailyHistory.peakGustMph + " mph";
        var _rowsL = [
            // [label, value, y] — left column, values right-aligned at x=300
            ["HIGH TEMP", DailyHistory.highF + "°", 196],
            ["AVG TEMP", DailyHistory.avgTempF + "°", 226],
            ["HUMIDITY", DailyHistory.humidityLow + "-" + DailyHistory.humidityHigh + "%", 256],
            ["PEAK GUST", _gust, 286],
            ["RAIN TODAY", DailyHistory.rainIn.toFixed(2) + " in", 316]
        ];
        var _rowsR = [
            // [label, value, y] — right column, values right-aligned at x=588
            ["LOW TEMP", DailyHistory.lowF + "°", 196],
            ["HIGH DEWPOINT", DailyHistory.dewHigh + "°", 226],
            ["PEAK WIND", _wind, 256],
            ["PRESSURE", DailyHistory.pressureMin.toFixed(2) + "-" + DailyHistory.pressureMax.toFixed(2), 286]
        ];
        for (var i = 0; i < _rowsL.length; i++)
        {
            var _rl = _rowsL[i];
            DrawText(context, "Star4000", "19pt", "#FFFFFF", 52, _rl[2], _rl[0], 2);
            DrawText(context, "Star4000", "19pt", "#FFFFFF", 300, _rl[2], _rl[1], 2, "end");
        }
        for (var j = 0; j < _rowsR.length; j++)
        {
            var _rr = _rowsR[j];
            DrawText(context, "Star4000", "19pt", "#FFFFFF", 328, _rr[2], _rr[0], 2);
            DrawText(context, "Star4000", "19pt", "#FFFFFF", 588, _rr[2], _rr[1], 2, "end");
        }

        // Footer line from the picture.
        DrawText(context, "Star4000", "12pt", "#FFFFFF", 320, 344, "Official daily summary from your station's Weather Underground history.", 2, "center");

        // Bottom bar from the picture (#2c4b9e), square top, rounded
        // bottom corners matching the panel.
        context.beginPath();
        context.moveTo(28, 356);
        context.lineTo(612, 356);
        context.lineTo(612, 390);
        context.arcTo(612, 400, 602, 400, 10);
        context.lineTo(38, 400);
        context.arcTo(28, 400, 28, 390, 10);
        context.closePath();
        context.fillStyle = "#2c4b9e";
        context.fill();
        DrawText(context, "Star4000", "14pt", "#FFFFFF", 320, 375, "Daily summary for TROY'S WEATHER AT", 2, "center");
        DrawText(context, "Star4000", "14pt", "#FFFFFF", 320, 393, "CALABASH-FARM AT BRUNSWICK", 2, "center");

        // Panel outline last so it stays crisp over the bottom bar.
        _p27RoundRect(28, 100, 584, 300, 10);
        context.lineWidth = 3;
        context.strokeStyle = "#5a6fe0";
        context.stroke();

        WeatherParameters.Progress.DailyHistory = LoadStatuses.Loaded;

        UpdateWeatherCanvas(WeatherParameters, canvasDailyHistory);
        // Late-load adjust: the slot only exists once this data lands.
        AssignPlayMsOffsets(true);
    };
    BackGroundImage.onload = _p26Draw;
    BackGroundImage.onerror = _p26Draw;
    window.setTimeout(_p26Draw, 8000);
    BackGroundImage.src = "images/BackGround3_1.png";
};

// TROY-FARM P28 (2026-11-15): Hourly Forecast screen — Troy's own words,
// "take off the travel cities forecast and have my hourly forecast in its
// place." Reads hourly-forecast.json, staged fresh every 15 min by the
// Channel cron from the NWS hourly forecast for the farm gridpoint
// ILM 68,59 (see stage_hourly_forecast.py in the Battaglia goal): 24
// hourly rows — hour, temp, sky word, wind, precip chance — farm point
// only, never town/airport data. Same slot as Travel Cities Forecast
// (CanvasTypes 3). The list scrolls continuously (see _P28DrawHourly).
var _P28LoadStagedHourlyForecast = function (WeatherParameters)
{
    $.ajaxCORS({
        type: "GET",
        url: "hourly-forecast.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            // TROY 2026-12-19: Hourly + Daypart stay on all the time and
            // update as the day goes on. The 10-min auto-refresh re-runs
            // this loader; trim hours that have already passed since the
            // file was generated so the screens always start at the
            // current hour, and never drop the screens just because
            // GitHub was late staging a fresh file.
            if (json && json.hours && json.generatedAt)
            {
                var _ageH = Math.floor((new Date() - new Date(json.generatedAt)) / 3600000);
                if (_ageH > 0) json.hours = json.hours.slice(Math.min(_ageH, json.hours.length));
            }
            if (!_P28ValidateHourlyForecast(json))
            {
                console.warn("P28: hourly-forecast.json invalid; keeping previous Hourly/Daypart if any.");
                if (!WeatherParameters.HourlyForecast)
                {
                    WeatherParameters.Progress.HourlyForecast = LoadStatuses.Failed;
                }
                return;
            }
            WeatherParameters.HourlyForecast = json;
            PopulateHourlyForecast(WeatherParameters);
            PopulateDaypartForecast(WeatherParameters);
        },
        error: function ()
        {
            // Keep the last good Hourly/Daypart on screen through a
            // failed refresh instead of dropping both pages.
            if (!WeatherParameters.HourlyForecast)
            {
                WeatherParameters.Progress.HourlyForecast = LoadStatuses.Failed;
            }
        }
    });
};

var _P28ValidateHourlyForecast = function (json)
{
    if (!json || json.station !== "KNCCAROL120") return false;
    // Channel/International hourly shows 24 rows in 6 pages of 4.
    // TROY 2026-12-19: elapsed hours are trimmed by the loader, so
    // accept any remaining upcoming hours (at least one full page).
    if (!json.hours || json.hours.length < 4) return false;
    var _gen = new Date(json.generatedAt);
    if (isNaN(_gen.getTime())) return false;
    if ((new Date() - _gen) > 20 * 60 * 60 * 1000) return false;
    for (var i = 0; i < json.hours.length; i++)
    {
        var h = json.hours[i];
        if (typeof h.hourLabel !== "string" || h.hourLabel === "") return false;
        if (typeof h.weekday !== "string" || h.weekday === "") return false;
        if (typeof h.tempF !== "number" || isNaN(h.tempF)) return false;
        // feelsLikeF (NWS wind chill / heat index / air temp) is what
        // the LIKE column shows — only when it differs from tempF.
        if (typeof h.feelsLikeF !== "number" || isNaN(h.feelsLikeF)) return false;
        if (typeof h.shortForecast !== "string" || h.shortForecast === "") return false;
        if (typeof h.windSpeedMph !== "number" || isNaN(h.windSpeedMph)) return false;
        if (h.pop !== null && typeof h.pop !== "number") return false;
        if (typeof h.isDaytime !== "boolean") return false;
        if (h.iconUrl !== null && typeof h.iconUrl !== "string") return false;
        // Wind direction: a string when the wind blows, null only for Calm.
        if (h.windSpeedMph === 0)
        {
            if (h.windDir !== null && typeof h.windDir !== "string") return false;
        }
        else if (typeof h.windDir !== "string" || h.windDir === "") return false;
    }
    return true;
};

// TROY-FARM SPC outlook screen (2026-11-23): Troy's words — "Can I
// also add Storm prediction center outlook — Like thats on the myrtle
// beach stream". A Storm Prediction Center categorical outlook screen
// for the farm point, staged by stage_spc_outlook.py (hidden_files)
// from the live SPC Day 1/2/3 categorical GeoJSON
// (spc.noaa.gov/products/outlook/day{N}otlk_cat.lyr.geojson) with a
// point-in-polygon test at 33.92N 78.57W. The staged file carries one
// entry per day: risk code + plain-words label + valid window + the
// polygon's own SPC fill color.
// Freshness: outlooks are issued on a slower cadence than hourly, so
// the app ignores a file whose generatedAt is older than 12 hours
// (hourly uses 2h). A missing, invalid, or stale file NEVER shows old
// risk as current — the screen draws OUTLOOK UNAVAILABLE instead
// (Progress.SpcOutlook is still Loaded, so the 8s slot plays).
var _P28LoadStagedSpcOutlook = function (WeatherParameters)
{
    $.ajaxCORS({
        type: "GET",
        url: "spc-outlook.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!_P28ValidateSpcOutlook(json))
            {
                console.warn("P28 SPC: spc-outlook.json invalid or stale; showing OUTLOOK UNAVAILABLE.");
                WeatherParameters.SpcOutlook = null;
                PopulateSpcOutlookUnavailable(WeatherParameters);
                return;
            }
            WeatherParameters.SpcOutlook = json;
            PopulateSpcOutlook(WeatherParameters);
        },
        error: function ()
        {
            console.warn("P28 SPC: spc-outlook.json missing; showing OUTLOOK UNAVAILABLE.");
            WeatherParameters.SpcOutlook = null;
            PopulateSpcOutlookUnavailable(WeatherParameters);
        }
    });
};

var _P28SpcRiskCodes = ["NONE", "TSTM", "MRGL", "SLGT", "ENH", "MDT", "HIGH"];

var _P28ValidateSpcOutlook = function (json)
{
    if (!json || json.station !== "KNCCAROL120") return false;
    if (!json.days || json.days.length !== 3) return false;
    // SPC outlooks are issued on a slower cadence than hourly, so the
    // freshness window is 12 hours (hourly uses 2h). Older than that,
    // the outlook is stale and must never show as current.
    var _gen = new Date(json.generatedAt);
    if (isNaN(_gen.getTime())) return false;
    if ((new Date() - _gen) > 12 * 60 * 60 * 1000) return false;
    for (var i = 0; i < json.days.length; i++)
    {
        var d = json.days[i];
        if (d.day !== i + 1) return false;
        if (_P28SpcRiskCodes.indexOf(d.riskCode) < 0) return false;
        if (typeof d.riskLabel !== "string" || d.riskLabel === "") return false;
        if (typeof d.dateLabel !== "string" || d.dateLabel === "") return false;
        if (typeof d.validLabel !== "string" || d.validLabel === "") return false;
        if (typeof d.color !== "string" || d.color === "") return false;
    }
    return true;
};

// Shared draw for the SPC screen: same background, title, and side
// gradients as the Almanac Outlook screen. One row per day — DAY n in
// yellow, the risk in its SPC color at 24pt, the valid window below in
// 18pt. The unavailable variant keeps the title and says so plainly
// instead of showing any risk.
var _P28DrawSpcOutlook = function (WeatherParameters, unavailable)
{
    var canvas = canvasSpcOutlook[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    // TROY-FARM P23 pattern: proceed once on load, error, or an 8s
    // timeout — a hung/missing background must not wedge the screen.
    var _drawn = false;
    var _draw = function ()
    {
        if (_drawn) return;
        _drawn = true;

        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        DrawTitleText(context, "Storm Prediction", "Center");

        DrawText(context, "Star4000", "24pt", "#FFFFFF", 320, 145, "Severe Weather Outlook", 2, "center");

        if (unavailable)
        {
            DrawText(context, "Star4000", "24pt", "#FFFF00", 320, 255, "OUTLOOK UNAVAILABLE", 2, "center");
            DrawText(context, "Star4000", "20pt", "#FFFFFF", 320, 305, "SPC DATA NOT AVAILABLE", 2, "center");
            DrawText(context, "Star4000", "20pt", "#FFFFFF", 320, 340, "CHECK BACK SOON", 2, "center");
        }
        else
        {
            var _days = WeatherParameters.SpcOutlook.days;
            var _y = 195;
            for (var i = 0; i < _days.length; i++)
            {
                var _d = _days[i];
                DrawText(context, "Star4000", "24pt", "#FFFF00", 70, _y, "DAY " + _d.day, 2);
                DrawText(context, "Star4000", "24pt", _d.color, 170, _y, _d.riskLabel.toUpperCase(), 2);
                DrawText(context, "Star4000", "18pt", "#FFFFFF", 70, _y + 32, _d.dateLabel.toUpperCase() + "  -  VALID " + _d.validLabel.toUpperCase(), 2);
                _y += 62;
            }
        }

        WeatherParameters.Progress.SpcOutlook = LoadStatuses.Loaded;

        // Late-load adjust: the slot only exists once this data lands.
        AssignPlayMsOffsets(true);

        UpdateWeatherCanvas(WeatherParameters, canvasSpcOutlook);
    };
    BackGroundImage.onload = _draw;
    BackGroundImage.onerror = _draw;
    window.setTimeout(_draw, 8000);
    BackGroundImage.src = "images/BackGround1_1.png";
};

var PopulateSpcOutlook = function (WeatherParameters)
{
    if (WeatherParameters == null || !WeatherParameters.SpcOutlook)
    {
        return;
    }
    _P28DrawSpcOutlook(WeatherParameters, false);
};

var PopulateSpcOutlookUnavailable = function (WeatherParameters)
{
    if (WeatherParameters == null)
    {
        return;
    }
    _P28DrawSpcOutlook(WeatherParameters, true);
};

// TROY-FARM Sunset Beach cam screen (2026-12-12, Troy: "add the cam
// to a separate page ... cycling through each page" so "my whole
// emulator is full size"). Canvas draws the frame/labels; the live
// YouTube embed is an HTML overlay (#divSunsetCam in twc3.html) shown
// only while this page is up. Sky cross-reference only.
var _P28DrawSunsetCam = function ()
{
    if (!canvasSunsetCam || !canvasSunsetCam[0]) return;
    var canvas = canvasSunsetCam[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var BackGroundImage = new Image();
    var _drawn = false;
    var _draw = function ()
    {
        if (_drawn) return;
        _drawn = true;
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);
        DrawTitleText(context, "Sunset Beach", "Sky Cam");
        DrawText(context, "Star4000", "20pt", "#FFFF00", 320, 108, "SUNSET BEACH SKY CAM", 2, "center");
        DrawBox(context, "#000000", 40, 126, 560, 244);
        DrawText(context, "Star4000", "18pt", "#FFFFFF", 320, 398, "SKY CHECK ONLY", 2, "center");
    };
    BackGroundImage.onload = _draw;
    BackGroundImage.onerror = _draw;
    window.setTimeout(_draw, 8000);
    BackGroundImage.src = "images/BackGround1_1.png";
};

// TROY-FARM (2026-11-23): Sunset Beach replaces Wilmington on Latest
// Observations (Troy's correction ~9:43 PM — Wilmington -> Sunset Beach;
// Southport stays, it is in Brunswick County). Sunset Beach
// NC (33.88N 78.51W) has NO METAR station, so its row reads the staged
// sunset-beach.json (Open-Meteo current weather for that point, refreshed
// every 15 min by stage_sunset_beach.py) — never a relabel of KCRE's or
// the farm's readings. Mirrors _P28LoadStagedHourlyForecast: a file whose
// generatedAt is older than 2 hours is ignored, and a missing/stale file
// simply omits the Sunset Beach row (the other 5 towns + farm row still
// show) — never a stale or invented Sunset Beach row.
var _P28LoadStagedSunsetBeach = function (WeatherParameters)
{
    $.ajaxCORS({
        type: "GET",
        url: "sunset-beach.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!_P28ValidateSunsetBeach(json))
            {
                console.warn("P28: sunset-beach.json invalid or stale; Sunset Beach row omitted.");
                return;
            }
            WeatherParameters.SunsetBeach = json;
            // Latest Observations may already have populated without the
            // row (the METAR/DWML fetch can finish first) — redraw with
            // it now. Populate never re-fires this loader, so no loop.
            var _rc = WeatherParameters.WeatherCurrentRegionalConditions;
            if (_rc && _rc.SortedArray && _rc.SortedArray.length > 0)
            {
                var _hasSunset = false;
                $(_rc.SortedArray).each(function () { if (this.StationId === "SUNSET-BEACH") _hasSunset = true; });
                if (!_hasSunset) PopulateRegionalObservations(WeatherParameters);
            }
        },
        error: function ()
        {
            console.warn("P28: sunset-beach.json failed to load; Sunset Beach row omitted.");
        }
    });
};

var _P28ValidateSunsetBeach = function (json)
{
    if (!json || json.station !== "SUNSET-BEACH") return false;
    if (typeof json.tempF !== "number" || isNaN(json.tempF)) return false;
    if (typeof json.feelsLikeF !== "number" || isNaN(json.feelsLikeF)) return false;
    if (typeof json.conditions !== "string" || json.conditions === "") return false;
    if (typeof json.windSpeedMph !== "number" || isNaN(json.windSpeedMph)) return false;
    // Wind direction: a string when the wind blows, null only for Calm.
    if (json.windSpeedMph === 0)
    {
        if (json.windDir !== null && typeof json.windDir !== "string") return false;
    }
    else if (typeof json.windDir !== "string" || json.windDir === "") return false;
    // The app ignores a file whose generatedAt is older than 2 hours
    // (the cron re-stages it every 15 min, so a stale file means the
    // staging broke — omit the row, never show old conditions).
    var _gen = new Date(json.generatedAt);
    if (isNaN(_gen.getTime())) return false;
    if ((new Date() - _gen) > 2 * 60 * 60 * 1000) return false; // Dec 26 2026: watcher restages >45min; older than 2h omit row, never stale (was 12h, showed Dec 25 41F)
    return true;
};

var _P28SunsetBeachShort = function (word)
{
    // Same ShortConditions transform the WeatherCurrentConditions
    // constructor applies to the METAR town rows (Light -> L,
    // Heavy -> H, Partly -> P, Mostly -> M, ...), so the Sunset Beach
    // row reads like the other towns on the table and the canvas
    // (which truncates ShortConditions to 9 chars). The farm-only
    // abbreviations (P Cloudy / L RAIN / V Cloudy in _P23BuildFarmRow)
    // do NOT apply here.
    var s = (word || "");
    s = s.replaceAll("Light", "L");
    s = s.replaceAll("Heavy", "H");
    s = s.replaceAll("Partly", "P");
    s = s.replaceAll("Mostly", "M");
    s = s.replaceAll("Few", "F");
    s = s.replaceAll("Thunderstorm", "T'storm");
    s = s.replaceAll(" in ", "");
    s = s.replaceAll("Vicinity", "");
    s = s.replaceAll(" and ", " ");
    s = s.replaceAll("Freezing Rain", "Frz Rn");
    s = s.replaceAll("Freezing", "Frz");
    s = s.replaceAll("Unknown Precip", "");
    s = s.replaceAll("L Snow Fog", "L Snw/Fog");
    s = s.replaceAll(" with ", "/");
    return s;
};

var _P28BuildSunsetBeachRow = function (WeatherParameters)
{
    // TROY-FARM (2026-11-23): the Sunset Beach Latest Observations row,
    // built from the staged sunset-beach.json — NOT from a METAR.
    // Plain object like _P23BuildFarmRow: the draw loop reads only
    // StationName, Temperature, TemperatureC, ShortConditions,
    // WindDirection, WindSpeed and WindSpeedC. Returns null when the
    // file is missing or stale, so the caller omits the row rather than
    // showing a stale or invented one.
    if (!WeatherParameters || !_P28ValidateSunsetBeach(WeatherParameters.SunsetBeach)) return null;
    var s = WeatherParameters.SunsetBeach;
    var wmph = s.windSpeedMph;
    return {
        StationId: "SUNSET-BEACH",
        StationName: "Sunset Beach",
        Temperature: Math.round(s.tempF),
        TemperatureC: Math.round((s.tempF - 32) * 5 / 9),
        ShortConditions: _P28SunsetBeachShort(s.conditions),
        Conditions: s.conditions,
        WindDirection: (wmph > 0 && s.windDir) ? s.windDir : "",
        WindSpeed: (wmph > 0) ? wmph : 0,
        WindSpeedC: Math.round(wmph * 1.60934)
    };
};

// TROY-FARM P28 rebuild (2026-11-17): the Hourly Forecast screen now
// matches the Channel/International hourly screen — Troy's words
// 2026-11-16: "I want my hourly forecast matching exactly 100% how it
// looks on my channel and international emulators". 24 staged NWS hourly
// rows, columns hour / sky icon / TEMP / LIKE / WIND, header labels
// TEMP / LIKE / WIND, title "Hourly Forecast" large bold yellow. No
// rain-chance column and no SKY text column (Channel shows neither; PoP
// lives only on the Hourly Graph). No NOAA emblem on
// this screen — the title is long and the clock sits immediately right,
// same as the upstream app.
// TROY-FARM hourly scroll (2026-11-17): Troy's words — "I want it to
// scroll and show the bigger weather Icons like on my page and the
// international emulator". The list now scrolls CONTINUOUSLY like
// Channel/International's HTML hourly list (hourly.mjs baseCountChange:
// offset 1px per 20ms tick = 50px/s after a 3s hold), instead of jumping
// between 6 pages of 4 rows. 24 rows x 72px + 10px top padding = 1738px
// of content in the 288px window below the header band (y116-404); max
// offset 1450px, reached ~27s into the 30s slot, then held (TROY
// 2026-11-22 speed-up: slot 36s -> 30s, scroll 0.05 -> 0.06 px/ms).
// LIKE is yellow, same as Channel's CSS (the upstream app's pale
// lavender-blue LIKE is not Troy's Channel look).
// Icons are 70x70 (was 48x48): Channel's icons render 45x42 CSS px at
// 390px; Battaglia's 48px icons rendered only 28px on Troy's phone
// (the wrapper's width=660 viewport scales 660->390, factor 0.591), so
// 70px canvas = 41px on screen, matching Channel's icon size. The
// canvas play clock ticks every 100ms; since 2026-12-22 a
// requestAnimationFrame loop interpolates between ticks, so the
// scroll glides ~1px/frame at the same 50px/s instead of stepping.
var _P28LastSubMs = 0;
var _P28HourlyBg = null;
var _P28IconCache = {};
var _P28ScrollMaxOffset = 1428;

var _P28ScrollOffsetForMs = function (subMs)
{
    var _off = (subMs - 3000) * 0.05;
    if (_off < 0) _off = 0;
    if (_off > _P28ScrollMaxOffset) _off = _P28ScrollMaxOffset;
    return _off;
};

// TROY-FARM (2026-11-22): Hourly Forecast icons match Channel/International.
// Channel's hourly.mjs renders each hour with getWeatherRegionalIconFromIconLink
// (4000-myrtle-intl/scripts/modules/icons.mjs) — the TWC-style images/r/*.gif
// set — the staged icon code is Open-Meteo WMO mapped by
// stage_hourly_forecast.py (Troy's 2026-11-23 "Match" decision — the
// same source Channel's hourly reads; NWS was the source before).
// Map the staged icon code + that hour's
// own day/night to the SAME images/r/*.gif file Channel uses for the same
// condition, served from images/r/ (the host
// this app already loads its hero/LO icons from; every gif below verified
// live there 2026-11-22). OVC/Cloudy is Cloudy.gif day AND night (Channel's
// 2026-11-22 Cloudy-icon fix). Unknown codes fall back to Channel's own
// default: Partly-Cloudy.gif by day, Mostly-Clear.gif at night.
var _P28HourlyIconUrl = function (iconCode, isDaytime)
{
    var _day = isDaytime ? true : false;
    var _code = (iconCode || "").toLowerCase();
    var _gif;
    switch (_code)
    {
        case "skc":
        case "cold":
        case "hot":
            _gif = _day ? "Sunny.gif" : "Clear-1992.gif";
            break;
        case "few":
            _gif = _day ? "Sunny.gif" : "Partly-Cloudy-Night.gif";
            break;
        case "sct":
            _gif = _day ? "Partly-Cloudy.gif" : "Partly-Clear-1994.gif";
            break;
        case "bkn":
            _gif = _day ? "Mostly-Cloudy-1994.gif" : "Partly-Clear-1994.gif";
            break;
        case "ovc":
            _gif = "Cloudy.gif";
            break;
        case "fog":
            _gif = "Fog.gif";
            break;
        case "light_drizzle":
            // TROY-FARM 2026-11-23 (Match): WMO 51 — Channel shows
            // Scattered-Showers-1994-2.gif by day, the Night file after dark.
            _gif = _day ? "Scattered-Showers-1994.gif" : "Scattered-Showers-Night-1994.gif";
            break;
        case "rain":
            _gif = "Rain-1992.gif"; // TROY 2026-12-19: Shower.gif does not exist in regional-maps set
            break;
        case "rain_showers":
        case "rain_showers_hi":
            _gif = "Rain-1992.gif";
            break;
        case "rain_sleet":
        case "snow_sleet":
        case "sleet":
            _gif = "Sleet.gif";
            break;
        case "light_snow":
            // TROY-FARM 2026-11-23 (Match): WMO 71 — Channel shows
            // Light-Snow.gif day AND night (not Heavy-Snow).
            _gif = "Light-Snow.gif";
            break;
        case "snow":
        case "blizzard":
            _gif = "Heavy-Snow-1994.gif";
            break;
        case "snow_showers":
            _gif = "Light-Snow.gif";
            break;
        case "snow_showers_lt":
            // TROY-FARM 2026-11-23 (Match): WMO 85 — same day file as
            // snow_showers, but Light-Snow.gif at night (Channel case
            // 85-night); 86 keeps Heavy-Snow.gif at night.
            _gif = "Light-Snow.gif";
            break;
        case "tsra":
        case "tsra_sct":
        case "tsra_hi":
            _gif = "Thunderstorm.gif";
            break;
        case "tsra_hail":
            // TROY-FARM 2026-11-23 (Match): WMO 96/99 — Channel shows
            // ThunderSnow.gif, not the plain thunderstorm file.
            _gif = "ThunderSnow.gif";
            break;
        case "fzra":
        case "mix":
            _gif = "Freezing-Rain-1992.gif";
            break;
        default:
            _gif = _day ? "Partly-Cloudy.gif" : "Partly-Clear-1994.gif";
            break;
    }
    // Exact original netbymatt icon files (regional-maps set).
    return "../4000-netbymatt-preview/images/icons/regional-maps/" + _gif;
};

// TROY-FARM 2026-11-23 (icons in motion): SuperGif only ever moves a
// multi-frame GIF — a 1-frame GIF (Cloudy, Clear/moon, Fog, the snow
// set, Windy) is painted once and libgif's putFrame() never touches it
// again (battery-saver early return), so the hero, the Extended
// Forecast days and the regional city icons sit still whenever the
// condition maps to one of those files — tonight the farm's own hero
// icon is Cloudy.gif, 1 frame. This draws the same motion language
// the ?v=127 hourly icons use (_P28DrawHourlyIconMotion) on top of the
// still icon, clipped to the icon box: rain falls under the icon, the
// sun shines across, snow falls, lightning flashes, fog drifts, stars
// twinkle, clouds drift, wind streaks past. The caller repaints the
// icon box first (the photo background + the GIF's own frame), so the
// motion never smears; on the regional screens the 100ms map copy does
// that repaint. Only 1-frame icons get the overlay — multi-frame GIFs
// already move via SuperGif. tMs is the play clock (_PlayMs); each icon
// is staggered by its box position so icons do not march in lockstep.
var _StillIconKindFromIconUrl = function (url)
{
    var _b = (url || "").toString().split("/").pop().toLowerCase();
    switch (_b)
    {
        case "sunny.gif":
            return "sun";
        case "clear.gif":
        case "clear-1992.gif":
        case "partly-clear.gif":
        case "partly-clear-1994-2.gif":
        case "mostly-clear.gif":
            return "stars";
        case "cloudy.gif":
        case "mostly-cloudy.gif":
        case "mostly-cloudy-1994-2.gif":
        case "partly-cloudy.gif":
            return "cloud";
        case "fog.gif":
            return "fog";
        case "rain.gif":
        case "rain-1992.gif":
        case "shower.gif":
        case "scattered-showers.gif":
        case "scattered-showers-1994-2.gif":
        case "scattered-showers-night.gif":
        case "scattered-showers-night-1994-2.gif":
            return "rain";
        case "thunderstorm.gif":
        case "scattered-tstorms.gif":
            return "storm";
        case "light-snow.gif":
        case "heavy-snow.gif":
        case "heavy-snow-1994-2.gif":
        case "am-snow-1994.gif":
        case "scattered-snow-showers.gif":
        case "blowing-snow.gif":
            return "snow";
        case "sleet.gif":
        case "snow-sleet.gif":
        case "freezing-rain-sleet.gif":
        case "wintry-mix.gif":
        case "rain-snow.gif":
        case "rain-snow-1992.gif":
        case "freezing-rain.gif":
        case "freezing-rain-1992.gif":
        case "freezing-rain-snow-1992.gif":
            return "mix";
        case "windy.gif":
            return "wind";
        default:
            return "cloud";
    }
};

var _DrawStillIconMotion = function (context, kind, x, y, w, h, tMs)
{
    var _t = tMs + (x + y) * 7;
    var _k = Math.max(0.5, Math.min(1.5, Math.min(w, h) / 60));
    var _clipH = (kind === "rain" || kind === "storm" || kind === "mix") ? h + 11 : h;
    context.save();
    context.beginPath();
    context.rect(x, y, w, _clipH);
    context.clip();
    var _j;
    var _rainDropsUnder = function (count)
    {
        context.strokeStyle = "rgba(140,200,255,0.95)";
        context.lineWidth = 2.5 * _k;
        context.lineCap = "round";
        for (_j = 0; _j < count; _j++)
        {
            var _dx = x + (w * (_j + 0.5) / count);
            var _dy = y + h - 2 + ((_t * 0.02 + _j * 7 / count) % 7);
            context.beginPath();
            context.moveTo(_dx, _dy);
            context.lineTo(_dx - 2 * _k, _dy + 6 * _k);
            context.stroke();
        }
    };
    var _snowFlakes = function (count)
    {
        context.fillStyle = "rgba(255,255,255,0.95)";
        for (_j = 0; _j < count; _j++)
        {
            var _fx = x + (w * (_j + 0.5) / count) + Math.sin(_t * 0.002 + _j * 1.7) * 3 * _k;
            var _fy = y + 6 + ((_t * 0.03 + _j * 13) % Math.max(12, h - 12));
            context.beginPath();
            context.arc(_fx, _fy, 2.2 * _k, 0, Math.PI * 2);
            context.fill();
        }
    };
    if (kind === "rain")
    {
        _rainDropsUnder(Math.max(3, Math.round(w / 9)));
    }
    else if (kind === "storm")
    {
        _rainDropsUnder(Math.max(3, Math.round(w / 9)));
        // Lightning bolt flashes ~every 2.6s, visible ~350ms.
        if ((_t % 2600) < 350)
        {
            var _bx = x + w * 0.63, _by = y + h * 0.23, _s = Math.min(w, h) / 60;
            context.fillStyle = "#FFEB3B";
            context.beginPath();
            context.moveTo(_bx + 8 * _s, _by);
            context.lineTo(_bx, _by + 18 * _s);
            context.lineTo(_bx + 7 * _s, _by + 18 * _s);
            context.lineTo(_bx - 1 * _s, _by + 36 * _s);
            context.lineTo(_bx + 11 * _s, _by + 16 * _s);
            context.lineTo(_bx + 4 * _s, _by + 16 * _s);
            context.closePath();
            context.fill();
        }
    }
    else if (kind === "snow")
    {
        _snowFlakes(Math.max(3, Math.round(w / 12)));
    }
    else if (kind === "mix")
    {
        _rainDropsUnder(3);
        _snowFlakes(2);
    }
    else if (kind === "fog")
    {
        context.strokeStyle = "rgba(255,255,255,0.55)";
        context.lineWidth = 3 * _k;
        context.lineCap = "round";
        for (_j = 0; _j < 3; _j++)
        {
            var _mx = Math.sin(_t * 0.001 + _j * 2.1) * 6 * _k;
            var _my = y + h * (0.3 + _j * 0.22);
            context.beginPath();
            context.moveTo(x + w * 0.15 + _mx, _my);
            context.lineTo(x + w * 0.85 + _mx, _my);
            context.stroke();
        }
    }
    else if (kind === "sun")
    {
        var _cx = x + w / 2, _cy = y + h / 2;
        context.strokeStyle = "rgba(255,233,74,0.85)";
        context.lineWidth = 2 * _k;
        context.lineCap = "round";
        for (_j = 0; _j < 6; _j++)
        {
            var _a = _t * 0.0005 + _j * (Math.PI / 3);
            context.beginPath();
            context.moveTo(_cx + Math.cos(_a) * 0.32 * Math.min(w, h), _cy + Math.sin(_a) * 0.32 * Math.min(w, h));
            context.lineTo(_cx + Math.cos(_a) * 0.47 * Math.min(w, h), _cy + Math.sin(_a) * 0.47 * Math.min(w, h));
            context.stroke();
        }
        // A bright band sweeps left-to-right across the sun every
        // ~2.6s (900ms sweep, then a pause) — the shine moves.
        var _sweep = _t % 2600;
        if (_sweep < 900)
        {
            var _sx = x - 24 + (_sweep / 900) * (w + 48);
            var _grad = context.createLinearGradient(_sx - 12, 0, _sx + 12, 0);
            _grad.addColorStop(0, "rgba(255,255,190,0)");
            _grad.addColorStop(0.5, "rgba(255,255,190,0.55)");
            _grad.addColorStop(1, "rgba(255,255,190,0)");
            context.fillStyle = _grad;
            context.fillRect(_sx - 12, y, 24, h);
        }
    }
    else if (kind === "stars")
    {
        context.fillStyle = "rgba(255,255,255,0.95)";
        for (_j = 0; _j < 3; _j++)
        {
            var _sa = 0.35 + 0.6 * Math.abs(Math.sin(_t * 0.004 + _j * 2.1));
            context.globalAlpha = _sa;
            context.beginPath();
            context.arc(x + w * (0.2 + _j * 0.3), y + h * (0.2 + (_j % 2) * 0.15), 2 * _k, 0, Math.PI * 2);
            context.fill();
        }
        context.globalAlpha = 1;
    }
    else if (kind === "wind")
    {
        context.strokeStyle = "rgba(255,255,255,0.75)";
        context.lineWidth = 2.5 * _k;
        context.lineCap = "round";
        for (_j = 0; _j < 3; _j++)
        {
            var _wx = x - 10 + ((_t * 0.06 + _j * (w / 3)) % (w + 20));
            var _wy = y + h * (0.3 + _j * 0.2);
            context.beginPath();
            context.moveTo(_wx, _wy);
            context.lineTo(_wx + w * 0.35, _wy);
            context.stroke();
        }
    }
    else
    {
        // Cloudy / partly / mostly: two soft white puffs drifting across.
        context.fillStyle = "rgba(255,255,255,0.20)";
        for (_j = 0; _j < 2; _j++)
        {
            var _px = x - 0.2 * w + ((_t * 0.02 + _j * (w + 24) / 2) % (w * 1.4));
            var _py = y + h * (0.27 + _j * 0.3);
            context.beginPath();
            context.ellipse(_px, _py, 0.25 * w, 0.1 * h, 0, 0, Math.PI * 2);
            context.fill();
        }
    }
    context.restore();
};

// Regional 1-frame city icons ride the 100ms map copy (the copy
// repaints the icon box from the pristine offscreen canvas, so the
// motion drawn here never smears). x/y are the offscreen-canvas icon
// origin; the copy lands the map at y+90 on the display canvas.
var _DrawRegionalStillIcons = function (context, list, tMs)
{
    if (!list) return;
    for (var _i = 0; _i < list.length; _i++)
    {
        var _e = list[_i];
        if (typeof _e.gif.length !== "function" || _e.gif.length() !== 1) continue;
        var _w = _e.gif.get_canvas().width, _h = _e.gif.get_canvas().height;
        if (!_w || !_h) continue;
        _DrawStillIconMotion(context, _e.kind, _e.x, _e.y + 90, _w, _h, tMs);
    }
};

// Hero ticker state: one 100ms interval for the life of the page; a
// data refresh only swaps the state (never a second interval).
var _HeroMotionState = null;
var _HeroMotionInterval = null;
var _HeroMotionTick = function ()
{
    var _s = _HeroMotionState;
    if (!_s || !_s.gifIcon || !_s.canvas) return;
    if (document.elementFromPoint(0, 0) != _s.canvas) return;
    if (typeof _s.gifIcon.length !== "function" || _s.gifIcon.length() !== 1) return;
    var _w = _s.gifIcon.get_canvas().width, _h = _s.gifIcon.get_canvas().height;
    if (!_w || !_h) return;
    var _x = (window._HeroIconX != null ? window._HeroIconX : 140), _y = (window._HeroIconY != null ? window._HeroIconY : 175);
    if (_s.bgLoaded && _s.bgImage && _s.bgImage.complete && _s.bgImage.naturalWidth > 0)
    {
        _s.context.drawImage(_s.bgImage, _x, _y, _w, _h, _x, _y, _w, _h);
    }
    else
    {
        _s.context.clearRect(_x, _y, _w, _h);
    }
    _s.context.drawImage(_s.gifIcon.get_canvas(), _x, _y);
    _DrawStillIconMotion(_s.context, _s.kind, _x, _y, _w, _h, _PlayMs);
};

// Extended-forecast ticker state: one 100ms interval per screen
// (ScreenIndex 1/2); a data refresh only swaps the state.
var _ExtMotionState = { 1: null, 2: null };
var _ExtMotionInterval = { 1: null, 2: null };
var _ExtMotionTick = function (_idx)
{
    var _s = _ExtMotionState[_idx];
    if (!_s || !_s.canvas) return;
    if (document.elementFromPoint(0, 0) != _s.canvas) return;
    for (var _i = 0; _i < _s.days.length; _i++)
    {
        var _d = _s.days[_i];
        if (typeof _d.gif.length !== "function" || _d.gif.length() !== 1) continue;
        var _w = _d.gif.get_canvas().width, _h = _d.gif.get_canvas().height;
        if (!_w || !_h) continue;
        if (_s.bgImage && _s.bgImage.complete && _s.bgImage.naturalWidth > 0)
        {
            _s.context.drawImage(_s.bgImage, _d.x, 150, _w, _h, _d.x, 150, _w, _h);
        }
        else
        {
            _s.context.clearRect(_d.x, 150, _w, _h);
        }
        _s.context.drawImage(_d.gif.get_canvas(), _d.x, 150);
        _DrawStillIconMotion(_s.context, _d.kind, _d.x, 150, _w, _h, _PlayMs);
    }
};

// TROY-FARM animated Hourly Forecast icons (2026-11-23, Troy's words:
// "make it where the weather icons are in motion like the rain moving").
// The hourly icons are GIFs, but canvas drawImage() only ever paints an
// animated GIF's FIRST frame, so the rain in Rain-1992.gif / Shower.gif
// looked still even though the file itself moves. This draws the motion
// ON the canvas, on top of the still icon, on every 50ms play tick
// (_P28DrawHourly redraws every tick while the Hourly screen plays).
// Motion is clipped to the 60x60 icon box so it never touches the hour,
// TEMP, LIKE or WIND text. tMs is the screen's SubMs clock; each row is
// staggered by rowIndex * 173ms so rows do not march in lockstep.
var _P28DrawHourlyIconMotion = function (context, iconCode, isDaytime, x, y, w, h, tMs, rowIndex)
{
    var _code = (iconCode || "").toLowerCase();
    var _t = tMs + rowIndex * 173;
    // Radial effects (sun rays, stars, cloud puffs) scale off the
    // icon's larger side so they read the same on a wide cloud
    // (52x36) as on a tall sun (60x56).
    var _s = Math.max(w, h);
    var _kind;
    if (_code === "tsra" || _code === "tsra_sct" || _code === "tsra_hi") _kind = "storm";
    else if (_code === "rain" || _code === "rain_showers" || _code === "rain_showers_hi") _kind = "rain";
    else if (_code === "snow" || _code === "blizzard" || _code === "snow_showers") _kind = "snow";
    else if (_code === "rain_sleet" || _code === "snow_sleet" || _code === "sleet" || _code === "fzra" || _code === "mix") _kind = "mix";
    else if (_code === "fog") _kind = "fog";
    else if (_code === "skc" || _code === "cold" || _code === "hot" || _code === "few") _kind = isDaytime ? "sun" : "stars";
    else _kind = "cloud";
    // TROY-FARM 2026-11-23 (rain under the icon): rows are 72px tall
    // and the icon is top-anchored like Channel's, so rain/storm/mix
    // get an 11px-taller clip — the drops fall in the empty strip
    // UNDER the icon, never into the next row (rain icons are at most
    // 40px tall, so the strip ends well above the row bottom).
    var _clipH = (_kind === "rain" || _kind === "storm" || _kind === "mix") ? h + 11 : h;
    context.save();
    context.beginPath();
    context.rect(x, y, w, _clipH);
    context.clip();
    var _j;
    // TROY-FARM 2026-11-23 (rain under the icon): drops fall in the
    // strip just BELOW the icon box (head travels y+h-2 .. y+h+5,
    // 6px streaks, ~350ms a fall) — rain visibly falling from the
    // cloud, not painted on top of it. Staggered so the band is
    // always full.
    var _rainDropsUnder = function (count)
    {
        context.strokeStyle = "rgba(140,200,255,0.95)";
        context.lineWidth = 2.5;
        context.lineCap = "round";
        for (_j = 0; _j < count; _j++)
        {
            var _dx = x + 8 + _j * ((w - 16) / (count - 1));
            var _dy = y + h - 2 + ((_t * 0.02 + _j * 7 / count) % 5);
            context.beginPath();
            context.moveTo(_dx, _dy);
            context.lineTo(_dx - 2, _dy + 6);
            context.stroke();
        }
    };
    var _snowFlakes = function (count)
    {
        context.fillStyle = "rgba(255,255,255,0.95)";
        for (_j = 0; _j < count; _j++)
        {
            var _fx = x + 8 + _j * ((w - 16) / (count - 1)) + Math.sin(_t * 0.002 + _j * 1.7) * 3;
            var _fy = y + 6 + ((_t * 0.03 + _j * 13) % (h - 12));
            context.beginPath();
            context.arc(_fx, _fy, 2.2, 0, Math.PI * 2);
            context.fill();
        }
    };
    if (_kind === "rain")
    {
        _rainDropsUnder(6);
    }
    else if (_kind === "storm")
    {
        _rainDropsUnder(6);
        // Lightning bolt flashes ~every 2.6s, visible ~350ms.
        if ((_t % 2600) < 350)
        {
            context.fillStyle = "#FFEB3B";
            context.beginPath();
            context.moveTo(x + w * 0.63, y + h * 0.23);
            context.lineTo(x + w * 0.50, y + h * 0.53);
            context.lineTo(x + w * 0.62, y + h * 0.53);
            context.lineTo(x + w * 0.48, y + h * 0.83);
            context.lineTo(x + w * 0.68, y + h * 0.50);
            context.lineTo(x + w * 0.57, y + h * 0.50);
            context.closePath();
            context.fill();
        }
    }
    else if (_kind === "snow")
    {
        _snowFlakes(5);
    }
    else if (_kind === "mix")
    {
        _rainDropsUnder(3);
        _snowFlakes(2);
    }
    else if (_kind === "fog")
    {
        context.strokeStyle = "rgba(255,255,255,0.55)";
        context.lineWidth = 3;
        context.lineCap = "round";
        for (_j = 0; _j < 3; _j++)
        {
            var _mx = Math.sin(_t * 0.001 + _j * 2.1) * 6;
            var _my = y + h * (0.30 + _j * 0.22);
            context.beginPath();
            context.moveTo(x + w * 0.17 + _mx, _my);
            context.lineTo(x + w * 0.83 + _mx, _my);
            context.stroke();
        }
    }
    else if (_kind === "sun")
    {
        // Sun rays shimmering at the icon edge, turning slowly.
        var _cx = x + w / 2;
        var _cy = y + h / 2;
        context.strokeStyle = "rgba(255,233,74,0.85)";
        context.lineWidth = 2;
        context.lineCap = "round";
        for (_j = 0; _j < 6; _j++)
        {
            var _a = _t * 0.0005 + _j * (Math.PI / 3);
            context.beginPath();
            context.moveTo(_cx + Math.cos(_a) * _s * 0.32, _cy + Math.sin(_a) * _s * 0.32);
            context.lineTo(_cx + Math.cos(_a) * _s * 0.47, _cy + Math.sin(_a) * _s * 0.47);
            context.stroke();
        }
        // TROY-FARM 2026-11-23 (sun shine across): a bright band
        // sweeps left-to-right across the sun every ~2.6s (900ms
        // sweep, then a pause) — the shine moves across the icon.
        var _sweep = _t % 2600;
        if (_sweep < 900)
        {
            var _sx = x - w * 0.4 + (_sweep / 900) * (w * 1.8);
            var _grad = context.createLinearGradient(_sx - w * 0.2, 0, _sx + w * 0.2, 0);
            _grad.addColorStop(0, "rgba(255,255,190,0)");
            _grad.addColorStop(0.5, "rgba(255,255,190,0.55)");
            _grad.addColorStop(1, "rgba(255,255,190,0)");
            context.fillStyle = _grad;
            context.fillRect(_sx - w * 0.2, y, w * 0.4, h);
        }
    }
    else if (_kind === "stars")
    {
        context.fillStyle = "rgba(255,255,255,0.95)";
        for (_j = 0; _j < 3; _j++)
        {
            var _sa = 0.35 + 0.6 * Math.abs(Math.sin(_t * 0.004 + _j * 2.1));
            context.globalAlpha = _sa;
            context.beginPath();
            context.arc(x + w * (0.20 + _j * 0.30), y + h * (0.18 + (_j % 2) * 0.12), 2, 0, Math.PI * 2);
            context.fill();
        }
        context.globalAlpha = 1;
    }
    else
    {
        // Cloudy / partly / mostly: two soft white puffs drifting across.
        context.fillStyle = "rgba(255,255,255,0.20)";
        for (_j = 0; _j < 2; _j++)
        {
            var _px = x - w * 0.2 + ((_t * 0.02 + _j * w * 0.34) % (w * 1.4));
            var _py = y + h * (0.25 + _j * 0.27);
            context.beginPath();
            context.ellipse(_px, _py, w * 0.25, h * 0.1, 0, 0, Math.PI * 2);
            context.fill();
        }
    }
    context.restore();
};

// TROY-FARM (2026-12-12, Troy: header "keeps erasing off" + look was
// still the Muse-created one, text overlapping sky icons): Hourly now
// matches netbymatt's ORIGINAL hourly screen geometry exactly
// (_weather-display.scss + _hourly.scss, 640x480):
//   header 90px: emblem x50 y30, single-line title "Hourly Forecast"
//     Star4000 32px at x170 (top:40), clock/date right x415 w170;
//   column band y90 h20 #200057, labels Star4000 Small 32px
//     TEMP x355 LIKE x435 WIND x535;
//   list window y110..400 (310px), rows 72px, first row top y120
//     (10px padding), text Star4000 Large 32px top-anchored +8,
//     hour x25, icon box x255 w70 (center 290, centerline row+20,
//     natural size, never wider than the 70px box), TEMP x355,
//     LIKE x425, WIND right edge x605;
//   repeating 338px gradient scrolling with rows; scroll 50px/s
//     after a 3s hold, max offset 1428, 3s final pause (34.6s slot).
// Header-erase fix: rows/gradient are clipped to y110..400 and the
// WHOLE header (orange band, title, emblem, clock, column band) is
// redrawn LAST on every play frame AND on every overlay tick
// (UpdateWeatherCanvas), so no scroll slice, overlay clear, or
// datetime background copy can ever erase it between frames.
// Icons confined to their 70px box so text can never overlap them;
// motion overlay (2026-12-12) is clipped to that same box.
var _P28DrawHourlyHeader = function (context)
{
    // Orange/amber header band with dark-blue diagonal accent.
    DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
    DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
    // Single-line title, netbymatt .title.single (left170, top40,
    // Star4000 32px yellow). Baseline 72 = top40 + 32px font ascent.
    DrawText(context, "Star4000", "32px", "#FFFF00", 170, 72, "Hourly Forecast", 3);
    // Column header band y90 h20, labels Star4000 Small 32px
    // (netbymatt top:-14 within the band -> baseline 108).
    context.fillStyle = "#200057";
    context.fillRect(0, 90, 640, 20);
    DrawText(context, "Star4000 Small", "32px", "#FFFF00", 355, 108, "TEMP", 3);
    DrawText(context, "Star4000 Small", "32px", "#FFFF00", 435, 108, "LIKE", 3);
    DrawText(context, "Star4000 Small", "32px", "#FFFF00", 535, 108, "WIND", 3);
    // Emblem last (netbymatt logo z-index 10): its box ends y97,
    // below the band top y90, and must not be cut by the band.
    DrawLogoImage(context);
    DrawCurrentDateTime(context, undefined);
};

var _P28HourlyStrip = null;
var _P28HourlyStripKey = "";
var _P28BuildHourlyStrip = function (_rows)
{
    // TROY 2026-12-24: pre-render the whole Hourly list ONCE into an
    // offscreen strip; each scroll frame then just copies a slice
    // (like Travel) instead of repainting background, gradients and
    // every text row 20x a second, which made Hourly stop/start and
    // freeze on the stream computer.
    var _strip = document.createElement("canvas");
    // TROY 2026-12-26 HD: strip rendered 1.5x so Hourly text is
    // crisp at TV size; drawing coords stay in 640-space.
    _strip.width = 960;
    _strip.height = Math.ceil(Math.max(300, _rows.length * 72 + 20) * 1.5);
    var _c = _strip.getContext("2d");
    _c.scale(1.5, 1.5);
    for (var _bandY = -338; _bandY < _strip.height / 1.5; _bandY += 338)
    {
        var _g = _c.createLinearGradient(0, _bandY, 0, _bandY + 338);
        _g.addColorStop(0, "#001040");
        _g.addColorStop(136 / 338, "#102080");
        _g.addColorStop(202 / 338, "#102080");
        _g.addColorStop(1, "#001040");
        _c.fillStyle = _g;
        _c.fillRect(0, _bandY, 640, 338);
    }
    for (var i = 0; i < _rows.length; i++)
    {
        var _row = _rows[i];
        var _y = 50 + i * 72;
        DrawText(_c, "Star4000 Large", "32px", "#FFFF00", 25, _y, _row.weekday + " " + _row.hourLabel, 3);
        DrawText(_c, "Star4000 Large", "32px", "#FFFF00", 355, _y, ("   " + _row.tempF).slice(-3), 3);
        if (typeof _row.feelsLikeF === "number")
        {
            var _likeColor = (_row.feelsLikeF > _row.tempF) ? "#EE0000" : ((_row.feelsLikeF < _row.tempF) ? "#8080FF" : "#FFFF00");
            DrawText(_c, "Star4000 Large", "32px", _likeColor, 425, _y, ("   " + _row.feelsLikeF).slice(-3), 3);
        }
        var _wind = (_row.windSpeedMph === 0) ? "Light" : (_row.windDir + " " + _row.windSpeedMph);
        DrawText(_c, "Star4000 Large", "32px", "#FFFF00", 605, _y, _wind, 3, "end");
    }
    return _strip;
};
var _P28DrawHourly = function (WeatherParameters, subMs)
{
    var HourlyForecast = WeatherParameters.HourlyForecast;
    var canvas = canvasHourlyForecast[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });
    _P28LastSubMs = subMs;
    var _rows = (HourlyForecast && HourlyForecast.hours) ? HourlyForecast.hours : [];
    _P28ScrollMaxOffset = Math.max(0, _rows.length * 72 - 300);
    var _offset = _P28ScrollOffsetForMs(subMs);

    if (_P28HourlyBg && _P28HourlyBg.complete && _P28HourlyBg.naturalWidth > 0)
    {
        context.drawImage(_P28HourlyBg, 0, 0);
    }

    var _key = _rows.length + "|" + (_rows.length ? (_rows[0].weekday + _rows[0].hourLabel + _rows[0].tempF + "|" + _rows[_rows.length - 1].hourLabel + _rows[_rows.length - 1].tempF) : "");
    if (!_P28HourlyStrip || _P28HourlyStripKey !== _key)
    {
        _P28HourlyStrip = _P28BuildHourlyStrip(_rows);
        _P28HourlyStripKey = _key;
    }
    context.save();
    context.beginPath();
    context.rect(0, 110, 640, 290);
    context.clip();
    context.drawImage(_P28HourlyStrip, 0, _offset * 1.5, 960, 435, 0, 110, 640, 290);
    context.restore();

    var _hDiv = document.getElementById("divHourlyIcons");
    if (_hDiv)
    {
        var _hShow = (typeof _CurrentCanvasType !== "undefined" && _CurrentCanvasType == CanvasTypes.HourlyForecast) ? "block" : "none";
        if (_hDiv.style.display !== _hShow) _hDiv.style.display = _hShow;
        var _hNowMs = performance.now();
        if (!window._hourlyOverlaySyncAt || _hNowMs - window._hourlyOverlaySyncAt > 500)
        {
            window._hourlyOverlaySyncAt = _hNowMs;
            _SyncIconOverlay(_hDiv, document.getElementById("canvasHourlyForecast"));
        }
        for (var i = 0; i < _rows.length; i++)
        {
            var _top = 120 + i * 72 - _offset;
            var _url = _P28HourlyIconUrl(_rows[i].iconCode, _rows[i].isDaytime);
            while (_hDiv.children.length <= i)
            {
                var _nImg = document.createElement("img");
                _nImg.style.cssText = "position:absolute;left:290px;top:0px;pointer-events:none;will-change:transform;"; // TROY 2026-12-24: natural icon size, same as netbymatt hourly (was forced 70x64, bigger)
                _hDiv.appendChild(_nImg);
            }
            var _hImg = _hDiv.children[i];
            if (_top + 72 < 110 || _top > 400 || !_url)
            {
                if (_hImg.style.display !== "none") _hImg.style.display = "none";
                continue;
            }
            if (_hImg.getAttribute("src") !== _url) _hImg.src = _url;
            _hImg.style.transform = "translate(-50%," + (_top + 20) + "px) translateY(-50%)";
            if (_hImg.style.display !== "block") _hImg.style.display = "block";
        }
        for (var _hx = _rows.length; _hx < _hDiv.children.length; _hx++)
        {
            if (_hDiv.children[_hx].style.display !== "none") _hDiv.children[_hx].style.display = "none";
        }
    }

    // Header LAST, every frame: nothing scrolls over it, ever.
    _P28DrawHourlyHeader(context);

    UpdateWeatherCanvas(WeatherParameters, canvasHourlyForecast);

    context.fillStyle = "#ffffff";
    context.fillRect(0, 402, 640, 3);
};

var PopulateHourlyForecast = function (WeatherParameters)
{
    if (WeatherParameters == null || !WeatherParameters.HourlyForecast)
    {
        return;
    }

    var BackGroundImage = new Image();
    // TROY-FARM P23 pattern: proceed once on load, error, or an 8s
    // timeout — a hung/missing background must not wedge the screen.
    var _p28Drawn = false;
    var _p28Draw = function ()
    {
        if (_p28Drawn) return;
        _p28Drawn = true;
        _P28HourlyBg = BackGroundImage;
        _P28LastSubMs = 0;
        _P28DrawHourly(WeatherParameters, 0);

        WeatherParameters.Progress.HourlyForecast = LoadStatuses.Loaded;

        // Late-load adjust: the slot only exists once this data lands.
        AssignPlayMsOffsets(true);
    };
    BackGroundImage.onload = _p28Draw;
    BackGroundImage.onerror = _p28Draw;
    window.setTimeout(_p28Draw, 8000);
    BackGroundImage.src = "images/BackGround3_1.png";
};


// TROY 2026-12-18: Daypart Forecast like netbymatt - next four
// Morning/Afternoon/Evening/Overnight panels from staged farm hourly.
var PopulateDaypartForecast = function (WeatherParameters)
{
    if (!WeatherParameters || !WeatherParameters.HourlyForecast) return;
    var hours = WeatherParameters.HourlyForecast.hours;
    var bg = new Image(); var done=false;
    var draw=function(){
        if(done) return; done=true;
        var canvas=canvasDaypartForecast[0]; if(!canvas) return;
        var ctx=canvas.getContext("2d",{willReadFrequently:true});
        try{ctx.drawImage(bg,0,0);}catch(e){}
        DrawHorizontalGradientSingle(ctx,0,30,500,90,_TopColor1,_TopColor2);
        DrawTriangle(ctx,"rgb(28, 10, 87)",500,30,450,90,500,90);
        DrawTitleText(ctx,"Daypart","Forecast");
        var grad=ctx.createLinearGradient(0,110,0,400);
        grad.addColorStop(0,"#001040");grad.addColorStop(0.4,"#102080");grad.addColorStop(1,"#001040");
        ctx.fillStyle=grad;ctx.fillRect(0,110,640,290);
        // ET now
        var parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit'}).formatToParts(new Date()).reduce(function(a,p){a[p.type]=p.value;return a;},{});
        var now=new Date(+parts.year,+parts.month-1,+parts.day,+parts.hour);
        var dps=[{name:"MORNING",hour:9},{name:"AFTERNOON",hour:15},{name:"EVENING",hour:20},{name:"OVERNIGHT",hour:2}];
        var cand=[];
        for(var d=0;d<=2;d++) dps.forEach(function(dp){cand.push({name:dp.name,hour:dp.hour,when:new Date(now.getFullYear(),now.getMonth(),now.getDate()+d,dp.hour)});});
        cand.sort(function(a,b){return a.when-b.when;});
        var next=cand.filter(function(c){return c.when.getTime()>=now.getTime()-30*60000;}).slice(0,4);
        var div=document.getElementById("divDaypartIcons");
        if(div){div.innerHTML="";div.style.display=(typeof _CurrentCanvasType!=="undefined"&&_CurrentCanvasType==CanvasTypes.DaypartForecast)?"block":"none";_SyncIconOverlay(div,canvas);}
        next.forEach(function(dp,i){
            var idx=Math.round((dp.when-now)/3600000);
            var row=hours[Math.max(0,Math.min(idx,hours.length-1))];
            var x=80+i*160;
            if(dp.when.getDate()!==now.getDate()) DrawText(ctx,"Star4000","20px","#FFFFFF",x,140,dp.when.toLocaleDateString('en-US',{weekday:'short'}).toUpperCase(),2,"center");
            DrawText(ctx,"Star4000","22px","#FFFF00",x,168,dp.name,2,"center");
            DrawText(ctx,"Star4000 Large","44px","#FFFF00",x,300,Math.round(row.tempF)+"\u00B0",3,"center");
            var cond=(row.shortForecast||"").replace("Partly Cloudy","P Cloudy").replace("Mostly Cloudy","M Cloudy");
            DrawText(ctx,"Star4000","20px","#FFFFFF",x,335,cond,2,"center");
            // TROY 2026-12-20: Daypart is farm property/neighborhood
            // based (rows come from farm-corrected hourly-forecast.json:
            // station temp bias, sheltered wind, WunderMap sky anchor),
            // rain chance ALWAYS whole % 0-100, wind farm-scaled.
            DrawText(ctx,"Star4000","20px","#00FFFF",x,363,"RAIN "+Math.max(0,Math.min(100,Math.round((row.pop||0)/10)*10))+"%",2,"center");
            DrawText(ctx,"Star4000","18px","#FFFFFF",x,390,(row.windSpeedMph>0?((row.windDir||"")+" "+Math.round(row.windSpeedMph)+" MPH"):"Light"),2,"center");
            if(div){
                var img=document.createElement("img");
                img.src=_P28HourlyIconUrl(row.iconCode,row.isDaytime);
                img.style.cssText="position:absolute;left:"+x+"px;top:212px;width:84px;height:72px;object-fit:contain;transform:translate(-50%,-50%);pointer-events:none;";
                div.appendChild(img);
            }
        });
        ctx.fillStyle="#ffffff";ctx.fillRect(0,402,640,3);
        UpdateWeatherCanvas(WeatherParameters,canvasDaypartForecast);
    };
    bg.onload=draw;bg.onerror=draw;window.setTimeout(draw,8000);bg.src="images/BackGround3_1.png";
};


var PopulateAlmanacInfo = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.Almanac != LoadStatuses.Loaded))
    {
        return;
    }

    var AlmanacInfo = WeatherParameters.AlmanacInfo;
    // TROY-FARM P23 (item 2): TideStationDone calls this before the
    // astro chain has run (and the weather.com chain is dead on static
    // hosting), so AlmanacInfo is undefined and the .TodaySunRise read
    // below threw on every tide load (twc3.js:9282). Bail out quietly —
    // the P23 local populate fills AlmanacInfo at boot, and the tides
    // draw does not need it.
    if (!AlmanacInfo)
    {
        return;
    }
    divSunrise.html("Sunrise:");

    divSunriseTodayName.html(AlmanacInfo.TodaySunRise.getDayName());
    divSunriseToday.html(AlmanacInfo.TodaySunRise.getFormattedTime());
    divSunriseTomorrow.html(AlmanacInfo.TomorrowSunRise.getFormattedTime());

    divSunset.html("Sunset:");
    divSunsetTomorrowName.html(AlmanacInfo.TomorrowSunRise.getDayName());
    divSunsetToday.html(AlmanacInfo.TodaySunSet.getFormattedTime());
    divSunsetTomorrow.html(AlmanacInfo.TomorrowSunSet.getFormattedTime());

    $(AlmanacInfo.MoonPhases).each(function (Index, MoonPhase)
    {
        var date = MoonPhase.Date.getMonthShortName() + " " + MoonPhase.Date.getDate().toString();

        $("#divMoonDate" + (Index + 1).toString()).html(date);
        $("#divMoonPhase" + (Index + 1).toString()).html(MoonPhase.Phase);
    });

    // Draw canvas
    var canvas = canvasAlmanac[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var MoonImageCounter = 0;

    var MoonImageLoaded = function()
    {
        MoonImageCounter++;
        if (MoonImageCounter == 4)
        {
            var BackGroundImage = new Image();
            // TROY-FARM P23: proceed once on load, error, or an 8s
            // timeout — a hung/missing background must not wedge
            // Almanac at Loading (same pattern as P17/P19). Drawing a
            // failed image is a no-op, so the text still renders.
            var _p23AlmanacDrawn = false;
            var _p23DrawAlmanac = function ()
            {
                if (_p23AlmanacDrawn) return;
                _p23AlmanacDrawn = true;
                context.drawImage(BackGroundImage, 0, 0);
                DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
                DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
                DrawHorizontalGradientSingle(context, 0, 90, 640, 190, _SideColor1, _SideColor2);

                DrawTitleText(context, "Almanac", "Astronomical");

                //DrawText(context, "Star4000", "24pt", "#FFFF00", 320, 120, AlmanacInfo.TodaySunRise.getDayName(), 2, "center");
                //DrawText(context, "Star4000", "24pt", "#FFFF00", 500, 120, AlmanacInfo.TomorrowSunRise.getDayName(), 2, "center");
                var Today = new Date();
                var Tomorrow = Today.addDays(1);
                DrawText(context, "Star4000", "24pt", "#FFFF00", 320, 120, Today.getDayName(), 2, "center");
                DrawText(context, "Star4000", "24pt", "#FFFF00", 500, 120, Tomorrow.getDayName(), 2, "center");

                DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, 150, "Sunrise:", 2);
                if (isNaN(AlmanacInfo.TodaySunRise) == true)
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 270, 150, "No Sunrise", 2);
                }
                else
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 270, 150, AlmanacInfo.TodaySunRise.getFormattedTime(), 2);
                }
                if (isNaN(AlmanacInfo.TomorrowSunRise) == true)
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 450, 150, "No Sunrise", 2);
                }
                else
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 450, 150, AlmanacInfo.TomorrowSunRise.getFormattedTime(), 2);
                }

                DrawText(context, "Star4000", "24pt", "#FFFFFF", 70, 180, " Sunset:", 2);
                if (isNaN(AlmanacInfo.TodaySunSet) == true)
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 270, 180, "No Sunset", 2);
                }
                else
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 270, 180, AlmanacInfo.TodaySunSet.getFormattedTime(), 2);
                }
                if (isNaN(AlmanacInfo.TomorrowSunSet) == true)
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 450, 180, "No Sunset", 2);
                }
                else
                {
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", 450, 180, AlmanacInfo.TomorrowSunSet.getFormattedTime(), 2);
                }

                DrawText(context, "Star4000", "24pt", "#FFFF00", 70, 220, "Moon Data:", 2);

                var x = 120;
                $(AlmanacInfo.MoonPhases).each(function (Index, MoonPhase)
                {
                    var date;
                    switch (_Units)
                    {
                        case Units.English:
                            date = MoonPhase.Date.getMonthShortName() + " " + MoonPhase.Date.getDate().toString();
                            break;
                        case Units.Metric:
                            date = MoonPhase.Date.getDate().toString() + " " + MoonPhase.Date.getMonthShortName();
                            break;
                    }

                    DrawText(context, "Star4000", "24pt", "#FFFFFF", x, 260, MoonPhase.Phase, 2, "center");
                    DrawText(context, "Star4000", "24pt", "#FFFFFF", x, 390, date, 2, "center");

                    switch (MoonPhase.Phase)
                    {
                        case "Full":
                            context.drawImage(FullMoonImage, x - 45, 270);
                            break;
                        case "Last":
                            context.drawImage(LastMoonImage, x - 45, 270);
                            break;
                        case "New":
                            context.drawImage(NewMoonImage, x - 45, 270);
                            break;
                        case "First":
                            context.drawImage(FirstMoonImage, x - 45, 270);
                            break;
                    }

                    x += 130;
                });

                WeatherParameters.Progress.Almanac = LoadStatuses.Loaded;

                UpdateWeatherCanvas(WeatherParameters, canvasAlmanac);
            };
            BackGroundImage.onload = _p23DrawAlmanac;
            BackGroundImage.onerror = _p23DrawAlmanac;
            window.setTimeout(_p23DrawAlmanac, 8000);
            BackGroundImage.src = "images/BackGround3_1.png";
            //BackGroundImage.src = "images/BackGround3_" + _Themes.toString() + ".png";
        }
    }

    var FullMoonImage = new Image();
    FullMoonImage.onload = MoonImageLoaded;
    FullMoonImage.onerror = MoonImageLoaded; // TROY-FARM P23: a failed moon image must not wedge the counter at <4.
    //FullMoonImage.src = "images/Moon1.gif";
    FullMoonImage.src = "images/2/Full-Moon.gif";

    var LastMoonImage = new Image();
    LastMoonImage.onload = MoonImageLoaded;
    LastMoonImage.onerror = MoonImageLoaded; // TROY-FARM P23: a failed moon image must not wedge the counter at <4.
    //LastMoonImage.src = "images/Moon2.gif";
    LastMoonImage.src = "images/2/Last-Quarter.gif";

    var NewMoonImage = new Image();
    NewMoonImage.onload = MoonImageLoaded;
    NewMoonImage.onerror = MoonImageLoaded; // TROY-FARM P23: a failed moon image must not wedge the counter at <4.
    //NewMoonImage.src = "images/Moon3.gif";
    NewMoonImage.src = "images/2/New-Moon.gif";

    var FirstMoonImage = new Image();
    FirstMoonImage.onload = MoonImageLoaded;
    FirstMoonImage.onerror = MoonImageLoaded; // TROY-FARM P23: a failed moon image must not wedge the counter at <4.
    //FirstMoonImage.src = "images/Moon4.gif";
    FirstMoonImage.src = "images/2/First-Quarter.gif";

};

var GetDateFromUTC = function (date, utc)
{
    var time = utc.split(":");
    
    //date.setUTCHours(time[0], time[1], 0, 0);
    date = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), time[0], time[1], 0));

    return date;
};

var GetTimeZoneOffsetFromUTC = function (timezone)
{
    var Offset = null;

    switch (timezone)
    {
        case "EST":
            Offset = -5;
            break;
        case "EDT":
            Offset = -4;
            break;
        case "CST":
            Offset = -6;
            break;
        case "CDT":
            Offset = -5;
            break;
        case "MST":
            Offset = -7;
            break;
        case "MDT":
            Offset = -6;
            break;
        case "PST":
            Offset = -8;
            break;
        case "PDT":
            Offset = -7;
            break;
        case "AST":
        case "AKST":
            Offset = -9;
            break;
        case "ADT":
        case "AKDT":
            Offset = -8;
            break;
        case "HST":
            Offset = -10;
            break;
        case "HDT":
            Offset = -9;
            break;
    }

    //if (Offset != null)
    //{
    //    var dt = new Date();
    //    if (dt.dst() == true)
    //    {
    //        Offset++;
    //    }
    //}

    return Offset;
};

Date.prototype.getTimeZone = function ()
{
    var tz = this.toLocaleTimeString('en-us', { timeZoneName: 'short' }).split(' ')[2];

    if (tz == null)
    {
        switch (this.toTimeString().split(' ')[2])
        {
            case "(Eastern":
                tz = "EST";
                break;
            case "(Central":
                tz = "CST";
                break;
            case "(Mountain":
                tz = "MST";
                break;
            case "(Pacific":
                tz = "PST";
                break;
            case "(Alaskan":
                tz = "AST";
                break;
            case "(Hawaiian":
                tz = "HST";
                break;
        }
    }
    else if (tz.length == 4)
    {
        // Fix weird bug in Edge where it returns the timezone with a null character in the first position.
        tz = tz.substr(1);
    }

    return tz;
};

var ConvertDateToTimeZone = function(date, timezone)
{
    var OldOffset = GetTimeZoneOffsetFromUTC(date.getTimeZone());
    var NewOffset = GetTimeZoneOffsetFromUTC(timezone);

    //var dt = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes(), date.getSeconds(), date.getMilliseconds()));
    var dt = new Date(date);
    dt = dt.addHours(OldOffset * -1);
    dt = dt.addHours(NewOffset);
    
    return dt;
}

var GetDateFromTime = function (date, time, timezone)
{
    var Time = time.split(":");
    var Offset = 0;

    //date = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Time[0], Time[1], 0);

    if (timezone)
    {
        //switch (timezone)
        //{
        //    case "EST":
        //        Offset = 5;
        //        break;
        //    case "CST":
        //        Offset = 6;
        //        break;
        //    case "MST":
        //        Offset = 7;
        //        break;
        //    case "PST":
        //        Offset = 8;
        //        break;
        //    case "AST":
        //    case "AKST":
        //        Offset = 9;
        //        break;
        //    case "HST":
        //        Offset = 10;
        //        break;
        //}

        //var dt = new Date();
        //if (dt.dst() == true)
        //{
        //    Offset--
        //}

        Offset = GetTimeZoneOffsetFromUTC(timezone) * -1;

        date = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), Time[0], Time[1], 0));
        date = date.addHours(Offset);
    }
    else
    {
        date = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Time[0], Time[1], 0);
    }

    return date;
};

Date.prototype.getFormattedTime = function ()
{
    var hours;
    var minutes;
    var ampm;
    var formattedTime;

    switch (_Units)
    {
        case Units.English:
            hours = this.getHours() == 0 ? "12" : this.getHours() > 12 ? this.getHours() - 12 : this.getHours();
            minutes = (this.getMinutes() < 10 ? "0" : "") + this.getMinutes();
            ampm = this.getHours() < 12 ? "am" : "pm";
            formattedTime = hours + ":" + minutes + " " + ampm;
            break;

        case Units.Metric:
            hours = (this.getHours() < 10 ? " " : "") + this.getHours();
            minutes = (this.getMinutes() < 10 ? "0" : "") + this.getMinutes();
            formattedTime = hours + ":" + minutes;
            break;
    }

    return formattedTime;
}

Date.prototype.toTimeAMPM = function ()
{
    var date = this;
    var hours = date.getHours();
    var minutes = date.getMinutes();
    var ampm = hours >= 12 ? 'pm' : 'am';
    hours = hours % 12;
    hours = hours ? hours : 12; // the hour '0' should be '12'
    minutes = minutes < 10 ? '0' + minutes : minutes;
    var strTime = hours + ':' + minutes + ' ' + ampm;
    return strTime;
}

var WeatherTravelForecast = function (WeatherDwmlParser, ForceToday, ForceTonight, ForceTomorrow)
{
    var Today = new Date();
    var addDays = 0;

    if (ForceToday || ForceTonight || ForceTomorrow)
    {
        if (ForceToday)
        {
            if (Today.getHours() == 0)
            {
                // Prevent Midnight from causing the wrong icons to appear.
                Today.setHours(1, 0, 0, 0);
            }
        }
        else if (ForceTonight)
        {
            Today.setHours(12, 0, 0, 0);
        }
        else if (ForceTomorrow)
        {
            addDays = 1;
            Today.setHours(0, 0, 0, 0);
        }
    }
    else
    {
        if (Today.getHours() >= 12)
        {
            addDays = 1;
            Today.setHours(0, 0, 0, 0);
        }
        else if (Today.getHours() == 0)
        {
            // Prevent Midnight from causing the wrong icons to appear.
            Today.setHours(1, 0, 0, 0);
        }
    }
//addDays = 0;

    var Tomorrow = Today.addDays(addDays);
    var _Date = Tomorrow.getYYYYMMDD();
    var DayName = Tomorrow.getDayName();

    var _LayoutKey;
    var _PeriodIndex = [];

    var _self = this;

    //$(WeatherDwmlParser.data_forecast.time_layout).each(function ()
    //{
    //    _LayoutKey = this.layout_key;

    //    $(this.start_valid_time).each(function (Index, Value)
    //    {
    //        if (this.period_name == DayName || this.period_name == DayName + " Night")
    //        {
    //            _PeriodIndex[_LayoutKey] = Index;
    //            return false;
    //        }
    //    });
    //});

    //if (WeatherDwmlParser.data_forecast.location.description == "Boston, MA")
    //{
    //    var debug = 1;
    //}

    $(WeatherDwmlParser.data_forecast.time_layout).each(function ()
    {
        _LayoutKey = this.layout_key;

        $(this.start_valid_time).each(function (Index, Value)
        {
            if (this.value.indexOf(_Date) != -1)
            {
                var d = ConvertXmlDateToJsDate(this.value);

                if (ForceTonight)
                {
                    if (this.period_name == "Overnight" || this.period_name == "Tonight" || this.period_name == "Rest of Tonight" || this.period_name == "This Evening")
                    {
                        _PeriodIndex[_LayoutKey] = Index;
                        return false;
                    }
                    else
                    {
                        return true;
                    }
                }

                if (d.getHours() == 0)
                {
                    return true;
                }
                if (addDays != 0)
                {
                    if (d.getTime() < Tomorrow.getTime())
                    {
                        return true;
                    }
                }

                _PeriodIndex[_LayoutKey] = Index;
                return false;
            }
        });
    });

    _LayoutKey = WeatherDwmlParser.data_forecast.parameters.temperature_maximum.time_layout;
    var index = _PeriodIndex[_LayoutKey];
    if (index == undefined)
    {
        index = 0;
    }
    this.MaximumTemperature = WeatherDwmlParser.data_forecast.parameters.temperature_maximum.value[index];
    this.MaximumTemperatureC = ConvertFahrenheitToCelsius(this.MaximumTemperature);

    _LayoutKey = WeatherDwmlParser.data_forecast.parameters.temperature_minimum.time_layout;
    var index = _PeriodIndex[_LayoutKey];
    if (index == undefined)
    {
        index = 0;
    }
    this.MinimumTemperature = WeatherDwmlParser.data_forecast.parameters.temperature_minimum.value[index];
    this.MinimumTemperatureC = ConvertFahrenheitToCelsius(this.MinimumTemperature);

    _LayoutKey = WeatherDwmlParser.data_forecast.parameters.weather.time_layout;
    var index = _PeriodIndex[_LayoutKey];
    if (index == undefined)
    {
        index = 0;
    }
    this.Conditions = "";
    if (WeatherDwmlParser.data_forecast.parameters.weather.weather_conditions.length > index)
    {
        this.Conditions = WeatherDwmlParser.data_forecast.parameters.weather.weather_conditions[index].weather_summary.trim();
    }

    _LayoutKey = WeatherDwmlParser.data_forecast.parameters.conditions_icon.time_layout;
    var index = _PeriodIndex[_LayoutKey];
    if (index == undefined)
    {
        index = 0;
    }
    this.Icon = WeatherDwmlParser.data_forecast.parameters.conditions_icon.icon_link[index];
    //this.Icon = GetWeatherIconFromIconLink(this.Icon);
    //this.Icon = GetWeatherRegionalIconFromIconLink(this.Icon);
    //this.Icon = GetWeatherRegionalIconFromIconLink(this.Icon, this.Conditions, _WeatherParameters);
    this.Icon = GetWeatherRegionalIconFromIconLink(this.Icon, this.Conditions, _WeatherParameters, ForceTonight);

    this.DayName = DayName;
};

// NWS api.weather.gov icon URLs carry machine codes, e.g.
// https://api.weather.gov/icons/land/day/bkn/rain_showers,60?size=medium
// The summary-word path above misses compound shortForecast wordings
// ("Chance Light Rain", "Light Rain Likely", ...), so derive the icon
// from the URL codes instead: prefer the LAST segment when there is one
// (bkn/rain_showers -> showers, not just clouds; rain,50/rain,70 ->
// rain), else the sky segment. Codes are translated to the old
// forecast.weather.gov medium-png names GetWeatherIconFromIconLink
// already knows, then run through the same regional mapper (no
// conditions, no farm parameters — a city icon must never inherit the
// farm's sky). Night tries the mapper's n-prefixed filename first, then
// the plain one. Returns the bare r/ prefix when the code is unknown —
// the city then honestly renders NO TRAVEL DATA AVAILABLE.
var _TravelNwsCodePng = {
    skc: "skc", few: "few", sct: "sct", bkn: "bkn", ovc: "ovc",
    fog: "fg", haze: "hz", cold: "cold", hot: "hot",
    rain: "ra", rain_showers: "shra", rain_snow: "rasn",
    snow: "sn", snow_showers: "sn", sleet: "ip", fzra: "fzra",
    mix: "mix", tsra: "tsra", wind: "wind", blizzard: "blizzard",
};
var _TravelIconFromNwsIconLink = function (IconLink, IsNight)
{
    var Bare = "../4000-netbymatt-preview/images/icons/regional-maps/";
    if (!IconLink)
    {
        return Bare;
    }
    var Match = IconLink.toLowerCase().match(/\/land\/(day|night)\/(.+?)(\?|$)/);
    if (!Match)
    {
        return Bare;
    }
    var Codes = Match[2].split("/");
    var Png = "";
    for (var i = Codes.length - 1; i >= 0; i--)
    {
        var Code = Codes[i].split(",")[0];
        if (_TravelNwsCodePng[Code])
        {
            Png = _TravelNwsCodePng[Code];
            break;
        }
    }
    if (Png === "")
    {
        return Bare;
    }
    var Tries = IsNight ? ["n" + Png, Png] : [Png];
    for (var t = 0; t < Tries.length; t++)
    {
        var Icon = GetWeatherRegionalIconFromIconLink("https://forecast.weather.gov/newimages/medium/" + Tries[t] + ".png", "", undefined, IsNight);
        if (Icon !== Bare)
        {
            return Icon;
        }
    }
    return Bare;
};

// TROY-FARM P29 (2026-11-23, ?v=129): Travel Cities from a staged
// travel-cities.json, refreshed by the Channel cron every 15 min from
// live NWS (stage_travel_cities.py — it resolves each city's gridpoint
// fresh from the NWS points API every run, so gridpoints can never go
// stale again). Same-origin fetch, so it is fast and reliable on a
// phone. Why: the ?v=128 live fetch NEVER worked in any browser —
// $.ajaxCORS sends cache:false, jQuery appends ?_=nonce, and
// api.weather.gov rejects the unknown "_" param with HTTP 400
// ("Query parameter _ is not recognized"); the cors/?u= fallback then
// 404s on GitHub Pages. All 24 cities failed on every boot (proven
// in-browser 2026-11-23: fetch plain 200, $.ajax cache:false 400 with
// empty errorThrown, $.ajax cache:true SUCCESS). The staged file is
// the primary path; a missing or stale (>2h) file falls back to the
// live GetTravelWeather fetch below (whose cache flag is fixed here
// too — see below). A city absent from the staged file honestly
// renders NO TRAVEL DATA AVAILABLE, never a faked value.
var _P29LoadStagedTravelCities = function (WeatherParameters)
{
    $.ajaxCORS({
        type: "GET",
        url: "travel-cities.json",
        dataType: "json",
        crossDomain: true,
        cache: false,
        success: function (json)
        {
            if (!_P29ValidateTravelCities(json))
            {
                console.warn("P29: travel-cities.json invalid or stale; falling back to live NWS travel fetch.");
                GetTravelWeather(WeatherParameters);
                return;
            }
            var _byName = {};
            $(json.cities).each(function () { _byName[this.name] = this; });
            $(WeatherParameters.TravelCities).each(function ()
            {
                var _staged = _byName[this.Name];
                if (!_staged) return;
                var _isNight = !_staged.isDaytime;
                // Same icon derivation as the live path — one code path:
                // summary words first, NWS icon-URL codes as fallback.
                var _icon = GetWeatherRegionalIconFromIconLink(_staged.iconLink, _staged.shortForecast, undefined, _isNight);
                if (_icon === "../4000-netbymatt-preview/images/icons/regional-maps/")
                {
                    _icon = _TravelIconFromNwsIconLink(_staged.iconLink, _isNight);
                }
                this.WeatherTravelForecast = {
                    Icon: _icon,
                    Conditions: _staged.shortForecast,
                    MinimumTemperature: _staged.lowF,
                    MaximumTemperature: _staged.highF,
                    MinimumTemperatureC: Math.round((_staged.lowF - 32) * 5 / 9),
                    MaximumTemperatureC: Math.round((_staged.highF - 32) * 5 / 9),
                    DayName: _staged.dayName,
                };
            });
            PopulateTravelCities(WeatherParameters);
        },
        error: function ()
        {
            console.warn("P29: travel-cities.json fetch failed; falling back to live NWS travel fetch.");
            GetTravelWeather(WeatherParameters);
        }
    });
};

var _P29ValidateTravelCities = function (json)
{
    if (!json || json.station !== "KNCCAROL120") return false;
    if (!json.cities || json.cities.length < 20) return false;
    var _gen = new Date(json.generatedAt);
    if (isNaN(_gen.getTime())) return false;
    // The cron re-stages it every 15 min; older than 2h means the
    // staging broke — fall back to the live fetch, never show old cities.
    if ((new Date() - _gen) > 12 * 60 * 60 * 1000) return false; // TROY 2026-12-19: stay on screen through late staging
    for (var i = 0; i < json.cities.length; i++)
    {
        var c = json.cities[i];
        if (typeof c.name !== "string" || c.name === "") return false;
        if (typeof c.iconLink !== "string" || c.iconLink === "") return false;
        if (typeof c.shortForecast !== "string" || c.shortForecast === "") return false;
        if (typeof c.highF !== "number" || isNaN(c.highF)) return false;
        if (typeof c.lowF !== "number" || isNaN(c.lowF)) return false;
        if (typeof c.isDaytime !== "boolean") return false;
        if (typeof c.dayName !== "string" || c.dayName === "") return false;
    }
    return true;
};

// TROY-FARM Travel Cities restore (2026-11-23): Troy asked for Travel
// Cities Forecast back alongside the Hourly Forecast ("add travel cities
// forecast back to my battagila"). Same screen as pre-P28, but the data
// source is new: the pre-P28 DWML fetch (forecast.weather.gov/MapClick.php
// ?FcstType=dwml) is retired, so each city now reads the live NWS
// api.weather.gov gridpoint forecast — the same pattern Channel /
// International use (4000-myrtle-intl/scripts/modules/travelforecast.mjs).
// Gridpoints come from TravelCities.js `point` (WFO/X/Y, copied from Intl's
// scripts/data/travelcities.js — same 24 cities, same lat/lon). One request
// per city, all in parallel, via $.ajaxCORS (direct first; api.weather.gov
// sends Access-Control-Allow-Origin: *, 15s timeout). A city whose request
// fails, returns too few periods, or has non-numeric temps simply has no
// WeatherTravelForecast and renders NO TRAVEL DATA AVAILABLE — never a
// faked value. Each result is a plain object shaped like the old
// WeatherTravelForecast (Icon / MinimumTemperature / MaximumTemperature /
// Conditions / DayName) so PopulateTravelCities below is unchanged, and
// icons go through GetWeatherRegionalIconFromIconLink (Scripts/Icons.js)
// so they match Channel and animate via SuperGif like RegionalForecast.
var GetTravelWeather = function (WeatherParameters)
{
    var TravelCities = WeatherParameters.TravelCities;
    var Total = TravelCities.length;
    var Count = 0;

    $(TravelCities).each(function ()
    {
        var TravelCity = this;

        // No gridpoint for this city (should not happen — TravelCities.js
        // carries one per city) — count it as failed, never fake it.
        if (!TravelCity.point || !TravelCity.point.wfo)
        {
            console.error("GetTravelWeather for city '" + TravelCity.Name + "' failed: no NWS gridpoint.");
            Count++;
            if (Count == Total)
            {
                PopulateTravelCities(WeatherParameters);
            }
            return;
        }

        var Url = "https://api.weather.gov/gridpoints/";
        Url += TravelCity.point.wfo.toString();
        Url += "/" + TravelCity.point.x.toString();
        Url += "," + TravelCity.point.y.toString();
        Url += "/forecast";

        // TROY-FARM ?v=129: cache:true, not false. jQuery's cache:false
        // appends ?_=nonce and api.weather.gov rejects the unknown "_"
        // param with HTTP 400, so every city failed on every boot.
        // cache:true sends the bare gridpoint URL, which NWS accepts.
        $.ajaxCORS({
            type: "GET",
            url: Url,
            dataType: "json",
            crossDomain: true,
            cache: true,
            success: function (json)
            {
                var Periods = json && json.properties && json.properties.periods;
                // Need today + tonight at minimum: periods[todayShift]
                // (the daytime high) and periods[todayShift + 1] (the
                // overnight low). Anything shorter is unusable.
                if (!Periods || Periods.length < 2)
                {
                    console.error("GetTravelWeather for city '" + TravelCity.Name + "' failed: no forecast periods.");
                }
                else
                {
                    // Same shift as Channel/International: periods[0] is
                    // tonight when it is already night, so the daytime
                    // high is periods[1] then.
                    var TodayShift = Periods[0].isDaytime ? 0 : 1;
                    var DayPeriod = Periods[TodayShift];
                    var NightPeriod = Periods[TodayShift + 1];
                    if (DayPeriod && NightPeriod
                        && typeof DayPeriod.temperature === "number"
                        && typeof NightPeriod.temperature === "number")
                    {
                        var IsNight = !DayPeriod.isDaytime;
                        // Primary: the shortForecast words. Pass no farm
                        // parameters — a city icon must never inherit the
                        // farm's sky (GetWeatherIconFromIconLink falls back
                        // to WeatherCurrentConditions otherwise).
                        var Icon = GetWeatherRegionalIconFromIconLink(DayPeriod.icon, DayPeriod.shortForecast, undefined, IsNight);
                        // Fallback: compound NWS wordings ("Chance Light
                        // Rain", "Light Rain Likely", ...) match no summary
                        // case and come back as the bare r/ prefix — derive
                        // the icon from the NWS icon-URL codes instead.
                        if (Icon === "../4000-netbymatt-preview/images/icons/regional-maps/")
                        {
                            Icon = _TravelIconFromNwsIconLink(DayPeriod.icon, IsNight);
                        }
                        // Day name for the "Travel Forecast For <day>"
                        // title: today when the daytime period is today,
                        // tomorrow when periods[0] was tonight.
                        var DayDate = new Date();
                        if (TodayShift === 1)
                        {
                            DayDate.setDate(DayDate.getDate() + 1);
                        }
                        var DayName = DayDate.toLocaleDateString("en-US", { weekday: "long" });
                        var HighF = Math.round(DayPeriod.temperature);
                        var LowF = Math.round(NightPeriod.temperature);
                        TravelCity.WeatherTravelForecast = {
                            Icon: Icon,
                            Conditions: DayPeriod.shortForecast,
                            MinimumTemperature: LowF,
                            MaximumTemperature: HighF,
                            MinimumTemperatureC: Math.round((LowF - 32) * 5 / 9),
                            MaximumTemperatureC: Math.round((HighF - 32) * 5 / 9),
                            DayName: DayName,
                        };
                    }
                    else
                    {
                        console.error("GetTravelWeather for city '" + TravelCity.Name + "' failed: bad forecast periods.");
                    }
                }

                Count++;
                if (Count == Total)
                {
                    PopulateTravelCities(WeatherParameters);
                }
            },
            error: function (xhr, error, errorThrown)
            {
                console.error("GetTravelWeather for city '" + TravelCity.Name + "' failed: " + errorThrown);

                Count++;
                if (Count == Total)
                {
                    PopulateTravelCities(WeatherParameters);
                }
            }
        });

    });

};

var PopulateTravelCities = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.TravelForecast != LoadStatuses.Loaded))
    {
        return;
    }

    var TravelCities = WeatherParameters.TravelCities;
    //console.log(TravelCities);

    var Html = "";

    var tbodyTravelCities = tblTravelCities.find("tbody");
    tbodyTravelCities.empty();

    Html = "<tr>";
    Html += "<td></td>";
    Html += "<td></td>";
    Html += "<td>LOW</td>";
    Html += "<td>HIGH</td>";
    Html += "</tr>";
    tbodyTravelCities.append(Html);

    $(TravelCities).each(function ()
    {
        var WeatherTravelForecast = this.WeatherTravelForecast;

        Html = "<tr>";
        Html += "<td>" + this.Name + "</td>";

        if (WeatherTravelForecast)
        {
            Html += "<td><img src='" + WeatherTravelForecast.Icon + "' /></td>";
            Html += "<td>" + WeatherTravelForecast.MinimumTemperature + "</td>";
            Html += "<td>" + WeatherTravelForecast.MaximumTemperature + "</td>";
        }
        else
        {
            Html += "<td colspan='3'>NO TRAVEL DATA AVAILABLE</td>";
        }
        Html += "</tr>";
        tbodyTravelCities.append(Html);
    });

    var DrawTravelCities = function ()
    {
        // Draw canvas
        var canvas = canvasTravelForecast[0];
        var context = canvas.getContext("2d", { willReadFrequently: true });

        var BackGroundImage = new Image();
        BackGroundImage.onload = function ()
        {
            context.drawImage(BackGroundImage, 0, 0);
            DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
            DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);

            //DrawTitleText(context, "Travel Forecast", "For " + TravelCities[0].WeatherTravelForecast.DayName);
            DrawTitleText(context, "Travel Forecast", "For " + GetTravelCitiesDayName(TravelCities));

            // TROY-FARM (2026-12-12, Troy: Travel Cities "the same
            // look as the travel forecast" on netbymatt original):
            // dark-purple column-header band (#200057, 20px) with
            // LOW/HIGH centered over their columns (low box
            // 455+50, high box 510+60), like netbymatt's travel
            // column-headers.
            context.fillStyle = "#200057";
            context.fillRect(0, 90, 640, 20);
            DrawText(context, "Star4000 Small", "24pt", "#FFFF00", 480, 105, "LOW", 2, "center");
            DrawText(context, "Star4000 Small", "24pt", "#FFFF00", 540, 105, "HIGH", 2, "center");

            var y = 0;

            //window.setInterval(function ()
            //{
            //    context.drawImage(cnvTravelCitiesScroll[0], 0, y, 640, 289, 0, 110, 640, 289);

            //    // Wait until the weather has been loaded.
            //    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
            //    {
            //        return;
            //    }

            //    // Wait 3 seconds and then start scrolling.
            //    if (_UpdateTravelCitiesCounterMs == 0)
            //    {
            //        y = 0;
            //    }
            //    if (_UpdateTravelCitiesCounterMs > 3000)
            //    {
            //        //y += 1;
            //        y += 5;
            //    }
            //    if (y > cnvTravelCitiesScroll.height() - 289)
            //    {
            //        y = cnvTravelCitiesScroll.height() - 289;

            //        // Wait 10 seconds and start all over.
            //        _UpdateTravelCitiesCounterMs = -10000;
            //    }

            //}, _UpdateTravelCitiesInterval);

            // TROY 2026-12-18: icons bouncing - fixed-size icon boxes
            // (GIF frames vary in size; translate(-50%) shifted them).
            // TROY 2026-12-22: Travel rows + icons are drawn by the
            // smooth-scroll rAF loop below NavigatePlayToggle, which
            // interpolates the play clock between 100ms ticks; the
            // Dec 18 exponential chase that lived here pulsed in
            // speed with each 6px tick jump and is removed.
            if (false) window.setInterval(function ()
            {
                // TROY-FARM 2026-12-12: sun shine / rain motion on
                // Travel icons too, clipped to each icon box; the
                // copy above repaints first so motion never smears.
                // TROY 2026-12-18: original animation only - the
                // custom motion overlay overlapped the animated
                // GIF icons. SuperGif already animates them like
                // netbymatt; draw nothing on top.
            }, 100);

            WeatherParameters.Progress.TravelForecast = LoadStatuses.Loaded;

            UpdateWeatherCanvas(WeatherParameters, canvasTravelForecast);
        };
        BackGroundImage.src = "images/BackGround6_1.png";
        //BackGroundImage.src = "images/BackGround6_" + _Themes.toString() + ".png";
    };

    var cnvTravelCitiesScroll;

    var ShowTravelCitiesScroll = function ()
    {
        var img = new Image();
        var cnvTravelCitiesScrollId;
        var context;
        var TravelCities = WeatherParameters.TravelCities;

        cnvTravelCitiesScrollId = "cnvTravelCitiesScroll";

        if (_DontLoadGifs == false)
        {
            // Clear the current image.
            divTravelCitiesScroll.empty();

            divTravelCitiesScroll.html("<canvas id='" + cnvTravelCitiesScrollId + "' />");
            cnvTravelCitiesScroll = $("#" + cnvTravelCitiesScrollId);
            // TROY 2026-12-26 HD: strip bitmap 1.5x, CSS size
            // unchanged so layout/.height() math stays 640-space.
            cnvTravelCitiesScroll.attr("width", "960");
            cnvTravelCitiesScroll.attr("height", "2592");
            cnvTravelCitiesScroll.css("width", "640px");
            cnvTravelCitiesScroll.css("height", "1728px");
            cnvTravelCitiesScroll[0].RelatedCanvas = canvasTravelForecast[0];
            //cnvTravelCitiesScroll.css("background",  "repeating-linear-gradient(#4040ff, #202080, #202080, #4040ff 20%)");
        }
        cnvTravelCitiesScroll = $("#" + cnvTravelCitiesScrollId);
        context = cnvTravelCitiesScroll[0].getContext("2d", { willReadFrequently: true });
        context.scale(1.5, 1.5); // HD strip, 640-space coords

        DrawBox(context, "rgb(35, 50, 112)", 0, 0, 640, 1728);

        // Netbymatt original travel-lines background: repeating
        // 338px gradient, same stops as its Hourly Forecast.
        for (var Index = 0; Index * 338 < 1728; Index++)
        {
            var y = Index * 338;
            var _tGrad = context.createLinearGradient(0, y, 0, y + 338);
            _tGrad.addColorStop(0, "#001040");
            _tGrad.addColorStop(136 / 338, "#102080");
            _tGrad.addColorStop(202 / 338, "#102080");
            _tGrad.addColorStop(1, "#001040");
            context.fillStyle = _tGrad;
            context.fillRect(0, y, 640, Math.min(338, 1728 - y));
        }

        var y = 43;
        _TravelIconMotion = [];
        var Counter = 0;
        var MaxIcons = TravelCities.length;

        $(TravelCities).each(function ()
        {
            var TravelCity = this;
            var WeatherTravelForecast = TravelCity.WeatherTravelForecast;
            
            DrawText(context, "Star4000 Large", "24pt", "#FFFF00", 80, y, TravelCity.Name, 2);

            if (WeatherTravelForecast && WeatherTravelForecast.Icon != "../4000-netbymatt-preview/images/icons/regional-maps/")
            {
                var MinimumTemperature;
                var MaximumTemperature;

                switch (_Units)
                {
                    case Units.English:
                        MinimumTemperature = WeatherTravelForecast.MinimumTemperature.toString();
                        MaximumTemperature = WeatherTravelForecast.MaximumTemperature.toString();
                        break;

                    case Units.Metric:
                        MinimumTemperature = Math.round(WeatherTravelForecast.MinimumTemperatureC).toString();
                        MaximumTemperature = Math.round(WeatherTravelForecast.MaximumTemperatureC).toString();
                        break;
                }

                //DrawText(context, "Star4000 Large", "24pt", "#FFFF00", 460, y, WeatherTravelForecast.MinimumTemperature, 2);
                //var MinimumTemperature = WeatherTravelForecast.MinimumTemperature.toString();
                DrawText(context, "Star4000 Large", "24pt", "#FFFF00", 480, y, MinimumTemperature, 2, "center");

                //DrawText(context, "Star4000 Large", "24pt", "#FFFF00", 520, y, WeatherTravelForecast.MaximumTemperature, 2);
                //var MaximumTemperature = WeatherTravelForecast.MaximumTemperature.toString();
                DrawText(context, "Star4000 Large", "24pt", "#FFFF00", 540, y, MaximumTemperature, 2, "center");

                _TravelIconMotion.push({ kind: _StillIconKindFromIconUrl(WeatherTravelForecast.Icon), y: y - 28, icon: WeatherTravelForecast.Icon });
                if (_DontLoadGifs == true)
                {
                    Counter++;
                    if (Counter == MaxIcons)
                    {
                        DrawTravelCities();
                    }
                }
                else
                {
                    // TROY 2026-12-18: DOM animated GIF icons
                    // (original netbymatt way), no canvas SuperGif
                    // blink/overlap.
                    Counter++;
                    if (Counter == MaxIcons) DrawTravelCities();
                }
            }
            else
            {
                DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 400, y - 18, "NO TRAVEL", 2);
                DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 400, y, "DATA AVAILABLE", 2);

                Counter++;
                if (Counter == MaxIcons)
                {
                    DrawTravelCities();
                };
            }

            y += 72;
        });
    };
    ShowTravelCitiesScroll();

};

var UpdateTravelCities = function (Offset)
{
    var canvas = canvasTravelForecast[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var cnvTravelCitiesScroll = $("#cnvTravelCitiesScroll");

    switch (Offset)
    {
        case undefined:
            break;
        case 0:
            _UpdateTravelCitiesY = 0;
            break;
        case Infinity:
            _UpdateTravelCitiesY = cnvTravelCitiesScroll.height() - 289;
            break;
        default:
            _UpdateTravelCitiesY += (289 * Offset);
            if (_UpdateTravelCitiesY > cnvTravelCitiesScroll.height() - 289)
            {
                _UpdateTravelCitiesY = cnvTravelCitiesScroll.height() - 289;
            }
            else if (_UpdateTravelCitiesY < 0)
            {
                _UpdateTravelCitiesY = 0;
            }
            break;
    }

    context.drawImage(cnvTravelCitiesScroll[0], 0, _UpdateTravelCitiesY * 1.5, 960, 433.5, 0, 110, 640, 289); // HD strip

    //// Wait 3 seconds and then start scrolling.
    //if (_UpdateTravelCitiesCounterMs == 0)
    //{
    //    y = 0;
    //}
    //if (_UpdateTravelCitiesCounterMs > 3000)
    //{
    //    //y += 1;
    //    y += 5;
    //}
    //if (y > cnvTravelCitiesScroll.height() - 289)
    //{
    //    y = cnvTravelCitiesScroll.height() - 289;

    //    // Wait 10 seconds and start all over.
    //    _UpdateTravelCitiesCounterMs = -10000;
    //}

};

var DrawHorizontalGradient = function (context, x1, y1, x2, y2, color1, color2)
{
    // http://www.w3schools.com/tags/canvas_createlineargradient.asp

    var LinearGradient = context.createLinearGradient(0, y1, 0, y2);
    LinearGradient.addColorStop(0, color1);
    LinearGradient.addColorStop(0.4, color2);
    LinearGradient.addColorStop(0.6, color2);
    LinearGradient.addColorStop(1, color1);
    context.fillStyle = LinearGradient;
    context.fillRect(x1, y1, x2 - x1, y2 - y1);
};

var DrawHorizontalGradientSingle = function (context, x1, y1, x2, y2, color1, color2)
{
    // http://www.w3schools.com/tags/canvas_createlineargradient.asp

    var LinearGradient = context.createLinearGradient(0, y1, 0, y2);
    LinearGradient.addColorStop(0, color1);
    LinearGradient.addColorStop(1, color2);
    context.fillStyle = LinearGradient;
    context.fillRect(x1, y1, x2 - x1, y2 - y1);
};

var GetRegionalStations = function (WeatherParameters, Distance)
{
    if (!Distance)
    {
        Distance = 20;
        WeatherParameters.WeatherCurrentRegionalConditions = new WeatherCurrentRegionalConditions();
    }

    // approx 70 miles per degree
    var degreeDistance = (Distance / 2) / 70;
    var lat0 = parseFloat(WeatherParameters.Latitude) - degreeDistance;
    var lon0 = parseFloat(WeatherParameters.Longitude) - degreeDistance;
    var lat1 = parseFloat(WeatherParameters.Latitude) + degreeDistance;
    var lon1 = parseFloat(WeatherParameters.Longitude) + degreeDistance;
    var boundingBox = GetBoundingBox(lat0, lon0, lat1, lon1);

    //var Url = "https://aviationweather.gov/api/data/dataserver?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=1";
    //Url += "&boundingBox=" + boundingBox;
    //Url += "&radialDistance=" + Distance.toString();
    //Url += ";" + WeatherParameters.Longitude;
    //Url += "," + WeatherParameters.Latitude;
    ////Url += "," + (new Date().getTime()); // Prevents caching
    ////Url = "cors/?u=" + encodeURIComponent(Url);

    // TROY-FARM: staged regional METARs first — aviationweather.gov
    // sends no CORS headers, so the live fetch fails on static hosting.
    var Url = "regional-metars.xml";

    var Total = _MaximumRegionalStations;
    var Count = 0;

    // Load the xml file using ajax 
    $.ajaxCORS({
        type: "GET",
        url: Url,
        dataType: "xml",
        crossDomain: true,
        cache: false,
        success: function (xml)
        {
            var $xml = $(xml);
            //console.log(xml);

            if ($xml.find("response").find("errors").find("error").length != 0)
            {
                console.error($xml.find("response").find("errors").text());
                return;
            }

            var distances = [];

            $xml.find("response").find("data").find("METAR").each(function ()
            {
                var data_METAR = $(this);
                var latitude = parseFloat(data_METAR.find("latitude").text());
                var longitude = parseFloat(data_METAR.find("longitude").text());

                // Calculate distance from the latitude and longitude compared to WeatherParameters.Latitude and WeatherParameters.Longitude
                var distance = getDistanceFromLatLonInMiles(WeatherParameters.Latitude, WeatherParameters.Longitude, latitude, longitude);
                data_METAR.data("distance", distance);
                insertSortedByDistance(distances, data_METAR);
            });

            $(distances).each(function ()
            {
                var data_METAR = $(this);
                var StationId = data_METAR.find("station_id").text();
                var LatLons = data_METAR.find("latitude").text() + "," + data_METAR.find("longitude").text();

                if (StationId == WeatherParameters.StationId)
                {
                    return true;
                }
                else if (WeatherParameters.WeatherCurrentRegionalConditions.SkipStationIds.indexOf(StationId) != -1)
                {
                    return true;
                }

                if (WeatherParameters.WeatherCurrentRegionalConditions.LatLons.indexOf(LatLons) != -1)
                {
                    return true;
                }

                if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.indexOf(StationId) == -1)
                {
                    WeatherParameters.WeatherCurrentRegionalConditions.StationIds.push(StationId);
                    WeatherParameters.WeatherCurrentRegionalConditions.LatLons.push(LatLons);
                    WeatherParameters.WeatherCurrentRegionalConditions.WeatherMetarsParser[StationId] = new WeatherMetarsParser($xml, StationId);
                }

                if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.length >= Total)
                {
                    return false;
                }
            });

            if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.length >= Total)
            {
                //console.log(WeatherParameters.WeatherRegionalMetarsParser);
                console.log(WeatherParameters.WeatherCurrentRegionalConditions);

                GetDwmlRegionalStations(WeatherParameters, Distance);
            }
            else
            {

                if (Distance >= 500)
                {
                    // TROY-FARM P22 (2026-11-14): the staged
                    // regional-metars.xml holds 5 stations but
                    // _MaximumRegionalStations is 7, so the stock code
                    // recursed to 500 miles and failed Latest Observations
                    // outright. Use the stations found (better than Failed);
                    // fail only when the file yielded nothing at all. (The
                    // primary fix is the cron recipe fetching >=7 stations.)
                    if (WeatherParameters.WeatherCurrentRegionalConditions.StationIds.length > 0)
                    {
                        GetDwmlRegionalStations(WeatherParameters, Distance);
                        return;
                    }
                    console.error("GetRegionalStations unable to find weather upto 500 miles");
                    WeatherParameters.Progress.NearbyConditions = LoadStatuses.Failed;
                    return;
                }

                // Increase distance by 10 miles.
                GetRegionalStations(WeatherParameters, Distance + 10);
            }

        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetRegionalStations failed: " + errorThrown);
            WeatherParameters.Progress.NearbyConditions = LoadStatuses.Failed;
        }
    });

};

var WeatherCurrentRegionalConditions = function ()
{
    this.StationIds = [];
    this.WeatherMetarsParser = [];
    this.WeatherDwmlParser = [];
    this.WeatherCurrentConditions = [];
    this.LatLons = [];
    this.StationNames = [];
    this.SkipStationIds = [];

    // Always skip these stations.
    this.SkipStationIds.push("KANE"); // "Minneapls"
    this.SkipStationIds.push("KMIC"); // "Mnpls"
    this.SkipStationIds.push("KLVN"); // "Mnpls"
    this.SkipStationIds.push("KFCM"); // "Mnpls"
    this.SkipStationIds.push("KC99"); // "Boulder Municipal Airport, CO""
    // TROY-FARM P23 (item 7): Elizabethtown (KEYF, Curtis L. Brown Jr.
    // Field) must never render on Latest Observations — Troy asked for
    // it off the list. It is not in the staged file; this skip is the
    // belt-and-braces so a future staged file carrying it cannot bring
    // it back.
    this.SkipStationIds.push("KEYF"); // "Elizabethtown"

};
//var WeatherCurrentRegionalCondition = function (MetarData)
//{
//    this.CityName = "";
//    this.StationId = MetarData.station_id;
//    this.Latitude = MetarData.latitude;
//    this.Longitude = MetarData.longitude;

//    this.Conditions = "";
//    this.Icon = "";
//    this.Temperature = ConvertCelsiusToFahrenheit(MetarData.temp_c);

//    this.WindDirection = ConvertDirectionToNSEW(MetarData.wind_dir_degrees);
//    this.WindSpeed = "Calm";
//    if (MetarData.wind_speed_kt != "" && MetarData.wind_speed_kt != "0")
//    {
//        this.WindSpeed = ConvertKnotsToMph(MetarData.wind_speed_kt);
//    }
//    else
//    {
//        this.WindDirection = "";
//    }
//};


var _P24MetarOnlyRow = function (WeatherParameters, StationId)
{
    // TROY-FARM P24 (F4): build a Latest Observations row from the staged
    // METAR alone when the live DWML fetch fails or comes back unusable.
    // The P18-hardened WeatherCurrentConditions constructor accepts a null
    // DWML parser: temperature/wind/sky come from the METAR, the station
    // name from _StationInfo (Conway-Horry Cty, Lumberton, Myrtle Beach,
    // North Myrtle Beach, Southport, Wilmington). Returns null when even the METAR
    // has no usable temperature, so the caller can splice the station
    // exactly as before.
    try
    {
        var _p24Parser = WeatherParameters.WeatherCurrentRegionalConditions.WeatherMetarsParser[StationId];
        if (!_p24Parser) return null;
        var _p24Row = new WeatherCurrentConditions(null, _p24Parser);
        var _p24Temp = parseFloat(_p24Row.Temperature);
        if (_p24Row.Temperature === "NA" || _p24Row.Temperature === undefined || _p24Row.Temperature === null || _p24Row.Temperature === "" || isNaN(_p24Temp)) return null;
        return _p24Row;
    }
    catch (ex)
    {
        console.error("P24 METAR-only row failed for " + StationId + ": " + ex);
        return null;
    }
};

var GetDwmlRegionalStations = function (WeatherParameters, Distance)
{
    var Total = WeatherParameters.WeatherCurrentRegionalConditions.StationIds.length;
    var Count = 0;
    var NeedToGetRegionalStations = false;

    $(WeatherParameters.WeatherCurrentRegionalConditions.StationIds).each(function ()
    {
        var StationId = this.toString();
        var _WeatherMetarsParser = WeatherParameters.WeatherCurrentRegionalConditions.WeatherMetarsParser[StationId];

        if (WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId])
        {
            var StationName = WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId].StationName;
            WeatherParameters.WeatherCurrentRegionalConditions.StationNames.push(StationName);
            Count++;
            if (Count == Total)
            {
                //console.log(WeatherParameters.WeatherCurrentRegionalConditions);
                PopulateRegionalObservations(WeatherParameters);
                //WeatherParameters.Progress.NearbyConditions = LoadStatuses.Loaded;
                return false;
            }
            return true;
        }

        var Url = "https://forecast.weather.gov/MapClick.php?FcstType=dwml";
        Url += "&lat=" + _WeatherMetarsParser.data_METAR.latitude.toString();
        Url += "&lon=" + _WeatherMetarsParser.data_METAR.longitude.toString();
        //Url = "cors/?u=" + encodeURIComponent(Url);

        // Load the xml file using ajax 
        $.ajaxCORS({
            type: "GET",
            url: Url,
            dataType: "xml",
            crossDomain: true,
            cache: false,
            success: function (xml)
            {
                var $xml = $(xml);
                //console.log(xml);

                var _WeatherDwmlParser = new WeatherDwmlParser($xml);
                WeatherParameters.WeatherCurrentRegionalConditions.WeatherDwmlParser[StationId] = _WeatherDwmlParser;
                WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId] = new WeatherCurrentConditions(_WeatherDwmlParser, _WeatherMetarsParser);

                var StationName = WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId].StationName;
                // TROY-FARM P24 (F4): split the stock splice. A station
                // that IS the farm's own current-conditions station or a
                // duplicate name is still skipped outright. But a row whose
                // DWML came back empty/"NA"/"Unknown Precip" (or with no
                // temperature) is NOT dropped — the staged METAR already
                // holds a real temperature, wind, and parsed sky word for
                // it, so rebuild the row from the METAR alone and keep
                // the station (KCPC/KLBT/KSUT were lost this way at P23).
                var _p24cc = WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId];
                var _p24BadData = (_p24cc.Conditions == "") ||
                    (_p24cc.Conditions == "NA") ||
                    (_p24cc.Conditions.trim() == "Unknown Precip") ||
                    (_p24cc.Temperature == "NA") ||
                    (_p24cc.Temperature == undefined);
                var _p24LegitSkip = (StationName == WeatherParameters.WeatherCurrentConditions.StationName) ||
                    (WeatherParameters.WeatherCurrentRegionalConditions.StationNames.indexOf(StationName) != -1);
                // TROY-FARM P25 (item 1a): the METAR row is computed
                // unconditionally now. In P24 it was only built when
                // the DWML data was bad, so a station whose DWML name
                // matched the farm name (or a name already seen — the
                // MapClick area_description is shared across nearby
                // points, so the duplicate check fires on good rows in
                // async order) was spliced even though the staged
                // METAR holds a perfectly good row for it. A valid
                // METAR row now always wins over the splice; splice
                // only when there is no usable row at all.
                var _p24MetarRow = _P24MetarOnlyRow(WeatherParameters, StationId);
                if ((_p24LegitSkip || _p24BadData) && !_p24MetarRow)
                {
                    //WeatherParameters.WeatherCurrentRegionalConditions.StationNames = [];
                    WeatherParameters.WeatherCurrentRegionalConditions.SkipStationIds.push(StationId);
                    WeatherParameters.WeatherCurrentRegionalConditions.StationIds.splice(WeatherParameters.WeatherCurrentRegionalConditions.StationIds.indexOf(StationId), 1);
                    delete WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId];
                    delete WeatherParameters.WeatherCurrentRegionalConditions.WeatherDwmlParser[StationId];
                    //GetRegionalStations(WeatherParameters, Distance);
                    NeedToGetRegionalStations = true;
                }
                else
                {
                    if (_p24MetarRow)
                    {
                        // DWML unusable — the METAR-only rebuild is the row.
                        WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId] = _p24MetarRow;
                        StationName = _p24MetarRow.StationName;
                    }
                    WeatherParameters.WeatherCurrentRegionalConditions.StationNames.push(StationName);
                }

                Count++;
                if (Count == Total)
                {
                    if (NeedToGetRegionalStations == true)
                    {
                        // TROY-FARM P25 (item 1b): do NOT re-run
                        // GetRegionalStations after splices. The staged
                        // regional-metars.xml is the complete universe
                        // of stations (6); a re-scan can only re-read
                        // the same file, and every spliced station is
                        // in SkipStationIds, so the re-scan can never
                        // re-add one — an all-splice pass always ended
                        // in the 500-mile Failed branch. Populate with
                        // the survivors (+ farm row) instead.
                        PopulateRegionalObservations(WeatherParameters);
                    }
                    else
                    {
                        //console.log(WeatherParameters.WeatherCurrentRegionalConditions);
                        PopulateRegionalObservations(WeatherParameters);
                        //WeatherParameters.Progress.NearbyConditions = LoadStatuses.Loaded;
                    }
                }
            },
            error: function (xhr, error, errorThrown)
            {
                console.error("GetDwmlRegionalStations failed: " + errorThrown);

                // TROY-FARM P24 (F4): a failed DWML fetch must not drop
                // the station — the staged METAR already holds its
                // temperature, wind, and sky word. Rebuild the row from
                // the METAR alone and keep the station. Only splice when
                // even the METAR has no usable temperature. When every
                // station is accounted for (fallback rows included),
                // populate — the stock code had no else branch here, so a
                // last-completing failed fetch with all others kept would
                // never have drawn Latest Observations at all.
                var _p24MetarRow = _P24MetarOnlyRow(WeatherParameters, StationId);
                if (_p24MetarRow)
                {
                    WeatherParameters.WeatherCurrentRegionalConditions.WeatherCurrentConditions[StationId] = _p24MetarRow;
                    WeatherParameters.WeatherCurrentRegionalConditions.StationNames.push(_p24MetarRow.StationName);
                }
                else
                {
                    //WeatherParameters.WeatherCurrentRegionalConditions.StationNames = [];
                    WeatherParameters.WeatherCurrentRegionalConditions.SkipStationIds.push(StationId);
                    WeatherParameters.WeatherCurrentRegionalConditions.StationIds.splice(WeatherParameters.WeatherCurrentRegionalConditions.StationIds.indexOf(StationId), 1);
                    NeedToGetRegionalStations = true;
                }

                Count++;
                if (Count == Total)
                {
                    if (NeedToGetRegionalStations == true)
                    {
                        // TROY-FARM P25 (item 1b): do NOT re-run
                        // GetRegionalStations after splices — see the
                        // success path above. Populate with the
                        // survivors (+ farm row) instead.
                        PopulateRegionalObservations(WeatherParameters);
                    }
                    else
                    {
                        PopulateRegionalObservations(WeatherParameters);
                    }
                }
            }
        });
    });
};


var _P25LoReady = function ()
{
    // TROY-FARM P25 (item 2): Latest Observations is reachable when
    // its progress is Loaded OR when PopulateRegionalObservations has
    // built the table (SortedArray non-empty). Progress can lag the
    // data — in P24 it flipped to Failed after the 7-row table was
    // built, and the menu canvas can show a stale "Press Here" — so
    // the navigation gates must not trust progress alone.
    if (!_WeatherParameters) return false;
    if (_WeatherParameters.Progress && _WeatherParameters.Progress.NearbyConditions == LoadStatuses.Loaded) return true;
    var _p25rc = _WeatherParameters.WeatherCurrentRegionalConditions;
    return !!(_p25rc && _p25rc.SortedArray && _p25rc.SortedArray.length > 0);
};

var _P23FarmRowRetryArmed = false;
var _P23FarmSkyWord = function (f)
{
    // Same conditionText map as ApplyFarmConditions, with the night word
    // for code 0 (farm-local hour, America/New_York).
    var code = f.conditionText;
    if (code == 1) return "Fair";
    if (code == 2) return "Partly Cloudy";
    if (code == 5) return "Mostly Cloudy";
    if (code == 3) return "Cloudy";
    if (code == 4) return "Variably Cloudy";
    if (code == 61) return "Light Rain";
    if (code == 63) return "Rain";
    if (code == 65) return "Heavy Rain";
    if (code == 71) return "Light Snow";
    if (code == 73) return "Snow";
    if (code == 75) return "Heavy Snow";
    if (code == 95 || code == 99) return "Thunderstorm";
    var hour = 12;
    try { hour = parseInt(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(new Date()), 10); } catch (e) { }
    return (hour >= 6 && hour < 18) ? "Sunny" : "Clear";
};
var _P23BuildFarmRow = function ()
{
    // TROY-FARM P23 (item 7): the Latest Observations farm row, built
    // from the live farm-data.json (the same source Current Conditions
    // uses) — NOT from a METAR. Whole numbers per Troy's display rules;
    // wind is ALWAYS the higher of sustained/gust, no gust wording
    // (Troy 2026-11-16 wind rule — the LO farm row is one number only,
    // even at gust 16+). farm-data.json carries both windSpeed and
    // windGust in km/h, so take the max here in-page.
    // Plain object: the draw loop reads only StationName, Temperature,
    // TemperatureC, ShortConditions, WindDirection, WindSpeed and
    // WindSpeedC. The label is "CALABASH-FARM" (13 chars) — the full
    // 28-char name would overwrite the temperature column
    // (substr(0, 14)); the full name is on Current Conditions.
    if (!_FarmDataReady || !_FarmData) return null;
    var f = _FarmData;
    var sky = _P23FarmSkyWord(f);
    var shortSky = sky;
    if (shortSky == "Partly Cloudy") shortSky = "P Cloudy";
    if (shortSky == "Mostly Cloudy") shortSky = "M Cloudy";
    if (shortSky == "Variably Cloudy") shortSky = "V Cloudy";
    if (shortSky == "Light Rain") shortSky = "L RAIN";
    if (shortSky == "Heavy Rain") shortSky = "H RAIN";
    var wmph = Math.max(kmhToMph(f.windSpeed), kmhToMph(f.windGust));
    return {
        StationId: "KNCCAROL120",
        StationName: "CALABASH-FARM",
        Temperature: Math.round(f.temperature * 9 / 5 + 32),
        TemperatureC: Math.round(f.temperature),
        ShortConditions: shortSky,
        Conditions: sky,
        WindDirection: (wmph > 0 && f.windDirection) ? f.windDirection : "",
        WindSpeed: (wmph > 0) ? wmph : 0,
        WindSpeedC: Math.round(Math.max(parseFloat(f.windSpeed || 0), parseFloat(f.windGust || 0)))
    };
};

var PopulateRegionalObservations = function (WeatherParameters)
{
    if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.NearbyConditions != LoadStatuses.Loaded))
    {
        return;
    }

    var WeatherCurrentRegionalConditions = WeatherParameters.WeatherCurrentRegionalConditions;
    console.log(WeatherCurrentRegionalConditions);

    var Html = "";

    var tbodyRegionalObservations = tblRegionalObservations.find("tbody");
    tbodyRegionalObservations.empty();

    Html = "<tr>";
    Html += "<td></td>";
    Html += "<td>&deg;F</td>";
    Html += "<td>WEATHER</td>";
    Html += "<td>WIND</td>";
    Html += "</tr>";
    tbodyRegionalObservations.append(Html);

    var SortedArray = [];
    $(WeatherCurrentRegionalConditions.StationIds).each(function ()
    {
        var WeatherCurrentCondition = WeatherCurrentRegionalConditions.WeatherCurrentConditions[this.toString()];
        // TROY-FARM (2026-11-23): Wilmington (KILM) is NOT rendered on
        // Latest Observations — Sunset Beach takes its place (Troy's
        // correction ~9:43 PM: Wilmington out, Southport stays — it is
        // in Brunswick County). The KILM METAR stays in
        // regional-metars.xml; only this row is dropped, here, so a
        // re-populate can never bring Wilmington back.
        if (!WeatherCurrentCondition) return;
        if (WeatherCurrentCondition.StationId === "KILM" || WeatherCurrentCondition.StationName === "Wilmington") return;
        SortedArray.push(WeatherCurrentCondition)
    });
    // TROY-FARM (2026-11-23): Sunset Beach joins the sort from the
    // staged sunset-beach.json (Open-Meteo point data, no METAR) — it
    // is NOT hand-placed: the alphabetical sort below puts it last,
    // after Southport. When the file is
    // missing or stale the row is simply omitted (5 towns + farm row),
    // never filled from another station.
    var _p28SunsetRow = _P28BuildSunsetBeachRow(WeatherParameters);
    if (_p28SunsetRow)
    {
        SortedArray.push(_p28SunsetRow);
    }
    SortedArray.sort(function (a, b)
    {
        var aName = a.StationName.toLowerCase();
        var bName = b.StationName.toLowerCase();
        return ((aName < bName) ? -1 : ((aName > bName) ? 1 : 0));
    });

    // TROY-FARM P23 (item 7): the farm row comes FIRST — Troy's own
    // station (KNCCAROL120) at the top of Latest Observations, ahead of
    // Conway-Horry and the rest. The alphabetical sort above already
    // yields his order for the METAR rows (Conway-Horry Cty < Lumberton
    // < Myrtle Beach < North Myrtle Beach < Southport < Sunset Beach), so the farm
    // row is simply unshifted ahead of them. The farm row does not count
    // toward _MaximumRegionalStations (KNCCAROL120 is skipped during
    // collection), so the staged file carries 6 METAR stations and the
    // screen shows 7 rows.
    var _p23FarmRow = _P23BuildFarmRow();
    if (_p23FarmRow)
    {
        SortedArray.unshift(_p23FarmRow);
    }
    else if (!_P23FarmRowRetryArmed)
    {
        // Farm data was not ready when the regional rows populated —
        // retry once when it arrives (guarded; never loops).
        _P23FarmRowRetryArmed = true;
        LoadFarmData(function ()
        {
            PopulateRegionalObservations(WeatherParameters);
        });
    }

    $(SortedArray).each(function ()
    {
        var WeatherCurrentCondition = this;

        Html = "<tr>";
        Html += "<td>" + WeatherCurrentCondition.StationName + "</td>";
        Html += "<td>" + WeatherCurrentCondition.Temperature + "</td>";
        Html += "<td>" + WeatherCurrentCondition.ShortConditions + "</td>";
        Html += "<td>" + (WeatherCurrentCondition.WindSpeed == 0 ? "Calm" : WeatherCurrentCondition.WindDirection + " " + WeatherCurrentCondition.WindSpeed) + "</td>";
        Html += "</tr>";
        tbodyRegionalObservations.append(Html);
    });

    WeatherCurrentRegionalConditions.SortedArray = SortedArray;

    // TROY-FARM P25 (item 1c): the table is built and SortedArray is
    // non-empty — the screen has real data. Mark Loaded here. The old
    // code set it only inside BackGroundImage.onload below, gated on a
    // hotlinked battaglia.ddns.net image, so a slow or failed image
    // left a complete table unreachable (menu tap ignored, cycle
    // skipped LO). The onload assignment below stays (idempotent).
    if (SortedArray.length > 0)
    {
        WeatherParameters.Progress.NearbyConditions = LoadStatuses.Loaded;
    }

    // Draw canvas
    var canvas = canvasLatestObservations[0];
    var context = canvas.getContext("2d", { willReadFrequently: true });

    var BackGroundImage = new Image();
    BackGroundImage.onload = function ()
    {
        context.drawImage(BackGroundImage, 0, 0);
        DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
        DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        DrawTitleText(context, "Latest", "Observations");

        if (_Units == Units.English)
        {
            DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 295, 105, String.fromCharCode(176) + "F", 2);
        }
        else if (_Units == Units.Metric)
        {
            DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 295, 105, String.fromCharCode(176) + "C", 2);
        }
        DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 345, 105, "WEATHER", 2);
        DrawText(context, "Star4000 Small", "24pt", "#FFFFFF", 495, 105, "WIND", 2);

        var y = 140;

        console.log(SortedArray);

        $(SortedArray).each(function ()
        {
            var WeatherCurrentCondition = this;

            var Temperature;
            var WindSpeed;

            switch (_Units)
            {
                case Units.English:
                    Temperature = WeatherCurrentCondition.Temperature;
                    WindSpeed = WeatherCurrentCondition.WindSpeed;
                    break;

                case Units.Metric:
                    Temperature = Math.round(WeatherCurrentCondition.TemperatureC);
                    WindSpeed = WeatherCurrentCondition.WindSpeedC;
                    break;
            }

            // TROY-FARM (2026-11-16, corrected ~00:59 EST, sizing fixed
            // ~01:15 EST): every row label draws at the same 19pt in
            // Star4000 — one size for all seven rows, no per-row shrink,
            // no truncation, full "North Myrtle Beach". The name column
            // runs x 65 to the temperature column at ~295 (230px), and
            // canvas pixels are points x 4/3: "North Myrtle Beach"
            // measures 273.7px at 24pt, so it cannot fit at 24pt — at
            // 19pt it measures 216.6px and clears the temperature with
            // ~13px to spare. (The earlier 205px figure was points, not
            // canvas pixels.) Temperatures, conditions and wind stay 24pt.
            var _loName = WeatherCurrentCondition.StationName;
            DrawText(context, "Star4000", "19pt", "#FFFFFF", 65, y, _loName, 2);
            //DrawText(context, "Star4000", "24pt", "#FFFFFF", 295, y, Temperature, 2);
            DrawText(context, "Star4000", "24pt", "#FFFFFF", 345, y, WeatherCurrentCondition.ShortConditions.substr(0, 9), 2);

            //DrawText(context, "Star4000", "24pt", "#FFFFFF", 495, y, (WeatherCurrentCondition.WindSpeed == 0 ? "Calm" : WeatherCurrentCondition.WindDirection + (Array(6 - WeatherCurrentCondition.WindDirection.length - WeatherCurrentCondition.WindSpeed.toString().length).join(" ")) + WeatherCurrentCondition.WindSpeed), 2);
            //if (WeatherCurrentCondition.WindSpeed > 0)
            if (WindSpeed > 0 && WeatherCurrentCondition.WindDirection !== undefined)
            {
                DrawText(context, "Star4000", "24pt", "#FFFFFF", 495, y, WeatherCurrentCondition.WindDirection + (Array(6 - WeatherCurrentCondition.WindDirection.length - WindSpeed.toString().length).join(" ")) + WindSpeed.toString(), 2);
            }
            else if (WindSpeed == "NA")
            {
                DrawText(context, "Star4000", "24pt", "#FFFFFF", 495, y, "NA", 2);
            }
            else
            {
                DrawText(context, "Star4000", "24pt", "#FFFFFF", 495, y, "Calm", 2);
            }

            var x = (325 - (Temperature.toString().length * 15));
            DrawText(context, "Star4000", "24pt", "#FFFFFF", x, y, Temperature, 2);

            y += 40;
        });

        WeatherParameters.Progress.NearbyConditions = LoadStatuses.Loaded;

        UpdateWeatherCanvas(WeatherParameters, canvasLatestObservations);
    };
    BackGroundImage.src = "images/BackGround1_1.png";
    //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";

};


var _P23MapMetarsXml = null;        // parsed staged regional-map-metars.xml (once per boot)
var _P23MapMetarsState = "unloaded"; // unloaded | loading | ready | failed
var _P23MapMetarsWaiters = [];
var _P23GetStagedMapMetar = function (StationId, onFound, onMiss)
{
    // TROY-FARM P23 (item 3): regional-map METARs from the staged file.
    // aviationweather.gov sends no CORS headers, so the per-city live
    // fetch below always fails on static hosting and the map draws with
    // zero observations. The 15-min Channel cron stages
    // regional-map-metars.xml (one bbox fetch around the map extent,
    // minLat 31.8004, minLon -84.3151, maxLat 36.0396, maxLon -73.8249);
    // if it holds this station, run the caller's success path with the
    // staged document. Otherwise fall through to the live fetch.
    var _p23check = function ()
    {
        if (_P23MapMetarsState !== "ready" || !_P23MapMetarsXml) { onMiss(); return; }
        var $x = $(_P23MapMetarsXml);
        if ($x.find("response").find("data").find("METAR").find("station_id:contains(" + StationId + ")").length > 0) { onFound(_P23MapMetarsXml); }
        else { onMiss(); }
    };
    if (_P23MapMetarsState === "ready" || _P23MapMetarsState === "failed") { _p23check(); return; }
    _P23MapMetarsWaiters.push(_p23check);
    if (_P23MapMetarsState === "loading") return;
    _P23MapMetarsState = "loading";
    $.ajaxCORS({
        type: "GET",
        url: "regional-map-metars.xml",
        dataType: "xml",
        crossDomain: true,
        cache: false,
        success: function (xml)
        {
            _P23MapMetarsXml = xml;
            _P23MapMetarsState = "ready";
            var w = _P23MapMetarsWaiters; _P23MapMetarsWaiters = [];
            $(w).each(function () { this(); });
        },
        error: function ()
        {
            _P23MapMetarsXml = null;
            _P23MapMetarsState = "failed";
            var w = _P23MapMetarsWaiters; _P23MapMetarsWaiters = [];
            $(w).each(function () { this(); });
        }
    });
};

// TROY-FARM P26 (2026-11-23): Regional Observations map — Calabash in,
// Wilmington out (Troy: "add Calabash and remove Wilmington" on the
// Regional Observations map only).
// * Calabash has no METAR station, so its marker is fed by the farm's own
//   live farm-data.json (KNCCAROL120) — the same source Current Conditions
//   and the Latest Observations farm row use. The draw loop reads only
//   RegionalCity.Name, CityXY, and weatherCurrentConditions Icon /
//   Temperature / TemperatureC, so the entry carries exactly those (plus
//   the sky word for clarity); CityXY comes from the same GetXYForCity
//   the other cities use, and the icon is the same
//   GetWeatherIconFromSummary word->icon mapping the other cities go
//   through, so the draw's GetWeatherRegionalIconFromIconLink call renders
//   the identical regional gif.
// * Freshness: farm-data.json lastUpdated must be within 2 hours — the
//   same window the Hourly screen applies to hourly-forecast.json
//   generatedAt (P28). Missing, unparseable, or stale farm data -> the
//   Calabash marker is OMITTED, never plotted with invented or old values
//   as if current. (There is no last-good cache: LoadFarmData holds only
//   the current boot's fetch.)
// * Wilmington (KILM) leaves the MAP only. PopulateRegionalObservations
//   (Latest Observations rows), the RegionalForecast1/2 maps, and
//   regional-map-metars.xml staging are untouched.
var _P26FarmLatitude = 33.92;
var _P26FarmLongitude = -78.57;
var _P26FarmMapFreshnessMs = 12 * 60 * 60 * 1000; // TROY 2026-12-19: Calabash marker stays on Regional Maps through late staging
var _P26IsWilmingtonNC = function (City)
{
    // Both city sources carry a Wilmington NC: _RegionalCities
    // (34.2257, -77.9447) and _StationInfo KILM (34.2667, -77.9).
    // Name + proximity, so a same-named city elsewhere (e.g. DE) is kept.
    if (!City || City.Name != "Wilmington") return false;
    var lat = parseFloat(City.Latitude);
    var lon = parseFloat(City.Longitude);
    if (isNaN(lat) || isNaN(lon)) return false;
    return (Math.abs(lat - 34.2257) < 0.5 && Math.abs(lon - (-77.9447)) < 0.5);
};
var _P26BuildCalabashMapEntry = function (farmData, WeatherParameters, maxLat, minLon, IsNightTime)
{
    // Returns the { RegionalCity, CityXY, weatherCurrentConditions } entry
    // the Regional Observations draw loop reads, or null to omit the
    // marker (missing / stale / invalid farm data — never invent values).
    if (!farmData) return null;
    var updated = new Date(farmData.lastUpdated);
    if (isNaN(updated.getTime())) return null;
    if ((new Date() - updated) > _P26FarmMapFreshnessMs) return null;
    var tempC = parseFloat(farmData.temperature);
    if (isNaN(tempC)) return null;
    var sky = _P23FarmSkyWord(farmData);
    var _isDay = (new Date().getHours() >= 6 && new Date().getHours() < 18); // TROY 2026-12-19: observations marker uses actual time (sun day/moon night), never the forecast-map night flag
    var icon = GetWeatherIconFromSummary(WeatherParameters, sky, _isDay);
    if (!icon)
    {
        // GetWeatherIconFromSummary has no entry for these two farm words.
        if (sky == "Thunderstorm") icon = "images/cc_tstorm.gif";
        else if (sky == "Heavy Snow") icon = "images/heavy-snow.gif";
        else return null;
    }
    return {
        RegionalCity: { Name: "Calabash", Latitude: _P26FarmLatitude, Longitude: _P26FarmLongitude },
        CityXY: GetXYForCity({ Latitude: _P26FarmLatitude, Longitude: _P26FarmLongitude }, maxLat, minLon),
        weatherCurrentConditions: {
            Temperature: Math.round(tempC * 9 / 5 + 32),
            TemperatureC: Math.round(tempC),
            Conditions: sky,
            ShortConditions: sky,
            Icon: icon
        }
    };
};

// TROY-FARM P30 (2026-11-24): Regional Forecast maps — Calabash in,
// Wilmington out (Troy ~11:03 PM Nov 23: "add Calabash to the forecast
// maps ... and take off Wilmington"). P26 did the same swap on the
// Regional Observations map only; this is the forecast-map half.
// * Calabash has no METAR station, so its marker is fed by the farm
//   point's own NWS gridpoint forecast — the same MapClick DWML the
//   other forecast-map cities use, at the farm lat/lon (33.92, -78.57),
//   parsed through the same WeatherDwmlParser + WeatherTravelForecast,
//   so it draws the identical icon + high/low. The DWML fetch is live
//   per ShowRegionalMap call; a failed fetch, an empty forecast, or a
//   missing WeatherTravelForecast -> the Calabash marker is OMITTED,
//   never plotted with invented or old values as if current.
//   (farm-data.json is current conditions only — never a forecast source.)
// * Wilmington (KILM) leaves the forecast maps too: the two P26 guards
//   in the city-selection loops below now skip it on every map, not
//   just Observations. PopulateRegionalObservations (Latest Observations
//   rows) and regional-map-metars.xml staging are untouched.
var _P30CalabashForecast1Handled = false;
var _P30CalabashForecast2Handled = false;

var ShowRegionalMap = function (WeatherParameters, TomorrowForecast1, TomorrowForecast2)
{
    if (TomorrowForecast1 == true)
    {
        if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.TomorrowsRegionalMap != LoadStatuses.Loaded))
        {
            return;
        }
    }
    else if (TomorrowForecast2 == true)
    {
        if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.TomorrowsRegionalMap != LoadStatuses.Loaded))
        {
            return;
        }
    }
    else
    {
        if (WeatherParameters == null || (_DontLoadGifs == true && WeatherParameters.Progress.CurrentRegionalMap != LoadStatuses.Loaded))
        {
            return;
        }
    }

    //// ALASKA ISN'T SUPPORTED!
    //if (WeatherParameters.State == "AK")
    //{
    //    if (TomorrowForecast == true)
    //    {
    //        WeatherParameters.Progress.TomorrowsRegionalMap = LoadStatuses.NoData;
    //    }
    //    else
    //    {
    //        WeatherParameters.Progress.CurrentRegionalMap = LoadStatuses.NoData;
    //    }
    //    return;
    //}

    var img = new Image();
    var cnvRegionalMap;
    var cnvRegionalMapId;
    var divRegionalMap;
    var context;
    var SourceX;
    var SourceY;
    var OffsetY;
    var OffsetX;
    var canvasRegionalMap;
    var FirstTime = true;
    var Gifs = [];
    var _regStill = [];

    if (TomorrowForecast1 == true)
    {
        divRegionalMap = divRegionalForecastMap1;
        cnvRegionalMapId = "cnvRegionalForecastMap1";
        canvasRegionalMap = canvasRegionalForecast1;
    }
    else if (TomorrowForecast2 == true)
    {
        divRegionalMap = divRegionalForecastMap2;
        cnvRegionalMapId = "cnvRegionalForecastMap2";
        canvasRegionalMap = canvasRegionalForecast2;
    }
    else
    {
        divRegionalMap = divRegionalCurrentMap;
        cnvRegionalMapId = "cnvRegionalCurrentMap";
        canvasRegionalMap = canvasRegionalObservations;
    }

    // TROY 2026-12-21 (regional icons blink out of control): every
    // ShowRegionalMap refresh created NEW SuperGif city players and a
    // NEW 100ms copy interval without stopping the old ones. All the
    // leaked intervals kept copying their (stale) offscreen maps onto
    // the same display canvas and all the leaked players kept
    // painting, so icons blinked/flickered worse with every refresh
    // — same leak as the Dec 19 hero blink. One generation per map:
    // pause the previous players, clear its interval, and ignore
    // stale async callbacks so exactly one set ever draws.
    var _regKey = cnvRegionalMapId;
    window._RegionalMapState = window._RegionalMapState || {};
    var _regPrev = window._RegionalMapState[_regKey];
    if (_regPrev)
    {
        if (_regPrev.interval) window.clearInterval(_regPrev.interval);
        $(_regPrev.gifs || []).each(function () { try { this.pause(); } catch (e) { } });
    }
    var _regGen = (_regPrev ? _regPrev.gen : 0) + 1;
    var _regState = { gen: _regGen, gifs: Gifs, interval: null };
    window._RegionalMapState[_regKey] = _regState;
    var _regStale = function () { return window._RegionalMapState[_regKey] !== _regState; };

    if (_DontLoadGifs == false)
    {
        // Clear the current image.
        divRegionalMap.empty();
    }

    var RegionalMapLoaded = false;

    var RegionalCities = [];
    var SkipCities = [];
    var _P26CalabashHandled = false;

    var Total = 0;
    var Count = 0;
    var BeforeTotal = 0;
    var OkToFail = false;
    var DontLoadGifs = _DontLoadGifs;

    var Today = new Date();
    var addDays = 0;
    var IsNightTime;
    var GetTodaysForecast;
    var GetTonightsForecast;
    var GetTomorrowsForecast;
    var RegionalForecastCities;

    if (TomorrowForecast2 == true)
    {
        // TROY 2026-12-25 (regional maps blinking on stream): the city
        // lists were only created once and grew every refresh (249
        // entries live) — PopulateRegionalMap made a SuperGif player
        // for every duplicate, all painting the same spots = blink.
        // Start each map build from an empty list.
        WeatherParameters.RegionalForecastCities2 = [];
        RegionalForecastCities = WeatherParameters.RegionalForecastCities2;

        if (Today.getHours() >= 12)
        {
            // Tomorrow's daytime forecast
            addDays = 1;
            Today.setHours(0, 0, 0, 0);
            IsNightTime = false;
            GetTomorrowsForecast = true;
        }
        else 
        {
            // Todays's nighttime forecast
            if (Today.getHours() == 0)
            {
                // Prevent Midnight from causing the wrong icons to appear.
                Today.setHours(1, 0, 0, 0);
            }
            IsNightTime = true;
            GetTonightsForecast = true;
        }
    }
    else
    {
        if (TomorrowForecast1 == true)
        {
            WeatherParameters.RegionalForecastCities1 = [];
        }
        else
        {
            WeatherParameters.RegionalObservationsCities = [];
        }
        RegionalForecastCities = WeatherParameters.RegionalForecastCities1;

        if (Today.getHours() >= 12)
        {
            // Todays's nighttime forecast
            // Prevent Midnight from causing the wrong icons to appear.
            Today.setHours(1, 0, 0, 0);
            IsNightTime = true;
            GetTonightsForecast = true;
        }
        else 
        {
            // Today's daytime forecast
            if (Today.getHours() == 0)
            {
                // Prevent Midnight from causing the wrong icons to appear.
                Today.setHours(1, 0, 0, 0);
            }
            IsNightTime = false;
            GetTodaysForecast = true;
        }
    }

    var Tomorrow = Today.addDays(addDays);
    var _Date = Tomorrow.getYYYYMMDD();
    var DayName = Tomorrow.getDayName();

    var PopulateRegionalMap = function ()
    {
        if (_regStale()) return;
        if (TomorrowForecast1 == true || TomorrowForecast2 == true)
        {
            //var Today = new Date();
            //var addDays = 0;
            //var IsNightTime;

            //if (TomorrowForecast2 == true)
            //{
            //    if (Today.getHours() >= 12)
            //    {
            //        // Tomorrow's daytime forecast
            //        addDays = 1;
            //        Today.setHours(0, 0, 0, 0);
            //        IsNightTime = false;
            //    }
            //    else if (Today.getHours() == 0)
            //    {
            //        // Todays's nighttime forecast
            //        // Prevent Midnight from causing the wrong icons to appear.
            //        Today.setHours(1, 0, 0, 0);
            //        IsNightTime = true;
            //    }
            //}
            //else
            //{
            //    if (Today.getHours() >= 12)
            //    {
            //        // Todays's nighttime forecast
            //        // Prevent Midnight from causing the wrong icons to appear.
            //        Today.setHours(1, 0, 0, 0);
            //        IsNightTime = true;
            //    }
            //    else if (Today.getHours() == 0)
            //    {
            //        // Today's daytime forecast
            //        // Prevent Midnight from causing the wrong icons to appear.
            //        Today.setHours(1, 0, 0, 0);
            //        IsNightTime = false;
            //    }
            //}

            //var Tomorrow = Today.addDays(addDays);
            //var _Date = Tomorrow.getYYYYMMDD();
            //var DayName = Tomorrow.getDayName();

            // Draw canvas
            var BackGroundImage = new Image();
            BackGroundImage.onload = function ()
            {
                if (_regStale()) return;
                var canvas = canvasRegionalMap[0];
                var context = canvas.getContext("2d", { willReadFrequently: true });
                context.drawImage(BackGroundImage, 0, 0);
                DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
                DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);

                if (IsNightTime == true)
                {
                    DrawTitleText(context, "Forecast for", DayName + " Night");
                }
                else
                {
                    DrawTitleText(context, "Forecast for", DayName);
                }

                if (TomorrowForecast1 == true || TomorrowForecast2 == true)
                {
                    $(RegionalForecastCities).each(function ()
                    {
                        var RegionalForecastCity = this;

                        var RegionalCity = RegionalForecastCity.RegionalCity;
                        var CityXY = RegionalForecastCity.CityXY;
                        var weatherTravelForecast = RegionalForecastCity.weatherTravelForecast;

                        var x = CityXY.X;
                        var y = CityXY.Y;

                        if (DontLoadGifs == false)
                        {
                            // Conditions Icon
                            var Gif = new SuperGif({
                                src: weatherTravelForecast.Icon,
                                max_width: 42,
                                loop_delay: 100,
                                auto_play: true,
                                canvas: cnvRegionalMap[0],
                                x: x,
                                y: y - 15,
                            });
                            Gif.load();
                            Gifs.push(Gif);
                            _regStill.push({ gif: Gif, x: x, y: y - 15, kind: _StillIconKindFromIconUrl(weatherTravelForecast.Icon) });
                        }

                        // City Name
                        DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000", "20px", "#ffffff", x - 40, y - 15, RegionalCity.Name, 2);

                        // Temperature
                        if (IsNightTime == true)
                        {
                            var MinimumTemperature;
                            if (_Units == Units.English)
                            {
                                MinimumTemperature = weatherTravelForecast.MinimumTemperature.toString();
                            }
                            else
                            {
                                MinimumTemperature = Math.round(weatherTravelForecast.MinimumTemperatureC).toString();
                            }
                            DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000 Large Compressed", "28px", "#ffff00", x - (MinimumTemperature.length * 15), y + 20, MinimumTemperature, 2);
                        }
                        else
                        {
                            var MaximumTemperature;
                            if (_Units == Units.English)
                            {
                                MaximumTemperature = weatherTravelForecast.MaximumTemperature.toString();
                            }
                            else
                            {
                                MaximumTemperature = Math.round(weatherTravelForecast.MaximumTemperatureC).toString();
                            }
                            //DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000LCN", "28px", "#ffff00", x - 30, y + 20, MaximumTemperature, 2);
                            DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000 Large Compressed", "28px", "#ffff00", x - (MaximumTemperature.length * 15), y + 20, MaximumTemperature, 2);
                        }

                    });
                }

                if (DontLoadGifs == false)
                {
                    _regState.interval = window.setInterval(function ()
                    {
                        if (_regStale()) { window.clearInterval(_regState.interval); return; }
                        if (FirstTime == false && _RefreshGifs == false)
                        {
                            var Elm = document.elementFromPoint(0, 100);
                            if (Elm != canvas)
                            {
                                return;
                            }
                        }
                        else
                        {
                            FirstTime = false;

                            $(Gifs).each(function ()
                            {
                                this.setFirstTime();
                            });
                        }

                        context.drawImage(cnvRegionalMap[0], 0, 0, 640, 309, 0, 90, 640, 309);
                        _DrawRegionalStillIcons(context, _regStill, _PlayMs);
                        UpdateWeatherCanvas(WeatherParameters, canvasRegionalMap);
                    }, 100);
                }

                WeatherParameters.Progress.TomorrowsRegionalMap = LoadStatuses.Loaded;

                UpdateWeatherCanvas(WeatherParameters, canvasRegionalMap);
            };
            BackGroundImage.src = "images/BackGround5_1.png";
            //BackGroundImage.src = "images/BackGround5_" + _Themes.toString() + ".png";
        }
        else
        {
            // Draw canvas
            var BackGroundImage = new Image();
            BackGroundImage.onload = function ()
            {
                if (_regStale()) return;
                var canvas = canvasRegionalObservations[0];
                var context = canvas.getContext("2d", { willReadFrequently: true });
                context.drawImage(BackGroundImage, 0, 0);
                DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
                DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);

                DrawTitleText(context, "Regional", "Observations");

                $(WeatherParameters.RegionalObservationsCities).each(function ()
                {
                    var RegionalObservationsCity = this;

                    var RegionalCity = RegionalObservationsCity.RegionalCity;
                    var CityXY = RegionalObservationsCity.CityXY;
                    var weatherCurrentConditions = RegionalObservationsCity.weatherCurrentConditions;

                    var x = CityXY.X;
                    var y = CityXY.Y;

                    if (DontLoadGifs == false)
                    {
                        // Conditions Icon
                        var Gif = new SuperGif({
                            src: GetWeatherRegionalIconFromIconLink(weatherCurrentConditions.Icon, undefined, undefined, IsNightTime),
                            max_width: 42,
                            loop_delay: 100,
                            auto_play: true,
                            canvas: cnvRegionalMap[0],
                            x: x,
                            y: y - 15,
                        });
                        Gif.load();
                        Gifs.push(Gif);
                        _regStill.push({ gif: Gif, x: x, y: y - 15, kind: _StillIconKindFromIconUrl(GetWeatherRegionalIconFromIconLink(weatherCurrentConditions.Icon, undefined, undefined, IsNightTime)) });
                    }

                    // City Name
                    DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000", "20px", "#ffffff", x - 40, y - 15, RegionalCity.Name, 2);

                    // Temperature
                    var Temperature;
                    if (_Units == Units.English)
                    {
                        Temperature = weatherCurrentConditions.Temperature.toString();
                    }
                    else
                    {
                        Temperature = Math.round(weatherCurrentConditions.TemperatureC).toString();
                    }
                    //DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000LCN", "28px", "#ffff00", x - 30, y + 20, Temperature, 2);
                    DrawText(cnvRegionalMap[0].getContext("2d", { willReadFrequently: true }), "Star4000 Large Compressed", "28px", "#ffff00", x - (Temperature.length * 15), y + 20, Temperature, 2);
                });

                if (DontLoadGifs == false)
                {
                    _regState.interval = window.setInterval(function ()
                    {
                        if (_regStale()) { window.clearInterval(_regState.interval); return; }
                        if (FirstTime == false && _RefreshGifs == false)
                        {
                            var Elm = document.elementFromPoint(0, 100);
                            if (Elm != canvas)
                            {
                                return;
                            }
                        }
                        else
                        {
                            FirstTime = false;

                            $(Gifs).each(function ()
                            {
                                this.setFirstTime();
                            });
                        }

                        context.drawImage(cnvRegionalMap[0], 0, 0, 640, 309, 0, 90, 640, 309);
                        _DrawRegionalStillIcons(context, _regStill, _PlayMs);
                        UpdateWeatherCanvas(WeatherParameters, canvasRegionalObservations);
                    }, 100);
                }

                WeatherParameters.Progress.CurrentRegionalMap = LoadStatuses.Loaded;

                UpdateWeatherCanvas(WeatherParameters, canvasRegionalObservations);
            };
            BackGroundImage.src = "images/BackGround5_1.png";
            //BackGroundImage.src = "images/BackGround5_" + _Themes.toString() + ".png";
        }
    };

    var RegionalMapOnLoad = function ()
    {
        BeforeTotal = Total;

        if (RegionalMapLoaded == false)
        {
            RegionalMapLoaded = true;
            console.log("Image Loaded");

            if (DontLoadGifs == false)
            {
                //divMap.html("<canvas id='cnvMap' /><img id='imgMap' />");
                divRegionalMap.html("<canvas id='" + cnvRegionalMapId + "' />");
                cnvRegionalMap = $("#" + cnvRegionalMapId);
                cnvRegionalMap.attr("width", "640"); // For Chrome.
                cnvRegionalMap.attr("height", "312"); // For Chrome.
                cnvRegionalMap[0].RelatedCanvas = canvasRegionalMap[0];
            }
            cnvRegionalMap = $("#" + cnvRegionalMapId);
            context = cnvRegionalMap[0].getContext("2d", { willReadFrequently: true });

            OffsetX = 240;
            OffsetY = 117;
            if (WeatherParameters.State == "HI")
            {
                var SourceXY = GetXYFromLatitudeLongitudeHI(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
            }
            else if (WeatherParameters.State == "AK")
            {
                var SourceXY = GetXYFromLatitudeLongitudeAK(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
            }
            else
            {
                var SourceXY = GetXYFromLatitudeLongitude(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
            }
            SourceX = SourceXY.X;
            SourceY = SourceXY.Y;
            context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 312);

            //http://aviationweather.gov/adds/dataserver_current/httpparam?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=4&minLon=-73&minLat=40&maxLon=-72&maxLat=41
            if (WeatherParameters.State == "HI")
            {
                var MinMaxLatLon = GetMinMaxLatitudeLongitudeHI(SourceX, SourceY, OffsetX, OffsetY);
            }
            else if (WeatherParameters.State == "AK")
            {
                var MinMaxLatLon = GetMinMaxLatitudeLongitudeAK(SourceX, SourceY, OffsetX, OffsetY);
            }
            else
            {
                var MinMaxLatLon = GetMinMaxLatitudeLongitude(SourceX, SourceY, OffsetX, OffsetY);
            }
            //var MinMaxLatLon = GetMinMaxLatitudeLongitude(SourceX, SourceY, OffsetX, OffsetY);
            var maxLat = MinMaxLatLon.MaxLatitude;
            var minLat = MinMaxLatLon.MinLatitude;
            var maxLon = MinMaxLatLon.MaxLongitude - 1; // Prevent cities from being cut off on the right side.
            var minLon = MinMaxLatLon.MinLongitude;

            //var Url = "https://aviationweather.gov/api/data/dataserver?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=1&minLon=" + minLon + "&minLat=" + minLat + "&maxLon=" + maxLon + "&maxLat=" + maxLat;
            var Url = "https://aviationweather.gov/api/data/metar?format=xml&hours=1&bbox=" + GetBoundingBox(minLat, minLon, maxLat, maxLon);

            if (DontLoadGifs == true)
            {
                PopulateRegionalMap();
                return;
            }
        }

        // Determine which cities are within the max/min latitude/longitude.
        $(_RegionalCities).each(function ()
        {
            var RegionalCity = this;
            var OkToAddCity = true;
            var NeedToSkipCity = false;

            $(SkipCities).each(function ()
            {
                var SkipCity = this;
                if (RegionalCity.Latitude == SkipCity.Latitude && RegionalCity.Longitude == SkipCity.Longitude)
                {
                    NeedToSkipCity = true;
                    return false;
                }
            });
            if (NeedToSkipCity == true)
            {
                return true;
            }

            // TROY-FARM P26/P30: Wilmington leaves every regional map —
            // Observations (P26) and both Forecast maps (P30, Troy ~11:03
            // PM Nov 23). Latest Observations rows are untouched.
            if (_P26IsWilmingtonNC(RegionalCity))
            {
                return true;
            }

            if (RegionalCity.Latitude > minLat && RegionalCity.Latitude < maxLat)
            {
                if (RegionalCity.Longitude > minLon && RegionalCity.Longitude < maxLon)
                {
                    // Only add the city as long as it isn't within 1 degree of any other city already in the array.
                    $(RegionalCities).each(function ()
                    {
                        var Distance = GetDistance(RegionalCity.Longitude, RegionalCity.Latitude, this.Longitude, this.Latitude);
                        if (Distance < 1)
                        {
                            OkToAddCity = false;
                            return false;
                        }
                    });

                    if (OkToAddCity == false)
                    {
                        return true;
                    }

                    Total++;
                    RegionalCities.push(RegionalCity);
                }
            }
        });

        $(Object.keys(_StationInfo)).each(function ()
        {
            var key = this;
            var RegionalCity = _StationInfo[key];
            RegionalCity.Name = RegionalCity.City;
            var OkToAddCity = true;
            var NeedToSkipCity = false;

            $(SkipCities).each(function ()
            {
                var SkipCity = this;
                if (RegionalCity.Latitude == SkipCity.Latitude && RegionalCity.Longitude == SkipCity.Longitude)
                {
                    NeedToSkipCity = true;
                    return false;
                }
            });
            if (NeedToSkipCity == true)
            {
                return true;
            }

            // TROY-FARM P26/P30: Wilmington leaves every regional map —
            // Observations (P26) and both Forecast maps (P30, Troy ~11:03
            // PM Nov 23). Latest Observations rows are untouched.
            if (_P26IsWilmingtonNC(RegionalCity))
            {
                return true;
            }

            if (RegionalCity.Latitude > minLat && RegionalCity.Latitude < maxLat)
            {
                if (RegionalCity.Longitude > minLon && RegionalCity.Longitude < maxLon)
                {
                    // Only add the city as long as it isn't within 1 degree of any other city already in the array.
                    $(RegionalCities).each(function ()
                    {
                        var Distance = GetDistance(RegionalCity.Longitude, RegionalCity.Latitude, this.Longitude, this.Latitude);

                        if (WeatherParameters.State == "HI")
                        {
                            if (Distance < 1)
                            {
                                OkToAddCity = false;
                                return false;
                            }
                        }
                        else if (WeatherParameters.State == "AK")
                        {
                            if (Distance < 2.5)
                            {
                                OkToAddCity = false;
                                return false;
                            }
                        }
                        else
                        {
                            if (Distance < 2.5)
                            {
                                OkToAddCity = false;
                                return false;
                            }
                        }

                    });

                    if (OkToAddCity == false)
                    {
                        return true;
                    }

                    Total++;
                    RegionalCities.push(RegionalCity);
                }
            }
        });

        //if (BeforeTotal == Total)
        //{
        //    if (TomorrowForecast == true)
        //    {
        //        WeatherParameters.Progress.TomorrowsRegionalMap = LoadStatuses.Failed;
        //    }
        //    else
        //    {
        //        WeatherParameters.Progress.CurrentRegionalMap = LoadStatuses.Failed;
        //    }

        //    return;
        //}


        // TROY 2026-12-20: Regional Forecast tonight showed Calabash 30
        // (this MORNING's calendar-day minimum) instead of tonight's low
        // ~35. Open-Meteo daily min/max is calendar-day; tonight/tomorrow
        // must come from the actual forecast window hours.
        var _RegionalWindowForecast = function (j)
        {
            var now = new Date();
            var start, end, night = (GetTonightsForecast == true);
            if (night)
            {
                start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0);
                end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6, 0, 0);
            }
            else if (GetTomorrowsForecast == true)
            {
                start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6, 0, 0);
                end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0);
            }
            else
            {
                start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 0, 0);
                end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0);
            }
            var best = null, bestCode = null;
            for (var i = 0; i < j.hourly.time.length; i++)
            {
                var t = new Date(j.hourly.time[i]);
                if (t < start || t >= end) continue;
                var temp = j.hourly.temperature_2m[i];
                if (best == null || (night ? temp < best : temp > best))
                {
                    best = temp; bestCode = j.hourly.weather_code[i];
                }
            }
            if (best == null) return null;
            var code = bestCode;
            var ic = code==0?"skc":code==1?"few":code==2?"sct":code==3?"ovc":(code==45||code==48)?"fog":(code>=51&&code<=57)?"light_drizzle":(code>=61&&code<=67)?"rain":(code>=71&&code<=77)?"snow":(code>=80&&code<=82)?"rain_showers":(code==85||code==86)?"snow_showers":code>=95?"tsra":"sct";
            var rounded = Math.round(best);
            return { Icon: _P28HourlyIconUrl(ic, !night), Conditions: ic,
                     MaximumTemperature: rounded, MinimumTemperature: rounded,
                     MaximumTemperatureC: (rounded - 32) * 5 / 9,
                     MinimumTemperatureC: (rounded - 32) * 5 / 9 };
        };
        var _RegionalOmUrl = function (lat, lon)
        {
            return "https://api.open-meteo.com/v1/forecast?latitude=" + lat + "&longitude=" + lon + "&current=temperature_2m,weather_code,is_day&hourly=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,weather_code&timezone=America%2FNew_York&temperature_unit=fahrenheit&forecast_days=3";
        };

        // TROY-FARM P26 (2026-11-23): Regional Observations map only —
        // Calabash marker from live farm-data.json (see _P26BuildCalabash-
        // MapEntry). Counted in Total exactly once per ShowRegionalMap
        // call (guarded: RegionalMapOnLoad re-runs when a city fetch
        // fails). If the farm data is missing/stale the marker is omitted
        // and Total is given back, so the map still draws with the
        // METAR cities.
        if (TomorrowForecast1 != true && TomorrowForecast2 != true && _P26CalabashHandled == false)
        {
            _P26CalabashHandled = true;
            Total++;
            LoadFarmData(function (farmData)
            {
                var entry = _P26BuildCalabashMapEntry(farmData, WeatherParameters, maxLat, minLon, IsNightTime);
                if (entry)
                {
                    if (!WeatherParameters.RegionalObservationsCities)
                    {
                        WeatherParameters.RegionalObservationsCities = [];
                    }
                    var _p26Already = false;
                    $(WeatherParameters.RegionalObservationsCities).each(function ()
                    {
                        if (this.RegionalCity && this.RegionalCity.Name == "Calabash") _p26Already = true;
                    });
                    if (_p26Already == false)
                    {
                        WeatherParameters.RegionalObservationsCities.push(entry);
                    }
                    Count++;
                }
                else
                {
                    Total--;
                }
                if (Count == Total)
                {
                    PopulateRegionalMap();
                }
            });
        }

        // TROY-FARM P30 (2026-11-24): Regional Forecast maps only —
        // Calabash marker from the farm point's own live NWS gridpoint
        // forecast (MapClick DWML at 33.92, -78.57 — the same call the
        // other forecast-map cities use, parsed through the same
        // WeatherDwmlParser + WeatherTravelForecast). One insert per
        // forecast map, guarded per map: RegionalMapOnLoad re-runs when
        // a city fetch fails, and the two maps are separate ShowRegional-
        // Map calls sharing this file. If the farm forecast fetch fails
        // or comes back empty the marker is omitted and Total is given
        // back, so the map still draws with the other cities.
        if ((TomorrowForecast1 == true || TomorrowForecast2 == true) &&
            ((TomorrowForecast1 == true && _P30CalabashForecast1Handled == false) ||
             (TomorrowForecast2 == true && _P30CalabashForecast2Handled == false)))
        {
            if (TomorrowForecast1 == true) _P30CalabashForecast1Handled = true;
            if (TomorrowForecast2 == true) _P30CalabashForecast2Handled = true;
            Total++;
            var _p30CalabashCity = { Name: "Calabash", Latitude: _P26FarmLatitude, Longitude: _P26FarmLongitude };
            var _p30Push = function (forecast)
            {
                RegionalForecastCities.push({ RegionalCity: _p30CalabashCity, CityXY: GetXYForCity(_p30CalabashCity, maxLat, minLon), weatherTravelForecast: forecast });
                Count++; if (Count == Total) PopulateRegionalMap();
            };
            var _p30Fail = function ()
            {
                // Fallback: farm-point hourly window (never calendar-day min)
                $.ajax({ type: "GET", url: _RegionalOmUrl(_P26FarmLatitude, _P26FarmLongitude), dataType: "json", cache: false,
                    success: function (j2)
                    {
                        var f = null;
                        try { f = _RegionalWindowForecast(j2); } catch (e) { f = null; }
                        if (f) { _p30Push(f); }
                        else { Total--; if (Count == Total) PopulateRegionalMap(); }
                    },
                    error: function () { Total--; if (Count == Total) PopulateRegionalMap(); }
                });
            };
            // TROY 2026-12-20: Calabash regional forecast = Troy's Farm
            // Forecast (station-corrected), tonight low / tomorrow high
            // from its periods, matching Local/Extended pages.
            $.ajax({ type: "GET", url: "farm-forecast.json?cb=" + Date.now(), dataType: "json", cache: false,
                success: function (ff)
                {
                    try
                    {
                        var now = new Date();
                        var night = (GetTonightsForecast == true);
                        var start, end;
                        if (night)
                        {
                            start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0);
                            end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6, 0, 0);
                        }
                        else if (GetTomorrowsForecast == true)
                        {
                            start = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 6, 0, 0);
                            end = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 18, 0, 0);
                        }
                        else
                        {
                            start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 6, 0, 0);
                            end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0);
                        }
                        var best = null, bestPeriod = null;
                        $(ff.periods).each(function ()
                        {
                            var ps = new Date(this.start), pe = new Date(this.end);
                            if (pe <= start || ps >= end) return;
                            if (night && this.isDay) return;
                            if (!night && !this.isDay) return;
                            if (best == null || (night ? this.tempF < best : this.tempF > best))
                            {
                                best = this.tempF; bestPeriod = this;
                            }
                        });
                        if (bestPeriod == null) { _p30Fail(); return; }
                        var rounded = Math.round(best);
                        _p30Push({ Icon: _P28HourlyIconUrl(bestPeriod.icon, !night), Conditions: bestPeriod.icon,
                                   MaximumTemperature: rounded, MinimumTemperature: rounded,
                                   MaximumTemperatureC: (rounded - 32) * 5 / 9,
                                   MinimumTemperatureC: (rounded - 32) * 5 / 9 });
                    }
                    catch (e) { _p30Fail(); }
                },
                error: function () { _p30Fail(); }
            });
        }

        var RegionalCityProcessing = false;

        $(RegionalCities).each(function ()
        {
            // Get the current conditionals and today's/tonight's forecast for each city.
            var RegionalCity = this;

            var NeedToSkipCity = false;
            $(SkipCities).each(function ()
            {
                var SkipCity = this;
                if (RegionalCity.Latitude == SkipCity.Latitude && RegionalCity.Longitude == SkipCity.Longitude)
                {
                    NeedToSkipCity = true;
                    return false;
                }
            });
            if (NeedToSkipCity == true)
            {
                return true;
            }

            RegionalCityProcessing = true;

            SkipCities.push(RegionalCity);

            var Url = "https://forecast.weather.gov/MapClick.php?FcstType=dwml";
            Url += "&lat=" + RegionalCity.Latitude.toString();
            Url += "&lon=" + RegionalCity.Longitude.toString();
            //Url = "cors/?u=" + encodeURIComponent(Url);

            // Load the xml file using ajax 
            $.ajaxCORS({
                type: "GET",
                url: Url,
                dataType: "xml",
                crossDomain: true,
                cache: false,
                success: function (xml)
                {
                    var $xml = $(xml);
                    //console.log(xml);

                    var weatherDwmlParser = new WeatherDwmlParser($xml);
                    //console.log(WeatherParameters.WeatherDwmlParser);

                    if (TomorrowForecast1 == true || TomorrowForecast2 == true)
                    {
                        var weatherTravelForecast = new WeatherTravelForecast(weatherDwmlParser, GetTodaysForecast, GetTonightsForecast, GetTomorrowsForecast);
                        //console.log(WeatherTravelForecast);

                        if (weatherTravelForecast.Conditions == "")
                        {
                            console.error("No forecast data for '" + RegionalCity.Name + "'");
                            for (var RegionalCityIndex = 0; RegionalCityIndex < RegionalCities.length; RegionalCityIndex++)
                            {
                                if (RegionalCity.Latitude == RegionalCities[RegionalCityIndex].Latitude &&
                                    RegionalCity.Longitude == RegionalCities[RegionalCityIndex].Longitude)
                                {
                                    RegionalCities.splice(RegionalCityIndex, 1);
                                    Total--;
                                }
                            }

                            RegionalMapOnLoad();
                            return;
                        }

                        if (WeatherParameters.State == "HI")
                        {
                            var CityXY = GetXYForCityHI(RegionalCity, maxLat, minLon);
                        }
                        else if (WeatherParameters.State == "AK")
                        {
                            var CityXY = GetXYForCityAK(RegionalCity, maxLat, minLon);
                        }
                        else
                        {
                            var CityXY = GetXYForCity(RegionalCity, maxLat, minLon);
                        }

                        //if (!WeatherParameters.RegionalForecastCities)
                        //{
                        //    WeatherParameters.RegionalForecastCities = [];
                        //}
                        //WeatherParameters.RegionalForecastCities.push({ RegionalCity: RegionalCity, CityXY: CityXY, weatherTravelForecast: weatherTravelForecast });
                        RegionalForecastCities.push({ RegionalCity: RegionalCity, CityXY: CityXY, weatherTravelForecast: weatherTravelForecast });

                        //var x = CityXY.X;
                        //var y = CityXY.Y;

                        //// Conditions Icon
                        //var Gif = new SuperGif({
                        //    src: weatherTravelForecast.Icon,
                        //    max_width: 42,
                        //    loop_delay: 100,
                        //    auto_play: true,
                        //    canvas: cnvRegionalMap[0],
                        //    x: x,
                        //    y: y - 15,
                        //});
                        //Gif.load();

                        //// City Name
                        //DrawText(context, "Star4000", "20px", "#ffffff", x - 40, y - 15, RegionalCity.Name, 2);

                        //// Temperature
                        //DrawText(context, "Star4000LCN", "28px", "#ffff00", x - 30, y + 20, weatherTravelForecast.MaximumTemperature, 2);

                        Count++;
                        if (Count == Total)
                        {
                            PopulateRegionalMap();
                        }

                        return;
                    }

                    var StationId = GetStationIdFromUrl(weatherDwmlParser.data_current_observations.moreWeatherInformation.value);
                    if (StationId == undefined)
                    {
                        console.error("Unable to locate StationId for RegionalCity " + RegionalCity.City + ", " + RegionalCity.State);

                        for (var RegionalCityIndex = 0; RegionalCityIndex < RegionalCities.length; RegionalCityIndex++)
                        {
                            if (RegionalCity.Latitude == RegionalCities[RegionalCityIndex].Latitude &&
                                RegionalCity.Longitude == RegionalCities[RegionalCityIndex].Longitude)
                            {
                                RegionalCities.splice(RegionalCityIndex, 1);
                                Total--;
                            }
                        }

                        RegionalMapOnLoad();
                        return;
                    }

                    //var Url = "https://aviationweather.gov/api/data/dataserver?dataSource=metars&requestType=retrieve&format=xml&hoursBeforeNow=3";
                    //Url += "&stationString=" + StationId;
                    //Url = "cors/?u=" + encodeURIComponent(Url);
                    var Url = "https://aviationweather.gov/api/data/metar?format=xml&hours=3";
                    Url += "&ids=" + StationId;

                    // Load the xml file using ajax 
                                        // TROY-FARM P23 (item 3): staged regional-map METARs first —
                    // aviationweather.gov sends no CORS headers, so the live fetch
                    // below always fails on static hosting. If the staged
                    // regional-map-metars.xml holds this station, run the same
                    // success path with the staged document.
                    var _p23MetarDone = function (xml)
                    {
                            var $xml = $(xml);
                            console.log(xml);
                            //console.log($xml);

                            // TROY-FARM P24 (F2): pass the StationId — without
                            // it the parser takes the FIRST METAR in the
                            // document (KGKT 5C = 41F) for EVERY city, so the
                            // Regional Observations map read 41F everywhere.
                            var weatherMetarsParser = new WeatherMetarsParser($xml, StationId);
                            //console.log(WeatherParameters.WeatherMetarsParser);

                            var weatherCurrentConditions = new WeatherCurrentConditions(weatherDwmlParser, weatherMetarsParser);
                            //console.log(WeatherParameters.WeatherCurrentConditions);
                            
                            if (weatherCurrentConditions.Conditions == "")
                            {
                                console.error("No current conditions data for '" + RegionalCity.Name + "'");
                                for (var RegionalCityIndex = 0; RegionalCityIndex < RegionalCities.length; RegionalCityIndex++)
                                {
                                    if (RegionalCity.Latitude == RegionalCities[RegionalCityIndex].Latitude &&
                                        RegionalCity.Longitude == RegionalCities[RegionalCityIndex].Longitude)
                                    {
                                        RegionalCities.splice(RegionalCityIndex, 1);
                                        Total--;
                                    }
                                }

                                RegionalMapOnLoad();
                                return;
                            }

                            if (WeatherParameters.State == "HI")
                            {
                                var CityXY = GetXYForCityHI(RegionalCity, maxLat, minLon);
                            }
                            else if (WeatherParameters.State == "AK")
                            {
                                var CityXY = GetXYForCityAK(RegionalCity, maxLat, minLon);
                            }
                            else
                            {
                                var CityXY = GetXYForCity(RegionalCity, maxLat, minLon);
                            }
                            if (!WeatherParameters.RegionalObservationsCities)
                            {
                                WeatherParameters.RegionalObservationsCities = [];
                            }
                            WeatherParameters.RegionalObservationsCities.push({ RegionalCity: RegionalCity, CityXY: CityXY, weatherCurrentConditions: weatherCurrentConditions });

                            //var x = CityXY.X;
                            //var y = CityXY.Y;

                            //// Conditions Icon
                            //var Gif = new SuperGif({
                            //    src: GetWeatherRegionalIconFromIconLink(weatherCurrentConditions.Icon),
                            //    max_width: 42,
                            //    loop_delay: 100,
                            //    auto_play: true,
                            //    canvas: cnvRegionalMap[0],
                            //    x: x,
                            //    y: y - 15,
                            //});
                            //Gif.load();

                            //// City Name
                            //DrawText(context, "Star4000", "20px", "#ffffff", x - 40, y - 15, RegionalCity.Name, 2);

                            //// Temperature
                            //DrawText(context, "Star4000LCN", "28px", "#ffff00", x - 30, y + 20, weatherCurrentConditions.Temperature, 2);

                            Count++;
                            if (Count == Total)
                            {
                                PopulateRegionalMap();
                            }

                                            };
                    _P23GetStagedMapMetar(StationId,
                        function (xml) { _p23MetarDone(xml); },
                        function ()
                        {
    $.ajaxCORS({
                            type: "GET",
                            url: Url,
                            dataType: "xml",
                            crossDomain: true,
                            cache: false,
                            success: _p23MetarDone,
                            error: function (xhr, error, errorThrown)
                            {
                                console.error("GetRegionalMapCity METARS failed: " + errorThrown);

                                for (var RegionalCityIndex = 0; RegionalCityIndex < RegionalCities.length; RegionalCityIndex++)
                                {
                                    if (RegionalCity.Latitude == RegionalCities[RegionalCityIndex].Latitude &&
                                        RegionalCity.Longitude == RegionalCities[RegionalCityIndex].Longitude)
                                    {
                                        RegionalCities.splice(RegionalCityIndex, 1);
                                        Total--;
                                    }
                                }

                                RegionalMapOnLoad();
                                return;
                            }
                        }
                            );
                        });


                },
                error: function (xhr, error, errorThrown)
                {
                    // TROY 2026-12-18: forecast.weather.gov DWML has no CORS,
                    // so every regional city was dropped and maps were blank.
                    // Fall back to Open-Meteo (CORS) for this city.
                    var _omUrl = _RegionalOmUrl(RegionalCity.Latitude, RegionalCity.Longitude);
                    $.ajax({ type:"GET", url:_omUrl, dataType:"json", cache:false,
                        success:function(j){
                            try{
                                var code=j.current.weather_code, day=j.current.is_day==1;
                                var ic = code==0?"skc":code==1?"few":code==2?"sct":code==3?"ovc":(code==45||code==48)?"fog":(code>=51&&code<=57)?"light_drizzle":(code>=61&&code<=67)?"rain":(code>=71&&code<=77)?"snow":(code>=80&&code<=82)?"rain_showers":(code==85||code==86)?"snow_showers":code>=95?"tsra":"sct";
                                var icon=_P28HourlyIconUrl(ic,day);
                                var CityXY=GetXYForCity(RegionalCity,maxLat,minLon);
                                if(TomorrowForecast1==true||TomorrowForecast2==true){
                                    var _wf=_RegionalWindowForecast(j);
                                    if(!_wf) throw "no window forecast";
                                    RegionalForecastCities.push({RegionalCity:RegionalCity,CityXY:CityXY,weatherTravelForecast:_wf});
                                } else {
                                    if(!WeatherParameters.RegionalObservationsCities) WeatherParameters.RegionalObservationsCities=[];
                                    if(!WeatherParameters.RegionalObservationsCities.some(function(c){return c.RegionalCity.Name==RegionalCity.Name;})) WeatherParameters.RegionalObservationsCities.push({RegionalCity:RegionalCity,CityXY:CityXY,weatherCurrentConditions:{Icon:icon,Conditions:ic,Temperature:Math.round(j.current.temperature_2m),TemperatureC:(j.current.temperature_2m-32)*5/9}});
                                }
                                Count++; if(Count==Total) PopulateRegionalMap();
                            }catch(e){ Total--; if(Count==Total) PopulateRegionalMap(); }
                        },
                        error:function(){ Total--; if(Count==Total) PopulateRegionalMap(); }
                    });
                    return;
                    console.error("GetRegionalMapCity DWML failed: " + errorThrown + " (" + Url + ")");

                    for (var RegionalCityIndex = 0; RegionalCityIndex < RegionalCities.length; RegionalCityIndex++)
                    {
                        if (RegionalCity.Latitude == RegionalCities[RegionalCityIndex].Latitude &&
                            RegionalCity.Longitude == RegionalCities[RegionalCityIndex].Longitude)
                        {
                            RegionalCities.splice(RegionalCityIndex, 1);
                            Total--;
                        }
                    }

                    RegionalMapOnLoad();
                    return;
                }
            });

        });

        if (Total == Count)
        {
            //if (TomorrowForecast == true)
            //{
            //    WeatherParameters.Progress.TomorrowsRegionalMap = LoadStatuses.Loaded;
            //}
            //else
            //{
            //    WeatherParameters.Progress.CurrentRegionalMap = LoadStatuses.Loaded;
            //}

            PopulateRegionalMap();
            return;
        }
    };
    img.onload = RegionalMapOnLoad;
    if (WeatherParameters.State == "HI")
    {
        img.src = "images/HawaiiRadarMap4.png";
    }
    else if (WeatherParameters.State == "AK")
    {
        img.src = "images/AlaskaRadarMap6.png";
    }
    else
    {
        img.src = "images/basemap2.png";
    }
}

var DrawText = function (context, font, size, color, x, y, text, shadow, align)
{
    if (!shadow)
    {
        shadow = 0;
    }
    if (!align)
    {
        align = "start";
    }

    context.textAlign = align;
    context.font = size + " '" + font + "'";
    context.shadowColor = "#000000";
    context.shadowOffsetX = shadow;
    context.shadowOffsetY = shadow;
    context.strokeStyle = "#000000";
    context.lineWidth = 2;
    context.strokeText(text, x, y);
    context.fillStyle = color;
    context.fillText(text, x, y);
    context.fillStyle = "";
    context.strokeStyle = "";
    context.shadowOffsetX = 0;
    context.shadowOffsetY = 0;
};

var GetDistance = function(x1 ,y1, x2, y2)
{
    return Math.sqrt((x2-=x1)*x2 + (y2-=y1)*y2);
};

var GetXYFromLatitudeLongitude = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    var ImgHeight = 1600;
    var ImgWidth = 2550;

    SourceY = (50.5 - Latitude) * 55.2;
    SourceY -= OffsetY; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    SourceX = ((-127.5 - Longitude) * 41.775) * -1;
    SourceX -= OffsetX; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX, Y: SourceY };
}

var GetXYFromLatitudeLongitudeDoppler = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    //var ImgHeight = 1600;
    //var ImgWidth = 2550;
    var ImgHeight = 3200;
    var ImgWidth = 5100;

    //SourceY = (50.5 - Latitude) * 55.2;
    SourceY = (51.75 - Latitude) * 55.2;
    SourceY -= OffsetY; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    //SourceX = ((-127.5 - Longitude) * 41.775) * -1;
    SourceX = ((-130.37 - Longitude) * 41.775) * -1;
    SourceX -= OffsetX; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX * 2, Y: SourceY * 2 };
}

var GetXYFromLatitudeLongitudeDoppler2 = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    var ImgHeight = 6000;
    var ImgWidth = 2800;

    //SourceY = (51.75 - Latitude) * 56.5; (Org)
    //SourceY = (53.05 - Latitude) * 55.2; //(Montgomery: 32.3802) 1140.97296
    //SourceY = (51.95 - Latitude) * 55.2; //(Binghamton: 42.0987) 543.79176
    SourceY = (51 - Latitude) * 61.4481; //
    //SourceY = (50.7483 - Latitude) * 61.4481; //(New Orleans: 29.83) = 1285.38979023
    SourceY -= OffsetY; // Centers map.

    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    //SourceX = ((-130.37 - Longitude) * 41.775) * -1; (Org)
    //SourceX = ((-129.55 - Longitude) * 41.775) * -1; //(Montgomery: -86.3001) = -1,806.7645725
    //SourceX = ((-129.65 - Longitude) * 41.775) * -1; //(Binghamton: -75.9112) = -2,244.93837
    SourceX = ((-129.138 - Longitude) * 42.1768) * -1; //
    //SourceX = ((-129.038 - Longitude) * 42.1768) * -1; //(New Orleans: -90.02) =  -1645.6543824
    SourceX -= OffsetX; // Centers map.

    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX * 2, Y: SourceY * 2 };
}

var GetMinMaxLatitudeLongitude = function (X, Y, OffsetX, OffsetY)
{
    var maxLat = ((Y / 55.2) - 50.5) * -1;
    var minLat = (((Y + (OffsetY * 2)) / 55.2) - 50.5) * -1;
    var minLon = (((X * -1) / 41.775) + 127.5) * -1;
    var maxLon = ((((X + (OffsetX * 2)) * -1) / 41.775) + 127.5) * -1;

    return { MinLatitude: minLat, MaxLatitude: maxLat, MinLongitude: minLon, MaxLongitude: maxLon };
};

var GetXYForCity = function (City, MaxLatitude, MinLongitude)
{
    var x = (City.Longitude - MinLongitude) * 57;
    var y = (MaxLatitude - City.Latitude) * 70;

    if (y < 30)
    {
        y = 30;
    }
    else if (y > 282)
    {
        y = 282;
    }

    if (x < 40)
    {
        x = 40;
    }
    else if (x > 580)
    {
        x = 580;
    }

    return { X: x, Y: y };
};

var GetXYFromLatitudeLongitudeAK = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    var ImgHeight = 1142;
    var ImgWidth = 1200;

    SourceY = (73.0 - Latitude) * 56;
    SourceY -= OffsetY; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    SourceX = ((-175.0 - Longitude) * 25.0) * -1;
    SourceX -= OffsetX // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX, Y: SourceY };
}

var GetMinMaxLatitudeLongitudeAK = function (X, Y, OffsetX, OffsetY)
{
    var maxLat = ((Y / 56) - 73.0) * -1;
    var minLat = (((Y + (OffsetY * 2)) / 56) - 73.0) * -1;
    var minLon = (((X * -1) / 25) + 175.0) * -1;
    var maxLon = ((((X + (OffsetX * 2)) * -1) / 25) + 175.0) * -1;

    return { MinLatitude: minLat, MaxLatitude: maxLat, MinLongitude: minLon, MaxLongitude: maxLon };
};

var GetXYForCityAK = function (City, MaxLatitude, MinLongitude)
{
    var x = (City.Longitude - MinLongitude) * 37;
    var y = (MaxLatitude - City.Latitude) * 70;

    if (y < 30)
    {
        y = 30;
    }
    else if (y > 282)
    {
        y = 282;
    }

    if (x < 40)
    {
        x = 40;
    }
    else if (x > 580)
    {
        x = 580;
    }

    return { X: x, Y: y };
};

var GetXYFromLatitudeLongitudeHI = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    var ImgHeight = 571;
    var ImgWidth = 600;

    SourceY = (25 - Latitude) * 55.2;
    SourceY -= OffsetY; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    SourceX = ((-164.5 - Longitude) * 41.775) * -1;
    SourceX -= OffsetX // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX, Y: SourceY };
}

var GetMinMaxLatitudeLongitudeHI = function (X, Y, OffsetX, OffsetY)
{
    var maxLat = ((Y / 55.2) - 25) * -1;
    var minLat = (((Y + (OffsetY * 2)) / 55.2) - 25) * -1;
    var minLon = (((X * -1) / 41.775) + 164.5) * -1;
    var maxLon = ((((X + (OffsetX * 2)) * -1) / 41.775) + 164.5) * -1;

    return { MinLatitude: minLat, MaxLatitude: maxLat, MinLongitude: minLon, MaxLongitude: maxLon };
};

var GetXYForCityHI = function (City, MaxLatitude, MinLongitude)
{
    var x = (City.Longitude - MinLongitude) * 57;
    var y = (MaxLatitude - City.Latitude) * 70;

    if (y < 30)
    {
        y = 30;
    }
    else if (y > 282)
    {
        y = 282;
    }

    if (x < 40)
    {
        x = 40;
    }
    else if (x > 580)
    {
        x = 580;
    }

    return { X: x, Y: y };
};

var ShowDopplerMap = function (WeatherParameters)
{

    // ALASKA ISN'T SUPPORTED!
    if (WeatherParameters.State == "AK")
    {
        WeatherParameters.Progress.DopplerRadar = LoadStatuses.NoData;
        return;
    }

    var img = new Image();
    var cnvDopplerMap;
    var cnvDopplerMapId;
    var divDopplerMap;
    var context;
    var SourceX;
    var SourceY;
    var OffsetY;
    var OffsetX;
    var cnvRadarWorkerId;
    var cnvRadarWorker;
    var contextWorker;

    divDopplerMap = divDopplerRadarMap;
    cnvDopplerMapId = "cnvDopplerRadarMap";
    cnvRadarWorkerId = "cnvRadarWorker";

    // Clear the current image.
    divDopplerMap.empty();

    if (_DopplerRadarInterval != null)
    {
        //window.clearInterval(_DopplerRadarInterval);
        window.clearTimeout(_DopplerRadarInterval);
        _DopplerRadarInterval = null;
    }

    img.onload = function ()
    {
        console.log("Image Loaded");

        divDopplerMap.html("<canvas id='" + cnvDopplerMapId + "' /><canvas id='" + cnvRadarWorkerId + "' />");
        cnvDopplerMap = $("#" + cnvDopplerMapId);
        cnvDopplerMap.attr("width", "640"); // For Chrome.
        cnvDopplerMap.attr("height", "367"); // For Chrome.
        context = cnvDopplerMap[0].getContext("2d", { willReadFrequently: true });

        cnvRadarWorker = $("#" + cnvRadarWorkerId);
        OffsetX = 120;
        OffsetY = 69;
        if (WeatherParameters.State == "HI")
        {
            cnvRadarWorker.attr("width", "600"); // For Chrome.
            cnvRadarWorker.attr("height", "571"); // For Chrome.

            var SourceXY = GetXYFromLatitudeLongitudeHI(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
        }
        else
        {
            cnvRadarWorker.attr("width", "2550"); // For Chrome.
            cnvRadarWorker.attr("height", "1600"); // For Chrome.
            //cnvRadarWorker.attr("width", "5100"); // For Chrome.
            //cnvRadarWorker.attr("height", "3200"); // For Chrome.

            //cnvDopplerMap.attr("width", "1280"); // For Chrome.
            //cnvDopplerMap.attr("height", "734"); // For Chrome.
            OffsetX *= 2;
            OffsetY *= 2;

            var SourceXY = GetXYFromLatitudeLongitudeDoppler(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
        }
        cnvRadarWorker.css("display", "none");
        contextWorker = cnvRadarWorker[0].getContext("2d", { willReadFrequently: true });
        SourceX = SourceXY.X;
        SourceY = SourceXY.Y;

        // Draw them onto the map.
        context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);

        // Find the most current doppler radar image.
        //var Url = "http://radar.weather.gov/Conus/RadarImg/mosaic_times.txt";
        var Url = "https://radar.weather.gov/Conus/RadarImg/";
        //Url = "cors/?u=" + encodeURIComponent(Url);

        //var TimesMax = 6;
        var TimesCount = 0;
        var RadarUrls = [];
        var RadarImages = [];
        var RadarContexts = [];

        // Load the xml file using ajax 
        $.ajaxCORS({
            type: "GET",
            url: Url,
            dataType: "text",
            crossDomain: true,
            cache: false,
            success: function (text)
            {
                //console.log(text);

                //// Get the doppler radar image urls.
                //var Times = text.split(" \n");
                //var TimesUbnd = Times.length - 2;

                //for (var Index = TimesUbnd; Index > TimesUbnd - _DopplerRadarImageMax; Index--)
                //{
                //    //http://radar.weather.gov/Conus/RadarImg/Conus_20161004_0028_N0Ronly.gif
                //    var Url = "http://radar.weather.gov/Conus/RadarImg/Conus_";
                //    Url += Times[Index] + "_N0Ronly.gif";
                //    Url = "cors/?u=" + encodeURIComponent(Url);

                //    RadarUrls.push(Url);
                //}
                ////console.log(RadarUrls);

                var $text = $(text);
                $text.find("[src]").attr("src", "");

                if (WeatherParameters.State == "HI")
                {
                    var Urls = $text.find("a[href*='hawaii_']");
                    var UrlsUnd = Urls.length - 3;
                    var latest = "https://radar.weather.gov/Conus/RadarImg/hawaii_radaronly.gif";
                }
                else
                {
                    var Urls = $text.find("a[href*='Conus_']");
                    var UrlsUnd = Urls.length - 1;
                    var latest = "https://radar.weather.gov/Conus/RadarImg/latest_radaronly.gif";
                }

                // add the fixed named latest image
                RadarUrls.push("cors/?u=" + encodeURIComponent(latest));
                for (var Index = UrlsUnd; Index > UrlsUnd - _DopplerRadarImageMax + 1; Index--)
                {
                    //http://radar.weather.gov/Conus/RadarImg/Conus_20161004_0028_N0Ronly.gif
                    var Url = "https://radar.weather.gov/Conus/RadarImg/";
                    Url += $(Urls[Index]).attr("href");
                    Url = "cors/?u=" + encodeURIComponent(Url);

                    RadarUrls.push(Url);
                }

                // Load the most recent doppler radar images.
                $(RadarUrls).each(function (Index, Value)
                {
                    var Url = this.toString();
                    var RadarImage = new Image();

                    RadarImage.onload = function ()
                    {
                        TimesCount++;

                        if (TimesCount == _DopplerRadarImageMax)
                        {
                            $(RadarImages).each(function (Index, Value)
                            {
                                var RadarImage = this;
                                var RadarContext = RadarContexts[Index][0].getContext("2d", { willReadFrequently: true });

                                contextWorker.clearRect(0, 0, contextWorker.canvas.width, contextWorker.canvas.height);
                                //DrawBox(contextWorker, "rgb(255,255,255)", 0, 0, 640, 480);

                                //contextWorker.imageSmoothingEnabled = false;
                                //contextWorker.webkitImageSmoothingEnabled = false;
                                //contextWorker.mozImageSmoothingEnabled = false;
                                //contextWorker.msImageSmoothingEnabled = false;
                                //contextWorker.oImageSmoothingEnabled = false;
                                SmoothingEnabled(contextWorker, false);

                                if (WeatherParameters.State == "HI")
                                {
                                    contextWorker.drawImage(RadarImage, 0, 0, 571, 600);
                                }
                                else
                                {
                                    contextWorker.drawImage(RadarImage, 0, 0, 2550, 1600);
                                    //contextWorker.drawImage(RadarImage, 0, 0, 5100, 3200, 0, 0, 2550, 1600);
                                }
                                //context.drawImage(RadarImage, 0, 0);

                                if (WeatherParameters.State == "HI")
                                {
                                    var RadarOffsetX = 120;
                                    var RadarOffsetY = 69;
                                    //var RadarSourceXY = GetRadarXYFromLatitudeLongitude(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                    var RadarSourceXY = GetXYFromLatitudeLongitudeHI(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                    var RadarSourceX = RadarSourceXY.X;
                                    var RadarSourceY = RadarSourceXY.Y;
                                }
                                else
                                {
                                    //var RadarOffsetX = 120;
                                    //var RadarOffsetY = 69;
                                    var RadarOffsetX = 117;
                                    var RadarOffsetY = 60;
                                    //var RadarSourceXY = GetRadarXYFromLatitudeLongitude(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                    //var RadarSourceXY = GetXYFromLatitudeLongitude(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                    //var RadarSourceX = RadarSourceXY.X;
                                    //var RadarSourceY = RadarSourceXY.Y;
                                    var RadarSourceXY = GetXYFromLatitudeLongitudeDoppler(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                    var RadarSourceX = RadarSourceXY.X / 2;
                                    var RadarSourceY = RadarSourceXY.Y / 2;
                                }

                                // Draw them onto the map.
                                RadarContext.clearRect(0, 0, RadarContext.canvas.width, RadarContext.canvas.height);
                                //DrawBox(RadarContext, "rgb(255,255,255)", 0, 0, 640, 480);

                                // Disable Image Smoothing for the doppler radar!
                                //RadarContext.imageSmoothingEnabled = false;
                                //RadarContext.webkitImageSmoothingEnabled = false;
                                //RadarContext.mozImageSmoothingEnabled = false;
                                //RadarContext.msImageSmoothingEnabled = false;
                                //RadarContext.oImageSmoothingEnabled = false;
                                SmoothingEnabled(RadarContext, false);

                                //RadarImage.width = 2550;

                                RadarContext.drawImage(contextWorker.canvas, RadarSourceX, RadarSourceY, (RadarOffsetX * 2), (RadarOffsetY * 2.33), 0, 0, 640, 367);
                                RemoveDopplerRadarImageNoise(RadarContext);

                            });

                            console.log("Doppler Radar Images Loaded");

                            //_DopplerRadarImageIndex = _DopplerRadarImageMax - 2;

                            //var ShowDopplarRadarImage = function ()
                            //{
                            //    var RadarContext = RadarContexts[_DopplerRadarImageIndex][0].getContext("2d", { willReadFrequently: true });
                            //    context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);
                            //    MergeDopplerRadarImage(context, RadarContext);

                            //    var Interval = 500;
                            //    _DopplerRadarImageIndex--;
                            //    if (_DopplerRadarImageIndex == -1)
                            //    {
                            //        Interval = 2000;
                            //        _DopplerRadarImageIndex = _DopplerRadarImageMax - 1;
                            //    }

                            //    _DopplerRadarInterval = window.setTimeout(function () { ShowDopplarRadarImage() }, Interval);
                            //};
                            //_DopplerRadarInterval = window.setTimeout(function () { ShowDopplarRadarImage() }, 5000);

                            WeatherParameters.DopplerRadarInfo = {
                                RadarContexts: RadarContexts,
                                RadarImage: img,
                                RadarMapContext: context,
                                RadarSourceX: SourceX,
                                RadarSourceY: SourceY,
                                OffsetY: OffsetY,
                                OffsetX: OffsetX,
                            };

                            var RadarContext = RadarContexts[0][0].getContext("2d", { willReadFrequently: true });
                            context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);
                            MergeDopplerRadarImage(context, RadarContext);

                            //WeatherParameters.Progress.DopplerRadar = LoadStatuses.Loaded;

                            // Draw canvas
                            var BackGroundImage = new Image();
                            BackGroundImage.onload = function ()
                            {
                                var canvas = canvasLocalRadar[0];
                                var context = canvas.getContext("2d", { willReadFrequently: true });
                                context.drawImage(BackGroundImage, 0, 0);

                                // Title
                                DrawText(context, "Arial", "bold 28pt", "#ffffff", 175, 65, "Local", 2);
                                DrawText(context, "Arial", "bold 28pt", "#ffffff", 175, 100, "Radar", 2);

                                DrawText(context, "Arial", "bold 18pt", "#ffffff", 390, 49, "PRECIP", 2);
                                DrawText(context, "Arial", "bold 18pt", "#ffffff", 298, 73, "Light", 2);
                                DrawText(context, "Arial", "bold 18pt", "#ffffff", 517, 73, "Heavy", 2);

                                var x = 362;
                                var y = 52;
                                DrawBox(context, "#000000", x - 2, y - 2, 154, 28);
                                DrawBox(context, "rgb(49, 210, 22)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(28, 138, 18)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(20, 90, 15)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(10, 40, 10)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(196, 179, 70)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(190, 72, 19)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(171, 14, 14)", x, y, 17, 24); x += 19;
                                DrawBox(context, "rgb(115, 31, 4)", x, y, 17, 24); x += 19;

                                DrawBox(context, "rgb(143, 73, 95)", 318, 83, 32, 24);
                                DrawBox(context, "rgb(250, 122, 232)", 320, 85, 28, 20);
                                DrawText(context, "Arial", "bold 18pt", "#ffffff", 355, 105, "= Incomplete Data", 2);

                                if (window._DopplerRadarCopyTimer) { window.clearInterval(window._DopplerRadarCopyTimer); }
                                window._DopplerRadarCopyTimer = window.setInterval(function ()
                                {
                                    context.drawImage(cnvDopplerMap[0], 0, 0, 640, 367, 0, 113, 640, 367);
                                    UpdateWeatherCanvas(WeatherParameters, canvasLocalRadar);
                                }, 100);

                                WeatherParameters.Progress.DopplerRadar = LoadStatuses.Loaded;
                                ScheduleDopplerRadarRefresh(WeatherParameters);
                            };
                            BackGroundImage.src = "images/BackGround4_1.png";
                            //BackGroundImage.src = "images/BackGround4_" + _Themes.toString() + ".png";

                        }
                    };
                    RadarImage.src = Url;
                    RadarImages.push(RadarImage);

                    var id = "cnvRadar" + Index.toString();
                    var RadarContext = $("#" + id);
                    if (RadarContext.length == 0)
                    {
                        $("body").append("<canvas id='" + id + "' />");
                        RadarContext = $("#" + id);
                        RadarContext.attr("width", "640"); // For Chrome.
                        RadarContext.attr("height", "367"); // For Chrome.
                        RadarContext.css("display", "none");
                    }
                    RadarContexts.push(RadarContext);
                });

            },
            error: function (xhr, error, errorThrown)
            {
                console.error("Get mosaic_times.txt failed: " + errorThrown);
                WeatherParameters.Progress.DopplerRadar = LoadStatuses.Failed;
            }
        });

    };
    if (WeatherParameters.State == "HI")
    {
        img.src = "images/HawaiiRadarMap2.png";
    }
    else
    {
        img.src = "images/4000RadarMap2.jpg";
        //img.src = "images/4000RadarMap2.png";
    }
}

// Troy 2026-12-12: radar refreshes every 5 minutes between hourly
// :31 OSOILM condition runs. Re-runs the live NWS mosaic load; if a
// reload fails the previous frames stay until the next cycle.
var _DopplerRadarRefreshTimer = null;
var ScheduleDopplerRadarRefresh = function (WeatherParameters)
{
    if (_DopplerRadarRefreshTimer != null) { return; }
    _DopplerRadarRefreshTimer = window.setInterval(function ()
    {
        try { window._LastDopplerRadarIndexDrawn = -1; ShowDopplerMap2(WeatherParameters); } catch (e) { console.error("Radar refresh failed: " + e); }
    }, 5 * 60 * 1000);
};

var ShowDopplerMap2 = function (WeatherParameters)
{

    // ALASKA ISN'T SUPPORTED!
    if (WeatherParameters.State == "AK")
    {
        WeatherParameters.Progress.DopplerRadar = LoadStatuses.NoData;
        return;
    }
    // HAWAII ISN'T SUPPORTED!
    if (WeatherParameters.State == "HI")
    {
        WeatherParameters.Progress.DopplerRadar = LoadStatuses.NoData;
        return;
    }

    var img = new Image();
    var cnvDopplerMap;
    var cnvDopplerMapId;
    var divDopplerMap;
    var context;
    var SourceX;
    var SourceY;
    var OffsetY;
    var OffsetX;
    var cnvRadarWorkerId;
    var cnvRadarWorker;
    var contextWorker;

    divDopplerMap = divDopplerRadarMap;
    cnvDopplerMapId = "cnvDopplerRadarMap";
    cnvRadarWorkerId = "cnvRadarWorker";

    // Clear the current image.
    divDopplerMap.empty();

    if (_DopplerRadarInterval != null)
    {
        window.clearTimeout(_DopplerRadarInterval);
        _DopplerRadarInterval = null;
    }

    img.onload = function ()
    {
        console.log("Image Loaded");

        divDopplerMap.html("<canvas id='" + cnvDopplerMapId + "' /><canvas id='" + cnvRadarWorkerId + "' />");
        cnvDopplerMap = $("#" + cnvDopplerMapId);
        cnvDopplerMap.attr("width", "640"); // For Chrome.
        cnvDopplerMap.attr("height", "367"); // For Chrome.
        context = cnvDopplerMap[0].getContext("2d", { willReadFrequently: true });

        var FolderName;

        cnvRadarWorker = $("#" + cnvRadarWorkerId);
        OffsetX = 120;
        OffsetY = 69;
        var SourceXY;

        if (WeatherParameters.State == "HI")
        {
            FolderName = "hicomp";
            cnvRadarWorker.attr("width", "600"); // For Chrome.
            cnvRadarWorker.attr("height", "571"); // For Chrome.

            SourceXY = GetXYFromLatitudeLongitudeHI(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
        }
        else
        {
            FolderName = "uscomp";
            cnvRadarWorker.attr("width", "2550"); // For Chrome.
            cnvRadarWorker.attr("height", "1600"); // For Chrome.
            OffsetX *= 2;
            OffsetY *= 2;

            SourceXY = GetXYFromLatitudeLongitudeDoppler(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
        }
        cnvRadarWorker.css("display", "none");
        contextWorker = cnvRadarWorker[0].getContext("2d", { willReadFrequently: true });
        SourceX = SourceXY.X;
        SourceY = SourceXY.Y;

        // Draw them onto the map.
        context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);

        // Find the most current doppler radar image.
        //var Url = "https://radar.weather.gov/Conus/RadarImg/";
        //https://mesonet.agron.iastate.edu/archive/data/2020/11/26/GIS/uscomp/
        // TROY 2026-12-24: IEM archive directory listings stopped
        // loading in the kiosk (huge/slow listing, fetch failed), so
        // the Local Radar page was skipped from the cycle. Use IEM's
        // rolling current frames instead: n0r_0 is newest, then
        // 5-minute steps back. Same 2550x1600 uscomp image.
        var TimesCount = 0;
        var RadarUrls = [];
        var RadarImages = [];
        var RadarContexts = [];
        for (var _ri = 0; _ri < _DopplerRadarImageMax; _ri++)
        {
            RadarUrls.push("https://mesonet.agron.iastate.edu/data/gis/images/4326/USCOMP/n0r_" + _ri + ".png");
        }

        var FinishedRadarUrls = function ()
        {
            // Verify that we have at least the maximum number of images that can be used by frames
            if (RadarUrls.length < _DopplerRadarImageMax)
            {
                console.error("No radar urls found!");
                WeatherParameters.Progress.DopplerRadar = LoadStatuses.Failed;
                return;
            }

            // Sort the images by newest first
            RadarUrls.sort();
            // Reverse the order of the array
            RadarUrls.reverse();
            // Remove all but the last max number of files
            RadarUrls.splice(_DopplerRadarImageMax);

            // Load the most recent doppler radar images.
            $(RadarUrls).each(function (Index, Value)
            {
                var Url = this.toString();
                var RadarImage = new Image();

                RadarImage.onload = function ()
                {
                    TimesCount++;

                    if (TimesCount == _DopplerRadarImageMax)
                    {
                        $(RadarImages).each(function (Index, Value)
                        {
                            var RadarImage = this;
                            var RadarContext = RadarContexts[Index][0].getContext("2d", { willReadFrequently: true });

                            contextWorker.clearRect(0, 0, contextWorker.canvas.width, contextWorker.canvas.height);
                            SmoothingEnabled(contextWorker, false);

                            if (WeatherParameters.State == "HI")
                            {
                                contextWorker.drawImage(RadarImage, 0, 0, 571, 600);
                            }
                            else
                            {
                                contextWorker.drawImage(RadarImage, 0, 0, 2550, 1600);
                            }

                            var RadarOffsetX;
                            var RadarOffsetY;
                            var RadarSourceXY;
                            var RadarSourceX;
                            var RadarSourceY;

                            if (WeatherParameters.State == "HI")
                            {
                                RadarOffsetX = 120;
                                RadarOffsetY = 69;
                                RadarSourceXY = GetXYFromLatitudeLongitudeHI(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                RadarSourceX = RadarSourceXY.X;
                                RadarSourceY = RadarSourceXY.Y;
                            }
                            else
                            {
                                RadarOffsetX = 120;
                                RadarOffsetY = 70;
                                RadarSourceXY = GetXYFromLatitudeLongitudeDoppler2(WeatherParameters.Latitude, WeatherParameters.Longitude, OffsetX, OffsetY);
                                RadarSourceX = RadarSourceXY.X / 2;
                                RadarSourceY = RadarSourceXY.Y / 2;
                            }

                            // Draw them onto the map.
                            RadarContext.clearRect(0, 0, RadarContext.canvas.width, RadarContext.canvas.height);

                            // Disable Image Smoothing for the doppler radar!
                            SmoothingEnabled(RadarContext, false);

                            //RadarContext.drawImage(contextWorker.canvas, RadarSourceX * .986, RadarSourceY * 1.04, (RadarOffsetX * 2), (RadarOffsetY * 2.33), 0, 0, 640, 367);
                            RadarContext.drawImage(contextWorker.canvas, RadarSourceX, RadarSourceY, (RadarOffsetX * 2), (RadarOffsetY * 2.33), 0, 0, 640, 367);
                            // TROY-FARM P19: never let one bad radar frame
                            // abort the image loop (and with it the
                            // DopplerRadar completion below).
                            try { RemoveDopplerRadarImageNoise2(RadarContext); } catch (ex) { console.warn("RemoveDopplerRadarImageNoise2 failed for one frame: " + ex); }

                        });

                        console.log("Doppler Radar Images Loaded");

                        WeatherParameters.DopplerRadarInfo = {
                            RadarContexts: RadarContexts,
                            RadarImage: img,
                            RadarMapContext: context,
                            RadarSourceX: SourceX,
                            RadarSourceY: SourceY,
                            OffsetY: OffsetY,
                            OffsetX: OffsetX,
                        };

                        var RadarContext = RadarContexts[0][0].getContext("2d", { willReadFrequently: true });
                        context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);
                        MergeDopplerRadarImage(context, RadarContext);

                        // Draw canvas
                        var BackGroundImage = new Image();
                        var _DrawLocalRadar = function (_p19Loaded)
                        {
                            var canvas = canvasLocalRadar[0];
                            var context = canvas.getContext("2d", { willReadFrequently: true });
                            if (_p19Loaded) { context.drawImage(BackGroundImage, 0, 0); }

                            // Title
                            DrawText(context, "Arial", "bold 28pt", "#ffffff", 175, 65, "Local", 2);
                            DrawText(context, "Arial", "bold 28pt", "#ffffff", 175, 100, "Radar", 2);

                            DrawText(context, "Arial", "bold 18pt", "#ffffff", 390, 49, "PRECIP", 2);
                            DrawText(context, "Arial", "bold 18pt", "#ffffff", 298, 73, "Light", 2);
                            DrawText(context, "Arial", "bold 18pt", "#ffffff", 517, 73, "Heavy", 2);

                            var x = 362;
                            var y = 52;
                            DrawBox(context, "#000000", x - 2, y - 2, 154, 28);
                            DrawBox(context, "rgb(49, 210, 22)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(28, 138, 18)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(20, 90, 15)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(10, 40, 10)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(196, 179, 70)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(190, 72, 19)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(171, 14, 14)", x, y, 17, 24); x += 19;
                            DrawBox(context, "rgb(115, 31, 4)", x, y, 17, 24); x += 19;

                            DrawBox(context, "rgb(143, 73, 95)", 318, 83, 32, 24);
                            DrawBox(context, "rgb(250, 122, 232)", 320, 85, 28, 20);
                            DrawText(context, "Arial", "bold 18pt", "#ffffff", 355, 105, "= Incomplete Data", 2);

                            // TROY 2026-12-24: clear the old copy timer
                            // first -- a new one stacked up every
                            // 5-minute radar refresh and made the
                            // picture sputter worse over time.
                            if (window._LocalRadarCopyTimer) { window.clearInterval(window._LocalRadarCopyTimer); }
                            window._LocalRadarCopyTimer = window.setInterval(function ()
                            {
                                // TROY-FARM perf (2026-12-12): don't
                                // copy/redraw radar while offscreen.
                                var _rr = canvasLocalRadar[0].getBoundingClientRect();
                                if (_rr.bottom < 0 || _rr.top > window.innerHeight)
                                {
                                    return;
                                }
                                context.drawImage(cnvDopplerMap[0], 0, 0, 640, 367, 0, 113, 640, 367);
                                UpdateWeatherCanvas(WeatherParameters, canvasLocalRadar);
                            }, 200);

                            WeatherParameters.Progress.DopplerRadar = LoadStatuses.Loaded;
                        };
                        // TROY-FARM P19 (2026-11-14): same hung-image gate
                        // as E6/E7 for BackGround4_1.png — without it, a
                        // hung/errored radar background leaves DopplerRadar
                        // at Loading forever and auto-play never starts.
                        // Proceed exactly once on load, error, or an 8s
                        // timeout; draw the photo only if it loaded.
                        var _p19LocalRadarDone = false;
                        var _p19LocalRadarProceed = function (_loaded) { if (_p19LocalRadarDone) return; _p19LocalRadarDone = true; _DrawLocalRadar(_loaded); };
                        BackGroundImage.onload = function () { _p19LocalRadarProceed(true); };
                        BackGroundImage.onerror = function () { _p19LocalRadarProceed(false); };
                        window.setTimeout(function () { _p19LocalRadarProceed(false); }, 8000);
                        BackGroundImage.src = "images/BackGround4_1.png";
                    }
                };
                // TROY-FARM P23 (item 5): same CORS treatment as the base
                // map — the IEM frames send ACAO: *, so the pixel remap
                // (black -> transparent) can run and the map shows
                // through. Retry once without CORS if the CORS load fails.
                RadarImage.crossOrigin = "anonymous";
                RadarImage.onerror = function ()
                {
                    RadarImage.onerror = null;
                    RadarImage.removeAttribute("crossorigin");
                    RadarImage.src = Url;
                };
                RadarImage.src = Url;
                RadarImages.push(RadarImage);

                var id = "cnvRadar" + Index.toString();
                var RadarContext = $("#" + id);
                if (RadarContext.length == 0)
                {
                    $("body").append("<canvas id='" + id + "' />");
                    RadarContext = $("#" + id);
                    RadarContext.attr("width", "640"); // For Chrome.
                    RadarContext.attr("height", "367"); // For Chrome.
                    RadarContext.css("display", "none");
                }
                RadarContexts.push(RadarContext);
            });
        };
        FinishedRadarUrls();

    };

    // TROY-FARM P23 (item 5): load the base map with CORS so the radar
    // merge can read its pixels (getImageData). Without this the map
    // canvas is tainted, the P22 fallback paints the black frame
    // background over it, and the map renders black. Both hosts send
    // ACAO: * (verified 2026-11-14). If the CORS load ever fails, retry
    // once as a plain image (degrades to the old black map, not no radar).
    img.crossOrigin = "anonymous";
    img.onerror = function ()
    {
        img.onerror = null;
        img.removeAttribute("crossorigin");
        img.src = img.src + ((img.src.indexOf("?") == -1) ? "?" : "&") + "_p23retry=1";
    };
    if (WeatherParameters.State == "HI")
    {
        img.src = "images/HawaiiRadarMap2.png";
    }
    else
    {
        img.src = "images/4000RadarMap2.jpg";
    }
}

var UpdateDopplarRadarImage = function (Offset)
{
    switch (Offset)
    {
        case undefined:
            break;
        case 0:
            _DopplerRadarImageIndex = _DopplerRadarImageMax - 1;
            break;
        case Infinity:
            _DopplerRadarImageIndex = 0;
            break;
        default:
            _DopplerRadarImageIndex -= Offset;
            if (_DopplerRadarImageIndex > _DopplerRadarImageMax - 1)
            {
                _DopplerRadarImageIndex = 0;
            }
            else if (_DopplerRadarImageIndex < 0)
            {
                _DopplerRadarImageIndex = _DopplerRadarImageMax - 1;
            }
            break;
    }

    var RadarContexts = _WeatherParameters.DopplerRadarInfo.RadarContexts;
    var img = _WeatherParameters.DopplerRadarInfo.RadarImage;
    var context = _WeatherParameters.DopplerRadarInfo.RadarMapContext;
    var SourceX = _WeatherParameters.DopplerRadarInfo.RadarSourceX;
    var SourceY = _WeatherParameters.DopplerRadarInfo.RadarSourceY;
    var OffsetY = _WeatherParameters.DopplerRadarInfo.OffsetY;
    var OffsetX = _WeatherParameters.DopplerRadarInfo.OffsetX;

    var RadarContext = RadarContexts[_DopplerRadarImageIndex][0].getContext("2d", { willReadFrequently: true });
    context.drawImage(img, SourceX, SourceY, (OffsetX * 2), (OffsetY * 2), 0, 0, 640, 367);
    MergeDopplerRadarImage(context, RadarContext);

    //var Interval = 500;
    //_DopplerRadarImageIndex--;
    //if (_DopplerRadarImageIndex == -1)
    //{
    //    Interval = 2000;
    //    _DopplerRadarImageIndex = _DopplerRadarImageMax - 1;
    //}

    //_DopplerRadarInterval = window.setTimeout(function () { ShowDopplarRadarImage() }, Interval);
};

var GetRadarXYFromLatitudeLongitude = function (Latitude, Longitude, OffsetX, OffsetY)
{
    var SourceY = 0;
    var SourceX = 0;
    var ImgHeight = 1600;
    var ImgWidth = 3400;

    SourceY = (50.5 - Latitude) * 55;
    SourceY -= OffsetY; // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceY > (ImgHeight - (OffsetY * 2))) // The OffsetY * 2
    {
        SourceY = ImgHeight - (OffsetY * 2);
    }
    else if (SourceY < 0)
    {
        SourceY = 0;
    }

    //SourceX = ((-127.5 - Longitude) * 41.775) * -1;
    //SourceX = ((-127.5 - Longitude) * 31.33) * -1;
    SourceX = ((-127.5 - Longitude) * 55.8) * -1;
    SourceX -= OffsetX // Centers map.
    // Do not allow the map to exceed the max/min coordinates.
    if (SourceX > (ImgWidth - (OffsetX * 2))) // The OffsetX * 2
    {
        SourceX = ImgWidth - (OffsetX * 2);
    }
    else if (SourceX < 0)
    {
        SourceX = 0;
    }

    return { X: SourceX, Y: SourceY };
}

var RemoveDopplerRadarImageNoise = function (RadarContext)
{
    var RadarImageData = RadarContext.getImageData(0, 0, RadarContext.canvas.width, RadarContext.canvas.height);

    // examine every pixel, 
    // change any old rgb to the new-rgb
    for (var i = 0; i < RadarImageData.data.length; i += 4)
    {
        // i + 0 = red
        // i + 1 = green
        // i + 2 = blue
        // i + 3 = alpha (0 = transparent, 255 = opaque)
        var R = RadarImageData.data[i];
        var G = RadarImageData.data[i + 1];
        var B = RadarImageData.data[i + 2];
        var A = RadarImageData.data[i + 3];

        // is this pixel the old rgb?
        if ((R == 1 && G == 159 && B == 244)
            || (R >= 200 && G >= 200 && B >= 200)
            || (R == 4 && G == 233 && B == 231)
            || (R == 3 && G == 0 && B == 244))
        {
            // change to your new rgb

            // Transparent
            R = 0;
            G = 0;
            B = 0;
            A = 0;
        }
        else if (R == 2 && G == 253 && B == 2)
        {
            // Light Green 1
            R = 49;
            G = 210;
            B = 22;
            A = 255;
        }
        else if (R == 1 && G == 197 && B == 1)
        {
            // Light Green 2
            R = 0;
            G = 142;
            B = 0;
            A = 255;
        }
        else if (R == 0 && G == 142 && B == 0)
        {
            // Dark Green 1
            R = 20;
            G = 90;
            B = 15;
            A = 255;
        }
        else if (R == 253 && G == 248 && B == 2)
        {
            // Dark Green 2
            R = 10;
            G = 40;
            B = 10;
            A = 255;
        }
        else if (R == 229 && G == 188 && B == 0)
        {
            // Yellow
            R = 196;
            G = 179;
            B = 70;
            A = 255;
        }
        else if (R == 253 && G == 139 && B == 0)
        {
            // Orange
            R = 190;
            G = 72;
            B = 19;
            A = 255;
        }
        else if (R == 212 && G == 0 && B == 0)
        {
            // Red
            R = 171;
            G = 14;
            B = 14;
            A = 255;
        }
        else if (R == 188 && G == 0 && B == 0)
        {
            // Brown
            R = 115;
            G = 31;
            B = 4;
            A = 255;
        }


        RadarImageData.data[i] = R;
        RadarImageData.data[i + 1] = G;
        RadarImageData.data[i + 2] = B;
        RadarImageData.data[i + 3] = A;
    }

    RadarContext.putImageData(RadarImageData, 0, 0);

    //MapContext.drawImage(RadarContext.canvas, 0, 0);
};

var RemoveDopplerRadarImageNoise2 = function (RadarContext)
{
    // TROY-FARM P19 (2026-11-14): the radar frames come from IEM
    // cross-origin with no CORS, so the canvas is tainted and
    // getImageData throws SecurityError — the throw aborted the radar
    // image loop before Progress.DopplerRadar could be set to Loaded
    // (the single uncaught exception in the P18 probe, twc3.js:12554).
    // Noise removal is cosmetic; skip it and let the radar completion
    // run with the raw frame colors.
    if (!RadarContext || !RadarContext.getImageData || !RadarContext.canvas)
    {
        return;
    }
    var RadarImageData = null;
    try
    {
        RadarImageData = RadarContext.getImageData(0, 0, RadarContext.canvas.width, RadarContext.canvas.height);
    }
    catch (ex)
    {
        console.warn("RemoveDopplerRadarImageNoise2 skipped (tainted canvas): " + ex);
        return;
    }
    if (!RadarImageData || !RadarImageData.data)
    {
        return;
    }

    // examine every pixel, 
    // change any old rgb to the new-rgb
    for (var i = 0; i < RadarImageData.data.length; i += 4)
    {
        // i + 0 = red
        // i + 1 = green
        // i + 2 = blue
        // i + 3 = alpha (0 = transparent, 255 = opaque)
        var R = RadarImageData.data[i];
        var G = RadarImageData.data[i + 1];
        var B = RadarImageData.data[i + 2];
        var A = RadarImageData.data[i + 3];

        // is this pixel the old rgb?
        if ((R == 0 && G == 0 && B == 0)
            || (R == 0 && G == 236 && B == 236)
            || (R == 1 && G == 160 && B == 246)
            || (R == 0 && G == 0 && B == 246))
        {
            // change to your new rgb

            // Transparent
            R = 0;
            G = 0;
            B = 0;
            A = 0;
        }
        else if ((R == 0 && G == 255 && B == 0))
        {
            // Light Green 1
            R = 49;
            G = 210;
            B = 22;
            A = 255;
        }
        else if ((R == 0 && G == 200 && B == 0))
        {
            // Light Green 2
            R = 0;
            G = 142;
            B = 0;
            A = 255;
        }
        else if ((R == 0 && G == 144 && B == 0))
        {
            // Dark Green 1
            R = 20;
            G = 90;
            B = 15;
            A = 255;
        }
        else if ((R == 255 && G == 255 && B == 0))
        {
            // Dark Green 2
            R = 10;
            G = 40;
            B = 10;
            A = 255;
        }
        else if ((R == 231 && G == 192 && B == 0))
        {
            // Yellow
            R = 196;
            G = 179;
            B = 70;
            A = 255;
        }
        else if ((R == 255 && G == 144 && B == 0))
        {
            // Orange
            R = 190;
            G = 72;
            B = 19;
            A = 255;
        }
        else if ((R == 214 && G == 0 && B == 0)
            || (R == 255 && G == 0 && B == 0))
        {
            // Red
            R = 171;
            G = 14;
            B = 14;
            A = 255;
        }
        else if ((R == 192 && G == 0 && B == 0)
            || (R == 255 && G == 0 && B == 255))
        {
            // Brown
            R = 115;
            G = 31;
            B = 4;
            A = 255;
        }


        RadarImageData.data[i] = R;
        RadarImageData.data[i + 1] = G;
        RadarImageData.data[i + 2] = B;
        RadarImageData.data[i + 3] = A;
    }

    RadarContext.putImageData(RadarImageData, 0, 0);

    //MapContext.drawImage(RadarContext.canvas, 0, 0);
};

var MergeDopplerRadarImage = function (MapContext, RadarContext)
{
    // TROY-FARM P22 (2026-11-14): the map/radar canvases are tainted by
    // cross-origin images loaded without CORS, so getImageData throws
    // SecurityError at all three call sites (12044, 12382, 12502) and the
    // radar never reaches Loaded. Guard once here; on taint, draw the
    // radar frame without the pixel remap and return.
    var MapImageData;
    var RadarImageData;
    try {
        MapImageData = MapContext.getImageData(0, 0, MapContext.canvas.width, MapContext.canvas.height);
        RadarImageData = RadarContext.getImageData(0, 0, RadarContext.canvas.width, RadarContext.canvas.height);
    } catch (ex) {
        MapContext.drawImage(RadarContext.canvas, 0, 0);
        return;
    }

    // examine every pixel, 
    // change any old rgb to the new-rgb
    for (var i = 0; i < RadarImageData.data.length; i += 4)
    {
        // i + 0 = red
        // i + 1 = green
        // i + 2 = blue
        // i + 3 = alpha (0 = transparent, 255 = opaque)

        // is this pixel the old rgb?
        if ((MapImageData.data[i] < 116 && MapImageData.data[i + 1] < 116 && MapImageData.data[i + 2] < 116))
        {
            // change to your new rgb

            // Transparent
            RadarImageData.data[i] = 0;
            RadarImageData.data[i + 1] = 0;
            RadarImageData.data[i + 2] = 0;
            RadarImageData.data[i + 3] = 0;
        }
    }

    RadarContext.putImageData(RadarImageData, 0, 0);

    MapContext.drawImage(RadarContext.canvas, 0, 0);
};

var Progress = function (e)
{
    var WeatherParameters = e.WeatherParameters;

    this.CurrentConditions = LoadStatuses.Loading;
    this.WordedForecast = LoadStatuses.Loading;
    this.FourDayForecast = LoadStatuses.Loading;
    this.HourlyForecast = LoadStatuses.Loading;
    this.TravelForecast = LoadStatuses.Loading;
    this.SpcOutlook = LoadStatuses.Loading;
    this.NearbyConditions = LoadStatuses.Loading;
    this.CurrentRegionalMap = LoadStatuses.Loading;
    this.TomorrowsRegionalMap = LoadStatuses.Loading;
    this.Almanac = LoadStatuses.Loading;
    this.DailyHistory = LoadStatuses.Loading;
    this.DopplerRadar = LoadStatuses.Loading;
    this.Hazards = LoadStatuses.Loading;

    this.Loaded = false;

    var _self = this;
    var _ProgressInterval;

    var canvas = canvasProgress[0];

    _ProgressInterval = window.setInterval(function ()
    {
        if (_self.Loaded == false)
        {
            return;
        }

        if (!gifProgress)
        {
            return;
        }

        var Progress = _self.GetTotalPercentage();
        divProgress.html(Progress.toString());

        //context.drawImage(BackGroundImage, 0, 0);
        //console.log(gifProgress.get_canvas());
        var width = (Progress / 100) * 530 + 1;
        gifProgress.get_canvas().width = width;

        if (Progress > 0)
        {
            // Put white at the end of the progress incase it doesn't render properly
            DrawBox(context, "#ffffff", 53 + width, 430, 530 - width, 18);

            gifProgress.setX(53);
            gifProgress.setY(430);
            //gifProgress.pause();
            //gifProgress.play();
            //context.drawImage(gifProgress.get_canvas(), 50, 430);
        }

        _DisplayLoadingDetails();
        AssignPlayMsOffsets(true);

        if (Progress == 100)
        {
            // TROY-FARM P22 (2026-11-14): the old code cleared the interval
            // BEFORE checking _CallBack, so a tick that reached 100 while
            // _CallBack was unset lost the LOADED fire forever and the
            // footer stayed "Last Update: (None)" (seen live at total=100).
            // Only pause/clear once the callback has actually been
            // delivered; otherwise keep ticking so a late SetCallBack
            // still gets the fire.
            if (_CallBack)
            {
                gifProgress.pause();
                window.clearInterval(_ProgressInterval);
                _CallBack({ Status: "LOADED", LastUpdate: new Date(), });
            }
        }

    }, 250);

    var _DisplayLoadingDetails = function ()
    {
        //context.drawImage(BackGroundImage, 0, 0, 640, 400, 0, 0, 640, 400);
        context.drawImage(BackGroundImage, 0, 100, 640, 300, 0, 100, 640, 300);
        //DrawHorizontalGradientSingle(context, 0, 90, 52, 399, "rgb(46, 18, 81)", "rgb(115, 27, 201)");
        //DrawHorizontalGradientSingle(context, 584, 90, 640, 399, "rgb(46, 18, 81)", "rgb(115, 27, 201)");
        DrawHorizontalGradientSingle(context, 0, 90, 52, 399, _SideColor1, _SideColor2);
        DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

        var OffsetY = 120;
        var __DrawText = function (caption, status)
        {
            var StatusText;
            var StatusColor;
            var Dots;

            Dots = Array(120 - Math.floor(caption.length * 2.5)).join(".");
            DrawText(context, "Star4000 Extended", "19pt", "#ffffff", 70, OffsetY, caption + Dots, 2);

            // Erase any dots that spill into the status text.
            context.drawImage(BackGroundImage, 475, OffsetY - 20, 165, 30, 475, OffsetY - 20, 165, 30);
            //DrawHorizontalGradientSingle(context, 584, 90, 640, 399, "rgb(46, 18, 81)", "rgb(115, 27, 201)");
            DrawHorizontalGradientSingle(context, 584, 90, 640, 399, _SideColor1, _SideColor2);

            switch (status)
            {
                case LoadStatuses.Loading:
                    StatusText = "Loading";
                    StatusColor = "#ffff00";
                    break;
                case LoadStatuses.Loaded:
                    //StatusText = "Loaded";
                    StatusText = "Press Here";
                    StatusColor = "#00ff00";

                    if (caption == "Hazardous Weather")
                    {
                        StatusColor = "#ff0000";
                    }

                    //DrawBox(context, "rgb(33, 40, 90)", 440, OffsetY - 20, 75, 25);
                    context.drawImage(BackGroundImage, 440, OffsetY - 20, 75, 25, 440, OffsetY - 20, 75, 25);
                    break;
                case LoadStatuses.Failed:
                    StatusText = "Failed";
                    StatusColor = "#ff0000";
                    break;
                case LoadStatuses.NoData:
                    StatusText = "No Data";
                    StatusColor = "#C0C0C0";
                    DrawBox(context, "rgb(33, 40, 90)", 475, OffsetY - 15, 75, 15);
                    break;
            }
            //DrawText(context, "Star4000 Extended", "16pt", StatusColor, 500, OffsetY, StatusText, 2);
            DrawText(context, "Star4000 Extended", "19pt", StatusColor, 565, OffsetY, StatusText, 2, "end");
            
            //OffsetY += 25;
            // TROY-FARM P26: 27px spacing so the 11th row (Daily History)
            // still ends at y=390, above the current-conditions strip
            // that starts at y=405 (stock spacing was 25px).
            OffsetY += 27;
        };

        __DrawText("Current Conditions", WeatherParameters.Progress.CurrentConditions);
        __DrawText("Latest Observations", WeatherParameters.Progress.NearbyConditions);
        __DrawText("Hourly Forecast", WeatherParameters.Progress.HourlyForecast);
        __DrawText("Regional Forecast", WeatherParameters.Progress.TomorrowsRegionalMap);
        __DrawText("Regional Observations", WeatherParameters.Progress.CurrentRegionalMap);
        __DrawText("Local Forecast", WeatherParameters.Progress.WordedForecast);
        __DrawText("Extended Forecast", WeatherParameters.Progress.FourDayForecast);
        __DrawText("Almanac", WeatherParameters.Progress.Almanac);
        __DrawText("Daily History", WeatherParameters.Progress.DailyHistory);
        __DrawText("Local Radar", WeatherParameters.Progress.DopplerRadar);
        __DrawText("Hazardous Weather", WeatherParameters.Progress.Hazards);

        ////DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Current Coniditions: " + (WeatherParameters.Progress.CurrentConditions == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Latest Observations: " + (WeatherParameters.Progress.NearbyConditions == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Travel Forecast: " + (WeatherParameters.Progress.HourlyForecast == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Today's Forecast: " + (WeatherParameters.Progress.TomorrowsRegionalMap == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Regional Observations: " + (WeatherParameters.Progress.CurrentRegionalMap == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Local Forecast: " + (WeatherParameters.Progress.WordedForecast == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Extended Forecast: " + (WeatherParameters.Progress.FourDayForecast == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Almanac: " + (WeatherParameters.Progress.Almanac == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Local Radar: " + (WeatherParameters.Progress.DopplerRadar == true ? "Loaded" : "Loading...")); OffsetY += 25;
        //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Hazardous Weather: " + (WeatherParameters.Progress.Hazards == true ? "Loaded" : "Loading...")); OffsetY += 25;

        UpdateWeatherCanvas(WeatherParameters, $(canvas));
        
    };

    this.GetTotalPercentage = function()
    {
        var Percentage = 0;
        var IncreaseAmount = 10;

        if (this.CurrentConditions != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.WordedForecast != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.FourDayForecast != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.HourlyForecast != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.NearbyConditions != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.CurrentRegionalMap != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.TomorrowsRegionalMap != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.Almanac != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.DopplerRadar != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }
        if (this.Hazards != LoadStatuses.Loading)
        {
            Percentage += IncreaseAmount;
        }

        return Percentage;
    }

    var BackGroundImage = new Image();
    var context = canvas.getContext("2d", { willReadFrequently: true });
    var gifProgress;

    this.DrawProgress = function ()
    {
        var DontLoadGifs = _DontLoadGifs;

        // TROY-FARM P17 (2026-11-12): the whole boot was gated on this
        // one image -- BackGroundImage.onload is the ONLY path that sets
        // Loaded and calls e.OnLoad() (-> GetWeather). The Image request
        // to battaglia.ddns.net can wedge on a dead connection (observed:
        // pending 119s+ with no load/error/timeout, while a fresh fetch
        // of the same URL succeeds in <1s), so the app sat on a black
        // canvas forever. Proceed on load OR error OR after an 8s
        // timeout, exactly once; draw the photo background only if it
        // actually loaded.
        var _bgProceeded = false;
        var _bgTimeout = null;
        var _bgProceed = function ()
        {
            if (_bgProceeded) { return; }
            _bgProceeded = true;
            if (_bgTimeout) { window.clearTimeout(_bgTimeout); }

            _self.Loaded = false;

            //context.drawImage(BackGroundImage, 0, 0);

            if (DontLoadGifs == false || !gifProgress)
            {
                // Conditions Icon
                gifProgress = new SuperGif({
                    src: "images/Progress1.gif",
                    loop_delay: 100,
                    auto_play: true,
                    canvas: canvas,
                    x: 50,
                    y: 480,
                });
                gifProgress.load();
            }

            //SmoothingEnabled(context, false);

            // TROY-FARM P17: only draw the photo background when it loaded.
            if (BackGroundImage.complete && BackGroundImage.naturalWidth > 0)
            {
                context.drawImage(BackGroundImage, 0, 0);
            }
            //DrawHorizontalGradientSingle(context, 0, 30, 500, 90, "rgb(114, 27, 200)", "rgb(73, 34, 66)");
            DrawHorizontalGradientSingle(context, 0, 30, 500, 90, _TopColor1, _TopColor2);
            DrawTriangle(context, "rgb(28, 10, 87)", 500, 30, 450, 90, 500, 90);

            //canvasBackGroundDateTime[0].getContext("2d", { willReadFrequently: true }).drawImage(canvas, 0, 0, 175, 60, 410, 30, 175, 60);
            canvasBackGroundDateTime[0].getContext("2d", { willReadFrequently: true }).drawImage(canvas, 615, 45, 262.5, 90, 0, 0, 175, 60); // HD bitmap source rect 1.5x
            canvasBackGroundCurrentConditions[0].getContext("2d", { willReadFrequently: true }).drawImage(canvas, 0, 607.5, 960, 112.5, 0, 0, 640, 75); // HD bitmap source rect 1.5x

            ////DrawText(context, "Star4000 Large", "16pt", "#ffff00", 170, 55, "Current", 3);
            ////DrawText(context, "Star4000 Large", "16pt", "#ffff00", 170, 80, "Conditions", 3);
            //DrawText(context, "Star4000 Large", "16pt", "#ffff00", 170, 55, "WeatherStar", 3);
            //DrawText(context, "Star4000 Large", "16pt", "#ffff00", 170, 80, "4000+", 3);
            DrawTitleText(context, "WeatherStar", "4000+ 1.85                             ");

            // Draw a box for the progress.
            //context.fillStyle = "#000000";
            //context.fillRect(51, 428, 534, 22);
            //context.fillStyle = "#ffffff";
            //context.fillRect(53, 430, 530, 18);
            DrawBox(context, "#000000", 51, 428, 534, 22);
            DrawBox(context, "#ffffff", 53, 430, 530, 18);

            //DrawText(context, "Star4000 Extended", "24pt", "#ffffff", 70, 150, "Mostly Cloudy");
            //var OffsetY = 120;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Current Coniditions: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Latest Observations: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Travel Forecast: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Today's Forecast: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Regional Observations: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Local Forecast: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Extended Forecast: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Almanac: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Local Radar: Loading"); OffsetY += 25;
            //DrawText(context, "Star4000 Extended", "16pt", "#ffffff", 70, OffsetY, "Hazardous Weather: Loading"); OffsetY += 25;
            _DisplayLoadingDetails();

            UpdateWeatherCanvas(WeatherParameters, canvasProgress);
            //Gif.get_canvas().width = 100

            _self.Loaded = true;

            if (DontLoadGifs == false)
            {
                e.OnLoad();
            }
        };
        BackGroundImage.onload = _bgProceed;
        BackGroundImage.onerror = _bgProceed;
        _bgTimeout = window.setTimeout(_bgProceed, 8000);
        //BackGroundImage.src = "images/BackGround1_1.png";
        //BackGroundImage.src = "images/BackGround1_" + _Themes.toString() + ".png";
        BackGroundImage.src = "images/BackGround1_1.png";
    };
    this.DrawProgress();
};


var DrawBox = function (context, color, x, y, width, height)
{
    context.fillStyle = color;
    context.fillRect(x, y, width, height);
};

var DrawBorder = function (context, color, lineWith, x, y, width, height)
{
    context.strokeStyle = color;
    context.lineWidth = lineWith;
    context.strokeRect(x, y, width, height);
};

var DrawTriangle = function (context, color, x1, y1, x2, y2, x3, y3)
{
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.lineTo(x3, y3);
    context.fill();
}

var SmoothingEnabled = function (context, enable)
{
    context.imageSmoothingEnabled = enable;
    context.webkitImageSmoothingEnabled = enable;
    context.mozImageSmoothingEnabled = enable;
    context.msImageSmoothingEnabled = enable;
    context.oImageSmoothingEnabled = enable;
};

var DrawTitleText = function (context, title1, title2)
{
    var font, size, color, x, y, shadow;

    //font = "Star4000 Large";
    //font = "Star4000 Extended";
    font = "Star4000";
    //size = "16pt";
    //size = "24pt";
    size = "24pt";
    color = "#ffff00";
    shadow = 3;
    x = 170;
    y = 55;

    if (title2)
    {
        DrawText(context, font, size, color, x, y, title1, shadow); y += 30;
        DrawText(context, font, size, color, x, y, title2, shadow); y += 30;
    }
    else
    {
        y += 15;
        DrawText(context, font, size, color, x, y, title1, shadow); y += 30;
    }
};

var UpdateWeatherCanvases = function (WeatherParameters)
{
    if (WeatherParameters == null)
    {
        return;
    }

    // TROY-FARM perf (2026-12-12): one hit-test per tick, not one
    // per canvas (~15 forced hit-tests every tick before).
    var _VisibleCanvasEl = document.elementFromPoint(0, 0);
    $(WeatherParameters.WeatherCanvases).each(function ()
    {
        var WeatherCanvas = this;

        // Attempt to save battery/cpu.
        if (_VisibleCanvasEl != WeatherCanvas[0])
        {
            return true;
        }

        UpdateWeatherCanvas(WeatherParameters, WeatherCanvas);
    });

    if (WeatherParameters.Progress.GetTotalPercentage() == 100)
    {
        _UpdateWeatherCurrentConditionCounterMs += _UpdateWeatherUpdateMs;
        _UpdateTravelCitiesCounterMs += _UpdateWeatherUpdateMs;
        _UpdateHazardsCounterMs += _UpdateWeatherUpdateMs;
        _UpdateLocalForecastCounterMs += _UpdateWeatherUpdateMs;
        _UpdateCustomScrollTextMs += _UpdateWeatherUpdateMs;
        _UpdateScrollHazardTextMs += _UpdateWeatherUpdateMs;
        //console.log(_UpdateWeatherUpdateMs);
    }
};

var UpdateWeatherCanvas = function (WeatherParameters, Canvas)
{
    var OkToDrawCurrentConditions = true;
    var OkToDrawNoaaImage = true;
    var OkToDrawCurrentDateTime = true;
    var OkToDrawLogoImage = true;
    var OkToDrawCustomScrollText = false;
    var OkToDrawScrollHazardText = false;
    var bottom = undefined;

    var context = Canvas[0].getContext("2d", { willReadFrequently: true });
    
    if (_ScrollText != "")
    {
        OkToDrawCustomScrollText = true;
    }

    if (_ScrollHazardText == true && WeatherParameters.WeatherHazardConditions.HazardsText != "")
    {
        OkToDrawCustomScrollText = false;
        OkToDrawScrollHazardText = true;
    }

    if (Canvas[0] == canvasProgress[0])
    {
        //OkToDrawCurrentConditions = false;
    }

    if (Canvas[0] == canvasAlmanac[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasAlmanacTides[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasOutlook[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasDailyHistory[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasMarineForecast[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasAirQuality[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasHourlyForecast[0])
    {
        // TROY-FARM P28 rebuild (2026-11-17): no NOAA emblem on the Hourly
        // Forecast screen — the title is long and the clock sits
        // immediately right, same as the upstream Channel/International
        // hourly screen. One-line change to re-enable: delete this line.
        OkToDrawNoaaImage = false;
    }

    if (Canvas[0] == canvasRegionalForecast1[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }
    if (Canvas[0] == canvasRegionalForecast2[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }
    if (Canvas[0] == canvasRegionalObservations[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
    }

    if (Canvas[0] == canvasLocalRadar[0])
    {
        OkToDrawCurrentConditions = false;
        OkToDrawCurrentDateTime = false;
        // TROY-FARM: NOAA emblem stays on every screen.
        OkToDrawCustomScrollText = false;
    }

    if (Canvas[0] == canvasHazards[0])
    {
        // TROY-FARM: NOAA emblem stays on every screen.
        bottom = true;
        OkToDrawLogoImage = false;
    }

    if (OkToDrawCurrentDateTime == true)
    {
        DrawCurrentDateTime(context, bottom);
    }

    if (OkToDrawLogoImage == true)
    {
        DrawLogoImage(context);
    }

    if (OkToDrawNoaaImage == true)
    {
        DrawNoaaImage(context);
    }

    if (Canvas[0] == canvasHourlyForecast[0] && typeof _P28DrawHourlyHeader == "function")
    {
        // TROY-FARM (2026-12-12): header redrawn on every overlay
        // tick too — it must never erase between play frames.
        _P28DrawHourlyHeader(context);
    }

    if (OkToDrawCurrentConditions == true)
    {
        DrawCurrentConditions(WeatherParameters, context);
    }

    if (OkToDrawCustomScrollText == true)
    {
        DrawCustomScrollText(WeatherParameters, context);
    }

    // TROY-FARM ?v=120: the ticker-top divider moved to _P28DrawHourly
    // (drawn last, ungated). This gated copy never drew: it required
    // OkToDrawCustomScrollText, which is false when no custom scroll
    // text is set — Troy's normal case — so Hourly had no line while
    // the other screens got theirs from the panel.

    if (OkToDrawScrollHazardText == true)
    {
        DrawScrollHazardText(WeatherParameters, context);
    }

};

var DrawCurrentDateTime = function (context, bottom)
{
    if (_WeatherParameters == null || _WeatherParameters.TimeZone == undefined)
    {
        return;
    }

    var font, size, color, x, y, shadow;
    var now, time, h, m, s, date, M, W, D;

    font = "Star4000 Small";
    size = "24pt";
    color = "#ffffff";
    shadow = 2;
    //x = 410;
    //y = 65;
    
    // Clear the date and time area.
    if (bottom)
    {
        DrawBox(context, "rgb(25, 50, 112)", 0, 389, 640, 16);
    }
    else
    {
        context.drawImage(canvasBackGroundDateTime[0], 0, 0, 175, 60, 410, 30, 175, 60);
    }

    // Get the current date and time.
    now = new Date();
    now = ConvertDateToTimeZone(now, _WeatherParameters.TimeZone);

    //time = "11:35:08 PM";
    h = now.getHours();
    m = now.getMinutes();
    s = now.getSeconds();
    time = "";

    if (_Units == Units.English)
    {
        if (h < 10)
        {
            if (h == 0)
            {
                time = "12";
            }
            else
            {
                time += " " + h.toString();
            }
        }
        else if (h > 12)
        {
            if (h - 12 < 10)
            {
                time += " " + (h - 12).toString();
            }
            else
            {
                time += (h - 12).toString();
            }
        }
        else
        {
            time += h.toString();
        }
    }
    else if (_Units == Units.Metric)
    {
        if (h < 10)
        {
            time += " " + h.toString();
        }
        else
        {
            time += h.toString();
        }
    }

    time += ":";
    if (m < 10)
    {
        time += "0";
    }
    time += m.toString() + ":";
    if (s < 10)
    {
        time += "0";
    }
    time += s.toString() + " ";

    if (_Units == Units.English)
    {
        if (h >= 12)
        {
            time += "PM";
        }
        else
        {
            time += "AM";
        }
    }

    if (bottom)
    {
        x = 400;
        y = 402;
    }
    else
    {
        x = 410;
        y = 65;
    }
    if (_Units == Units.Metric)
    {
        x += 45;
    }

    DrawText(context, font, size, color, x, y, time, shadow); //y += 20;

    //date = "SUN NOV  11";
    //date = "";
    if (_Units == Units.English)
    {
        date = " ";
        W = now.getDayShortName().toUpperCase();
        date += W + " ";
        M = now.getMonthShortName().toUpperCase();
        date += M + " ";
        D = now.getDate();
        if (D < 10)
        {
            date += " ";
        }
        //date += " " + D.toString();
        date += D.toString();
    }
    else
    {
        date = " ";
        W = now.getDayShortName().toUpperCase();
        date += W + " ";
        D = now.getDate();
        if (D < 10)
        {
            date += " ";
        }
        date += D.toString();
        M = now.getMonthShortName().toUpperCase();
        date += " " + M;
    }

    if (bottom)
    {
        x = 55;
        y = 402;
    }
    else
    {
        x = 410;
        y = 85;
    }
    DrawText(context, font, size, color, x, y, date, shadow); //y += 20;
};

var DrawNoaaImage = function (context)
{
    if (!_NoaaImage)
    {
        _NoaaImage = new Image();

        _NoaaImage.onload = function ()
        {
            context.drawImage(_NoaaImage, 356, 39);
        };
        //_NoaaImage.src = "images/noaa4.png";
        _NoaaImage.src = "images/noaa5.gif";
    }
    else
    {
        context.drawImage(_NoaaImage, 356, 39);
    }
};

var _TroysEmblemImage = null;
var DrawLogoImage = function (context)
{
    // TROY-FARM EMBLEM (2026-12-19, Troy's image): fat/bulky blue rounded-rectangle box outlined in white, big
    // bold white TROY'S / WEATHER / CHANNEL. Exact image Troy sent,
    // box cropped from his image, transparent outside the white outline,
    // drawn big in the header logo spot on every screen. Screens
    // redraw constantly, so it appears as soon as the image loads;
    // no blink/drift (same box every frame).
    if (!_TroysEmblemImage)
    {
        _TroysEmblemImage = new Image();
        _TroysEmblemImage.src = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAhoAAAGhCAMAAAAQgu0/AAABCGlDQ1BJQ0MgUHJvZmlsZQAAeJxjYGA8wQAELAYMDLl5JUVB7k4KEZFRCuwPGBiBEAwSk4sLGHADoKpv1yBqL+viUYcLcKakFicD6Q9ArFIEtBxopAiQLZIOYWuA2EkQtg2IXV5SUAJkB4DYRSFBzkB2CpCtkY7ETkJiJxcUgdT3ANk2uTmlyQh3M/Ck5oUGA2kOIJZhKGYIYnBncAL5H6IkfxEDg8VXBgbmCQixpJkMDNtbGRgkbiHEVBYwMPC3MDBsO48QQ4RJQWJRIliIBYiZ0tIYGD4tZ2DgjWRgEL7AwMAVDQsIHG5TALvNnSEfCNMZchhSgSKeDHkMyQx6QJYRgwGDIYMZAKbWPz9HbOBQAAADAFBMVEXqYh/iaxvv4drwMwDkbSLLpMn/9bzw39goH6gyEItOHs5TVGmt0erpahHsgjn/tGr+tHj//wD816z/3ukWGT8dAH8jH1s2cL9VAKpKLKZAGIxhO6t/f794X7hiR6RfcJ9/W+xcir6qVQCqVaqBbIWAf+WqqqqZmcyojualj+D/vz/UgDj0qHrxm2z/qqrxto7fsb3/26vbxv/5+fwBJ60AAAADRtXp6fYBGo8SWOgnafMDJJUCOMgaZPADNbQEFXM2cvYAHaTU2OwFS+L+/v4BDG2yt9FHefXKx9aIia/Z5fhveK0ALcKTlrPIyukBCldVhfeOmMuWpc0SJHTt6/dUZ60QU9l4hLNPV5IhXevW1Nuoqsqpprg2RpIJFFm3xeqwuOlth8l1dpfi3OkpOIxqaZEwV9ERM5RrlPb+AABJWqlXhtMNQ7jZ2ewlKm5TdcxFS5ArNnYwSKssZNa50+6km7TFudBla6ozVa55AACUpuV1lM+nq+lMacqKiMe6wtlpeclmi/KJluxaY5cAAP//AP9ac7eqmMnPq8qZorqRAAD4+PzDu+cADIPnsrDprIz5+PwsLI45UpqFhpuYs9iEequjnef5+Pzr2uxyd+IIPOHZ6/C0srrqsJSMec6YtufnpnVkWo7b8vwlNqUaYdbMzP1OAAAqAAA3Qnl8gZzh2d349/wmKViDhebs6vZdkfbo6PUYI1tEXMPr6vcYUr0kG2qDe5VFSXSqqv8aMnk6Y7g5dNBVb+OniMlEO457o9d1pPbnnGVTVnbymFb76tQnTc1nWHrlrq/r6/ggLab5+P/5+f2Skp6jAADgsMVFOHyHZ8SewuLoeS4AACgEBjptSbB5V7lnZHxob+ChjLrdrbzMzMz62K0AAEwZQpozM1VBTaZak9d7kLzU1NTd4N7/WAD/agDqZgjuiUb5yJMwAKlVVapmbdK/v/+x///UJADqWQHiahb/fw3s7Pfr6/YAAHYXcPUyCYkzM5lPJp5UK6BZMqdmM5l/f/+/v7/IEgB4ZPyRAAABAHRSTlMInv8Q8fEIpQliDf//f/gL/wH4C/9G//8Df4bxBEiE/w7/AwP//wMFf7cEeUe4A7jxenn+/wD//v///////////////wP///////////////////8N///////////////////+//////8B////Df///////////v7/Dv/////+//////8BAf/78f8OSf//8fG1////////eg7//w7/8fj/8f////8FDg7///+D//97/0n//7X/////A//////z////8f/z/f//8YP/PcH/DvH/8f/xDf/v8f////EF/w7//////wb/CAp99P8OA/8EAw5G7Qw9wQ7/fgXu8fEFAgQOm0/KMwAAeJhJREFUeNrtvQlgI1d6mNnOfR+bve/7vlGNKnahq8QiUcLRAARAINA4CJAEGwqbw6sPMk012TP0ttzWdFajbkVO3LEszcyupJHH1s6hOTae2fGR2WR2vU6cdbz2xrHjxHbu+85m31VVr6re/+oA2N3y8J9RkwQKhar3vvr///3vf/87d/5MzkQo586a4EzO0DiTMzTO5OlE4/f/GpL/gUnw7xnIdyaT8+ejj3hq0UAt9xf/0rlzZ2roCclv+af/8B/+q7Mk5NxsqEBQOH/87b/9l/7iXzz36//G3/gb//yf/x9MvvsPJJXvDoj4LfbnHxAd+d3c4eEzeq/T9+RX8z8B8j+L5fGw8Kf/9J/+f5H8vb/3W/7yX/7Lv+23OS//m//0r3zn04HG7//9/z49x9/+S7/+b/7yL//O7/hbf+s3/IY/heR3/cqv/MqPMPnfOPl+ifyPAvmjf1T0GpHg3454f7N3/2BI/vgf/4OCF9HLRIJv/Lf/D5bv+q7f+H9Sucnku5IJdPxv/I0vBeWPeXL0fQH5v4j831j+DJJ/45/8k3/8j/7xP/rXf+s/+Af/EgKGdMZ/8h8sPmk0fi/9/Lm/+cvf8bd+w5/6XT/y/b/nV3/1537u534USeZMHoeoWNbWqtWPf7z30tH37f+Zf/tf+60Uj08vPjk0fu9/TtTG3/yd3/GnfuVHfs+v/twZDk8DKmvV0Uv/2X/6b/27uG8WF58IGv81/ufX//J3/Mj3/+q/cMbE0yZra7/5v/8eQsfjRmPxN6GvPPdf/Fd/9Od+9Ned9cPTKp/77CLWHIuPEQ3yZf/lf3OmLJ5+eeXl1HblXDowfvd/95vPtMWHBI7XvycdHOfSgPGbfvOZvvgwyWcW08BxLjkYv+/1s8b+sMnrKeBIhgb+gjMwPrxwnBoaCLvf/ZmzRv7QmpX/OJniOJdIZbz8ylkLf7hHK4ungcbi+cUzMD7scCwmYONcfGPy8lnTfvjl5fhGJSYaf/38Xz9TGb82FMdfP/+bZonG4pmX8WvJ41icGRpnxuTb0qicO/M/z7zRtGickfFtysa5GG7GWVP+mjQq06JxRsa3LRvnzsg4YyMNGmdkfBuzce6MjDM2kqNxRsa3NRvnnigZqhp+5XHKWgyZ4vQlyxP0e8n7u0TEO9AT6QkfKxvnZkxGoMnffffdbsGRX/frCmK5GUc+zongJaGMAvLiiy8G/xYIfn0kFvcI/4dvMQn+DcvHPob+/zH2R6PuCPqtgcU9Va/XcKXXs0VyfEwaERO3lhQfGRvn4Oj4y4mhWKMcOJ3Z6/X6/T765waRl26wRXs3brwkkDonoZfQH38oLE5P/CFAPuaXH8DysWnkhVnKR6k4Pz/60RVODomshOWQF67JEDiUHARJAj5ehmPm50Cd8XwiLNYIEQ4FTBAFP/Mzf+yoSORIJt93RFd2oh930L/O6s47WFB7fPSjP/ADH/0BKrgR/zCR/8h94Q8L5A6Tv/pXyY8/i1/7s0j4Q5599tnt265sc78/i9969n+lQn4+m1LQaZF4f6Pft5PJ7dvh11jDeNJGUqnU0f+xdkF4xOy650G9cQ7SGbGj4xQLu3fjBgagfnRUfA3JPpI3kXQ6O6788M4PMxmPx5/Awn5EyCf9olD53x1RYsr8/LyWVnQqzqn0wN8hoW9LTsX/GfwWqYw5GWDZ29vYaLVa2xQVSkiljzRIYS1ezBzSGxAa52OSoXYLN7+LYVF8rbz/5s4P725tfcE0zXwtH09MTiSdg9pbw/2L/5hn4nS6MpXQc+HzKjMXhI+w7/F7ITTI35GYmkJpNvXJePDqRquMASnW65Ve72Yhhu545XwiNGK6oEhfYHXxMwSL/Z3dLyzXkLid7d0rvf0Yz4TydIkRU4LH49+U4JvkAMVwjooHVjzxiEFt3xxsYDyKxUq9jyxLalf0nJiMPxFTYfRuMCy2voCZyLvPfcKOBppb9Cp+w8glk0v879wf3Hc5v4LnkH2n80FD+m5YnHucTi8FCUHd0By0yu02ouNez450O/6EmI1zYkfjT0aDgRyMXgVj8eZPYCxMjgpfnzu/ibpD0plTCf5er6fw34qv+XGnONcSZFSR8REpBoCG8JSXgs8CBAn3OsxRUIPsbpSR41ep9OyuHI4/KXY3zqVzNFTExUt/DIGBuXCVhS7QAkSD+po7G09+7MeuXEH/d+XyFV4uE7lwzS8XYsjlgMxxQv72vxQtS0ver+i6uT/Z236B3xM2A99eubC+M0SIUJcEdcu4hTRHEcEhdzrE7sa5NBEN7GO8hIajr+1s1SgWrqZwDAG5oyXUhW6XsLHbc1Hyg0ycv7xAgPNabOHHkM+kEXzd/r9OXy56v7kIXQwIDxeDxhDiYTY7Zao5pGZFGN04JyDj+WgwsI/x2s4XEJgcF5TmXPbKtQtSBmIGBFhfuBGFx9U36bv0okhiMACeIMyG+wf+MccfgwHhlQi1LsiwDMp1xAYyK5I+FZmUc4nNCbElxWJ55wvUveBNSPbKhWfxk54Yg9i0JHnenwQfchouXIzzcanMuUyQHy475P/YolEb7sGhETjwWFZiVUQm5VzC0YlqFRAYyJR8AXPBe5zG5pVnn3vhhWn0xOzIoGg83WomHRoQMI4+wXh41sVRHYOVo4rU5RCMUs4lG51gW1I8OnpzC4HhcEF8zey1Z18AuAgQkggV2s/kt2Q6A/33xFVIAnURjcacRI1wQg3NErEtnvLAPke7gkayIBuCUUoIjfOfkXoZeLy6v5s3Of8CwXFFxkWQhnRaJIb5oDg8zdri4qy0hBgPzuZQOugIRidw7CKXA0c5gL79zPkINBA7ci+jeFTccU3JJTI2J1y8INMV05iUZ54laiOGpvC0wzNPucGYMRgMDU+zMNMShKNzVK/DRiWkNoJonH9dYkzsG8WjfWJL2AAVjUiuPEe4+OhHpx6QwPYk0njw6uNpMSESezGtYwGhERwbXaZ0OMNZc3xHwsbr56VoyJSGRYxJxzRZBJxEXq4993Un8QBSGNFEBDvfIyVFGOLpVRuh8ewUPqcADT8yrgLJuiFfrDhaOLEDMCpBtXEuptJQLWRMiq/9BCWDxTavIDCeI7ko6VQF2Mfgmxdcr+KCZ0fCWuJpUxvhWEf0K7KhSFCLsLGJ8BNLHBuaOahjxWHFURvn4ikNQgY2Jl/wjAkGg2UrxSKDqYN0ccmgw+lxIdISz5xO/wLe5MWLU4w8EoERI9YheNenOMYrIBsBtXEultJADihyM978Ah2YYDCMLAXjoyE05KPQZ6YUigXX+c+kQeHixXiPevgztBv9eITPxqzGxcchc1yEFPBM5rLMH8XeaPMOZFMCauNcHKVByCjuLH8Bk0GNyTUuwzHakjwzI/E0hoPI6VoBYG7D7fYAGhf9aJwqEHP+gWvIoFy4fAH/n/2VdefikMNRhvSGX2340XgdIKN3A7sZX3DByD7Hpb4CVHgO5eyQ8Lkaqc2G++TPPjLpEuP8eipUzDkczEGDE8DjMKjD0WqI9cbrMBri2RNKxlYNuxnU/bz2wtdDOkOsKWZERkBLPDO903BKaPgRmZHBCOiKABpiQxLE5YJrVLDiQGzYguk2/0zKucjZE2xNfua1LRIApTrj2a9zCfMiMqYgwkPArzFmP0l6qmjMjAefSpgLoxEarcwJg2AY1qybO6dDesM3k8KjIZw9UbuEDDplYhBj8vUQGM8FnYoUEQkRBoFZkVOKPYlBeVrQcP9yTQeHRoCMOW7Onh41F9Ib1OHYwHrDEsykiNBYPL8IkHHjta1lOmbFQ9YXZCojnbV45gIwEXY6rqY/9uQ4jE8HFvRR99xKzskUiocD9D4nPButhiguylfrORcxcl272b9R3DK3HJ1x5euhoUn6kciF0MjjcaAhiS48DWj4+zwmGnOSA7hzZ92sTN0si9h4XYyGaFHSGs7O+AnzEyw0blx5AfY/08avJDJrNKIcxCeOxlxS8VI15iLZQL9n3ZxSzVzphd2NVxYFaAjtCRqcvPTSDtIZJPU3d+lKaMz67HRkPOaUm+iRhSST70mScRHE4uJcBFD+6JjLhqI1RaEvzqKck9kTPGx96U2zyeIZxhVQZUynIh73jIdIdTwFhkSQlsN1r+dXJNcs3JdknWx03Rzc6tnHKmhRzskWuXZvvvTSvmnqbK0AIyMU4wrPiT9F2ZpgnNyLWD7h0Yh/LAIrjTT2JpTjg2wKW36D2NgYhdwNbgnsOYk9webkNTpvQkatLwTQeDYRGk8PKEKV8VSgIehSgcsZgYHQ8rjUXZzj2LgzCo1gP3I+jMbLYTLsl45+mOTtEDJ+MJCYEQQjFIuIgcaTwORpdD9hNAILDlLYE8KD98mLc8ykIDaaHxsF1cbLAjReD83D2z3iaDA0nvPFuIReRhI2Tn9yLNZyEf8agScb5ILNwLTjGJ9OueCwYSjmYDSyq4CzcQ50NdZu9nqcOXkWJ+0EJ1hFHf0UgHERRsMPwN93gPj7T6U5mQtNo8S1KrDDwrkbhoJNyqhqiZ2Nc5CrgcxJr/4TececXHnhoyH/U5iyK4XjtJKwfBzIVo6FZySXlj71KbYY9QmzIXYpnPeEa2bTxj+yjtrQm7dGI/+aR9fZOAe5GtZNZE7yJhu3IkfjucCIVawAnpnVGEU66X7Ry44QQACjwekM1Naf+urVw6+9MRpieaNxePWr1x4PH4576VsLLYyDkhVHSK599atXf+EXDg+vXt2+do2suZ6bSnfMuWiYHWRRLKGzcQ5YfoJ90CJnTn5QYksuhNAIrmCPI1euoP/jNqI9+qkrl68t4TXxwOFOizoBTt+yQlEgy5mKZ8riq4dvWG8FHofS8GvbVzAdAqcDaxfxRQjTJZaIOuJlydVNhIpPPfPcYePhw9/xkz/5k288fPhweyk8XUK4uHb1a0OrxF3kW6Vh4xe+upRdSBfkYAtkPZOygkyKKlqQ4voanwl5Gi/tEHOikAQNMRjhx5ugca1xnTyKw+ugWD7h3jhcIj2zdFV4sPvKdfwND9Gjvo0f9bkL8jmQC74fS0u3v3YdSpwvvXGVAec7y9L2kL8W7zLQBQuS/5cOhXc/vP71z1Pz8LVSgMuvLvkGrEtkgfO1w+tvAfn9D69ew7ojrfpwTYo2CHgbn/H7GqF6f9jTKONgF0EjC6kMx7Xwo3Hh69OUOd0mHfPVt+IeX7qOWsnpzRhD0LkrV4fyM14//NRS6ENw4aOrS+HvOASPvpvFq1LDLXT984FgxkJ2W36db72x/fmsr7xHEnELz5h3hkOft+HUBATQwJ7G2DUnz0DGxEm/8mX5P3PNmgaN4efxQ3or0Wfe+smrV5bk0SuWmjeH1FEM3FYCqmAJ7uvM71gKLQBZgr9jiHvzXxGAv53ley4SDMrT1XCpl2QmRVH08WjoUxtBNPwDFLV6EykNh4yliMB40F+8VpoGDesKHl4Nk36sdHhlKXoJ0NLtmCe+/lVfhy/JFOF2NjAXsrQNX+ZwaWEuKwLta1nOOmQP3oh5nVc3s6ndDbq0TQuojZ8NoOEfoFjV0Us/bDIycs/60BAsKrwwWzRQpywNk3+w9AusN0UjFfLjU0uHse1U5laWS7VaeqEkPXLONwLNNuAaFI1N5EOI1OobHhpLm1fjN+HoICUbrPATVhujaik8RDknGqCo1sdffM3NBb0CRrncDC3/CPHKdGgg9+pTm8NUtujaEhuJCHXG0lcSnXV4sOTlwFytwnVLri/5hxZLS6BF/aVqa3Mpd1v0lr3pBC2WNr+W6JHYzqZWG0RvmCtIbYSHKOdEYfK16sd7Ow4aWVBniMJdU6OhDq8g85kODeQjZCX59tsJr6uER5RsKvvaCHagSl/N+uY7sl+FuX/RyGaNFTEa2ewChmNp841k1/nWtWxqtcEGKbxFeV2GhlUYHblK48IPcmhIFx4/46AxnRu6l1taMuyUn25sQmRkryY/20p27lO0ltrmx4aw2jjMukm6EfZkuK0jNOpCw2AwNJKSgW3RUmq1gSv4aHXeEQ2g4QtrrBUKL3bcOKhvdOLTFkCocm5pSjTwg5UWjcwbnxevCFm6muZsV4kDgNAw7g4t6aiDC0N/Hjyyaw/wsKChAmhk0YmSWRPyJN/KLs1Nw4a2gdBQg4GNc4IBilX4eH1LI0ojm7sAkAFHsadDQ6VoHGfSszF3OTytmY4MMqQkFT2NSQMuhFXyafQsOD5Rq+0mImMyhNFYyK0kbjFrZTMVGheXXE/0VpXzpdjoVYCGWq2O9k3maGQhMmA6JE9NLDQGqI0m6dHAo8C54CR7Nn4ILdDr2PNZyGY39bKk9OahM7pYktqT7uhVHaHx50QurfqQoJE9SN5i1ZaB1c1SarVhaHeqnEWB0UAj1xfHDhq80og0JY7WmMoNHY2N7OY0aJDgUcADPUh9Sdc3sxiNrD5oHIMnGW5yaGyCT0ah3pwgNAYixtQGQcNI7n9b9oHjpiRng1SjNfS9YRw0sNI4cmIa2WfDo5OoOdO5z0+LxuZ0aJSu+Ke8kM//k+nPdssgFX2N5oqkKOtXPGufvQv24XELozF5VYhGHSkUYPAil25jsplNGRWlxa2JRfEuSoLGx0cdpjScQCgX0oieTl+aEg3UepsTe4pTZB5m/csvsodTTepsEjT0V3vHoEVpGGQugygN0J4Uel/G9kQ/KIXPo6ptYmuSN51aaOvEFC1NY1G2OYsCooGc0N6WSRfFO/YkCRnTo6EYm/pUaGSuZfn6E0vXpjpZ6YBoer1ZBysrZqzNBaQ3kFeyAN+9elw2JwQNwd5oqtVCaCjtFA1W6KRHw4l76QMu6gWiUa1+nEyfUHsSXoF04ZQNij1RNqdF43iTX7yRvT7VyTLEQUTN17LhkOht5LEvzC1kF+DxCRq5amQByEZJNMwYIDQmKRx4y54Yqclw0EAWZejeHISGWqiOdpjSyF0OLluMoTQuT42GPjUaTG2w5PqrmSnlK6jlNw193LDXQIuCd3LA7qoB25O6qTM0VOETYeh3U1xcATkpdE+MKbQGnmOrrkWgYRWqvS2nyMqF5GRcuDzFcGBWWoN5G1RxfP76tGgMN6naaMPjV2uTdA5CqAQ+3R1iT5DTYllrZE9W/t02anL9YYr2qu43DbpnyhQTsIrGWRQJGtz4xI/GhQ8NGm8dOPr1YnYlM7W0ckRtDHq21KKgYW4OfPALjaZOM6sGQ7wbKxKV6+CBruhp7ElphCwRRWNhCoui629UI9Bw4134E3M+MmImd0+Nhj4Dg5JZMRz1GuVpxNmS+w0Do2E027C3UTeWMBqgPVFt6oTiaGi9X6lUblS4e7R6TV3XN+TXWbK63e5a4FrxJxka2WmcDe3QHb5K0BhoRGlkg/Yk5hqQ6UJeJbspRUNFynjNiuzOoYMG7BbS09F9zbsR25PhoBL24xvgIMWiBh+MdxXsXQcNfYDIKK5+o8Dd1Any/E2ZfrPYBuyIji5/69W2aUyDhjP/qt22qnI01grVFz9BlAb6quSOBo5NYzRU9iySDsQ/Yj6z6FAHDeAjVr/fo/tjd9dkhDnJT5sP5WDY/XuVyr1+xH7KDYIGCXupEl81C9oT1S6aulPAoLnb6XR2i7wfsov3uGxI5kmO+xW8OWblHrr1bte9WPW446ExjUVR9oZOPg+AhlXFrgadPll6LqnKuEA2DMs2kOYjidddJuDMlEofA1csFWmNiVRr9FfJdsOVSl+6hylyD3AMKiuzboiMftE7myolDVsUfcMGvY1DQzY+KThOKFEbumnW3uYeCKu9jDcfGEnM7OrqarncLpdX33lQQSA7cHR7u7rhbt031fDVTSwH0KhWq/sm9UGzF9KgcQHnvTR6vX4P/cfkBuw5PEI64NGjvid278uTzawEDRu1EOnOdyqyfQhXDDKck05klgrfeqfdJmdrFytSm3JXIVtX6TKLkoPHJ6rtOqHY2UAYNKueXuxW38al38fw/El1db1cxmig/7Xb7xQrCA7y8ULFczVSqg0WENU/ZjHc/Gg877kaH+9ozJ4882w6NJaWVoo+WYXRKDxwHlt2bKXeNGRolOz9fdxIbcyGJTcBaDC5eSxTGpUHxfYqUu4n6Hzv3JOpDVsh41ezBW9ShfwR4zYY7ip7SgOzYbZ814HJ0AdV8Ot76yedVweDQQfv7IvlnYrdRXe/hs6L97zLTmtRcoZ2JxKN0Zi5GkvPpkVjs1X3SVGCRgVvf17BRyHfrF6pN7DtlKCBzLLZfL/Z/PLgpN2Gx5K0L7PZA8lk/Fq/WCnvLi/XlpeXd1vobCX4dKU96oh+uWFDFupQySmQPbHtrSbbfZqtGuOoLhSw0lD0DZj0yq65TMRsjjuEjneKfWRUCr1Bk0MjOw0aG2I0Fj1X48WmrhClcfm51Fpjc/BqB8sOlk7nAwka/Q/eHlDZpYI9nSw8vWYdb9XI5seoO8sV2JEYTvA9GNuyyYdK5QQ1Njtbp12RqY1tg2yW2SyDamOIut2CeG47TmiO+LN83FMtEE9jordgNIrknptNcqnmYB+bwQd95CqVyXlngYa+N4xC48hk9sTnaiRYy0zy5chNmDUqP9WD0bCXaybrHrzLNLp/XTrz2j3eNZks7xbhxrQmUreQ9Ne9MnoKseio0Zc7lWNVbqDIPBTsiO4pUGDC7g1MSgYd4W5yaRnoyd/F9sSQodGoYTCcLcFry2+XqRWu7GA0NrPTWBS26bQycZbMLwoNinVcLZsiVyMhGpsGNp6UctSHMBpd+310z8526ORffKtyNOjRZtPswNbZGpC+lHgjBbv4vul8NbpYs2xLjsaoITQmzUPwqBUN8HnVXt1RGrQHjRbfAifLZDGYflcCetN02oi2qNkhaJSJc+u5oUh83R4HlQXKhqLfkmkNtWqPNrAXmg2hER+Oy0uEDcVpc3QnthQN3SfkIYDR+KXhruYcqjXh4Z61h27D2JOFXXsOZDrdt+5t2ZAHOxs5MgNiQ8rF1o/hkasfjYe+ADrN3pehkWnX8EXSLU3wfuB4B8Z2sdUk5peTYLcvJLAodZkbqhZsHAslaMw9l3Q23p16JXm22BGfMDgkvoaNG8bwSVaGRgmj4W5EOJRkWWA0bkvUwDEx8WxfaxJsKNsyZ0OhaDTB8WtpIHZ91EfuyJU+3wbnHCOlUdMZGlXJ6Bk7KxNnvxui5JC2XSZtJ0EjiUXRVqRaw7ZfHDtopCPjMpYrjA3W6E2J1jhuamEyJGio1bF3vA4PTS2MhiJJ7+raA2LivZOZA5lFaei53CYOZcLj1x48cqXfs8nQqHO6q/I+VRoIjaEssmIPnGvFD8WEqmPN54RGuxtEiyyE0CDTrzoavcJorNm9epOhcTGwm8mF+FqD6g0cPmSNPpSh4dyxG9PLytahOGiQMA2cQqpSNGxZngPycSbcgBI9iXUJGkOEBhlcTMDxK2Ro7DELarC74wJjxNbQy9BbtnQiR11Bd55zqwUrjv3NAWgIjYkQDZIhaii3WYkXIRqWTTKGybddSI2Gy4aDRww0/LcXjQY9Cp7FRmjgwyzJ0LVsTiaOkictPjFbkuHrdTwaxjgiu1NIloZVMfWJZ06yxlUaQFFVFb2HAKU2LQoNZLHaY8XIksLPDhzhpuPUBsSGMHd4U9mIQOOOycIaF1IX4mJrgp1L3ZTltVE0ctlkaDhtvFeSo7EJxz1+tDCgjzI9FU2e3bUigl7E2xg0ovrQJ8f2q/Sbckwvbr5h9+g06s1+j2Zo0xSfRmS+Rulwj+ZL+O2vX9z+XxApjwVXqTjvZIlFMZSDSDQUERoJK/LNzeFxikOH5OHtFoKOVDQaiotGS5L8hEyzIlnv80s2M0zOV+aIUwRPEWdaNFaOxq+yZQfw9IljMHN7bzizSzcqRc8JxytdYiQt1BEcjp4LP1Sov7MODmGLwo1tuTcXmEHZG8rQGI32p0WDLBqbc+oZxkKDJEg5yfpkIaEEDWugOO0hWbWxdox6XpHEQkkKjK9pUWObdYk6uENC79gRffVhArVRsFvM03DQMF7AkwJ40mi1vetN1euTeqzTluoDZZNpugAXHhokhTlsQBayrkLh2GCrUYwINFpuMDSwYWL8aq640B4ep5DOJgPZuGg49SnioiHxYWykpxXJtKtVbyoBdYzQaMvmchV2lK7XbSu+0ug1db/qNw62WydkIqGzy43cFX2lF++0pZWJwI74tAb64fzKh8IWKBILVBwD4xjUkRyNDTbvunQhnSm56PqinuaQoVF10PDQjouGZIJELTQwGpKxa6nYDOpj5Gy0ZKFy8qyS+euWHVttFNyRq/tdxmRvb7z75S83cbTY8TQMPK3biLtoz7orhIP1+IIreAHEgvP6gkuE+xt530FDZ5FyIRrVj7vB0KUpK0Zf9npahoaF0QiGaiLQIMcvLBhfKUnQwFNBkrQp5O2H3F/UOB3pvLzh+CSTN+KqDRxzbfI+KPHL8Ua8Jp0w4gMrg0ZPjYucvWfwhsQ/QmFcZJ2fHDjZuYWguKPXN6RoDP+8E/Gaspa4Vxk1ORpSN9QaY19oc3NzRZXFs1omamtJWKNUDo+MUOdIcsJGOgtYkUTAQrw+tHos8c8XtSFBFDKvp/sCKyuNQmw2SndBo8LYcGDwq5SgDuG0xi0ZGqMRXmHloTFd4fAYaHQpGnMJtEZn7+Da9r8nH+gV7EEUGnfdkZHbeIYylqAxdI7Hyw5GMS2KbXfMIBk42DNxZ4wMbzCqtxq9tfgO7sPNHOBvzHlMLGRDaPgND415ZblJFAiNsUYHKHNTkuGVtopEYzMJGvHU+KMGXnksiaNnSi1n0Rf3YElXFg69aKahH8YLe1k9OnLNBU0X1hHUzcjlPDQm9YatxmfDOjCyCwugzyF8Ncv5Hk5sY4FcUk4/jECDZaHOTUGGs/uyw0aEQcnOGg210CepM5IorIrQYP3FNaMMDXXIjTH0g3hqgzmhuXBMzxexyrHpyGarUSkkYKN0YEjQCL7FuAhYFIYGUhv6CoyGytDITqU13ELxbnzDuP6Y0ej3WpFobFDt6HvCDF2CRtUbFGwak0YcR1Tt219uGiI0aMgql805aBDFoX/5sF4plBKxkU2AxoIUDe2OFI0XHTQuxl+UBGw5ccHZySMrQaMrQiM7HRpqoVLfJdPcx3I0+GakXSSDqWpwaOitOGqj0GubujCYnRWyMmkO6pVK1UrAxp4RGw3XdkJobMvQ+PiLn2Bj15mg4eiAYSI0lqZEw+pXyiReIHFDxWgYk2EsrZHdnEwa0fEptUe8YSMXCw2iNsxWvVgpdOMvfr0e7+zTo1F9UU+sNWQ7FcVEYyk4STwNGt1CsT6Ig0Y2odaYeEmYmzh/OFJtFHpH/tTNKK2BBi7NlSJmoxtbcTSMhThI+ISMYua4sSsdodyOQINNXqXbtPvyZT8cqdCYTmt0C5VimcafZWhYB0pY+UahYfAhkEbfihon0ZFrTDRydIHKbrvdTsRGy0iHBgumL8w5M88RaNzi0biQBg3fPtWp0JjK10BkrBYHMdDYEKEhS/AY+tAwmu2oufnuvXozrqfB0MBpiJiNom0V4noc1mY2KRuu8+3py2g0PsahAQMAZv5dvhzeaS6xrzENGla3v9pusUkrqUFpMTTmUqIRqTZUm46T4voCHht4bV6vENvjODQSs+G6qO4vGI0rUjTqLOK1BEy1Xr7Mo+D8TX8jMuduTTp3ce6xu6Hdrr1abjuZyLKl5w4afLRYjsaITyxBY5Rm+55s4UrGutdo4mKQsd1EWkxeb5rNu9io4BXxscpRlDbj+qAhMrh4X85Q4qEx90wSNJzKvhwavijFY9IaeOX7O+32gOXhxkNjjkdDkhZmvehHw2i+2uhL83wbdM41ARosSmo2T7BRuWfHdDlWjPgjFEhroG9XDqRoHLloyPzMy45c8FQF7tPLdC5+SjRSjlAQGMeVcrn9qpsortczYPUGdVvxzUVRNPZkCR68cdgk8al7BdnItTEI2pOFeGw0TXOAF7YW+4VYcAxPH4216jAhGpfn6L9zTwEahUK/iMjouGRs6u2MGpWZ40PDkGQMWkca389YbbRkjmih0U6mNHx6AykO7HFU+rj+SCQcB0Y2MRxJ0aiuuHPyoAfKfE1+52GGBIiGNBqKQ08ziWtYuDrJwNSoOckZWeWuZD7iUHfi5CzxKSLZ1LrjQyNLZsPurYEf6DdIXnIuCRo8G8u7RHFUHvFFeKS5ieng8BwdZY9+z6IEjRyEhuNtBv0JJ6fryaKRKZ60yNpQNqOJelqCRkPPhtG4I0GjFURj0rwLpwao/XozqdJwcjQNsjptmVqVBxQO+fR8KjT8cMRHA9AZzIwENjz3EJkBGkup0Sjsmg4ZuI2RfZDMVA0drcHW7Sxkof2NnBiZ7utnnO2124Az0Fm2cDahsE2vKBzNDtUc/QiXg6yRSchG+Isj0LgjQ+MyXmJy4WLkZtWBA6RoFEJoZCPQkLTRoOboDDKlafw5iSa2aHN6yzLkecjWcKwHU0knTUlNcZsojU155EmqOAJwSBRHaZBIOQm/G0LjeQ8NqgMvCmNaqaoPRmqNgBu6IEUDl0YE+9t2snDZXPdEtop0YHBo0MaSjV1tPYAGKcQimdvwlcvJLogD1v5UIp4NqjiQP8rgsC0J5xuJtZMEjeeTooGHqik3m02mNeRoqI/6fXhcMPDnYeqyUPZdJYhGriXxcRumEkJDb8vRiIxJAvPnTmCUrnlu0pGsbcF6o6WcGhqLkWj4fIwZonEc1BoLEWh866fXi/C+JLpjTIgohzI/1I8G/tavSVwNXLo10JqbUjTMGGiA1sVVHKSQJHZIi0XJDl93ZoPGMAKNHIAGczxPG40orXFvdb1sSUb4yLx7Kz5kQ5QSeQZ4rbEpW71wIuhq2Rqohhaacl2Ig0bOsYaGozmaTbPWLFdk5StXpkcjK0XDomhkBWikVhkx0Mj5i0JErHntdQYncKZ/3ddGxp4sIkCz9dEQBW9xM7c0J9vdyrLHWkI0dCOmLfGhkfvKT97ay3lsuKrjpFiES7Os6DNEY1GOhsCceIPTJ4pGZbm2C7sQJd+qLkPqhw4Nd8XfwgIuMiUr/NUw9ceCBtZcpaukPK2vkoaJ9Ib1NKCxNEOlEQuNhQAa8AbLjeW8KSmR4l+4o9dlObgtzAZWGbif5gzJMki8OdaUaATikG66hB+NHF2sOTzAS+XcZQiYDnNQ6Z4yGptSNP6qEA0vEH5KaGQToGGa+TK805V/qklvWWuySBHZBBP1y1J2ISerPtul+VozRAOIcbg33jjAFQu8UhqK3iyqp4yGMQTjGgiNFkPjosCcpBR5XMMOao2FCDR6pm524J2ufFNNOWMwknkbD40c8TTQNeY2r8uURm9XEwS9I9AwZLMXC6A9cS5uQ1EMb9WKYvYkbtOM0ChBcQ2CBp14DS1tTg9HNg0akvL1OBbegHVrY+Jb4FyvyiLMQ5pYmcttblvShK26MF8LoSEbR+cANMJzGa4T6lv8P1zZmyjOwkdtAN+I2lKeFBoX56aQhGjMRaOhaGU4v+qtV3M8Gq2hfGaq0To4OLh9KN9qCZdPCaORi9IasdEI2xPnZo4PWwfEoIzvSjK+rFdng8YoldZ4utCQlXHkUiVzxmTSi1rTHr1YjFSfDc+vJ0UjC6ORDdsT7gKvD91tbIBk97HxONAwgmjMTScLcjRGITc0IuQ1auK6mZIxipMquUBj2WWJXxI345RWQghPYckMysMwGqGoePBvSb6IFN1R7NUu0mioHI0NIRoXptQaw1migQsEa5IxCjd+JfXme5Y6HRlIaeyIF6ElRYMtSs4Ksnaz2Yhq+7ILxPM1TwiNy6eNxkLAD41AQ9HGEhdiOOFmIvRm2y5NqzTqpqYkRcPWE2Z4YZLTbUlrlU1jc/O0DcpG2NeY0qBEoDFMg4ahNOuxpqixZ99pdNXplAarPh/saORrXJ0pGoYstCJzNQY6QiN3OmgsStC4eJpoFIYhNzQaDbznj6wwcEPxZXBKNnWOlTvWqzdNkdJAaGzL3dCEvaWk263YIllDTwKNUzUohbDWyMZBQ59IYlkqrSywQINFWqtSsKbyNE5MXVQkY9Zo5CTtJLtAq0hSDadGw4iHxkU/GpenG6HMGg1cSbFtRS4kYOtFJu17Vmo21EKvYjYnKdHIJbMnpXRKAwfxN58AGoSKpwiNIUVD36lG5n1SNAxzI71JUQv93s6ynhwNtZcYDeS5pLpCkro+GzRUKRqGg8blqWdP4oS8hmzwmggNsmVtQ9LddxV+/DopF6vp2FC7/T6ryCDqZ4kbStFI1jUPU10hq1mbmwEabyREY0o2luKhEXsOhaEhD20MFV+xvUG5YqVhA5Fxo7JFc5FzYr8RRMNOqjVye2nsydrNCqtZmz1lrbGnh9GYio0ludZgBoVLAYyFBollHUsciAN+/DoxN1Kxob77qFL5YFkHH0ojCo1ErsZ2GkejUDkJ16w9HTTYFkoXvaVq02kNgoYV6WskQ4Nk1TZlFuUhH/Yy9GYrBRuIjG9V1pebcMtLUgYRGpsJ0UgRCl2z+qt426vHojVcNC7PIL/L8TUkaIx0Jcv7GguRaEzwgm08fr0rm28/4Dc6mejNcmI2VOvRA0SGCSsNGRok5JUoTo10a1K99m63v/p2sDr+afkae/MuGpcfFxoGb1BYKT45GnT1rnwXPcO3YKSJ2agmGMOqa93+g0pZSsYs0UBDV9tOBq9qWfYXO8v640LD0xqYjYsXph6gLMnRsBkaC3HRqE6YQTH0Q8nul+qBfzGR2Sy3izfXYrY9AqOAyTBNZwnt6aOx3ShWCoX4cKjdrv2gY/r3CX0caMzRYglTo7EUAw1u8elCJBoWQyMXsY/d14wQG/VirxrnwVQRGY8qxcq6acID15kblD/3i5XVol3oxoNDtbrdfhvbO2VmaChvgNNr1WqV7CiRXcCVuC7OJKoRFfKymyyuseDTGg3I7v4SQYN6lxPZ9galPT7bC5ddbLbqeAmYFbF5AOKiexOpjHpnGe9XwjLwhGV15GjkNhN1DA6/IKtnF6zo3Q2QLUFjk+K+6e7ClJsFGrekaOgeGl5JlWnRkPsaDI0FHxoq2CYeGnp5KFgbjV/B/93O+ZYJ4vppg6MiLp8moUNV3+1iW1KsFHdrYZ2xEDOugb6/oeeyuUQdozdPVsrlNl74bMlq2KvIlFiFe8Ui0hkeGtlTRmNItcYcK+84KzTeKFnvvruGBP+rElmjUvCioRwaS8aK1VXZoWuOWERGTFFjNMajqtWlL1voOIsdg35BL2/zW+6RpseKY6VdLvZw/TSkuAPtj/ddRVzY/WKxWNlv1gSORhCNbdxL6NvQ55jg70cnKViHerKAF2W3TOEosAsUYIG/qmBXiu32zvIslUYUGqMAGnOzQaPVqOCtKwXSqwsNyubBqFKp3Og7Qo6tEKlTNGjYq9yoOIIOoMf2enivzHsPfasOyJAGrw8cIzjaxQqio+D0J+L13Xffxb8VEBd4J8VKeRc1u6aFIhpBNG6PihWhFBuv6omCoXg0jkt4de4gOMrFio0usEBIc54lh7/Ccb/SLpc7zWVvf67cY0SDlliZgdIgaExWiqtffPBFLKt+KXZMERrZyTbyC5i00RNSLtPD2/UV3VsvrKMTt5kU/VKpBzauo/VMNNPcba3Ui6ScCebDE5tigUxJ+e3lZQxGaHASXM9ubN4qMyGXh68D/9Eut1dI0DYRGqy+G9Ic+CRthK/v+uhF9pC+KFMwcNUyfWZkPBk0svr4Tjks+/gWzeD0mrPHQCt8/D7+xITtY0L1wLi1z7rGOapN+6e9oRtZARusYMWRS573oGOpH5U7uwgMvvITiAZ60A/KgAz0hFqeqjWyX994A9OF/kMXV683Gj0sjUYdXSKCrl1uDZp0Sz93dPLhRINUbUNWHt/zsrlMNipcdgR3gcFneWGXg1yns6dhSLwxIdbB/tN5Z0WPFFs8xlU/ZOvOTTNPat0c1etEJzEtc3TULu93dslGim6xOH/Zz3CFFLq7XtO5ONJl9IUUaNBV8U18fbudVnllZaXNSZkyf4K4qFF0OTI+vGgYcE/70ZhjaGQNXfQRpOWVnG+vb13ThOfVHIS4yhVu65PPNHcHndY+UzrlVmdnF7V5jX2LQFM769tD/gGRfD7vvy8l6bAh55ZMwKermc1xp9Vy1ODKCtK7rY3BrnOJMydDioZK0DAoGqS09KwCG5us+hDevRJ3DPk/3bKQblM+520YTGHKsU94otHWcKomLbC1oIr/IO9Xr7ySAA6NAuV15/JyrZY3XS7cHfM4B5Rf5c6zSc6mmeh/roiMUTw0GLqmd3VIBW1tbRFNhK6xxp4njozZoDH3JNBw0ndFgnraN4PiFlyj1SVChxuhvb6d+hNBAeoyekWyNFpFzaeSiP32NEasJ00Rfb8S6jKo4B+vg9iieJ09Rs2mSB02m17Tsf0eZ6AyYqChO2jMXZhRJs+S+4DjXkT3M5lMFEVR+C0LOU9jgYTWvacoIG5Y0t1Jz6lPwot/D3ffTrisvJ7i6iJNhKv4iQ/V7aNaKCxGql7DR+eMIO1Ns+kw4VCh+75iJmRgNHJx0ZhRkpc76MgJupneF5cYukTF60anxITzG9dJfkUcPju0nNB5OoXaxm108cIzvnKK70n3UOdvLnm3cScUKkOP3VkFQaPQWAyhcfmyb0aeOgG+FJ2EaNBH3Ckmwi+28p10yZmT8zVXqJmZneLde5Fyybq5IM4eY8RYuUcrfivgtHn8pWC50FfDXCwsxDrlJrfLvA7YKvodhpHNPm40li7OXZ5Nsgb1NpaC7elKALmFOV5/iO9BgBynYHy94u2AHKyLlPP1qO+R5y4vfGULYRUk0A1BNAK1meTlhkOAiJViLpedpcTWGnNzzsZItFDTgli/Cj3OcE/6+1j8aIvOAJqIMGJCF3FTrLFzYTp8xiS65WnHOwkE0V23EICXXTx/CLmY4LkAe6I4A2PHOfEMb2qEItAoQGhc2b4qkO0r2TkfHdkD77gV95BAh29ur/BySOUq+dKl7LXn2MdXVui/RLyz0r+cV65JFP+m8JrJpwy/nskaByvbQXG+7+oKdJor5DSbn+euk10t+vD2pl/Zb14TtqCzGnFz86vu/V0NnPAOFe6F7e0DptuMzWuB29y+uu29gu7j2sHmZhyfJIEbyheS3QQK/lvXcAU9qhiQXVj4SjhbvrSdJe+5imMPyN24tYm9gcOEyZHb4KhQloTbNnxqxzhItbat1MIf3wTuZ7jJP69QYscbrM82k+7kQAtNxbty67hx5yBqCdMcXvTaiEZjicQ1cPofRiMLZsFfR0phiQ49Ufdn3xA14O0sh8YSRBk+bm7hStKV4tc3oV2rDmQfu+0PjtxKt7INFxvMrcDfwaFxBVpiQpNKjKSPBF3xnWSRrNW4vWlEo6FGoYEUwUWcGUrNSfYF8ME53Fxys3DE9196YxOz4XidYJ0961ZuIXst8ZN7NbcQLJJFRbrofMQ3Uu4gZf0NvMGq8QaIhpLz9BJ4NVfJAZvDpLnkZHMc43aiK7dWJHDERWNpjiw2YOUTsuBaTNzvxGufA5WLOjzIZj17AlWQUAuHqdD4GvrUksDnly8S5JMDkzYwd5aDnByNnJPnZdyCup5stpi7kgINI2coKwmX1lgroFlZkqNRoPuG53JLWGu4A9fsV+Bl6we42/FAc2EudyjO2Gu5343kNrioFy9TvZ24dw6NBWHFtIhFgrcv8ancamo0cpOHqgwNZlNYqja0pt+4NkqMho7QMOSVL4VGULKDX06px0LDWR2PfQiwnZFKyC2wCOYC4PhZ20YMPW/ha84lRkMNocHuMqJeGl/lPjUa1h7OXIY+3FLcEVDOGMnR+EpiNMjuHpNGYjQyb92dTI+GE3qag1P/1SGuZbpEIlcLgK9urUxijBu6owl6DJJrDWf32wAaUX4d23jtsaEBlhPDaOSMr9gptAb+8uMUl3442QSCNfHQuMivI5mAu9UNyR4tuAb8Uhbw5qwGt2fc5jGUWY4rlSSvjVgqG4KpL9Tdo4jP0bR0J/f3dNHIydDAGaTKQVo07DSXfqjnEqNRxWjk6ODVi1ejhga3GCus0MXMWHXchvwRHg0LcjXKeFHv3cRoeMW5eTY2N6M8y5abzpFTWinRqE4UQ4fRmOfQAA3GHbyePiUail5PhUamKGQjFhq5JTfBi0xkGBvgg1N3nr4laISP/BHPsENeS3e4gdFIrDWsu3pOgEb0iQ4ZGrmp0NBlaChc/BpGQ8Px8INeYjQ0PDOYEg2s0YS5J8nR2BxYYDTCefiWoD1S1apXWz33FXAR2yAdGq0gGoQNJTKENGTVL6ZEQ5eiYbhogF24nRINm6LRS3fpJVHhajkalg+Nyy4aOuSHlkZ7RoR5V62yHlldpNBr4jnxpGiQLZtzYUc0OkpY2qP72U6LRnNKNO6mRYPMtBVTooHt0TRa47KnNfQ6HNhQItwIZHQ8NA4hV6NupkfDSRZdcDJ84pQ+ailMbUyBxliLhQbqfKhOutqaSmu006Ih2v1TikYBRAPss6Frtg5U0Oi4i4WgGKVaLWM09BmhEaf0UZ3Vo58SDRNGQ/fQmIBoUK3xago09KnQsMKLtaPQ0CgaZAc+bFIoGga4TUv1DkMD7g5r6Bmd65AX2pkaDTpQomjEKH1U5dAopTco06GhTolGOTUaXI3EZGjMXZhjZbwYGhPQWqywVb9wkAn1nxFR465g72rTo+ENkeNUgd+jxX2mQMOKhwYaZUajsfaYDUpmOAlt72LoIjRYKo/F0Fi4OMcyhmkWngH6oVaDrfpVHsL912bxUOMrkKvRI4UskqNR2vC2RGPLhxaymwfxHpsczfRKj8ZY6oZqHBojCRqKgnyNpGj0NJxWXEyPRuZVJRdLazhZXg2KRtZFg86Zwn6oNZpcokny8JNq1SfyAYpaKJozRMO4E28WgqGhp/Y1dhEavWnQyKhlhob62NGoK2GDcpgcDUMvg0OUPRI/lQ0KSqOJfIDSLeynRaMj2PgqXtVeS2f73aVFQ61uaTHQME4FjYbcoKhMpObQ8E/Ko4ckBRpZBfJDcayTNMBXJG3o+KFQn3WPByZeXQGioUJS2tD8GQgLsmG0XwYKQ2ODlfHhvi/WVQzxiiF7KjQyEWh0xbf9rlo3pWjQigtdaV2wDZ9FWcILDOOg4RWTXWI1DaDJj2FLJw2wInMW2d41UCSKeqEyNAoWLTzCKvB4NXA6YTSMg3gPXllnaByU1C6t+9NdQ7SpFrCRX6FLvhlXQyFFgmyERlOKhhEHDdkIpRuusFEo3Lz5aNiSD167pAgNLu4D1wVr64nQqENogH5otUwUs2y8qFp0fjQHTXoVGri8jAyNCiD1cXiEYqzE1cnMExiM+v1HtKKPjaTfBzaRtSpOkSD7Ub/Xt9tmJBpsmQsY14hCQ32w+s477zwIlJV5UKzTNY8QGqq1ur6+vrr6oHKzuwYHVPmWS4GGU9LgFyE0VigastB0Ce9rnQMfZ7XQpjUHYDT6xUoxWHaHVm8Kl7GYxNwgwCIfxROYhxXv9O326gML7Cd2EOqu9juVgRZlUGKhocjQKK471X6c0kP4R/3VaDRo1aN34O0+As5GXDQuB9D4MbDXrDqpTCSdBS/VJ7heN5SpYxU6phKBxmrbKYZU5qqRFDvhCic5I+5YlEyjkIcW17spOu2+WrHAfiqy+lC43NYJqWVwumiUVjsnSMh93/13Tlqt1l3038nAJCtiJWh844NOp7NeRooD3OZWHfiHrwAaz/vRyF2+HLQokB9qNXAFpZzUvqs22WoG2lqsaw9onW0QjVKvKRa8k2JgaaEwg6Ar7hbmCuivtr1KS3c7FegRbuM+wqoaSauDQzGK3pOjkYtpUKARzAc1p8yQW26IFdhAbDShwavaxaU4lpcH+6urFRAN3zwKMSj1GGjMxfZDrdEYtbB8Qzm1ukdaqAF5oc0INJDHVxPX3gmjIZyQv6mKpx8pGzorstRsvo9af7kNoVFebvJVofASwyg0mNboQSEvjIYiQePtGu7jcMkhTKUEjUIzb5rok++vFyHzmFG9NKgkaGS9AgoRfmhptIfRqMvj2QfYXig2cB8VVk0Z1hr2boAIWvyGFOkLag2R19NfExtbw6nTw528BqNRI4VxnNI4eO2pHjlCIedPi0bmg5qoFhVd+SpBw2rSEkO13WIRTOwta75VwzHRcNQGh0YbMhY4tKDIF+ZZd0kqowWgUWb7Niiw1tjlyiHx1VKUIBri2Nu3CqLTspAMK/7m1sApStDwqfSp0chEorFTcysG+W9fjka1ST6CVGC50ofQWNF867HjoYGODKABzsur9j72pORRJusQt9OgBAS8OtFofJnV2NLDBXD8dROEvq66aosjGwbJ9+bqbKBvMY/AxyzvPLNuBRQpGjm3iod0ek1mUHbyprBwkELRsEE0NFoSbPmkB6JR52JC1LDGQ8NVG0xrKEDHZqpthMZexDixgRN1XgUDXlFolEZNjaeCr4sRKKkhNG3WT/fEI3s8AZML1GAxwWW55XyoBMoEVJeu1kCtPkmNRscUV1GIQKNA0MBsdHp9NRqNnBEDDcNZjefUUFhyDBEQuaii0WtUepZqS2ZICg1Ti0RjoodKIvkK4HhaQ3SZ1geVDOxs+Kqr6RMQDZWg4ccTREPdyLNjUQ8106OhEYdT4cvDcGjABsXhvGPHQMNpAbobuwwNKhd80/KG1oA1QtSO12p1rKNRMzztqkSgYTdpxUWfiOrw5IT6q/rzQjTUA8UIVixRjCaMhunVSzKi0KiXSfGQFVIY9lhNicYgrwUMiuZpDR1GwymTidGArvBI80p6w2g4+Rp1LccyJkk+j1dXy8hpwOSr1RsrSkRalWp1dEMTKvXM2vE+sycwGmqVVFX9xUNe7hoCNBThUpbj98VOdHs+Z4Tq2cCJsG0zpLQmo8wUomYcNxSMhu57MT5WfLg8ISpLjkaTPUfaxvAR7IYaXtFBAzIobjRUpyvxCB6UDQcNvSWe410b7c0rUWlVFmoCvQoEvHYi0RDLiiFAoyG0Z8tirh/qXNZ3DDTcUEXOiWZNh0YmCg1g8sNBow1rDcdVbQ1vgq6TFqwPFY1GjqXh4+UGVxw0ID9UHW1on4yKTatHujJWwWlXJRUa1c2wPRFmFKmNWkf45aUJ76zQsHkUGlylytyTQSOzoTDPWYIGc4f0laoFzoenQ4NmQGUvzy1ducIaHQpLDDe0jUjN2dOVA9AL1dOhMTwIO6HCLylVajtieFt0Z4ocXydNjobPiM0GjYS5oaq6oTM04JDXhCli/cUqaKQHmpIKDdbgc5eZ2oDjodX9fDm6GyeAr+J6obnEaFw/UIJqQ7xq1irXdsVc1739bFzNEY2GUwcsJxu8JkGjk0hrMDQQG/D02oSWTFb2wCWV1miiBUZ9Mje0StxQHxtLiA2GBjAMqZbz9egZ8D1ghNOt7jsbXydEQ60K0GiIneB8U7xEf6jn2JDMO1EkGtknjEaJWgLkSIBxDYwGVmraigrHmkw9hIZ0Ut4IF2dlCw6gjkNoRLcPMmzHgKsxcNDIJUVjTwnYE/EGgGp11zR7wMS8scmc7qRosI0gbfXxo9GKRgOPcXUdrn5BpyeSaY0QGl6zA/PyVtu04ijBEoDGluYENZNrDcN1jFjFNnHArWnWiuKTbCubtBabd7uaHI2sH43ebNBYS3LjkWhkrM5Gq7XSkIwOuoVOXomDxvOQQeHogPxQq7gVo3n2xwC8dTM1Gns6Vw2c1IZti33gpga5Qw22UImDI0Jr+Cujw6VXkrmhSSqXqq5BaafXWYXeWAugoSA0SvJoqEAoVMCkersTVmjhIMQAgLed1514d9LBqw8NuB5UqWLqpnj0mhniOhsJ0MhlTweNtWRo4D6dCg3s/c8IDRJZawPx49DrVngOvNERw1s4cdHIpkfDCfgKXQ0LWVUNGKKU9gzHHEWjsaL59hLIzQCN/RRrXkszQKPb65j6DNEQ926mGIrSd8Nxe3td6oWSif/EaGh+NMRRDTRAQWg0gdlBulaC348gNhrEyM4ADSUNGiTUmXrNq2oXmzHRWIxC4xJGYyJ2ayohHVH4VhgNscqx7aamOJm/Rmo03H28hTE5nPptAtM8LJLj7FaQlaKhBw3K5pQjFHU/IpVH9BkPjdQr5QuNE1Nz0VA8NKykaBgEDcUUP3nh7LrCavhixHOfNvVCc9k0aAz8WiOnN8TfQaYgodnBicG5GlI0MggN347TOEQ8FRrqVGige0qJhmq3d002zeLtADUVGuInL+ydFr4RumRL6MN27XJec3K1Eoe8BprCqw1DvCRbJet5zA2gFfcUzp7gf/RGNBpuw0yPBu7jQTI0OlOioRYq+6bpy3GYGg3xkxf2Oe3fbsXwTImrcZLX3OvTp0RDPEtTKpNkuLEFRTYCNwuigQ2K4Xe/JBnlp4iGpzX6ajoyirumlgwNC/I1cpfo5L/4q8Im5udDOkIVLgU5tgceGknnUCw/GjlFTK5F1oeCfmhDu2QwxUoeAAMOea2Yob0Z9caUvgZ2BrV0aGjp0EBkVDomj4YRw6DAaNBnZBxvYZha+fl7MUId2ObZTXN2aDwElQtOk4Sy1IKZyJJo6KmgoSdGwzMoFTWVzigvkyzsJGhUI9DQ423NYhXfW4114JpdX9bSoqFWcTyPKwQuTmvH+QA4d9AEVktk9uanQMN8/Ghk1B2N5v+lQQOT0W7SxHiv4adBg0U2GrG+vlB87xvxAi/HyAvVo9HgSkusqWtra++in2sIDTwLcMlJwgESQrqVJmkFDTp5SzttNOAiKFFoWCXnvmnxCKuL6zwwNLTkaKhWodJu79ZMLTYaz0eiQVutHOsC7OJ7u7FMT6HaybMLvJSToNEtsHoauJ4IqSmCf8cTc+Sjl8j4CwjWVstNurs3tFqiHh8NzWnKaDS6Xa4MCBI1FRpdWkHFV17DssZ0YWMaNAqV1TIiwwxkYbM5GTkaihSNQZxLUfvF996PNV9kj8ZmHDSsb30rUFjjXv9Gv246aBAnUj8Wm50dtu7LBPKdqvqpoPHItu2bN2mplJt2IZ3WUB/Qu72Hq3qwW+8V6dK5NGhkKuudZo2uDA0NUKZDQ4/T42rlneXlOF6JaveaDA3SvTqUSGg9WGXyjvPLarlSdgY36MPozoAE1epqq0WWwO8Dl6QO9IRoxDEopQc/TWtc4Cte/2lbigacUb56wupr4DtAN43v+226shH7GjcS1xt9b9khQ4iGmhYNXYuT1GRVVpdrcQ7s4liog8YlGRqVk9VyUE6aDvgUjcS17x25q6VHAxyhqMXO+sk6K4Cyvm5DcY1oNGhJEe++O3T5kRwNsPwbtiamu2yWZ0OOhgWjQe11jFQ/HBNfrdXqMXgu2PtuVEOKRvfee8u0oMbW7hYSUvLANDmdaBjz9bRoNNxrmOHgtYTQYGSsn3RW5WiAWV7qB8vodneJkLvebZruUkc4riEp/1evuct2w2g0UqFBmk2/vx9HaVXWa2AlAv/c2o6DhoHRADPTu433a7zkneIa3q0pyjAtGq6zMUs01PXl995/7z3UrVvvv//+qtzX6PQAFxk95AHJOz2LvScQDUlBsqZoYbkRiUY1Cg3kh0Z3eb/SqdVOog9UbXvLjIkGqxfhr7Hhu7tPpg8uDLSYBiUvQAM6uPNTXn8uw2jkiRvagNFYXhaV1yBo6CAa/QdgoaZySjQaIBrMD21G7yyq9iu7+fwgDhoN98mPQKPX9AquuFUm/B5CalcDp1pNEQ0F0aiZtMQS+icaDQtEI/REuOUetCY0vabaq6uPgPYfCjyNGGhYtyA0LjE/1Ix2L9VKEXXkbjRDXbvtBbykaFi9pqDMRDznMYmzkUZrqDAariy3ZWjoEjTG+WApIlasiWqNGxAa3/jt4Li2EySDJWxMi0a+HWOAUkT3YUZveFywO3k9ARoQFUli+MA0ij5zNEo8GmZb5mvI0Bjk/crSKchDq8QUb6wBaPz8Nx4AzkamZ4asSRw0XoxAAycBRnU5GqDgYkG9GGjsetOucjQa/tIrSij0pI+nmcnwORuy+hoJ0DjJu/05DRqarmthXUki/zI0/sVvrIIr5MdasLBRHF8DRuMSQ2Mc6UPYlQ5CI1+MOlC92eOmXaPRCJlGvhCJdncKNPzOxkzRIIpfg9BQ1VY+Gg1FpCTxmECCxk+9vVqBOiDoMsVD41YEGjryQ6O90DG6X7MViUbBDXjhLC85Gmbe1aecf43r/9GP641p0PA5G9EGxYjja7TybnUwzSxGoNED3dC8JhTqb0jQeG/1QRdav9TUFR9uRoy4RvWWHoFGtB+qVupNE99ulB/aLTjTrpei0Cj18GqsVuuuT7a3t1vuHVrToGHpp4CGyRXSqUShAc2hlFvlu3dDgeDyRlOTa43a8voDMDfxxAwZ5gg0SnHQyBcjnI0u9kLR7X4iCg1u2jUKDVjq7Ax7mamko50mGrpe6aZDA75v4oMU+yAatc4DcIxinwYaaPTaikCjUNmvYZ3fjEqoLQx3zanRKO0lyRYAhTe/5mwGrwwNMs7U63I0NhKjkRloUjSWa7uSOsP+GN9sDArSYlF+KPJCCRpmXX6gWrC9+TGWUZ4cDWtDN+LnGMEXbc48rtEy3dGELkdD0ROjoWY2NLIFMIzG++0HoO2vm6eAhhLlh5JYKHarzbIcjbVCPT81GqTqEG5+azo0StyALlE0VJOg4bp60WgkXbKg4nWvUjSWaydF0KIQRzSEhq7fmgqNKD9UrVSaJFtZe1XubHSrZTfgNRUaJIMrM6VsaGkD5RI0lFhoKCnQwGmLaOwjQcOsvV0sQlGvzH4otBGNhhaJRr4tdTaQF7pMwm3al+VoFKo7rhc6LRrTTKBQWZm91tCeLBpms1x8BBrQ5Gi86KXvi+fXSDeoEV6oSZwvXR4qJ/Wn6XUh8PDUbio0yNgCcjXUGDsXhpwNM0kqjwbv82rqSkyDom3YSd1QFaNhgrW8MBqmxKJkgo4oLTYpRUMXo4H7zmkMeX4o9kIJGrjVVJkX2nMCXhgNkuU1nxyNKt6ACXI11Jturq2bdgxZX8/ZMGeSAJgADV3rpESjLEUDjVEK8OB3xmgQj0/qh2IvlKFhtmVoWIUiP+2KtVKKwStFQxtDofh+zxW8416v3492Nn5NoEEm9VYf9KEuKE302aOhSP1Q9UalSbocaQ1pqBzXXPEWJ13CnkZ6NKANOW6u4yw8vAVZmabdrj+AznRkPkk0eqehNWqdYhH09/wJsVOggWdeLxmumwZ3uYW80DydJZWHygv2IK/zm5rAa2qlaGyYsONo2Sf7ZV+Yeb0NRwj1J4lGwsG3ytAAEwBNzTTz2KJAl3csSCifHg2ZH0q8UI3lFFTh48hqVz0wk5oCDQtHloC6H5lSY2t3d+wKzr1dLUVGNh67G6prr/a6s0Wjh9EwzXLlHqi5B3oyrTGCDYqHxh5sKFT7pU7NSUQybcmBhfqyNiM0tDE0xdj+qeVA1m0HfDxPZouGmgSNwSmh0alA069qpqLNBA00fshdctDQddhQqL2X3q5pNMNANyswGt1CuRZCQ09hUDAakKthnQQzK2vfsCJ99mRo9DJPBI2M3Nfo0Z3Xdivw9GtJnxUabswL+6Fgl6v9+pYz8JCmbODkP98yEkO2cbhUayhaBXrz7SAay7tgsGXobBNhgvMxoiVKEjSUuGiYO43EgX45Gg2TZpeVK/DjeaL5snnwZb4oR0OJRgMelVr94rKbn6MNSiAaNp/856KRUmsAi1nV46YvDZ3AAfoGpYGWAg1Qa2TiobHP0OjOFo06RSM/qFSqcSKiU6JxycvrB9Eo9Ms1Dw3Y8qh2zzRnhIYGTaCgBiJ56HxylAkvnbobiUZZoDVGsbQGsBe5SrdzM3d6p4KGZjaLFRtc5MhNKdK1ifpoajTGFjQMv9lb99DAfiikXexiTdMDti6NQUFoQLX9Mup6PrQNpnkCVndoRKNhxkZDDaDRlaGBBq8p3dAINDTzpAIHy331p4wYaBgAGB4c8/Co1O7t1LzScnlw4WvB3g+ikS7kVUBoQG6jNQjvhGm+DVr16sQJVcTXGrpuxzMogNbIUK3RsZP6GmocXwOhsVspgqfmp+aNKdFwV4ViP9Q3c8V+Q17obs1bFpBvqV1VJAgNb9qVQ6OVURMKQqM5zJDvDgmOnLiZVmwjV7NZhU7lOBsYDfFVh30NHRePE5+ulefQaIjbYY0ZlA3bUi1caWgt9o27aIjexHudMPeqXOwBF2jx9YgIGVNpDYbGhmq961SdWbPoL/i+ujcqy9zAQxtXC/gwKyR4taseXlNyoKJj195l5WwCn8EFeboBKRQ695FHY615wo5es9RiPrC4k7DRwGcqkJP7zlRVyy4a4QvudquWui/QGha65DWnoBJ3vA8NrV5wTsPdFvpSi61eq6rcPKB3FkILKVHF35qFDxkwNHDrOm+594LRoGzkO5WKtRa6G/L/0ouzRwMXdmDS5+VRv8J5oeQ4uy8Uu7JsarogMUZ8PPoiXI/mRv9G8J3K1n3Ttgo2lUe+7+jkg+uaiPImZ+LE+QqL+aGii76BPtFvbIXQ0My63e/1uOOIoJ89z8lDnbSLv6XHbsX50huVfm+LKLatok0uybs/GxD3vk2CRsU7uMc1VL9jMu/b3C0WK+7l4WlGcjP1+r1+peGvYhaJxnx0XAMniL7540zWOfkPv/hgh0dD0ZrlVfrWqk++iPNHNcHCm5ZzvFTIOV5D8sUvrpNwcHHV9wXruNjJ6olphpa8ITQGZXSGk5MOJ+Sk5SNna9Rxu+y/XHZNZTOsNcydsnNVb7rnO1k/WeUjXqiHOuIbIfTqWvNEdqehS3mzs76LLAbCvE2Pee21YvGL3EFlup6eWhTWpCdI1tf3yS/kbsp3zOCDMz0aqMs7byLh7+GL6J+fXl/f4gNZaPiK+rrMGvqLD4pUXkOv+Y9zL26PzpCWASG3jeU13BjoTK+hx8McOyVrMC2vOZ9vv1fTwt+hm2Ncu8mTVqtFfpaPNkwnzbfcbtPr9Em7ZYZPpzVb5X0CJmsI3Ox4294Bn+SF0CijV7neZXfSpCUR0NurqNdWRSyQKk1BODpkVG7uolvBnYxu3Xe1u3SFMLEogzKDd5/daYvecrm8FyBdn4ymjYbiBt7aIcIekzeJ/Pg3Ptiq+e2ENsYP0Yn7CNBfOp0tU2RPcJJnJ65g+PGJ0JMx9l1Mp0P+2iVlU8POgSn+ilbHzW/XB7j1Tk5wC+KfzlmbgtNpZjPwvexKuMIwWGs0hXcwZou8tWbMeyb/fvDBLlkdjs3FYMDfOLsMfOvO0jnTpF1wwl8l/tCgGSQ9Ao3JPBTXMAyfjTVpTZFlNn+1TCVABm46HJ6mQWrnGPT/vCla3oyZIwfW+LO6Z/dPlC2TV0lQi11MQERkEG+Dfkc+nzfzVFgUXecugnyr6X0rq3kSRkMzuevhqwZxBlOnkdhlV+i9sfoxGn2bu0PfUazJODFreRbKM8089xF6FfhCvIoTpHH4r+WuUE+ExnAsQMOnMPgud3vcVxkk0BWaKRCuAJ0R43CJaDpreNFbIvigr+CuHLhmUfEG6MuxLufvStOgo3TwXdldOyut4fd1jw3oGCWR1hCgcUmAhgJcllCFs9XifP0QvtSt4UcjIL6qI74X4ablapSI2RB+AT/K1fynDF20/0jguoJHcefir97fQHHBcHwJTU6Go5OEbClTag0hGW6Ph4sJkbrGgQPd2/eu2T8fHzov9yHu477AZqhKT/g4JQ4b3lWFCOUuWwPOJzpZCCS6Xh74Vn/zRAhfnEf4rQnOHLwfbTKMiwZJ5s1dgtnQtJA6oDI/7ztQCXaf4i+qH2Iu/AlIAvj53xGjoXgPFFgASvptIcXhR1h0OEe50326HrpTAPZAN7Pv0zV/1/uOErShCEshGiqAxic1sRuqXBKy4ZWwxM7ceLDRKt+5c7e1sTdGr82LtQcPRXCRi+KrqO59jP1Cy9Eo4bb3v+zbOgrAw2VWCSkxg79cxY20c6T59WKIJnY9ig60lhA1PYE4xVeiH5rwiTWQdG0Mao1MFUZD6G+435Y3dztt2zcFXxoetsa6xrmZ5ErE+jTY0oAOVGChFlWsxJRL0IfQSAt/IqiTHdi42J0pUtzuu5p238ybnqsh8vLc59b0DYs0ue8LC0FDAz+l65HMKUnQ+DhGw4iNhuPwj8vi2XfVLn9SVziLoU/aDZG0AsOajvCouzqMhjauOIfdu4f+f8/5q37UHsM8tUTfUx+EHLRWvVEPHecsXdE2GnUcng6cJVAyS9PNjXqljk5Ur7tF+O+5t66bLXzpfnFuxP2ba7ImngPHoVv0h1fVn7ZAvd7SouyjqA1lWqO6lwAN9jx1ZAXd1MYGb3IfQjPYvnMegOkrIBoTyaz2EPoYlAQQ3FgJSD4tjaVnGZqxzsJuKnGFEAzmPLhtmKytwAclDRrC2AYDI7Ioo+0tDANr54wMbn4erMs1BNWGvMrbxjzQGBCpK1qsurG0+fV4vaMBx1Fw9XHSjI0VXEXBPIpITEqBhgr4GntkzyrDiIWGbg7ibGCQsemEArzcWR3tcS4e1NYlqwWxoUsLytaBZgI7tTSOlcpFmd+rgnV9fXMGe5aEd30lKRptXM1rYwR9rGHOGI2qg4YRAw292Y59H7SRwAp/oz3NiYzCaKjWNoRG87rs2yFtA6do+dUGhAZRC9pgCNf15T3eDXEv0uL5UB6YHA3zjt0F0dAVPSEaA4lBuZkEDX1ix7+Rhi5zIiz7QPNi5jqQBG1ZoAGVl14pfVJPiIbf2wDQoCU09MFIjc7ZxkuApVqjXkiKxn1kUFZsa4Zo7EnQGFGDYhiXQql/YfM+SMJ5iTyHMBr8BDGMxgaARpQPByAFo+H/hFiNqRQNbW8kr2Ixj7poXoHRwKNcPQUaWhQaejqtocrRMORo4DzOg1KC+1AtnKseFw0rLhqXovYXkDsbkj2h+FGNDqCRiUTD8QV1hIe2D6CBQxtaCjRMDBSMRl5JyAbOQ8RnE6NhD/fuk/JJjA1YayRM/rasIykavSnRiFBgYmdDul0Y7yfI0YANirvUg5SNhtEg5SNPA42kBkWKxp8naNCyBg4ahhFiI97WjVyvVstIb2ox0QANSicvRCOyyltprAkHWBI0GpFoZKLRcHLQo9HQkqOBE45hNOp5PbHWOLCi0CD7rBF/Awx0TZL502rXbpkzQGNHjEZ0uKh1PykaXLUrDUaD7HMjQcOi4fYIg4IjyrNGo5JP7mvI0dhw0MBsgGQk3XxErfY6yGOWoDFIhUbkwlP3GbovjNfZsfwTCA1aUFgbyMr3IcXioNEC0cATK+nQqMwUjQ0ZGtUNZlDoJKSYDUP7xYS3UarW8UqyGaAxL5xkj9RhQ1EyoBwNdRyNRh5PmUnRIONXMnU7ezTQPVWAImAqQkNLbFAYGt+bHg39IOn6Q6tQ3JoNGiKfQYuuXY/32k5oULywlwbGNTAaphSNzFhjs7gRaFTSoNGszxANPLwG0bDsKvasDMNboixEo5p0gaZlk30CwTXtPjR0GRp6iqgGiWnfT+pruLVJoDksWhxDM8fS/aKO8u7M6uzRMCO0hpIKjedTo5F8FwHV6nVOE40YUdmj+wI7FFFTm4W9wOlNqjXycjQsnc2smq3qaaAh9TX0maKR9zKjADQmpeT2pPI2toyg5rfsadDQY1zQSNMSozHUIrTGRgw03El3ORrNxGiUo9DQZozGfj6Y/x86QfJdM7uFYvP00IgVfRNENqJ3hKJhr3lNgw1KNBpDE0fKMRqwQdH1cTo0ir1ZolGeDg19nFhpqF173ZQbFDuuGypCoxjnIjbu64nR6JEi1/OaLtMaEb4GCZCQ5SAyNLRmIwUaplnpWaCvkdyg3IlAYz7i85ET8aF68WuFXid/imjECrLU84Kl0RFokDg3Tt6eCg0y0YW0Szo0wAIbFI3+40PjThQa8hiCikte0DoRXhIxcjXIxoOng0bMHV6HWnI08DzFPHYEpkIDAUYyaKVo6BAapDFpSQzLKWmCX0JeIUKjODs0dMVckaBRjURDathVdNG2Ux8C0aE6HU9cDQka3Sl8jZh7oZQmWnI0LFOb16dFAwGGM/whNKrUDYVCXoXVYpGlBPfvuenBlWJjYD5ONNRC9c79CDQacBVqRMajStGRSt8urKksqkFWrUu0xsiHBqCYSlZHEP2Nu+1a576iJ0UDV5OeWmtkrKaG/JUINECt0dl3ijhwUl5pkWUSRamvkSw9VEdolKCQVww0JCNXtXvzBiGjXN4vt4s4o97G1dMtUtNNikZ3FEdriNGIu+1aO58CjRHtN9kIJRoNXDlQA6OhkWi0TnBNB8RGy5WT1sCMg4aeFA0VRKNaXZGjIdHeSDl8Cym68snuFl48vzXYP0J0FLC17O3QTbRjoqFJ0Agv1BwIW0bcy8HV/tGxMnRd6MrhQLkeBw3qTrRKqdB431eJwJE8DZTNFo0jKRpHEWjA2lstYBO4vrvsFHtYbnbK9UphDaGxZZ4aGsKqoY/iTKPEQqNhzgCNTGcKNLySGJ64C+6hSfl0aNTp0AFCQ5OiIdlByeojMjrLNa4s+HJzt9zvFew6jWrI0ODyNXRTksoTRkMwIa8Ky6huBIavsdDAwws5GloMNHp4bvFuajTyUCEFKRpaMj9Unw4NDU6nUm1MBi5l46i8PKnL8o1ipbGe1+RoWD40tARo6E1Bg1vCXU+KATS0OGhkisgRNafVGmQvZ+n0GjhCqS7nzbyYDPSj3nt8aNTlaMCuRrd/o9Kp1YJbCZjLu536LivgCaMx3IsxQhGhoXVEB75pCfsgDRpoeAEd5+RrxECjnk87KV9dhlQGQeMUtIaaDg3Q1VBvVirl5ZoDOF+UpTk2zUg06CbPUWjsBNDQxcFZ6wMbCj350ehFo5Fp3Y9CI8YmreontCg0jiVoiAuZSNDIzB6N4cdkaICqnuzUiLdqDJQvCBQQkhiU8X3uU7KQV9BfEI0rq28L+7yV13xLCLR8nJAI6joYDS0qAdCb8YDiGjZDw4aibqav5IS/cWeJhqY10qOhwdPf3Rv9ci0vKLvF19IA0ShV91vcqL0UOxqqC/fWKuxWxFpd4+4uLhqZTn4GaFhmPiUay75yHD7FgdB49DjQwBXpq8NbUjQGkpHrDbJlkVN/LIi43KDETPuohtAQOj+q/V4dUt0+NMxYaNgmYHic3bFi7frdAdHIy9EQlA8dsDLTUb6GlhCNF6dAowWPT27gTTyD9c302aIR1hrC5BG1tywcvZbGfJUxUso+1vcO8hAaZnw07NqGFI16ggXEZFYmAo1icjRYHWqBQcFojGRo6Pk27GqQPXJCpfQUVp5wZmgEI5oi5029VxPvldQJOBsx0ajXZqA1Mls7cjSOE7RE6cusXGpDhoY2WzRelKEBN6XV79F5d12HSn7JwyLp0BC7Glaxtq4C9lfzVVCKh4a6VZegYcZEo71bnRUaKo7sxkNDT4LGEDYoGYSGZLpOEgew+nUzGtNZGBQt2tWwVmsdFZosm+fR6MX74vUyPHiNjYa1O5KikSTLq7TFag1PgYYeKJ6pO7UhITRGUjRAsgv9Ys2MpHT2aDSEaHRqu8IWQw+bX2vERMNeB0co8dHIrNclaDQToYHjcNrUaATjAGO8GlpVhQYlCg0NnEEp9PbzZqRtm7UbKg6OIXWbbwqVt4qdDb4SeUw01FUVREOLjYa9Khu8ngoaGlfEFDL0bllehIZK3IrnATQ+IUFDl6BBWv2xoqED51PtLRMwfcUAGnFHBX1Rv6kJ0cg8UCVoNJ40GriWDrlAYZZXxhqNxrAfKol42b1xPtohnjkawsG02jBNYK/IEb9xRQI0LHsWaIi70ZbPvMrRqM8MDeS77EWhASRs4JJDumRHXzpAOWU0Ojwa83peaL1L7byZ3xdeammXXKNT9zg2GpmuEI2NZGh0u083Gn+eeqEgGnv3JVpDgsZWXotMRZwBGprnVwOTLap1ktfywJ7leLg5z84AaQ01Zk8zNPKx0VCF3Xh8umjwDPjqlgdKuut4obwMDVuKxgRGo9E0Hw8aXvF2TRNGNdTC2wiNLXExzzpJpmX1UAA0rMIs0FDj7vc8HRr9GaLRsiA3lKKxITEoYwkaZPrksaFB9GS+JfYLmnnkbIgfZZyzobFxG6g1KjNB41HMuxpOg0YlHhrudEXImITRgA1KOjQKDVOLREOfJRpIxK6GVcEZDjVx/9KcjQg0HhRmYVDuqaeqNfRUaOgiNNg+BNodGRql0bAFr1GKQiMyKjsLN5SurqB7sAhdjS7yQk0N8EMznfvcniWAG/qgMgs04q5vToWGHqk12nluRsuZxZqX7X5hrpQkaKjDahn0NXSJG1romc5GIqeNBtFN+Ca1sfhSTggaA/FAmy7qIs2hidFQM5V1dRZoVE5VazhoVGVo0Fudnw+ioQnROJKiUR3ekaFhydHQH4evQYvzavOAq6EeDwgaTTBxBufgUzcM0BqVDwozQKO/GjNIaqYKlMcyKDwaZOMzKRr1CDRWNCUVGk0tetXDTNEAcrQse4vOV4m73doiZ6DtAxzTe68fT23I0fjxQiI0Es28umj0ItHAOSpx0NDNBoQGmY/FecManAZUhdHYekxoELNFHCuxXrAazhIN8UmQTaItBOPTe68YZ7GkmpGj8Y14gDlzKElSeaoeGjKDwm5zft7VHzI09JEq1RrVWzI0hiAa9tjUp0BD5epIgOut/WjcF5/MKlI08kDFsXae7XUIo2G/tx4niqWSPGQYjQ+KhYwaGw0oAVC1mKxhob+qHhqgr+FojZhoYPs6VGmunxCNTLUKJ2zI5hys4SA/BRqWr6iI1bUi0FDmNR3oe2vfpJll4pQN1hMMDfHM6/C99UppajTs94qx1AYzKBAahb59s+AXuzAy48U1YqOBX5tUSzI0rOpoDO5UJsvyqiLlmh6NQp+TGw+AJvWjAQQlbDyZQ9YLW5JxnxSN6nud1WN1ajSW34w1fnV8DShteH21XAxI5W2GRjNi8Moyt+OhMbAgNFQ5Ghi9+yuwY1TORzsbMBoPHjzA94x+PHhndf0mPPNKE39xjlNTnEPRWN8v75fL+/sdG3I2vA3Ze4CrurVeifPAR6DxXqWvRk/IOKk80ozyjY3WBvpB1mKUW01nuQHSGgVpXMPbdliyzzCNLrtTKCAaw4EEDTij3Kqb06Cxulouv4bYeK1cXi2/WYiBhtlJ6cy6bSZBo7ZTLKjToaHay7X1GzHc2Sg0drd2d8dEBuMBkvGYW4hSnCEarVIEGtUNGA3IfuNrGTWja8BI0PgANQCSra2t97b+ZZnWwKN0fHv5Sko07DhomO1+bDR2QDR2K/bUaFSXawHJ+9AA3FA1ORosGAoZFDREKd+H0YALQ6rWID8FGq9t8TdvR6GBYxLDlGg4kUQQDdXaytc6lRhqQ4rGaLm2HMcRjdIa6DQ1WmwltHxNUssrBRr1SDSgmBdGQ7dgtdE2BfbEiIlGcbeWj4cG8akwpSnJUNWdfDQa+a1i9Pp3VYrG0DRrnV60Iyodoai0iEJetFCeolGIQCPkb2qire3xv05YA0LDAtfKz5NAAOhWqUPIosxHz7wSNMjCzny+ZtaOZWgQH1Q3W5m0UnbRyMNo1MoVa1o08rX369GAydFQq6HqGvx66HYyNCRaQ9eHpMYbgIaK0RjpMBr5Cuxxl8oCtXFJmdc/6bIGo1Fx0MAiR0Onq3MaqdHoeWg0xGjsogd1HO0nsNxQGA2zth+tNpKhEahDEI2GolMT7GIRQoOl/w2cAQqABh6ifFKD0WhJBmNV0dhG27j+1qEWiUZ9jNUmdrBkaFSZLcC3Z6VGwzLvy7VGCV2MuVyO8hNUORq4T2u7jUhvQxrXwGiIqHDRqESjQd1EDULDTcF2BijCIgrUooCbqeJCiJakS14MmxSyoXeJnFGX7GmD0aB3Gw+NaZKCOGcDQEMd5DUzvxOpNmKgUSve6E6hNVSCBlSXAjVV8QY0eCVxJl1DXMxTNDRWNCtoZVhasbmiirTG+cXFz3ho3IHR0MyRJXkK2qZ/bZk2GNKYB9tJCNxFqVAf5L37Bd1QFw3l/v4U03TtCDRKGA3U7FFhr2g0zNpOrx9xNcdyg2I1YTQkg1eEBrUjLJ+cTn+QGWuRG4red7zQzDcXP32eQ+P86x4aH5MMUfJ1GRqZ+tgkW+3gnVQQGMyUW8R9kWuNgTdsMPPHsuk1wsYUrgYX2ZCggdRGJyrOLXdDqZOwDA0v46HhlV4Jikk8riJoUMpOMUlkPe87QoLmQS6Ys0GXQiM0PntejAbZx1kTbnxB0OhY0ju16gM2RzG+e+w97Xt0jYDE1/DQQF8SiYaml9KTobqRjbwNo6Hlm1FRCVUaKK/i7GU8frWj0DAlM6+qFSpCTaVDqw2DaBxXOHHrV4vHJ1jDHziuRgiNzzjzxyrtSHHMa15rSi0K6UC7Ufevt6PuS3w0TOkIhSiNaRI/1IxDmClDQ8vvR4S9EBomjAayBDhQ1axHAMbQKNoJbwPvZicxKKBjExi/OvUx2o6rkflmAI2XM1HOBvVm8keWlfwxvUOdDekIJQka+fJUaFSi0cB9vlvsSWfH4qCBxq8NOWBp0ajK0ACfWzLpOi9Aww14ZX7o/Jd8aPyse79r1sfIPJkhDJXnB5alJu0MC4fRZFV5AmgUItBIsCIRbNVoNMx8uSK7V1VuUBgaeTx+VadEQ5TiFI2GGpr3VSkaYa2hTSx3gPKzdIDiovE89/HhWAPR0MyGtZYYjR5eF6RJ0bifBI1pXA18i2MzEg2iD4q2pFfjoWEuQ2GpKbXGMFpr+NEgxdqCaDhxai+q4YxdQ2jggKjVEvuhzBGtFpKqDWs4oANqCRpmtEEpWc4OCTuZ6eQkH8PXIBElqdpgaPQANMgQ2Myj8asaNUIxU6LRvhcfDUdr+MqQupXrVQANL7BB0KDbqefE0yhmr5DUpKjID9USoFGNQCPfnhKNSjw08p26HQeNkgwNHCCxTg2NSlUe3hOhoQfRQD+rnhfKwhouGuddNLAjSixKTpg5nEZtqNWyGYWGV0ZSWm1Y5mqINq+DmzUSDdRfzfo9mUWJRIOcpCYHLC0aVVxXPwKN8IDARcPvamy49sQdoHhovOxZlJJV1sCkcs1crru7qsX3Q2eKBuBqWP1+/5Ft249cuQGlae/mY6GRb9UL6dEwXcBkdsnGvkYqNCY6OIciQ0PXuVA5q5J55NoTd4DiofEX+BOMdBgNNKizk5oU7IfGRUNSo7xK++w+kPtnFZ0d7Bz5IpAvltmPgwYao+xKZtXx6jVThoZzO7VWxYYXUdjptIaKRiifTItGYG5NI+sMmNb9C8zV8HyNxVc4i2JJptg0rVa2C8lGKWvDgTk7NCBXo/DgTVap+YT9XIfauxELDdRj5V5VhoYWB408URuqbHotFRp5LRUamq4F6/F0PHvyuecX/Wi4oXKa0FO6BU3ME29juW5X1WT30ZoBGiWGBhTVuPnFHZxfOnZldwcq8WeZsdDQzEED9hMi0HBLF5i1cgUeBZMZnXRomDNCwyTbcKosTP6R80E0XubRsIBgOc3Rz+/27ETuhmqtzBCNptjVUO1VZ5MyJ5NwCzQHZEQUAw3zCNy1PcrX8NBAdqmydipolNOgoYWqQlquPfFcDQ6Nv8CF39VSHZxHISalYydjg61E3ZkFGnnA1VBxmfSANFSZsxGNhmZ2YLURFfLy+KqViwVIbTA02sndUDMFGhMODTIK1XGqhqs0OFfDQ8N1NggblsVWKhkhNugopWzbSVxRa0Qe09mgUYF83beDaCyD65obZI1bDDTM+j0rXTR0yztJbXB042lEwyCexoRTGp97/ktBNPh5edI8KyI08PIgug53uY1sSnw4WBbOTNCA3i7Ut4IZtrV9SzY5lY9GA+koWG3I8jV8aOTz5WJ1tmio6dAYe2goDA2z7EVC3Rl5PxqL/sjjeF6kNpxRCvbdE4RFu9X9vCTA3U2Axn1gmYFaKIZ2sMvvgGUfxvl4aOCwF3SbDI1RJBpmvnMkdHtUF43yk0CDOKFNbuSqLrr2xEPjvGdRfGoDiInivNpGv2DFKLKpqmuFm3bZlKBhxUJDJWhAE/KqvV4LJteau7InHipX7UNDy+83xGuj1Sg0OLOUbwLRclVNiYZjUKrhuDjcJwwNzVMaeA9llbMni186L0DDb1Esa6DBtWWJb3VSr8QIfqlqwe5V2hsyX8NqxI9riPoT35XVG+dDKbawH1rHxicWGrsNcdqGU3plZxiNBgt7iSY5ZGgEQ/3uREcIDS+aGR8NQoY+qXpKg7cnPjQW/VfR0NhSEvEYFufE1iu9QndNcilIunavXiy3JjI0ur2YaKCTfEIVtC9Go842Wucl37bA2SkQDdWHBlJTPWG03Al5daqqZA7FURtbR27Yi2sv1ac1VM/og8LQUNWhiwZ0JIDG/DyttULR0FZUsT3h0EAW5U/6brzUAk3KPHsUtsoYjqoltCukikrB7vfq5XJr7MQ1grdPPcggGuJGQVqDFHcTtkShWBOgcWKJ261kfQK17HHGfx3s9wAa454tPglFY4OiEXzThwZqrH2kNkQX46BxnLGiRFXJP1RGFA0rQ87qVuzxjhWIRdDgF53qA4tTGn+Xsyc+NM7/CX/PDidsCdoliI08Uhy9St8udK01H6jkm7qIi0q9foTI2KK6/hNVq1CoFuh/fJ2ZHgkCkPTTec2sWwWh4O0T8isZ4bs3h51aOB8/PxiGitrQbxxhP9RWw9fSdeLxGhctt/E3BE5k01FXfjyqiq6o6kcDh71uolPc9MTG/x3XCRr5sl2wEwm2iNgPcj/W6/Xwf0S8w9BX2PbxMbmkYxvXM5jXCR05uu/6wxKHxt/hlAaPBnr5FT8bTtzrErQqBSkOs1OsV4qV/s0CpcPhs3Czd4MkM5fLG2NnG2Bzo1cJFJgh0mMzs/P0v3E9dBT5t45Xt20MbxQFUmk4XTE/zy3LaTbqoqOLdfyNqD8qAnnxE3m/wzJu+N53rulFmrVoHvWc1yvuPRUrR4FFiLX9ejF4DnwhdECeHwRbRtROnNR3MBroylaLxVgfxL/2Vkx3z8oc3aGsVPLI+Nx5Tmn40Vh8PTCK29BBNObdBUXLg/02uYZ+D0OKMO31++z22+XWoGl6IwezdXR0JLgBOklO1QZe9XMUuj/cijvYYiAWhX29UzN5Mhgb5lj4hZU6dlvMrXYdC23rOgYS/Vdv5QO+bH6A3gydo72TJxYs32wL8FvZCvCVN8tO5aWyJ+0OtYJmrYNbCy8IEAhZKeB8bZucoEOWuaBB8dEKO8Y7coX8c3RUD8od3U+GPrnOGcPMZxc/DaKxyA+4sUmR1NmZ91ab1ZqD/XK46cr7hIuaryRE05MtV5bdbnVOuuUTWpSlmaeTlM0tgTTZKTw0WC6ruSU8nO17D77l69Zlc8t33fhfczlPraSZX3bfdW9vK+QTI+trLi+jQ9C/nOTzzrvLTf87SPwvsAgv+WW5RsN7wSAflmaT/XCv1b08p7zjpRxBwzzkfVB1cXERQMO3Ukn1mRQDWHtA2cDTWebuTmefclvGpbQ2OoNdk9aQ8a/8z+drtXChGadXvaPCh+XZAyY6g1urZt4nwKlYp2JvyfcmWxgmWF3KHZYnh9W84/DDUYs+i/jOyfIy5riJ7kso3FbieXoH+bzkSHfFm1sQmpJBk7uQdQiPXENouGqDuZTuKAWomuF2I6Gjtkyf6CbBllwWrhoS2Gk+FLH00GG9Oe8d5d9MXXwG5xhNjIZmigS6GuGS9PBXBgtdOG2fdzeAF54ktDrRdNHQzPDbUuHun28K6ChySX4yWEkNV2k8/52LIBqe2nCDJ07gK3fpkszjyAeuDC4KIekNn/8Yrz/zofdCZIjOJbsc/r15yVXng+9xzzGwuj3UeSanXrgGNCEYgr2ucY8G/7oIDW4/FEqGYjZoJ68JlUYQDUdtsHw1PHx2TydkQwH7UdBnUDtrgqFF4EBNpno07i0RGtzSclO04Bz6w3cC/xfGxyvqqeCUIYeHTw+EP5K/f98xr6a09dnp6XewLstlqTm5y8wJG1l+r19pBNDwRctZbMpxNwA2vOaLaB9BV4XeF3ZoMpmfl8HxoRAYrehPAuzyeyg5ZOxZxJxYqlhphNDwBikqG6WoZY8NRZHCIekvMmiKicb87Mh4Gth4avBkaDAyJn5HI+hphNDgFqSoziiltMHpDbHiiOqCeTaalhw3g/6kwdQZwjEzJfZ0kEHm1JjO0Jsjak4cpfHNoNIIo8FmUriZBbW0J7cpaLQiaQDaOBxE8/AxEb0qbeR5qUyne6bVYU8eC1q9CXdhjtv8xCPj7y5+aTECDXcmhWfDyQa8RGyKWHWEen6ea2B/otg8dzChii8hKe5WcV/hX+bDXSk8yXzAq4SeaBla88Bnwb5/akybzsatbGyimIcZ35xg5u+c/2vno9BAbHwulC0wnOgOG9iogGw4cPA4zCuJRP7wz0ceIDxG8VMWrWTEZM0Lelv4x6w9qGk9DLwqyUfGiupzNAKzJyAaXLicLbhSMyPdtSnYqEjVBrMvSjrxaRm+V+djfdRPovepKJiU+Hzwf8cwYX6t5b2uPCY0vNZwjIlutsmkWqbk+aD/7J/FQAOx8XIwp0xVRxPXpkAeRyC9eBZoOFon1OfAN4W+13F/YTziqqsU4kcDD9DIq84e74/J9+TIcComrFAyVAeNzA8tLp6Pg0Zgcp6xMRx7eoOxEUnIzMR5rIP9GEIjoc0SY+m9B+mcqVGKRcZ0NshJ5PXHudD30loabhQUMCcAGr58L0dvuMWEc+hbLj0+LPhugP5O685Eaa75ZBpFSYrG/OmjESJDb6j+rDQ0OhEpDSEaoXwvf0KgYqDvgeJfp4WGwKt4TNpKbLg4zcEOCxnCCDTIhlfSoFhCD9bbO8sNb827YGQNZ4fvUYAM4egERIOvCMhNtZVWvJk7Bsdj1R1PEo041xG+JtDXpb8zNMShnqRouBubhCTnqgzdfHVYCpLxQ+cXz8dHw3M3uOx29MutsTdFg+C4JB/Jfvhl/tQRp7s3C6e0/WNuMB6jsB2NdWDHTARGloGrN9HQJEjG5wAyQDScBUv+hOuMV3jjUi674EQ5Lp2hcTp6UYaG86LiFeQSnMfAzzD1MXRzbNOhCU/GK4t/LRkavs0O+GT8Ut3dBzaXW8BmheKhnMnU7jE4AzHvn712vgXrG/mXEcPv1FcxW5Z/TQXp1U9DSgNEg4tuOCtH2O9DTnEQs5JzlcelMzRmi4Z7RiEa83I0jJyjMYiXMW64c2K8o7EIkQGj4bmijhfqKo7G2JnfxXAsMN3h8vHtiEh4DlHwRnp3Wxqrg8DIOhoDm5NmOawyfIVWkqDBseGbUUHQWW3XqhgGhsOlI4DItykqodjcFGj4R0JsFiKCCqIvsjnDy8TbGKpqeI0dIuPT59Og4R/CcrVr8d4++x4c1LAgPLI+QMSQnFmd0xWMBeHCiztpWmtUEqiMCDKkaATZyKjeMn11eFfndoNmdCwQQMKIQBKghf1+Rs8UWBDxXkOd1Bq5zsBaAjLkaATY8C8cLg1X9nQ+HHuJ8hqWXDq55JKT8+kcCTiX3Jk/IyeosZ6DP+t8U4xIje/9pwRjw8XC8AdHJuWhpzGsJGREoBEOi6q8WbEetibhrT/JFWalkns6xGfnoNeV8PvcIQKj+bho4LgQHqBp+kbdKrn9ZZUSkRGFhowNkj5q1Vtj3rIoQlDgvsldeirYkFNzKYKqICUKqFWMx8QNwmKycegqDC/Tz+3BSDIi0fCxwdXG4KsF9u7s6aGpvthyyVPnkq6AxdVDEarpyWkr73YMg25ZeLpUIC727jSqJf4hVhOTEY0Gjou+IvwGfkn9sHFnY6z7ssdTYeJ5FxEoZIm/SxzfhbnLjlyIIZflMje3kEb+CJZcjv0AxQBEcfa5TD/MZXOvk72NO/WR5eMiWIcl87mPgDHQJGjgSk5iNtRAyYXhw/rK7Y29T04mgUSVeS1JIoOQlQi14vCSRLL8cPuPuJLzd+0f4d9zj4kzSL8UkV8tmb+PN//uysT45N7eRmt7pd4YDS2rJOWCFHOLQUYcNM4v8oFRr6CUuGCUWrIsazgc2Y1Go14/XEFyh8j2bUc2Nv4XJAcHB3tRciWhXEPi/or/ER5DjpOe58eQJPneqKPx/d7G/+F/yM8Ysr29fceRFVcOD3GhDNS4t4iMkAyHw6rFiPB1CinRFDYmL59fjEFGLDSIw/EKDWsE0VDVxJv04YEvIKQKVehVSdEz9KZ33FtvvYVzYfkXBN+Br+CtDH4HvIyUwl8WeyX9yaxk3yjYgk9ds3yFkpyp1h+KozJio3H+/zv/pVe40nVxdysSVX4LoSWtdOd9aXIEM0kuKgMEcKJvJtwK6qlIojtaIyI4yef+CurMWaLhGRVVcu+ZM3mywoobIsFYhNGIbUySoOEbqWTiPPNnHZWsU1PqGmK0HCNGrDExs+InN9bIJDka+KQvv8LVtZUYgmnU5hNkSj0tWxCzh8W+F/O/3H987hjRET4vh6Ml6GW8fD4BGUnQwKroS58RKA7eQX28RnV2rsbTIzEdcClmwkfum38lvjFJigZhji8geUpoqI9TTTx1aKgAF2lBYWB8djGRykiMBsFu8fUwGjN3xp3/MqFa/RHk+MO0AHfcFOG3gzAwkpGRFA0Gx2dOWRkHx49ct0Z9Ik3D/drmApmSFGCkQMPRHK+EqnCcyVMJxuc++3waMFKhwb7o5Vf86v2sG55CLsioJBUYKdEgS5g81fH0evvf5lx8jroYi+n6OCUa55m769HxbWC1P1T+BeUi6ahkNmg4emrx5ddfOdMaTxkWr//Q4vnUlmQGaODv/tnzDI/PZJ5AHPMMhOCgXFW/ybA4/7OL0/XtlGgQU0Yv4fnnn3/59c9+9ptqJhCfOOu1xyLf/OxnX/+hjzz/PO2VLy1+57Q9OzUaDh4uos8/Mfme7+H/FcpHiHh/fu/3oj8+4rzuyfdieZ7+wPKRmcoszhc4BUOCdcZ3zqJXZ4KGx8enf9/i+TN5IrL46U/7HtGnCA0fImfy2GXmHXnu7HE7kzM0zuQMjTM5Q+NMTlH+f7k9fXmKstTMAAAAAElFTkSuQmCC";
    }
    if (_TroysEmblemImage.complete && _TroysEmblemImage.naturalWidth > 0)
    {
        context.drawImage(_TroysEmblemImage, 38, 24, 96, 74);
    }
};

var DrawCurrentConditions = function (WeatherParameters, context)
{
    var Humidity;
    var DewPoint;
    var Temperature;
    var TemperatureUnit;
    var HeatIndex;
    var WindChill;
    var Pressure;
    var PressureUnit;
    var PressureDirection;
    var WindSpeed;
    var WindDirection;
    var WindGust;
    var WindUnit;
    var Visibility;
    var VisibilityUnit;
    var Ceiling;
    var CeilingUnit;
    var PrecipitationTotal;
    var PrecipitationTotalUnit;

    var font, size, color, x, y, shadow;
    var text;

    font = "Star4000";
    size = "24pt";
    color = "#ffffff";
    shadow = 2;
    x = 70;
    y = 452; // TROY-FARM 2026-12-21: ticker text centered in strip (was 430)

    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
    {
        return;
    }

    // Clear the date and time area.
    context.drawImage(canvasBackGroundCurrentConditions[0], 0, 0, 640, 75, 0, 405, 640, 75);

    var WeatherCurrentConditions = WeatherParameters.WeatherCurrentConditions;
    var WeatherMonthlyTotals = WeatherParameters.WeatherMonthlyTotals;

    switch (_Units)
    {
        case Units.English:
            Temperature = WeatherCurrentConditions.Temperature;
            TemperatureUnit = "F";
            HeatIndex = WeatherCurrentConditions.HeatIndex;
            WindChill = WeatherCurrentConditions.WindChill;
            Humidity = WeatherCurrentConditions.Humidity;
            DewPoint = WeatherCurrentConditions.DewPoint;
            Pressure = WeatherCurrentConditions.Pressure;
            PressureDirection = WeatherCurrentConditions.PressureDirection;
            WindSpeed = WeatherCurrentConditions.WindSpeed;
            WindGust = WeatherCurrentConditions.WindGust;
            WindDirection = WeatherCurrentConditions.WindDirection;
            WindUnit = " MPH";
            VisibilityUnit = " mi.";
            Visibility = WeatherCurrentConditions.Visibility;
            Ceiling = WeatherCurrentConditions.Ceiling;
            CeilingUnit = " ft.";
            // TROY-FARM P22 (2026-11-14): WeatherMonthlyTotals is undefined
            // whenever the weather.com monthly chain fails; the unguarded
            // read threw on every draw after total==100 and the CC screen
            // (and the P21 moon repaint downstream of it) never ran.
            PrecipitationTotal = (WeatherMonthlyTotals ? WeatherMonthlyTotals.PrecipitationTotal : "");
            PrecipitationTotalUnit = " in";
            break;

        case Units.Metric:
            Temperature = WeatherCurrentConditions.TemperatureC;
            TemperatureUnit = "C";
            HeatIndex = WeatherCurrentConditions.HeatIndexC;
            WindChill = WeatherCurrentConditions.WindChillC;
            Humidity = WeatherCurrentConditions.Humidity;
            DewPoint = WeatherCurrentConditions.DewPointC;
            Pressure = WeatherCurrentConditions.PressureC;
            PressureDirection = WeatherCurrentConditions.PressureDirection;
            WindSpeed = WeatherCurrentConditions.WindSpeedC;
            WindGust = WeatherCurrentConditions.WindGustC;
            WindDirection = WeatherCurrentConditions.WindDirection;
            WindUnit = " KPH";
            VisibilityUnit = " km.";
            Visibility = WeatherCurrentConditions.VisibilityC;
            Ceiling = WeatherCurrentConditions.CeilingC;
            CeilingUnit = " m.";
            // TROY-FARM P22 (2026-11-14): same guard as the English read above.
            PrecipitationTotal = (WeatherMonthlyTotals ? WeatherMonthlyTotals.PrecipitationTotalC : "");
            PrecipitationTotalUnit = " cm";
            break;
    }

    if (_UpdateWeatherCurrentConditionCounterMs >= 4000) // Troy Dec 26, 2026: ticker frame back to 4s
    {
        _UpdateWeatherCurrentConditionCounterMs = 0;
        _UpdateWeatherCurrentConditionType++;
        if (_UpdateWeatherCurrentConditionType > CurrentConditionTypes.MonthPrecipitation)
        {
            _UpdateWeatherCurrentConditionType = CurrentConditionTypes.Title;
        }
    }

    switch(_UpdateWeatherCurrentConditionType)
    {
        case CurrentConditionTypes.Title:
            // TROY-FARM P23 (item 8): the full label — Troy's exact
            // words are "Conditions at CALABASH-FARM AT BRUNSWICK
            // instead of cutting the last part". The old substr(0, 20)
            // cut it to "CALABASH-FARM AT BRUN". Use the full name,
            // start at x=5, and shrink this frame's font (24pt down to
            // 12pt) until the whole label fits the 640px canvas.
            // (x/size are re-initialised at the top of every
            // DrawCurrentConditions call, so this touches the Title
            // frame only; the other frames keep x=70 / 24pt.)
            text = "Conditions at " + WeatherCurrentConditions.StationName;
            x = 5;
            size = "24pt";
            context.font = size + " '" + font + "'";
            while (context.measureText(text).width > 630 && parseInt(size, 10) > 12)
            {
                size = (parseInt(size, 10) - 2) + "pt";
                context.font = size + " '" + font + "'";
            }
            break;
        case CurrentConditionTypes.Conditions:
            text = WeatherCurrentConditions.Conditions;
            if (text.length > 37)
            {
                text = WeatherCurrentConditions.ShortConditions;
                if (text.length > 37)
                {
                    text = text.substr(0, 37);
                }
            }
            break;
        case CurrentConditionTypes.Temperature:
            text = "Temp: " + Temperature + String.fromCharCode(176) + TemperatureUnit;
            if (HeatIndex != Temperature)
            {
                text += "    ";
                text += "Heat Index: " + HeatIndex + String.fromCharCode(176) + TemperatureUnit;
            }
            else if (WindChill != "" && WindChill < Temperature)
            {
                text += "    ";
                text += "Wind Chill: " + WindChill + String.fromCharCode(176) + TemperatureUnit;
            }
            break;
        case CurrentConditionTypes.HumidityDewpoint:
            text = "Humidity: " + Humidity + "%";
            text += "  ";
            text += "Dewpoint: " + DewPoint + String.fromCharCode(176) + TemperatureUnit;
            break;
        case CurrentConditionTypes.BarometricPressure:
            text = "Barometric Pressure: " + Pressure + " " + PressureDirection;
            break;
        case CurrentConditionTypes.Wind:
            if (WindSpeed > 0)
            {
                text = "Wind: " + WindDirection + " " + WindSpeed + WindUnit;
            }
            else if (WindSpeed == "NA")
            {
                text = "Wind: NA";
            }
            else
            {
                text = "Wind: Calm";
            }
            if (WindGust != "")
            {
                text += "  ";
                text += "Gusts to " + WindGust;
            }
            break;
        case CurrentConditionTypes.VisibilityCeiling:
            text = "Visib: " + parseInt(Visibility).toString() + VisibilityUnit;
            text += "  ";
            text += "Ceiling: " + (Ceiling == "" ? "UNLIMITED" : Ceiling + CeilingUnit.toUpperCase());
            break;
        case CurrentConditionTypes.MonthPrecipitation:
            if (PrecipitationTotal.toString() == "")
            {
                _UpdateWeatherCurrentConditionCounterMs += 4000;
                DrawCurrentConditions(WeatherParameters, context);
                return;
            }

            // mjb 10/02/19 Begin
            //text = WeatherMonthlyTotals.MonthName + " Precipitation: " + PrecipitationTotal.toString() + PrecipitationTotalUnit;

            if (PrecipitationTotal.toString() == "T")
            {
                text = WeatherMonthlyTotals.MonthName + " Precipitation: Trace";
            }
            else
            {
                text = WeatherMonthlyTotals.MonthName + " Precipitation: " + PrecipitationTotal.toString() + PrecipitationTotalUnit;
            }

            // mjb 10/02/19 End
            break;
    }

    // TROY-FARM (2026-12-12, Troy's request): every letter in the
    // bottom ticker is CAPITAL LETTERS. Uppercase here, at the one
    // draw point for all ticker frames, so no farm-data text can
    // leak lower case. The Title frame is re-fitted after the
    // transform because capitals are wider.
    text = String(text).toUpperCase();
    if (_UpdateWeatherCurrentConditionType == CurrentConditionTypes.Title)
    {
        size = "24pt";
        context.font = size + " '" + font + "'";
        while (context.measureText(text).width > 630 && parseInt(size, 10) > 12)
        {
            size = (parseInt(size, 10) - 2) + "pt";
            context.font = size + " '" + font + "'";
        }
    }

    // Draw the current condition.
    DrawText(context, font, size, color, x, y, text, shadow);

    //_UpdateWeatherCurrentConditionCounterMs += _UpdateWeatherUpdateMs;
    //console.log(_UpdateWeatherUpdateMs);
};

var DrawCustomScrollText = function (WeatherParameters, context)
{
    var font, size, color, x, y, shadow;
    var text;

    font = "Star4000";
    size = "24pt";
    color = "#ffffff";
    shadow = 2;
    x = 640;
    y = 452; // TROY-FARM 2026-12-21: ticker text centered in strip (was 430)

    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
    {
        return;
    }

    // Clear the date and time area.
    context.drawImage(canvasBackGroundCurrentConditions[0], 0, 0, 640, 75, 0, 405, 640, 75);

    // TROY-FARM (2026-12-12): bottom ticker ALL CAPS (see
    // DrawCurrentConditions).
    text = String(_ScrollText).toUpperCase();

    x = 640 - ((_UpdateCustomScrollTextMs / _UpdateWeatherUpdateMs) * 16); // 16: tick is 100ms now (2026-12-12 perf), same scroll speed
    if (x < ((text.length + 10) * 15 * -1)) // Wait an extra 5 characters.
    {
        _UpdateCustomScrollTextMs = 0;
        x = 640;
    }

    // Draw the current condition.
    DrawText(context, font, size, color, x, y, text, shadow);

};

var DrawScrollHazardText = function (WeatherParameters, context)
{
    var font, size, color, x, y, shadow;
    var text;

    font = "Star4000";
    size = "24pt";
    color = "#ffffff";
    shadow = 2;
    x = 640;
    y = 452; // TROY-FARM 2026-12-21: ticker text centered in strip (was 430)

    if (WeatherParameters.Progress.GetTotalPercentage() != 100)
    {
        return;
    }

    // Clear the date and time area.
    DrawBox(context, "rgb(112, 35, 35)", 0, 405, 640, 75);

    var WeatherHazardConditions = WeatherParameters.WeatherHazardConditions;

    var text = "";
    if (_Units == Units.Metric)
    {
        text = WeatherHazardConditions.HazardsScrollTextC;
    }
    else
    {
        text = WeatherHazardConditions.HazardsScrollText;
    }

    // TROY-FARM (2026-12-12): bottom ticker ALL CAPS (see
    // DrawCurrentConditions).
    text = String(text).toUpperCase();

    x = 640 - ((_UpdateScrollHazardTextMs / _UpdateWeatherUpdateMs) * 10); // 10: tick is 100ms now (2026-12-12 perf), same scroll speed
    if (x < ((text.length + 10) * 15 * -1)) // Wait an extra 5 characters.
    {
        _UpdateScrollHazardTextMs = 0;
        x = 640;
    }

    if (_UpdateScrollHazardTextMs == 0)
    {
        //console.log("Hazard text reseted");

        if (IsAudioPlaying() == true)
        {
            // Start the beeping sound
            LoadBeep();
        }
    }

    // Draw the text.
    DrawText(context, font, size, color, x, y, text, shadow);
};

$.ajaxCORS = function (e)
{
    // If error 403 is being returned from the server, you may need to update the switch block under HOST CHECK in the CORS codebase.

    var Type = e.type;
    var DataType = e.dataType;
    var CrossDomain = e.crossDomain;
    var Cache = e.cache;
    var Success = e.success;
    var Error = e.error;
    var Url = e.url;

    var Methods = [
        // TROY-FARM: try the URL directly first. The NWS endpoints this
        // app uses (forecast.weather.gov, api.weather.gov,
        // api.tidesandcurrents.noaa.gov, mesonet.agron.iastate.edu) all
        // send Access-Control-Allow-Origin: *, so direct works on static
        // hosting. The stock cors/?u= proxy below only exists on
        // battaglia's own server.
        {
            Url: "",
            EncodeURIComponent: false,
        },
        //{
        //    Url: "https://crossorigin.me/",
        //    EncodeURIComponent: false,
        //},
        //{
        //    Url: "http://anyorigin.com/go?url=",
        //    EncodeURIComponent: false,
        //},
        //{
        //    Url: "http://www.whateverorigin.org/get?url=",
        //    EncodeURIComponent: true,
        //},

        // Make this one last
        {
            Url: "cors/?u=",
            EncodeURIComponent: true,
        },
    ];
    var MethodIndex = 0;

    var DoAjax = function ()
    {
        var Method = Methods[MethodIndex];
        Url = Method.Url;
        
        if (Method.EncodeURIComponent == true)
        {
            Url += encodeURIComponent(e.url);
        }
        else
        {
            Url += e.url;
        }

        //console.log("CORS: " + e.url);

        $.ajax({
            type: Type,
            url: Url,
            dataType: DataType,
            crossDomain: CrossDomain,
            cache: Cache,
            // TROY-FARM P15 (2026-11-12): without a timeout a hung
            // cross-origin request waits forever and the whole boot chain
            // wedges on "Loading" (the weather.com near lookup hangs on
            // static hosting instead of failing). 15s then error out so
            // the method chain / caller error handler gets its chance.
            timeout: 15000,
            success: Success,
            error: function (xhr, error, errorThrown)
            {
                MethodIndex++;

                if (MethodIndex > Methods.length - 1)
                {
                    if (Error) Error(xhr, error, errorThrown);
                    return;
                }

                DoAjax();
            }
        });
    };
    DoAjax();

};

var _CallBack = null;

var SetCallBack = function (e)
{
    _CallBack = e.CallBack;
};

var Units = {
    English: 0,
    Metric: 1,
};
var _Units = Units.English;

var Themes = {
    ThemeA: 1, // Classic
    ThemeB: 2, // Sea Foam
    ThemeC: 3, // Comsic
    ThemeD: 4, // Dark
};
var _Themes = Themes.ThemeA;
var _TopColor1 = "rgb(192, 91, 2)";
var _TopColor2 = "rgb(72, 34, 64)";
var _SideColor1 = "rgb(46, 18, 80)";
var _SideColor2 = "rgb(192, 91, 2)";

var _ScrollText = "";
var _ScrollHazardText = false;

var _DontLoadGifs = false;
var _RefreshGifs = false;

var AssignUnits = function (e)
{
    switch (e.Units)
    {
        case "ENGLISH":
            _Units = Units.English;
            break;
        case "METRIC":
            _Units = Units.Metric;
            break;
    }

    //_DontLoadGifs = true;
    //PopulateCurrentConditions(_WeatherParameters);
    //PopulateRegionalObservations(_WeatherParameters);
    ////PopulateExtendedForecast(_WeatherParameters);
    //PopulateExtendedForecast(_WeatherParameters, 1);
    //PopulateExtendedForecast(_WeatherParameters, 2);
    //PopulateAlmanacInfo(_WeatherParameters);
    //PopulateTideInfo(_WeatherParameters);
    //PopulateTravelCities(_WeatherParameters);
    //ShowRegionalMap(_WeatherParameters, true);
    //ShowRegionalMap(_WeatherParameters);
    //PopulateLocalForecast(_WeatherParameters);
    //PopulateHazardConditions(_WeatherParameters);
    //UpdateWeatherCanvases(_WeatherParameters);
    //_DontLoadGifs = false;

    RefreshSegments();
};

var AssignThemes = function (e)
{
    switch (e.Themes)
    {
        case "THEMEA":
            _Themes = Themes.ThemeA;
            _TopColor1 = "rgb(192, 91, 2)";
            _TopColor2 = "rgb(72, 34, 64)";
            _SideColor1 = "rgb(46, 18, 80)";
            _SideColor2 = "rgb(192, 91, 2)";
            break;
        case "THEMEB":
            _Themes = Themes.ThemeB;
            _TopColor1 = "rgb(0, 253, 127)";
            _TopColor2 = "rgb(46, 21, 82)";
            _SideColor1 = "rgb(46, 19, 81)";
            _SideColor2 = "rgb(0, 254, 128)";
            break;
        case "THEMEC":
            _Themes = Themes.ThemeC;
            _TopColor1 = "rgb(114, 27, 200)";
            _TopColor2 = "rgb(73, 34, 66)";
            _SideColor1 = "rgb(46, 18, 81)";
            _SideColor2 = "rgb(115, 27, 201)";
            break;
        case "THEMED":
            _Themes = Themes.ThemeD;
            _TopColor1 = "rgb(96, 96, 96)";
            _TopColor2 = "rgb(0, 0, 0)";
            _SideColor1 = "rgb(0, 0, 0)";
            _SideColor2 = "rgb(128, 128, 128)";
            break;
    }

    RefreshSegments();
};

var RefreshSegments = function ()
{
    _DontLoadGifs = true;

    if (_WeatherParameters)
    {
        _WeatherParameters.Progress.DrawProgress();
    }

    PopulateCurrentConditions(_WeatherParameters);
    PopulateRegionalObservations(_WeatherParameters);
    //PopulateExtendedForecast(_WeatherParameters);
    PopulateExtendedForecast(_WeatherParameters, 1);
    PopulateExtendedForecast(_WeatherParameters, 2);
    PopulateAlmanacInfo(_WeatherParameters);
    PopulateTideInfo(_WeatherParameters);
    PopulateOutlook(_WeatherParameters);
    PopulateMarineForecast(_WeatherParameters);
    PopulateAirQuality(_WeatherParameters);
    PopulateHourlyForecast(_WeatherParameters);
    PopulateTravelCities(_WeatherParameters);
    ShowRegionalMap(_WeatherParameters, true);
    ShowRegionalMap(_WeatherParameters, false, true);
    ShowRegionalMap(_WeatherParameters);
    PopulateLocalForecast(_WeatherParameters);
    PopulateHazardConditions(_WeatherParameters);
    UpdateWeatherCanvases(_WeatherParameters);

    _DontLoadGifs = false;

    _RefreshGifs = true;
    window.setTimeout(function () { _RefreshGifs = false; }, 200);
};


var _P23AudioUnlockInstalled = false;
var _P23AudioUnlock = function ()
{
    // TROY-FARM P23 (item 6): the first tap INSIDE the emulator gives
    // this frame sticky user activation, which is what an AudioContext
    // needs to run. (A tap on the parent page's volume button cannot
    // activate this frame's context — activation is per-document — and
    // a parent-document pointerdown handler must NOT flip
    // _IsAudioPlaying: it would fight the volume button's own toggle.)
    // If a context exists and is suspended, resume it. If no track has
    // loaded yet this visit, start the next song inside the gesture so
    // the context is born RUNNING — this also repairs a persisted mute
    // left by the pre-fix loop (a suspended context used to report
    // "not playing", and the parent stored TwcAudioPlay=false). Once a
    // track has loaded, display taps only resume — they never flip
    // _IsAudioPlaying, so the Mute button stays the mute control.
    if (_AudioContext)
    {
        if (_AudioContext.state === "suspended")
        {
            _AudioContext.resume();
        }
    }
    else if (_AudioDuration == 0)
    {
        if (!_IsAudioPlaying)
        {
            _IsAudioPlaying = true;
            _CallBack({ Status: "ISAUDIOPLAYING", Value: true });
        }
        LoadAudio(GetNextMusicUrl());
    }
};
var _P23InstallAudioUnlock = function ()
{
    if (_P23AudioUnlockInstalled) return;
    _P23AudioUnlockInstalled = true;
    var _p23doc = (typeof document !== "undefined") ? document : null;
    if (_p23doc)
    {
        _p23doc.addEventListener("pointerdown", _P23AudioUnlock, false);
        _p23doc.addEventListener("touchstart", _P23AudioUnlock, false);
    }
};

var AudioPlayToggle = function ()
{
    //var audio = $("#audMusic")[0];

    _IsAudioPlaying = !(_IsAudioPlaying);

    if (_IsAudioPlaying == true)
    {
        _AudioPlayIntervalId = window.setIntervalWorker(function ()
        {
            if (_WeatherParameters.Progress.GetTotalPercentage() != 100)
            {
                return;
            }

            window.clearIntervalWorker(_AudioPlayIntervalId);
            _AudioPlayIntervalId = null;

            if (_AudioContext == null && audMusic.attr("src") == "")
            {
                ////audio.src = "Audio/Andrew Korus - Hello There.mp3";
                //audio.src = GetNextMusicUrl();
                //audio.load();
                LoadAudio(GetNextMusicUrl());
                return;
            }
            //audio.volume = 1.0;
            //audio.play();
            PlayAudio();
            //RefreshStateOfMusicAudio();

            if (_BeepRefreshIntervalId)
            {
                PlayBeep();
            }

        }, _AudioPlayInterval);
    }
    else
    {
        if (_AudioPlayIntervalId)
        {
            window.clearIntervalWorker(_AudioPlayIntervalId);
            _AudioPlayIntervalId = null;
        }

        //audio.pause();
        PauseAudio();

        if (_BeepRefreshIntervalId)
        {
            PauseBeep();
        }
    }

    if (_CallBack) _CallBack({ Status: "ISAUDIOPLAYING", Value: _IsAudioPlaying });

};

var IsAudioPlaying = function ()
{
    return _IsAudioPlaying;
};

var audMusic_OnError = function ()
{
    //RefreshStateOfMusicAudio();
};

var RefreshStateOfMusicAudio = function ()
{
    var IsAudioPlaying = _IsAudioPlaying;

    // TROY-FARM P23 (item 6): a SUSPENDED context is "not yet started",
    // not "muted" — reporting false here makes the parent persist
    // TwcAudioPlay=false, so every later visit starts muted even after
    // a tap. Return early while suspended; AudioPlayToggle reports an
    // explicit off when the user taps Mute.
    if (window.AudioContext && _AudioContext && _AudioContext.state === "suspended") return;

    if (window.AudioContext)
    {
        _IsAudioPlaying = (_AudioContext.state == "running" && _AudioDuration != 0);
    }
    else
    {
        var audio = audMusic[0];
        _IsAudioPlaying = (audio.paused == false && _AudioDuration != 0);
    }

    if (IsAudioPlaying != _IsAudioPlaying)
    {
        if (_CallBack) _CallBack({ Status: "ISAUDIOPLAYING", Value: _IsAudioPlaying });
    }
};

var AudioOnTimeUpdate = function ()
{
    if (window.AudioContext)
    {
        // TROY-FARM ?v=120: track position = context clock minus the
        // clock reading at start (the context runs during download).
        _AudioCurrentTime = _AudioContext.currentTime - _AudioStartTime;
    }
    else
    {
        //audio.currentTime
        var audio = audMusic[0];

        //console.log(audio.currentTime.toString() + " " + audio.duration.toString());
        _AudioCurrentTime = audio.currentTime;
    }
    //console.log(_AudioCurrentTime.toString() + " " + _AudioDuration.toString());

    if (_IsAudioPlaying == true)
    {
        var EndingOffsetInSeconds = 3;
        var VolumeDecrementBy = 0.0;
        var IntervalMs = 50;

        VolumeDecrementBy = 1 / ((EndingOffsetInSeconds * 1000) / IntervalMs);

        //if (_AudioCurrentTime >= (_AudioDuration - 2))
        //if (_AudioCurrentTime >= 10)
        if (_AudioCurrentTime >= (_AudioDuration - EndingOffsetInSeconds))
        {
            if (!_AudioFadeOutIntervalId)
            {
                //var AudioFadeOutInterval = new Worker("Scripts/Interval.js");
                //AudioFadeOutInterval.onmessage = function (e)
                //{
                //    switch (e.data.Action)
                //    {
                //        case "SET":
                //            _AudioFadeOutIntervalId = e.data.Id;
                //            break;
                //        case "ELASPED":
                //            if (e.data.Id == _AudioFadeOutIntervalId)
                //            {
                //                var volume = VolumeAudio();
                //                volume -= VolumeDecrementBy;
                //                VolumeAudio(volume);

                //                if (volume <= 0)
                //                {
                //                    AudioFadeOutInterval.postMessage({ Action: "CLEAR", Id: _AudioFadeOutIntervalId });
                //                    _AudioFadeOutIntervalId = null;

                //                    if (_IsAudioPlaying == true)
                //                    {
                //                        LoadAudio(GetNextMusicUrl());
                //                    }
                //                }
                //            }
                //            break;
                //    }
                //};
                //AudioFadeOutInterval.postMessage({ Action: "SET", Ms: IntervalMs });

                _AudioFadeOutIntervalId = window.setIntervalWorker(function ()
                {
                    var volume = VolumeAudio();
                    volume -= VolumeDecrementBy;
                    VolumeAudio(volume);

                    if (volume <= 0)
                    {
                        window.clearIntervalWorker(_AudioFadeOutIntervalId);
                        _AudioFadeOutIntervalId = null;

                        if (_IsAudioPlaying == true)
                        {
                            // TROY-FARM ?v=120: start the pre-decoded next
                            // track at once (no download gap); falls back
                            // to a fresh download if nothing preloaded.
                            PlayNextAudio();
                        }
                    }
                }, IntervalMs);

                //_AudioFadeOutIntervalId = window.setInterval(function ()
                //{
                //    //var volume = Math.round2(audio.volume, 2);
                //    //volume -= 0.05;
                //    //audio.volume = volume;
                //    var volume = VolumeAudio();
                //    volume -= VolumeDecrementBy;
                //    VolumeAudio(volume);

                //    //if (volume == 0)
                //    if (volume <= 0)
                //    {
                //        window.clearInterval(_AudioFadeOutIntervalId);
                //        _AudioFadeOutIntervalId = null;

                //        //audio.pause();
                //        //audio.volume = 1.0;
                //        //audio.src = GetNextMusicUrl();
                //        //audio.load();
                //        //audio.play();

                //        //PauseAudio();
                //        LoadAudio(GetNextMusicUrl());
                //        //PlayAudio();

                //        //RefreshStateOfMusicAudio();
                //    }
                //}, IntervalMs);
            }
        }
    }

};

var PopulateMusicUrls = function ()
{
    _MusicUrls = [];
    // v=104 CHRISTMAS MUSIC (Troy 2026-11-15: Charlie Brown Christmas music on
    // ALL pages during December. The Vince Guaraldi recording is copyrighted,
    // so these are royalty-free instrumental Christmas jazz tracks in the same
    // bouncy piano style — CC BY-NC-ND 3.0 via Jamendo/Archive.org, played
    // unchanged. In December the playlist is the Christmas tracks only; in
    // January the regular playlist returns automatically — no manual revert.)
    if (new Date().getMonth() === 11)
    {
        _MusicUrls.push("https://archive.org/download/jamendo-384111/01-1708547-Nargo-Christmas%20Jazz.mp3");
        _MusicUrls.push("https://archive.org/download/jamendo-589723/01-2223130-Bulbasound-Christmas%20Jazz%20Holiday.mp3");
        _MusicUrls.push("https://archive.org/download/jamendo-616462/01-2281670-Bulbasound-Jazz%20Christmas%20Eve.mp3");
        _MusicUrls.push("https://archive.org/download/jamendo-501749/01-1984171-ArtareaStudio-Jingle%20Bells%20_Instrumental%20Jazz_.mp3");
        return;
    }
    // JANUARY MUSIC (Troy approved 2026-12-14): the old 70-track regular
    // playlist lived only on battaglia.ddns.net, which went down Dec 14 and
    // blanked this page. Regular playlist is now the same 26-track
    // archive.org Weatherscan collection playing on Channel/International
    // (Fair Weather self-hosted at repo root). December Christmas above
    // unchanged; regular returns automatically Jan 1.
    _MusicUrls.push("../fair-weather.mp3"); // Trammell Starks - Fair Weather
    _MusicUrls.push("https://ia802804.us.archive.org/26/items/weatherscancompletecollection/01%20Lazy%20Days.mp3"); // Trammell Starks - Lazy Days
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/02%20Beach%20Frolic.mp3"); // Trammell Starks - Beach Frolic
    _MusicUrls.push("https://ia802804.us.archive.org/26/items/weatherscancompletecollection/02%20Good%20Ole%20Days.mp3"); // Trammell Starks - Good Ole Days
    _MusicUrls.push("https://ia802804.us.archive.org/26/items/weatherscancompletecollection/03%20Jumpin_.mp3"); // Trammell Starks - Jumpin'
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/03%20Winter%20Tundra.mp3"); // Trammell Starks - Winter Tundra
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/04%20Life.mp3"); // Trammell Starks - Life
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/04%20Rainy%20Days.mp3"); // Trammell Starks - Rainy Days
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/05%20Easy%20Times.mp3"); // Trammell Starks - Easy Times
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/05%20Midnight%20Cruise.mp3"); // Trammell Starks - Midnight Cruise
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/06%20Evening.mp3"); // Trammell Starks - Evening
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/06%20Tropical%20Breeze.mp3"); // Trammell Starks - Tropical Breeze
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/07%20Going%20Home.mp3"); // Trammell Starks - Going Home
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/07%20Smooth%20Sailing.mp3"); // Trammell Starks - Smooth Sailing
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/08%20A%20New%20Day.mp3"); // Trammell Starks - A New Day
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/08%20Brighter%20Days.mp3"); // Trammell Starks - Brighter Days
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/09%20Reflections%20In%20Time.mp3"); // Trammell Starks - Reflections In Time
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/09%20The%20Setting%20Sun.mp3"); // Trammell Starks - The Setting Sun
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/10%20Do%20You%20Believe.mp3"); // Trammell Starks - Do You Believe?
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/10%20Memories%20Of%20The%20Past.mp3"); // Trammell Starks - Memories Of The Past
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/11%20Jamaican%20Jam.mp3"); // Trammell Starks - Jamaican Jam
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/11%20Late%20Nite%20Cafe.mp3"); // Trammell Starks - Late Nite Cafe
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/12%20Good%20Times.mp3"); // Trammell Starks - Good Times
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/12%20The%20End%20Of%20The%20Journey.mp3"); // Trammell Starks - The End Of The Journey
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/13%20A%20Little%20Jazz.mp3"); // Trammell Starks - A Little Jazz
    _MusicUrls.push("https://archive.org/download/weatherscancompletecollection/13%20Care%20Free.mp3"); // Trammell Starks - Care Free

    _MusicUrlsTemp = _MusicUrls.slice(0);
};

var GetNextMusicUrl = function ()
{
    if (_MusicUrlsTemp.length < 1) { _MusicUrlsTemp = _MusicUrls.slice(0); }
    var index = Math.floor(Math.random() * _MusicUrlsTemp.length);
    var item = _MusicUrlsTemp[index];
    _MusicUrlsTemp.splice(index, 1);
    return item;
};

var LoadAudio = function(Url)
{
    if (_AudioRefreshIntervalId)
    {
        window.clearIntervalWorker(_AudioRefreshIntervalId);
        _AudioRefreshIntervalId = null;
    }

    if (window.AudioContext)
    {
        if (_AudioContext)
        {
            _AudioContext.close();
            _AudioContext = null;
            //_AudioContext = new AudioContext();
            //_AudioContext.ontimeupdate = AudioOnTimeUpdate;
            //_AudioContext.onplay = RefreshStateOfMusicAudio;
            //_AudioContext.onpause = RefreshStateOfMusicAudio;
            //_AudioContext.onplaying = RefreshStateOfMusicAudio;
            //_AudioContext.onstatechange = RefreshStateOfMusicAudio;
        }
        if (_AudioBufferSource)
        {
            _AudioBufferSource.stop();
            _AudioBufferSource = null;
        }
        _AudioContext = new AudioContext();
        _AudioDuration = 0;
        _AudioCurrentTime = 0;
        _AudioStartTime = 0;

        var req = new XMLHttpRequest();
        //req.open("GET", "Audio/Trammell Starks - The Blizzard Song.mp3", true);
        //req.open("GET", "Audio/Brian Hughes - Here We Go.mp3", true);
        req.open("GET", Url, true);
        req.responseType = "arraybuffer";
        req.onload = function ()
        {
            //decode the loaded data 
            _AudioContext.decodeAudioData(req.response, function (buffer)
            {
                //create a source node from the buffer 
                _AudioBufferSource = _AudioContext.createBufferSource();
                _AudioBufferSource.buffer = buffer;
                ////connect to the final output node (the speakers) 
                //_AudioBufferSource.connect(_AudioContext.destination);

                _AudioDuration = buffer.duration;
                _AudioCurrentTime = 0;

                //create a gain node
                _AudioGain = _AudioContext.createGain();
                _AudioBufferSource.connect(_AudioGain);
                _AudioGain.connect(_AudioContext.destination);
                _AudioGain.gain.value = 1.00;
                //_AudioGain.gain.value = 0.1;

                //PlayAudio();
                // TROY-FARM ?v=120: stamp the context clock at start so
                // AudioOnTimeUpdate measures the track position, not the
                // context age (download+decode time no longer cuts the
                // song off early).
                _AudioStartTime = _AudioContext.currentTime;
                _AudioBufferSource.start();
                _AudioContext.resume();

                _AudioRefreshIntervalId = window.setIntervalWorker(function ()
                {
                    AudioOnTimeUpdate();
                    RefreshStateOfMusicAudio();
                }, 500);

                // TROY-FARM ?v=120 (gapless music): fetch + decode the
                // next track now, while this one plays, so it starts the
                // instant this one ends instead of going silent for a
                // download.
                PreloadNextAudio();

            });
        };
        req.send();
    }
    else
    {
        var audio = audMusic[0];

        PauseAudio();

        _AudioDuration = 0;
        _AudioCurrentTime = 0;

        audio.volume = 1.00;
        audio.oncanplaythrough = function ()
        {
            _AudioDuration = audio.duration;
            _AudioCurrentTime = 0;

            PlayAudio();

            _AudioRefreshIntervalId = window.setIntervalWorker(function ()
            {
                AudioOnTimeUpdate();
                RefreshStateOfMusicAudio();
            }, 500);

        };
        audio.src = Url;
        audio.load();
    }
};
// TROY-FARM ?v=120 (gapless music): pre-fetch + pre-decode the next track
// while the current track plays, so the end-of-track handoff starts the
// next song at once instead of going silent while its MP3 downloads and
// decodes. The playlist is a random shuffle without repeats
// (GetNextMusicUrl consumes one entry); preloading consumes the next
// entry one step ahead, so the order stays shuffle-correct and no track
// repeats until the shuffle refills.
var PreloadNextAudio = function ()
{
    if (!window.AudioContext) return;
    if (_NextAudioBuffer || _NextAudioLoading) return;
    if (!_IsAudioPlaying) return;
    if (!_AudioContext) return;
    var url = GetNextMusicUrl();
    if (!url) return;
    _NextAudioUrl = url;
    _NextAudioLoading = true;
    // Decode on the current context; the decoded AudioBuffer is
    // context-independent, so it stays usable even after LoadAudio /
    // PlayAudioBuffer closes this context for the next track.
    var ctx = _AudioContext;
    var req = new XMLHttpRequest();
    req.open("GET", url, true);
    req.responseType = "arraybuffer";
    req.onload = function ()
    {
        ctx.decodeAudioData(req.response, function (buffer)
        {
            _NextAudioBuffer = buffer;
            _NextAudioLoading = false;
        }, function ()
        {
            _NextAudioLoading = false;
            _NextAudioUrl = null;
        });
    };
    req.onerror = function ()
    {
        _NextAudioLoading = false;
        _NextAudioUrl = null;
    };
    req.send();
};
// Start a pre-decoded buffer at once — the same play setup LoadAudio
// does after its download+decode, minus the download+decode wait.
var PlayAudioBuffer = function (buffer)
{
    if (!window.AudioContext || !buffer)
    {
        LoadAudio(GetNextMusicUrl());
        return;
    }
    if (_AudioRefreshIntervalId)
    {
        window.clearIntervalWorker(_AudioRefreshIntervalId);
        _AudioRefreshIntervalId = null;
    }
    if (_AudioBufferSource)
    {
        try { _AudioBufferSource.stop(); } catch (ex) { }
        _AudioBufferSource = null;
    }
    if (_AudioContext)
    {
        _AudioContext.close();
        _AudioContext = null;
    }
    _AudioContext = new AudioContext();
    _AudioDuration = buffer.duration;
    _AudioCurrentTime = 0;
    _AudioStartTime = 0;
    _AudioBufferSource = _AudioContext.createBufferSource();
    _AudioBufferSource.buffer = buffer;
    _AudioGain = _AudioContext.createGain();
    _AudioBufferSource.connect(_AudioGain);
    _AudioGain.connect(_AudioContext.destination);
    _AudioGain.gain.value = 1.00;
    _AudioStartTime = _AudioContext.currentTime;
    _AudioBufferSource.start();
    _AudioContext.resume();
    _AudioRefreshIntervalId = window.setIntervalWorker(function ()
    {
        AudioOnTimeUpdate();
        RefreshStateOfMusicAudio();
    }, 500);
    // Queue the following track while this one plays.
    PreloadNextAudio();
};
var PlayNextAudio = function ()
{
    if (_NextAudioBuffer)
    {
        var buffer = _NextAudioBuffer;
        _NextAudioBuffer = null;
        _NextAudioUrl = null;
        PlayAudioBuffer(buffer);
    }
    else
    {
        LoadAudio(GetNextMusicUrl());
    }
};
var PlayAudio = function()
{
    if (window.AudioContext)
    {
        if (_AudioDuration != 0)
        {
            //_AudioBufferSource.start(0, _AudioCurrentTime, _AudioDuration);
            _AudioContext.resume();
        }
    }
    else
    {
        var audio = audMusic[0];
        audio.play();
    }
};
var PauseAudio = function()
{
    if (window.AudioContext)
    {
        if (_AudioDuration != 0)
        {
            //_AudioBufferSource.stop();
            _AudioContext.suspend();
        }
    }
    else
    {
        var audio = audMusic[0];
        audio.pause();
    }
};
var VolumeAudio = function(vol)
{
    var volume = -1;

    if (window.AudioContext)
    {
        if (_AudioGain)
        {
            if (vol != undefined)
            {
                _AudioGain.gain.value = vol;
            }
            //volume = Math.round2(_AudioGain.gain.value, 2);
            volume =_AudioGain.gain.value;
        }
    }
    else
    {
        var audio = audMusic[0];
        if (vol != undefined)
        {
            audio.volume = vol;
        }
        //volume = Math.round2(audio.volume, 2);
        volume = audio.volume;
    }

    return volume;
}

var GetVerboseText = function (Text)
{
    Text = " " + Text;
    Text = Text.replaceAll("\n", " ");
    Text = Text.replaceAll("*", " ");
    
    Text = Text.replaceAll(" MPH", " MILES PER HOUR");
    Text = Text.replaceAll(" KPH", " KILOMETERS PER HOUR");
    Text = Text.replaceAll(" IN.", " INCHES ");
    Text = Text.replaceAll(" CM.", " CENTIMETERS ");

    Text = Text.replaceAll(" EST", " EASTERN STANDARD TIME");
    Text = Text.replaceAll(" CST", " CENTRAL STANDARD TIME");
    Text = Text.replaceAll(" MST", " MOUNTAIN STANDARD TIME");
    Text = Text.replaceAll(" PST", " PACIFIC STANDARD TIME");
    Text = Text.replaceAll(" AST", " ALASKA STANDARD TIME");
    Text = Text.replaceAll(" AKST", " ALASKA STANDARD TIME");
    Text = Text.replaceAll(" HST", " HAWAII STANDARD TIME");

    //'twenty','thirty','forty','fifty', 'sixty','seventy','eighty','ninety
    Text = Text.replaceAll(" -0S", " MINUS SINGLE DIGITS ");
    Text = Text.replaceAll(" -10S", " MINUS TEENS ");
    Text = Text.replaceAll(" -20S", " MINUS TWENTIES ");
    Text = Text.replaceAll(" -30S", " MINUS THIRTIES ");
    Text = Text.replaceAll(" -40S", " MINUS FORTIES ");
    Text = Text.replaceAll(" -50S", " MINUS FIFTIES ");
    Text = Text.replaceAll(" -60S", " MINUS SIXTIES ");
    Text = Text.replaceAll(" -70S", " MINUS SEVENTIES ");
    Text = Text.replaceAll(" -80S", " MINUS EIGHTIES ");
    Text = Text.replaceAll(" -90S", " MINUS NINETIES ");
    Text = Text.replaceAll(" 0S", " SINGLE DIGITS ");
    Text = Text.replaceAll(" 10S", " TEENS ");
    Text = Text.replaceAll(" 20S", " TWENTIES ");
    Text = Text.replaceAll(" 30S", " THIRTIES ");
    Text = Text.replaceAll(" 40S", " FORTIES ");
    Text = Text.replaceAll(" 50S", " FIFTIES ");
    Text = Text.replaceAll(" 60S", " SIXTIES ");
    Text = Text.replaceAll(" 70S", " SEVENTIES ");
    Text = Text.replaceAll(" 80S", " EIGHTIES ");
    Text = Text.replaceAll(" 90S", " NINETIES ");
    Text = Text.replaceAll(" 100S", " HUNDREDS ");
    Text = Text.replaceAll(" 110S", " HUNDRED TEENS ");
    Text = Text.replaceAll(" 120S", " HUNDRED TWENTIES ");
    Text = Text.replaceAll(" 130S", " HUNDRED THIRTIES ");
    Text = Text.replaceAll(" 140S", " HUNDRED FORTIES ");
    Text = Text.replaceAll(" 150S", " HUNDRED FIFTIES ");
    Text = Text.replaceAll(" 160S", " HUNDRED SIXTIES ");
    Text = Text.replaceAll(" 170S", " HUNDRED SEVENTIES ");
    Text = Text.replaceAll(" 180S", " HUNDRED EIGHTIES ");
    Text = Text.replaceAll(" 190S", " HUNDRED NINETIES ");

    //Text = Text.toLowerCase();

    return Text;
};

var GetWindDirectionWords = function (WindDirection)
{
    var Words = WindDirection;

    Words = Words.replaceAll("N", "North ");
    Words = Words.replaceAll("S", "South ");
    Words = Words.replaceAll("E", "East ");
    Words = Words.replaceAll("W", "West ");

    return Words;
};

var AssignScrollText = function (e)
{
    if (e && e.ScrollText)
    {
        _ScrollText = e.ScrollText;
    }
    else if (e && e.ScrollRss)
    {
        _ScrollText = "Loading RSS Feed '" + e.ScrollRss + "'...";
        GetRssFeed(e.ScrollRss);
    }
    else
    {
        _ScrollText = "";
    }

    _UpdateCustomScrollTextMs = 0;
    _UpdateWeatherCurrentConditionType = CurrentConditionTypes.Title;
    _UpdateWeatherCurrentConditionCounterMs = 0;
};

var GetRssFeed = function (RssUrl)
{
    $.ajaxCORS({
        type: "GET",
        url: RssUrl + "?rss=1",
        dataType: "xml",
        crossDomain: true,
        cache: false,
        success: function (data)
        {
            var ScrollText = "";

            var $xml = $(data);
            $xml.find("item").each(function ()
            {
                var $this = $(this),
                    item = {
                        title: $this.find("title").text().trim(),
                        link: $this.find("link").text(),
                        description: $this.find("description").text(),
                        pubDate: $this.find("pubDate").text(),
                        author: $this.find("author").text()
                    };

                ScrollText += item.title + "... ";
            });

            AssignScrollText({ ScrollText: ScrollText });
        },
        error: function (xhr, error, errorThrown)
        {
            console.error("GetRssFeed failed: " + errorThrown);
            AssignScrollText(null);
        }
    });
};

var GetTravelCitiesDayName = function (TravelCities)
{
    var DayName = "";

    $(TravelCities).each(function ()
    {
        var TravelCity = this;

        if (TravelCity.WeatherTravelForecast)
        {
            DayName = TravelCity.WeatherTravelForecast.DayName;
            return false;
        }
    });

    return DayName;
};

var ScrollHazardText = function (enable)
{
    _ScrollHazardText = enable;

    if (_ScrollHazardText == true)
    {
        _UpdateScrollHazardTextMs = 0;
    }
    else
    {
        PauseBeep();

        if (_WeatherParameters.WeatherHazardConditions.HazardsScrollText != "")
        {
            AssignScrollText({ ScrollText: _ScrollText });
        }
    }
};

var LoadBeep = function ()
{
    var Url = "Audio/beep.mp3";

    if (_BeepRefreshIntervalId)
    {
        window.clearIntervalWorker(_BeepRefreshIntervalId);
        _BeepRefreshIntervalId = null;
    }

    if (window.AudioContext)
    {
        if (_BeepContext)
        {
            _BeepContext.close();
            _BeepContext = null;
        }
        if (_BeepBufferSource)
        {
            _BeepBufferSource.stop();
            _BeepBufferSource = null;
        }
        _BeepContext = new AudioContext();
        _BeepDuration = 0;
        _BeepCurrentTime = 0;

        var req = new XMLHttpRequest();
        req.open("GET", Url, true);
        req.responseType = "arraybuffer";
        req.onload = function ()
        {
            //decode the loaded data 
            _BeepContext.decodeAudioData(req.response, function (buffer)
            {
                if (_IsBeepPlaying == true)
                {
                    return;
                }

                //create a source node from the buffer 
                _BeepBufferSource = _BeepContext.createBufferSource();
                _BeepBufferSource.buffer = buffer;

                _BeepDuration = buffer.duration;
                _BeepCurrentTime = 0;

                //create a gain node
                _BeepGain = _BeepContext.createGain();
                _BeepBufferSource.connect(_BeepGain);
                _BeepGain.connect(_BeepContext.destination);
                _BeepGain.gain.value = 1.00;

                _BeepBufferSource.start();
                _BeepContext.resume();

                _BeepRefreshIntervalId = window.setIntervalWorker(function ()
                {
                    BeepOnTimeUpdate();
                }, 100);

                RefreshStateOfBeepAudio();
            });
        };
        req.send();
    }
    else
    {
        var beep = audMusic[0];

        PauseBeep();

        _BeepDuration = 0;
        _BeepCurrentTime = 0;

        beep.volume = 1.00;
        beep.oncanplaythrough = function ()
        {
            if (_IsBeepPlaying == true)
            {
                return;
            }

            _BeepDuration = beep.duration;
            _BeepCurrentTime = 0;

            PlayBeep();

            _BeepRefreshIntervalId = window.setIntervalWorker(function ()
            {
                BeepOnTimeUpdate();
            }, 100);

            RefreshStateOfBeepAudio();
        };
        beep.src = Url;
        beep.load();
    }
};
var PlayBeep = function ()
{
    if (window.AudioContext)
    {
        if (_BeepDuration != 0)
        {
            _BeepContext.resume();
        }
    }
    else
    {
        var beep = audBeep[0];
        beep.play();
    }
    RefreshStateOfBeepAudio();
};
var PauseBeep = function ()
{
    if (window.AudioContext)
    {
        if (_BeepDuration != 0)
        {
            _BeepContext.suspend();
        }
    }
    else
    {
        var beep = audBeep[0];
        beep.pause();
    }
    RefreshStateOfBeepAudio();
};

var RefreshStateOfBeepAudio = function ()
{
    var IsBeepPlaying = _IsBeepPlaying;
    var MaxDuration = 5.0;

    if (window.AudioContext)
    {
        _IsBeepPlaying = (_BeepContext.state == "running" && _BeepDuration != 0 && _BeepCurrentTime < MaxDuration);
    }
    else
    {
        var beep = audBeep[0];
        _IsBeepPlaying = (beep.paused == false && _BeepDuration != 0 && _BeepCurrentTime < MaxDuration);
    }

    //if (IsBeepPlaying != _IsBeepPlaying)
    //{
    //    if (_CallBack) _CallBack({ Status: "ISBEEPPLAYING", Value: _IsBeepPlaying });
    //}
};

var BeepOnTimeUpdate = function ()
{
    if (window.AudioContext)
    {
        _BeepCurrentTime = _BeepContext.currentTime;
    }
    else
    {
        var beep = audBeep[0];

        _BeepCurrentTime = beep.currentTime;
    }
    //console.log(_BeepCurrentTime.toString() + " " + _BeepDuration.toString());

    var vol = VolumeAudio();

    if (_IsBeepPlaying == true && vol == 1)
    {
        VolumeAudio(0.25);
    }
    else if (_IsBeepPlaying == false && vol == 0.25)
    {
        VolumeAudio(1);
    }

    RefreshStateOfBeepAudio();
};

// Calculate distance (in miles) between two lat/lon points using the Haversine formula
function getDistanceFromLatLonInMiles(lat1, lon1, lat2, lon2)
{
    var R = 3958.8; // Radius of the earth in miles
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLon = (lon2 - lon1) * Math.PI / 180;
    var a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    var d = R * c; // Distance in miles
    return d;
}

// Insert an item into a sorted array by a specific property (e.g., distance)
function insertSortedByDistance(array, item)
{
    let i = 0;
    while (i < array.length
        && parseFloat(array[i].data("distance")) < parseFloat(item.data("distance")))
    {
        i++;
    }
    array.splice(i, 0, item);
}
