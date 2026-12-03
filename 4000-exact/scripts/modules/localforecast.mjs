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
				// generated 2026-12-03T18:57:29+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'THIS AFTERNOON... Partly sunny. High near 69, with temperatures falling to around 62 in the afternoon. Northeast wind around 2 mph. Precip chance 2%.',
				'TONIGHT... Mostly cloudy, with a low around 54. Northeast wind around 1 mph. Precip chance 10%.',
				'FRIDAY... A slight chance of rain showers between 11am and 4pm. Partly sunny. High near 76, with temperatures falling to around 69 in the afternoon. East wind 1 to 5 mph. Chance of precipitation is 20%. Precip chance 19%.',
				'FRIDAY NIGHT... Patchy fog before 7pm, then rain showers likely and patchy fog. Mostly cloudy, with a low around 64. South wind around 3 mph. Chance of precipitation is 60%. New rainfall amounts less than a tenth of an inch possible. Precip chance 58%.',
				'SATURDAY... Rain showers likely. Partly sunny, with a high near 78. Southwest wind 3 to 7 mph. Chance of precipitation is 60%. New rainfall amounts less than a tenth of an inch possible. Precip chance 58%.',
				'SATURDAY NIGHT... A slight chance of rain showers before 7pm. Mostly cloudy, with a low around 60. Chance of precipitation is 20%. New rainfall amounts less than a tenth of an inch possible. Precip chance 15%.',
				'SUNDAY... Mostly cloudy, with a high near 76. Precip chance 13%.',
				'SUNDAY NIGHT... A slight chance of rain showers between 7pm and 1am, then a chance of showers and thunderstorms. Mostly cloudy, with a low around 65. Chance of precipitation is 40%. Precip chance 42%.',
				'MONDAY... Showers and thunderstorms likely. Mostly cloudy, with a high near 78. Chance of precipitation is 70%. Precip chance 66%.',
				'MONDAY NIGHT... Showers and thunderstorms likely. Mostly cloudy, with a low around 54. Chance of precipitation is 70%. Precip chance 66%.',
				'TUESDAY... A slight chance of rain showers before 7am. Partly sunny, with a high near 64. Precip chance 19%.',
				'TUESDAY NIGHT... A slight chance of rain showers after 7pm. Mostly cloudy, with a low around 46. Precip chance 19%.',
				'WEDNESDAY... A chance of rain showers. Mostly cloudy, with a high near 63. Chance of precipitation is 50%. Precip chance 45%.',
				'WEDNESDAY NIGHT... Rain showers likely. Mostly cloudy, with a low around 52. Precip chance 74%.',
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
