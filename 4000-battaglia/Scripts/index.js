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

    var overrideKey = "farm-sky-condition-override";
    var skyOptions = [
        "Sunny", "Fair", "Partly Cloudy", "Cloudy", "Fog", "Light Rain", "Rain",
        "Heavy Rain", "Light Snow", "Snow", "Heavy Snow", "Thunderstorm"
    ];

    function installSkyControls() {
        if (document.getElementById("farm-sky-override-controls")) return;
        var emulator = document.getElementById("divTwc");
        if (!emulator || !emulator.parentNode) return;

        var panel = document.createElement("section");
        panel.id = "farm-sky-override-controls";
        panel.setAttribute("aria-label", "Manual sky condition override");
        panel.style.cssText = "box-sizing:border-box;width:640px;max-width:100%;margin:10px 0;padding:12px;background:#0B1861;color:#fff;border:2px solid #294EA9;font:14px Arial,sans-serif;";

        var label = document.createElement("label");
        label.htmlFor = "farm-sky-override-select";
        label.textContent = "Current sky condition: ";
        label.style.cssText = "font-weight:bold;margin-right:8px;";

        var select = document.createElement("select");
        select.id = "farm-sky-override-select";
        select.style.cssText = "max-width:100%;padding:7px;margin:4px 8px 4px 0;font:14px Arial,sans-serif;";
        skyOptions.forEach(function (sky) {
            var option = document.createElement("option");
            option.value = sky;
            option.textContent = sky;
            select.appendChild(option);
        });

        var apply = document.createElement("button");
        apply.type = "button";
        apply.textContent = "Set Sky Override";
        apply.style.cssText = "padding:8px 12px;margin:4px 6px 4px 0;background:#0d47c2;color:#fff;border:2px solid #fff;font-weight:bold;cursor:pointer;";

        var automatic = document.createElement("button");
        automatic.type = "button";
        automatic.textContent = "Use Automatic";
        automatic.style.cssText = "padding:8px 12px;margin:4px;background:#26357E;color:#fff;border:2px solid #fff;font-weight:bold;cursor:pointer;";

        var status = document.createElement("span");
        status.id = "farm-sky-override-status";
        status.setAttribute("role", "status");
        status.style.cssText = "display:block;margin-top:6px;color:#FAFA2C;";

        function storedOverride() {
            try {
                var value = window.localStorage.getItem(overrideKey);
                return skyOptions.indexOf(value) !== -1 ? value : "";
            } catch (e) { return ""; }
        }

        function tellEmulator(value) {
            try {
                var frame = document.getElementById("iframeTwc");
                var target = frame && frame.contentWindow;
                if (target && typeof target.TwcSetSkyOverride === "function") {
                    target.TwcSetSkyOverride(value);
                }
            } catch (e) {
                console.warn("Could not pass sky override into Battaglia emulator.", e);
            }
        }

        var current = storedOverride();
        if (current) select.value = current;
        status.textContent = current ? "Manual sky override: " + current : "Reporting sky conditions automatically.";

        apply.addEventListener("click", function () {
            var value = select.value;
            try { window.localStorage.setItem(overrideKey, value); } catch (e) { /* still try this session */ }
            tellEmulator(value);
            status.textContent = "Manual sky override: " + value;
        });

        automatic.addEventListener("click", function () {
            try { window.localStorage.removeItem(overrideKey); } catch (e) { /* automatic mode still applies this session */ }
            tellEmulator("");
            status.textContent = "Reporting sky conditions automatically.";
        });

        panel.appendChild(label);
        panel.appendChild(select);
        panel.appendChild(apply);
        panel.appendChild(automatic);
        panel.appendChild(status);
        emulator.parentNode.insertBefore(panel, emulator.nextSibling);

        function injectIntoFrame() {
            var frame = document.getElementById("iframeTwc");
            if (!frame) return;
            try {
                var frameDoc = frame.contentDocument;
                if (!frameDoc || !frameDoc.head || frameDoc.getElementById("farm-sky-override-script")) return;
                var frameScript = frameDoc.createElement("script");
                frameScript.id = "farm-sky-override-script";
                frameScript.src = "Scripts/sky-override.js?v=1";
                frameDoc.head.appendChild(frameScript);
                frameScript.onload = function () { tellEmulator(storedOverride()); };
            } catch (e) {
                console.warn("Battaglia sky override could not connect to its emulator frame.", e);
            }
        }

        function watchFrame() {
            var frame = document.getElementById("iframeTwc");
            if (frame && !frame.__farmSkyOverrideObserved) {
                frame.__farmSkyOverrideObserved = true;
                frame.addEventListener("load", injectIntoFrame);
                injectIntoFrame();
            }
        }

        watchFrame();
        if (window.MutationObserver && document.body) {
            new MutationObserver(watchFrame).observe(document.body, { childList: true, subtree: true });
        }
        window.setInterval(watchFrame, 1000);
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", installSkyControls);
    } else {
        installSkyControls();
    }
}());
