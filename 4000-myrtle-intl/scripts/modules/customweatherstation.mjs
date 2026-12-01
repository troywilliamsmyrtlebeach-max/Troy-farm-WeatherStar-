// custom weather station display, similar to current weather but based on a user-defined station
import STATUS from './status.mjs';
import { getWeatherIconFromIconLink } from './icons.mjs';
import WeatherDisplay from './weatherdisplay.mjs';
import { registerDisplay } from './navigation.mjs';
import { getConditionText } from './utils/weather.mjs';

import ConversionHelpers from './utils/conversionHelpers.mjs';

const SKY_OVERRIDE_KEY = 'farm-sky-condition-override';
const SKY_OVERRIDE_OPTIONS = [
	'Sunny', 'Fair', 'Partly Cloudy', 'Cloudy', 'Fog', 'Light Rain', 'Rain',
	'Heavy Rain', 'Light Snow', 'Snow', 'Heavy Snow', 'Thunderstorm',
];

class CustomWeatherStation extends WeatherDisplay {
	constructor(navId, elemId, defaultActive) {
		super(navId, elemId, 'Personal Weather Station', false, defaultActive);

		// set timings
		this.timing.baseDelay = 5000;
		this.skyOverrideDialog = null;
	}

	async getData(_weatherParameters) {
		if (!super.getData(_weatherParameters)) return;
		// FARM PAGES FIX (Oct 31): on Pages the farm payload can arrive
		// before this display registers, so the shared weatherParameters
		// object alone does not carry it. Pull the latest farm payload
		// directly when this screen loads, so clicking Personal Weather
		// Station never shows NO DATA when farm-data.json is present.
		if ((!this.weatherParameters || !this.weatherParameters.customWeather) && window.__latestPwsPayload) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = window.__latestPwsPayload;
		}
		this.calcNavTiming();
		this.setStatus(STATUS.loaded);
	}

	// Clicking Personal Weather Station must show the farm screen NOW,
	// not just enable it for a later cycle pass. After the checkbox
	// enables it, load the farm payload, draw it, and show it at once.
	checkboxChange(e) {
		super.checkboxChange(e);
		if (!this.isEnabled) return;
		// Ensure the farm payload is in hand, then draw and show immediately.
		if ((!this.weatherParameters || !this.weatherParameters.customWeather) && window.__latestPwsPayload) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = window.__latestPwsPayload;
		}
		this.setStatus(STATUS.loaded);
		// Hide any currently shown display, then show the farm screen.
		document.querySelectorAll('#divTwc .show').forEach((el) => { if (el !== this.elem) el.classList.remove('show'); });
		this.drawCanvas();
		this.showCanvas();
	}

	// Live PWS updates arrive via SSE after this screen has already drawn
	// once (with NO DATA, if the first draw ran before any push). The base
	// class only redraws on a screen-index change, so a late-arriving push
	// would otherwise never replace NO DATA. Redraw on every live update.
	onCustomWeather(detail) {
		// Use the payload passed by navigation directly: the shared
		// weatherParameters object is not reliably the same object this
		// display stored at getData time, so relying on it alone leaves
		// late pushes drawing NO DATA even though the payload arrived.
		if (detail) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = detail;
		}
		this.drawCanvas();
	}

	addSkyOverrideControls(node) {
		const condition = node.querySelector('.condition');
		if (!condition) return;

		const button = document.createElement('button');
		button.type = 'button';
		button.textContent = this.getSkyOverride() ? 'CHANGE SKY (MANUAL)' : 'CHANGE SKY';
		button.setAttribute('aria-label', 'Manually override current sky conditions');
		button.style.cssText = 'display:block;margin:4px auto 0;padding:5px 9px;border:2px solid #fff;border-radius:4px;background:#0d47c2;color:#fff;font:bold 12px Arial,sans-serif;cursor:pointer;';
		button.addEventListener('click', () => this.openSkyOverrideDialog());
		condition.append(button);
	}

	getSkyOverride() {
		try {
			const value = window.localStorage.getItem(SKY_OVERRIDE_KEY);
			return SKY_OVERRIDE_OPTIONS.includes(value) ? value : '';
		} catch (e) { return ''; }
	}

	openSkyOverrideDialog() {
		if (!this.skyOverrideDialog) {
			const dialog = document.createElement('dialog');
			dialog.setAttribute('aria-labelledby', 'farm-sky-override-title');
			dialog.style.cssText = 'width:min(360px,calc(100vw - 32px));border:3px solid #fff;border-radius:10px;background:#0B1861;color:#fff;font:16px Arial,sans-serif;padding:20px;box-shadow:0 8px 32px #000;';
			dialog.innerHTML = '<h2 id="farm-sky-override-title" style="margin:0 0 8px;color:#FAFA2C;font-size:20px">Current Sky Conditions</h2><p style="margin:0 0 14px">Choose a condition to show manually. Automatic reporting continues when you choose “Use Automatic.”</p><label for="farm-sky-override-select">Sky condition</label><select id="farm-sky-override-select" style="display:block;width:100%;margin:7px 0 16px;padding:10px;font-size:16px"><option>Sunny</option><option>Fair</option><option>Partly Cloudy</option><option>Cloudy</option><option>Fog</option><option>Light Rain</option><option>Rain</option><option>Heavy Rain</option><option>Light Snow</option><option>Snow</option><option>Heavy Snow</option><option>Thunderstorm</option></select><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" data-action="apply" style="flex:1;padding:10px;background:#0d47c2;color:#fff;border:2px solid #fff;font-weight:bold">Apply Override</button><button type="button" data-action="automatic" style="flex:1;padding:10px;background:#26357E;color:#fff;border:2px solid #fff;font-weight:bold">Use Automatic</button><button type="button" data-action="cancel" style="width:100%;padding:8px">Cancel</button></div>';
			dialog.addEventListener('click', (event) => {
				const action = event.target.closest('button')?.dataset.action;
				if (!action) return;
				if (action === 'apply') {
					const selection = dialog.querySelector('select').value;
					try { window.localStorage.setItem(SKY_OVERRIDE_KEY, selection); } catch (e) { /* keep this session's UI usable */ }
				} else if (action === 'automatic') {
					try { window.localStorage.removeItem(SKY_OVERRIDE_KEY); } catch (e) { /* automatic condition remains available */ }
				}
				dialog.close();
				if (action !== 'cancel') this.drawCanvas();
			});
			document.body.append(dialog);
			this.skyOverrideDialog = dialog;
		}

		const current = this.getSkyOverride();
		const select = this.skyOverrideDialog.querySelector('select');
		select.value = current || 'Sunny';
		this.skyOverrideDialog.showModal();
	}

	async drawCanvas() {
		super.drawCanvas();
		const customWeatherParameters = this.weatherParameters.customWeather;

		if (!customWeatherParameters) {
			console.warn('CustomWeatherStation: No custom weather data available, unable to render custom forecast.');
			this.finishDraw();
			return;
		}

		const skyOverride = this.getSkyOverride();
		let condition = skyOverride || getConditionText(customWeatherParameters.conditionText, this.weatherParameters.timeZone);
		if (condition.length > 15) {
			condition = `${condition.slice(0, 15)}...`;
		}

		const iconImage = getWeatherIconFromIconLink(skyOverride || customWeatherParameters.conditionText, this.weatherParameters.timeZone);

		// Troy 2026-10-26: wind spaced out, e.g. "NE 5 MPH", not "NE5"
		// Troy 2026-10-26 evening: 0 mph is CALM, never "N 0 MPH".
		// Troy 2026-11-16 wind rule (supersedes the Oct 31 gust-row rule):
		// gust below 16 mph -> show the HIGHER of sustained/gust, ONE
		// number, NO gust wording anywhere. Gust 16+ -> sustained (lower)
		// first, then "Gusts to <gust>". Both 0 -> CALM, no direction.
		const sustMph = Math.round(ConversionHelpers.convertWindUnits(customWeatherParameters.windSpeed));
		const gustMph = Math.round(ConversionHelpers.convertWindUnits(customWeatherParameters.windGust || 0));
		const windSpeed = gustMph >= 16 ? sustMph : Math.max(sustMph, gustMph);
		const windUnit = ConversionHelpers.getWindUnitText().toUpperCase();
		// Current conditions show wind direction + speed only, without units.
		const windText = windSpeed === 0 ? 'CALM' : `${customWeatherParameters.windDirection} ${windSpeed}`;
		const pressureInHg = parseFloat(ConversionHelpers.convertPressureUnits(customWeatherParameters.pressure).toFixed(2));
		let pressureArrow = '';
		let pressureTrend = customWeatherParameters.pressureTrend;
		if (pressureTrend !== 'rising' && pressureTrend !== 'falling' && pressureTrend !== 'steady') {
			pressureTrend = 'steady';
			try {
				const prev = parseFloat(window.localStorage.getItem('pwsPressureInHg'));
				if (!Number.isNaN(prev)) {
					if (pressureInHg - prev >= 0.02) pressureTrend = 'rising';
					else if (prev - pressureInHg >= 0.02) pressureTrend = 'falling';
				}
			} catch (e) { /* localStorage unavailable — keep steady */ }
		}
		try {
			window.localStorage.setItem('pwsPressureInHg', String(pressureInHg));
			window.localStorage.setItem('pwsPressureTrend', pressureTrend);
		} catch (e) { /* localStorage unavailable — no arrow, no crash */ }
		if (pressureTrend === 'rising') pressureArrow = ' <img class="pressure-arrow" src=\'images/pressure-arrow.png\'></img>';
		if (pressureTrend === 'falling') pressureArrow = ' <img class="pressure-arrow invert-pressure-arrow" src=\'images/pressure-arrow.png\'></img>';

		const tempF = ConversionHelpers.convertTemperatureUnits(customWeatherParameters.temperature);
		const feelsF = (customWeatherParameters.feelsLike !== undefined && customWeatherParameters.feelsLike !== null
			? ConversionHelpers.convertTemperatureUnits(customWeatherParameters.feelsLike)
			: tempF);
		const cloudCover = customWeatherParameters.cloudCover;
		const hasCloudCover = (typeof cloudCover === 'number' && Number.isFinite(cloudCover));
		const hasWindChillOrHeatIndex = (feelsF !== tempF);

		const fill = {
			temp: tempF + String.fromCharCode(176),
			condition,
			wind: windText,
			location: 'CALABASH-FARM AT BRUNSWICK',
			humidity: `${Math.round(customWeatherParameters.humidity)}%`,
			dewpoint: ConversionHelpers.convertTemperatureUnits(customWeatherParameters.dewPoint) + String.fromCharCode(176),
			visibility: `${Math.min(10, ConversionHelpers.convertDistanceUnits(customWeatherParameters.visibility))} ${ConversionHelpers.getDistanceUnitText()}`,
			ceiling: (customWeatherParameters.ceiling != null ? `${Number(customWeatherParameters.ceiling).toLocaleString('en-US')} ft.` : 'Unlimited'),
			pressure: `${pressureInHg.toFixed(2)}${pressureArrow}`,
			'feels-like': feelsF + String.fromCharCode(176),
			icon: { type: 'img', src: iconImage },
		};
		if (hasCloudCover) fill.cloud = `${Math.round(cloudCover)}%`;
		if (gustMph >= 16) fill['wind-gusts'] = `Gusts ${gustMph}`;

		const area = this.elem.querySelector('.main');
		area.innerHTML = '';
		const node = this.fillTemplate('weather', fill);
		area.append(node);
		this.addSkyOverrideControls(node);
		if (hasCloudCover && !hasWindChillOrHeatIndex && node) {
			const feelsRow = node.querySelector('.feels-like');
			const row = feelsRow ? feelsRow.closest('.row') : null;
			if (row) row.style.display = 'none';
		}

		this.finishDraw();
	}
}

// register display
registerDisplay(new CustomWeatherStation(13, 'custom-weather-station', false));
