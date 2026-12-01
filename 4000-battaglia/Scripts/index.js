/*
 * Load the complete WeatherStar emulator from its pinned, known-good source.
 * jsDelivr serves JavaScript with a browser-compatible JavaScript MIME type;
 * raw.githubusercontent.com may serve this file as text/plain and be rejected
 * by browsers enforcing strict MIME checking for scripts.
 * The in-page refresh defaults to enabled; override its interval here so the
 * data refreshes every 15 minutes without reloading the iframe or interrupting
 * playback.
 */
(function () {
    "use strict";

    var script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/gh/troywilliamsmyrtlebeach-max/Troy-farm-WeatherStar-@df59528be73d2ad2ba62c2cef6e96ea673c4e0a7/4000-battaglia/Scripts/index.js";
    script.async = false;
    script.onload = function () {
        // The upstream script declares this as a global var. Its refresh timer
        // reads this value when it runs, and starts on DOM ready with auto-refresh
        // enabled by default unless the user has explicitly turned it off.
        window._AutoRefreshTotalIntervalMs = 15 * 60 * 1000;
    };
    script.onerror = function () {
        console.error("WeatherStar failed to load its recovered emulator script.");
    };
    document.head.appendChild(script);
}());
