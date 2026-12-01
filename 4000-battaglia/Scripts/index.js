/*
 * Recovery loader for the WeatherStar emulator.
 * The app was accidentally replaced with a placeholder. Load the last known
 * working implementation from the repository history at an immutable commit.
 * The pinned revision keeps the emulator reproducible while the full source
 * can be restored in a later cleanup.
 */
(function () {
    "use strict";

    var script = document.createElement("script");
    script.src = "https://raw.githubusercontent.com/troywilliamsmyrtlebeach-max/Troy-farm-WeatherStar-/df59528be73d2ad2ba62c2cef6e96ea673c4e0a7/4000-battaglia/Scripts/index.js";
    script.async = false;
    script.onerror = function () {
        console.error("WeatherStar failed to load its recovered emulator script.");
    };
    document.head.appendChild(script);
}());
