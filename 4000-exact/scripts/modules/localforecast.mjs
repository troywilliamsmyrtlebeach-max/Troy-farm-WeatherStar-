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
				// generated 2026-11-29T16:42:04+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'TODAY... Mostly cloudy. High near 69, with temperatures falling to around 62 in the afternoon. South wind around 6 mph. Precip chance 10%.',
				'TONIGHT... Rain showers after 7pm. Mostly cloudy. Low around 59, with temperatures rising to around 66 overnight. South wind 3 to 17 mph, with gusts as high as 26 mph. Chance of precipitation is 90%. New rainfall amounts less than a tenth of an inch possible. Precip chance 86%.',
				'MONDAY... A chance of rain showers before 7am. Mostly cloudy, with a high near 66. West wind 5 to 15 mph, with gusts as high as 21 mph. Chance of precipitation is 40%. New rainfall amounts less than a tenth of an inch possible. Precip chance 40%.',
				'MONDAY NIGHT... Partly cloudy, with a low around 42. North wind around 5 mph. Precip chance 0%.',
				'TUESDAY... Mostly sunny, with a high near 60. Northeast wind 3 to 7 mph. Precip chance 0%.',
				'TUESDAY NIGHT... Partly cloudy, with a low around 40. Precip chance 1%.',
				'WEDNESDAY... Mostly sunny, with a high near 66. Precip chance 0%.',
				'WEDNESDAY NIGHT... Mostly cloudy, with a low around 46. Precip chance 3%.',
				'THURSDAY... Mostly cloudy, with a high near 70. Precip chance 5%.',
				'THURSDAY NIGHT... Mostly cloudy, with a low around 55. Precip chance 7%.',
				'FRIDAY... A chance of rain showers after 7am. Mostly cloudy, with a high near 75. Chance of precipitation is 30%. Precip chance 30%.',
				'FRIDAY NIGHT... A chance of rain showers before 7pm, then showers and thunderstorms likely. Mostly cloudy, with a low around 64. Chance of precipitation is 70%. Precip chance 70%.',
				'SATURDAY... Showers and thunderstorms likely before 1pm. Mostly cloudy, with a high near 75. Chance of precipitation is 70%. Precip chance 70%.',
				'SATURDAY NIGHT... Partly cloudy, with a low around 50. Precip chance 14%.',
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
