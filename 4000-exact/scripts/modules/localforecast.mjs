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
				// generated 2026-12-14T20:01:56+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'THIS AFTERNOON... A chance of showers and thunderstorms. Mostly cloudy, with a high near 72. Southwest wind 10 to 14 mph, with gusts as high as 25 mph. Chance of precipitation is 40%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 37%.',
				'TONIGHT... A chance of rain showers before 7pm, then showers and thunderstorms. Cloudy, with a low around 62. Southwest wind 5 to 8 mph, with gusts as high as 16 mph. Chance of precipitation is 80%. New rainfall amounts between a quarter and half of an inch possible. Precip chance 80%.',
				'TUESDAY... A chance of rain showers. Mostly cloudy, with a high near 68. Southwest wind 6 to 13 mph, with gusts as high as 24 mph. Chance of precipitation is 50%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 50%.',
				'TUESDAY NIGHT... A chance of rain showers before 10pm. Mostly cloudy, with a low around 35. West wind 9 to 14 mph, with gusts as high as 26 mph. Chance of precipitation is 30%. New rainfall amounts less than a tenth of an inch possible. Precip chance 29%.',
				'WEDNESDAY... Sunny, with a high near 50. Northwest wind 6 to 12 mph, with gusts as high as 18 mph. Precip chance 0%.',
				'WEDNESDAY NIGHT... Clear, with a low around 29. Precip chance 0%.',
				'THURSDAY... Sunny, with a high near 56. Precip chance 1%.',
				'THURSDAY NIGHT... A slight chance of rain showers between 7pm and 1am. Mostly clear, with a low around 34. Precip chance 16%.',
				'FRIDAY... Sunny, with a high near 53. Precip chance 3%.',
				'FRIDAY NIGHT... Clear, with a low around 32. Precip chance 2%.',
				'SATURDAY... A slight chance of rain showers after 7am. Sunny, with a high near 52. Precip chance 15%.',
				'SATURDAY NIGHT... A slight chance of rain showers. Partly cloudy, with a low around 33. Precip chance 15%.',
				'SUNDAY... A slight chance of rain showers. Mostly sunny, with a high near 55. Precip chance 17%.',
				'SUNDAY NIGHT... A slight chance of rain showers before 1am. Partly cloudy, with a low around 37. Precip chance 17%.',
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
