/*
 * Manual sky override bridge for the Battaglia iframe emulator.
 * The parent page owns the controls; this file applies the selected sky to
 * the farm's current-conditions canvas while leaving all other readings live.
 */
(function (window, document) {
    "use strict";

    var storageKey = "farm-sky-condition-override";
    var options = [
        "Sunny", "Fair", "Partly Cloudy", "Cloudy", "Fog", "Light Rain", "Rain",
        "Heavy Rain", "Light Snow", "Snow", "Heavy Snow", "Thunderstorm"
    ];

    function readOverride() {
        try {
            var value = window.localStorage.getItem(storageKey);
            return options.indexOf(value) !== -1 ? value : "";
        } catch (e) { return ""; }
    }

    function applyOverride(parameters, value) {
        if (!parameters || !parameters.WeatherCurrentConditions) return false;
        var selected = value || readOverride();
        if (!selected) return false;

        var conditions = parameters.WeatherCurrentConditions;
        var isDay = true;
        try {
            var hour = parseInt(new Intl.DateTimeFormat("en-US", {
                hour: "numeric", hour12: false, timeZone: "America/New_York"
            }).format(new Date()), 10);
            isDay = hour >= 6 && hour < 18;
        } catch (e) { /* keep daytime icon fallback */ }

        conditions.Conditions = selected;
        conditions.ShortConditions = selected
            .replace("Partly Cloudy", "P Cloudy")
            .replace("Thunderstorm", "T'storm");
        if (typeof window.GetWeatherIcon2FromIconLink === "function") {
            conditions.Icon = window.GetWeatherIcon2FromIconLink("", selected, parameters, isDay);
        }
        return true;
    }

    function install() {
        if (typeof window.ApplyFarmConditions !== "function" || window.ApplyFarmConditions.__farmSkyOverrideWrapped) return false;

        var originalApply = window.ApplyFarmConditions;
        var wrappedApply = function (parameters) {
            var result = originalApply.apply(this, arguments);
            applyOverride(parameters);
            return result;
        };
        wrappedApply.__farmSkyOverrideWrapped = true;
        window.ApplyFarmConditions = wrappedApply;

        var originalSkyWord = window._P23FarmSkyWord;
        if (typeof originalSkyWord === "function") {
            window._P23FarmSkyWord = function (farmData) {
                return readOverride() || originalSkyWord.apply(this, arguments);
            };
        }

        window.TwcSetSkyOverride = function (value) {
            var selected = options.indexOf(value) !== -1 ? value : "";
            try {
                if (selected) window.localStorage.setItem(storageKey, selected);
                else window.localStorage.removeItem(storageKey);
            } catch (e) { /* apply for current page even if storage is unavailable */ }

            if (!window._WeatherParameters) return;
            if (selected) {
                applyOverride(window._WeatherParameters, selected);
            } else if (window._FarmData && typeof window.ApplyFarmConditions === "function") {
                // Rebuild automatic conditions from the latest farm payload.
                var cc = window._WeatherParameters.WeatherCurrentConditions;
                var code = parseInt(window._FarmData.conditionText, 10);
                var hour = 12;
                try { hour = parseInt(new Intl.DateTimeFormat("en-US", { hour: "numeric", hour12: false, timeZone: "America/New_York" }).format(new Date()), 10); } catch (e) { }
                var automaticSky = code === 1 ? "Fair" : code === 2 ? "Partly Cloudy" : code === 3 ? "Cloudy" : code === 4 ? "Variably Cloudy" : code === 45 || code === 48 ? "Fog" : code === 61 ? "Light Rain" : code === 63 ? "Rain" : code === 65 ? "Heavy Rain" : code === 71 ? "Light Snow" : code === 73 ? "Snow" : code === 75 ? "Heavy Snow" : code === 95 || code === 99 ? "Thunderstorm" : (hour >= 6 && hour < 18 ? "Sunny" : "Clear");
                cc.Conditions = automaticSky;
                cc.ShortConditions = automaticSky.replace("Partly Cloudy", "P Cloudy").replace("Thunderstorm", "T'storm");
                if (typeof window.GetWeatherIcon2FromIconLink === "function") {
                    cc.Icon = window.GetWeatherIcon2FromIconLink("", automaticSky, window._WeatherParameters, hour >= 6 && hour < 18);
                }
            }
            if (typeof window.PopulateCurrentConditions === "function") {
                window.PopulateCurrentConditions(window._WeatherParameters);
            }
            if (typeof window.PopulateRegionalObservations === "function" && window._WeatherParameters.WeatherCurrentRegionalConditions) {
                window.PopulateRegionalObservations(window._WeatherParameters);
            }
        };

        // Ensure a stored selection is applied if the farm data already arrived.
        if (readOverride() && window._WeatherParameters) {
            applyOverride(window._WeatherParameters);
        }
        return true;
    }

    if (!install()) {
        var attempts = 0;
        var retry = window.setInterval(function () {
            attempts++;
            if (install() || attempts >= 100) window.clearInterval(retry);
        }, 100);
    }
}(window, document));
