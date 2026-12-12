// display text based local forecast

import STATUS from './status.mjs';
import WeatherDisplay from './weatherdisplay.mjs';
import { registerDisplay } from './navigation.mjs';
import { generateLocalForecast } from './utils/localForecastTextGenerator.mjs';

// 3 days, morning night; including the current day's morning/night
class LocalForecast extends WeatherDisplay {
	constructor(navId, elemId) {
		super(navId, elemId, 'Local Forecast', true);

		// set timings
		this.timing.baseDelay = 5000;
	}

	async getData(_weatherParameters) {
		if (!super.getData(_weatherParameters)) return;

		// get today + 2 more days hourly forecasts
		const days = Object.keys(_weatherParameters.forecast).slice(0, 3);
		const daysWeatherData = Object.values(_weatherParameters.forecast).slice(0, 3);
		const localForecastTextByDay = [];

		daysWeatherData.forEach((day, index) => {
			const result = generateLocalForecast(days[index], day.hours, { isFirstDay: index === 0 });
			localForecastTextByDay.push(JSON.parse(result));
		});

		const conditions = [];
		localForecastTextByDay.forEach((forecast) => {
			const page = Object.values(forecast.periods).filter((forecastText) => forecastText && forecastText.text).map((forecastText) => ({
				DayName: forecast.date,
				Text: forecastText.text,
			}));
			conditions.push(...page);
		});

		if (!conditions.length) {
			this.screenTexts = [
				// FRESH FORECAST 2026-11-18 ~4:19 AM EST (NWS ILM gridpoint 68,59 for the farm,
				// generated 2026-12-12T06:01:48+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'OVERNIGHT... Clear, with a low around 33. North wind around 2 mph. Precip chance 0%.',
				'SATURDAY... Sunny. High near 56, with temperatures falling to around 50 in the afternoon. East wind around 5 mph. Precip chance 0%.',
				'SATURDAY NIGHT... Mostly cloudy. Low around 44, with temperatures rising to around 50 overnight. East wind 1 to 5 mph. Precip chance 0%.',
				'SUNDAY... Mostly cloudy, with a high near 69. Southeast wind 5 to 9 mph. Precip chance 10%.',
				'SUNDAY NIGHT... Rain showers after 7pm. Cloudy, with a low around 62. Southeast wind 7 to 15 mph, with gusts as high as 21 mph. Chance of precipitation is 90%. New rainfall amounts between a half and three quarters of an inch possible. Precip chance 90%.',
				'MONDAY... Rain showers before 7am, then showers and thunderstorms. Cloudy, with a high near 72. Chance of precipitation is 100%. New rainfall amounts between 1 and 2 inches possible. Precip chance 97%.',
				'MONDAY NIGHT... Rain showers. Cloudy, with a low around 60. Chance of precipitation is 80%. Precip chance 76%.',
				'TUESDAY... A chance of rain showers before 1pm. Mostly cloudy, with a high near 67. Chance of precipitation is 40%. Precip chance 39%.',
				'TUESDAY NIGHT... Partly cloudy, with a low around 36. Precip chance 13%.',
				'WEDNESDAY... Sunny, with a high near 53. Precip chance 2%.',
				'WEDNESDAY NIGHT... Clear, with a low around 34. Precip chance 0%.',
				'THURSDAY... Sunny, with a high near 58. Precip chance 0%.',
				'THURSDAY NIGHT... Mostly clear, with a low around 36. Precip chance 7%.',
				'FRIDAY... Sunny, with a high near 55. Precip chance 7%.',
				];
		} else {
			this.screenTexts = conditions.map((condition) => condition.Text);
		}

		this.renderForecast();
		this.startLiveForecastRefresh();
	}

	renderForecast() {
		// Troy 2026-11-07 (screenshot 987_1_5ss8.png): the Local Forecast screen writes
		// the forecast out in paragraph form — period label in yellow caps on its own
		// line, then the text in white. Troy 2026-11-08 (v=23): ONE period per screen,
		// in bigger letters the size of the Almanac page (24pt) — TODAY on one page,
		// TONIGHT on the next, MONDAY on the next, and so on. Each page is one
		// .forecast template (fillTemplate sets innerHTML, so the label span renders
		// as HTML).
		const pages = [];
		for (let i = 0; i < this.screenTexts.length; i += 1) pages.push(this.screenTexts.slice(i, i + 1));
		const templates = pages.map((pageTexts) => {
			const html = pageTexts.map((text) => {
				const m = text.match(/^([^.]*\.\.\.)\s*([\s\S]*)$/);
				if (!m) return `<div class="fc-period"><div class="fc-body">${text}</div></div>`;
				return `<div class="fc-period"><div class="fc-label">${m[1]}</div><div class="fc-body">${m[2]}</div></div>`;
			}).join('');
			return this.fillTemplate('forecast', { text: html });
		});
		const forecastsElem = this.elem.querySelector('.forecasts');
		forecastsElem.innerHTML = '';
		forecastsElem.append(...templates);

		this.pageHeight = forecastsElem.parentNode.scrollHeight || 390;
		templates.forEach((forecast) => {
			const newHeight = Math.ceil(forecast.scrollHeight / this.pageHeight) * this.pageHeight;
			forecast.style.height = `${newHeight}px`;
		});

		this.timing.totalScreens = Math.max(1, forecastsElem.scrollHeight / this.pageHeight);
		this.calcNavTiming();
		this.setStatus(STATUS.loaded);
	}

	// Troy 2026-12-12: Local Forecast updates when NWS updates it.
	// Check the farm-point forecast (33.92,-78.57) every 15 minutes;
	// when generatedAt is newer, re-render from the live periods.
	// Fetch failure keeps the staged forecast. Conditions stay
	// hourly :31 OSOILM.
	async refreshLiveForecast() {
		try {
			const pointRes = await fetch('https://api.weather.gov/points/33.92,-78.57', { headers: { Accept: 'application/geo+json' } });
			if (!pointRes.ok) return;
			const point = await pointRes.json();
			const forecastUrl = point?.properties?.forecast;
			if (!forecastUrl) return;
			const res = await fetch(forecastUrl, { headers: { Accept: 'application/geo+json' } });
			if (!res.ok) return;
			const data = await res.json();
			const generatedAt = data?.properties?.generatedAt;
			const periods = data?.properties?.periods;
			if (!generatedAt || !Array.isArray(periods) || !periods.length) return;
			if (this.liveForecastGeneratedAt && generatedAt <= this.liveForecastGeneratedAt) return;
			const texts = periods.slice(0, 14).map((period) => `${String(period.name || '').toUpperCase()}... ${period.detailedForecast || period.shortForecast || ''}`.trim()).filter((t) => t.length > 4);
			if (!texts.length) return;
			this.liveForecastGeneratedAt = generatedAt;
			this.screenTexts = texts;
			this.renderForecast();
		} catch (e) { /* staged forecast stays */ }
	}

	startLiveForecastRefresh() {
		if (this.liveForecastTimer) return;
		this.refreshLiveForecast();
		this.liveForecastTimer = setInterval(() => this.refreshLiveForecast(), 15 * 60 * 1000);
	}

	async drawCanvas() {
		super.drawCanvas();
		const top = -this.screenIndex * this.pageHeight;
		this.elem.querySelector('.forecasts').style.top = `${top}px`;
		this.finishDraw();
	}
}

// register display
registerDisplay(new LocalForecast(7, 'local-forecast'));
