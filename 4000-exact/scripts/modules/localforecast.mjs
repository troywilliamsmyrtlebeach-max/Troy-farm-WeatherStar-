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
				// generated 2026-12-02T01:18:25+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'TONIGHT... Partly cloudy, with a low around 44. Northeast wind around 5 mph. Precip chance 1%.',
				'WEDNESDAY... Mostly sunny, with a high near 67. North wind 1 to 6 mph. Precip chance 1%.',
				'WEDNESDAY NIGHT... Partly cloudy, with a low around 48. Northeast wind around 2 mph. Precip chance 2%.',
				'THURSDAY... Partly sunny, with a high near 71. Northeast wind 1 to 5 mph. Precip chance 13%.',
				'THURSDAY NIGHT... Mostly cloudy, with a low around 58. East wind around 1 mph. Precip chance 13%.',
				'FRIDAY... A slight chance of rain showers between 7am and 1pm, then showers and thunderstorms likely. Mostly cloudy, with a high near 76. Chance of precipitation is 60%. New rainfall amounts less than a tenth of an inch possible. Precip chance 63%.',
				'FRIDAY NIGHT... Showers and thunderstorms. Mostly cloudy, with a low around 66. Chance of precipitation is 80%. Precip chance 79%.',
				'SATURDAY... Showers and thunderstorms likely before 1pm. Mostly cloudy, with a high near 77. Chance of precipitation is 70%. Precip chance 71%.',
				'SATURDAY NIGHT... Partly cloudy, with a low around 58. Precip chance 6%.',
				'SUNDAY... Partly sunny, with a high near 72. Precip chance 4%.',
				'SUNDAY NIGHT... A chance of rain showers after 1am. Mostly cloudy, with a low around 61. Chance of precipitation is 40%. Precip chance 38%.',
				'MONDAY... Rain showers likely. Mostly cloudy, with a high near 74. Chance of precipitation is 70%. Precip chance 70%.',
				'MONDAY NIGHT... Rain showers likely before 1am. Mostly cloudy, with a low around 51. Chance of precipitation is 60%. Precip chance 61%.',
				'TUESDAY... Mostly sunny, with a high near 62. Precip chance 9%.',
				];
		} else {
			this.screenTexts = conditions.map((condition) => condition.Text);
		}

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

	async drawCanvas() {
		super.drawCanvas();
		const top = -this.screenIndex * this.pageHeight;
		this.elem.querySelector('.forecasts').style.top = `${top}px`;
		this.finishDraw();
	}
}

// register display
registerDisplay(new LocalForecast(7, 'local-forecast'));
