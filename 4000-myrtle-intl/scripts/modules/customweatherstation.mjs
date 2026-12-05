// custom weather station display, similar to current weather but based on a user-defined station
import STATUS from './status.mjs';
import { getWeatherIconFromIconLink } from './icons.mjs';
import WeatherDisplay from './weatherdisplay.mjs';
import { registerDisplay } from './navigation.mjs';
import { getConditionText } from './utils/weather.mjs';
import ConversionHelpers from './utils/conversionHelpers.mjs';

class CustomWeatherStation extends WeatherDisplay {
	constructor(navId, elemId, defaultActive) {
		super(navId, elemId, 'Personal Weather Station', false, defaultActive);
		this.timing.baseDelay = 5000;
	}

	async getData(_weatherParameters) {
		if (!super.getData(_weatherParameters)) return;
		if ((!this.weatherParameters || !this.weatherParameters.customWeather) && window.__latestPwsPayload) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = window.__latestPwsPayload;
		}
		this.calcNavTiming();
		this.setStatus(STATUS.loaded);
	}

	checkboxChange(e) {
		super.checkboxChange(e);
		if (!this.isEnabled) return;
		if ((!this.weatherParameters || !this.weatherParameters.customWeather) && window.__latestPwsPayload) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = window.__latestPwsPayload;
		}
		this.setStatus(STATUS.loaded);
		document.querySelectorAll('#divTwc .show').forEach((el) => { if (el !== this.elem) el.classList.remove('show'); });
		this.drawCanvas();
		this.showCanvas();
	}

	onCustomWeather(detail) {
		if (detail) {
			if (!this.weatherParameters) this.weatherParameters = {};
			this.weatherParameters.customWeather = detail;
		}
		this.drawCanvas();
	}

	async drawCanvas() {
		super.drawCanvas();
		const weather = this.weatherParameters.customWeather;
		if (!weather) {
			console.warn('CustomWeatherStation: No custom weather data available.');
			this.finishDraw();
			return;
		}
		let condition = getConditionText(weather.conditionText, this.weatherParameters.timeZone);
		if (condition.length > 15) condition = `${condition.slice(0, 15)}...`;
		const iconImage = getWeatherIconFromIconLink(weather.conditionText, this.weatherParameters.timeZone);
		const sustainedMph = Math.round(ConversionHelpers.convertWindUnits(weather.windSpeed));
		const gustMph = Math.round(ConversionHelpers.convertWindUnits(weather.windGust || 0));
		const windSpeed = gustMph >= 16 ? sustainedMph : Math.max(sustainedMph, gustMph);
		const windText = windSpeed === 0 ? 'CALM' : `${weather.windDirection} ${windSpeed}`;
		const pressureInHg = parseFloat(ConversionHelpers.convertPressureUnits(weather.pressure).toFixed(2));
		let pressureTrend = weather.pressureTrend;
		if (!['rising', 'falling', 'steady'].includes(pressureTrend)) {
			pressureTrend = 'steady';
			try {
				const previous = parseFloat(window.localStorage.getItem('pwsPressureInHg'));
				if (!Number.isNaN(previous)) {
					if (pressureInHg - previous >= 0.02) pressureTrend = 'rising';
					else if (previous - pressureInHg >= 0.02) pressureTrend = 'falling';
				}
			} catch (e) { /* localStorage unavailable */ }
		}
		try {
			window.localStorage.setItem('pwsPressureInHg', String(pressureInHg));
			window.localStorage.setItem('pwsPressureTrend', pressureTrend);
		} catch (e) { /* localStorage unavailable */ }
		const pressureArrow = pressureTrend === 'rising'
			? ' <img class="pressure-arrow" src="images/pressure-arrow.png">'
			: pressureTrend === 'falling' ? ' <img class="pressure-arrow invert-pressure-arrow" src="images/pressure-arrow.png">' : '';
		const tempF = ConversionHelpers.convertTemperatureUnits(weather.temperature);
		const feelsF = weather.feelsLike != null ? ConversionHelpers.convertTemperatureUnits(weather.feelsLike) : tempF;
		const hasCloudCover = typeof weather.cloudCover === 'number' && Number.isFinite(weather.cloudCover);
		const hasWindChillOrHeatIndex = feelsF !== tempF;
		const fill = {
			temp: `${tempF}\u00b0`, condition, wind: windText, location: 'CALABASH-FARM AT BRUNSWICK',
			humidity: `${Math.round(weather.humidity)}%`,
			dewpoint: `${ConversionHelpers.convertTemperatureUnits(weather.dewPoint)}\u00b0`,
			visibility: `${Math.min(10, ConversionHelpers.convertDistanceUnits(weather.visibility))} ${ConversionHelpers.getDistanceUnitText()}`,
			ceiling: weather.ceiling != null ? `${Number(weather.ceiling).toLocaleString('en-US')} ft.` : 'Unlimited',
			pressure: `${pressureInHg.toFixed(2)}${pressureArrow}`,
			'feels-like': `${feelsF}\u00b0`, icon: { type: 'img', src: iconImage },
		};
		if (hasCloudCover) fill.cloud = `${Math.round(weather.cloudCover)}%`;
		if (gustMph >= 16) fill['wind-gusts'] = `Gusts ${gustMph}`;
		const area = this.elem.querySelector('.main');
		area.innerHTML = '';
		const node = this.fillTemplate('weather', fill);
		area.append(node);
		if (hasCloudCover && !hasWindChillOrHeatIndex) {
			const row = node.querySelector('.feels-like')?.closest('.row');
			if (row) row.style.display = 'none';
		}
		this.finishDraw();
	}
}

registerDisplay(new CustomWeatherStation(13, 'custom-weather-station', false));
