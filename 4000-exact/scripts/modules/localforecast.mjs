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
				// generated 2026-12-05T22:28:03+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'THIS AFTERNOON... A chance of rain showers. Partly sunny. High near 78, with temperatures falling to around 72 in the afternoon. Southwest wind around 2 mph. Chance of precipitation is 30%. New rainfall amounts less than a tenth of an inch possible. Precip chance 29%.',
				'TONIGHT... A chance of rain showers before 9pm, then areas of fog. Mostly cloudy, with a low around 61. Wind around 0 mph. Chance of precipitation is 30%. New rainfall amounts less than a tenth of an inch possible. Precip chance 33%.',
				'SUNDAY... Areas of fog. Mostly cloudy. High near 74, with temperatures falling to around 68 in the afternoon. Southeast wind 0 to 5 mph. Precip chance 4%.',
				'SUNDAY NIGHT... Patchy fog before 2am. Mostly cloudy, with a low around 66. South wind 3 to 12 mph, with gusts as high as 18 mph. Precip chance 8%.',
				'MONDAY... Showers and thunderstorms after 7am. Mostly cloudy, with a high near 75. Southwest wind 6 to 12 mph, with gusts as high as 20 mph. Chance of precipitation is 90%. New rainfall amounts less than a tenth of an inch possible. Precip chance 87%.',
				'MONDAY NIGHT... Showers and thunderstorms before 1am. Mostly cloudy, with a low around 50. Chance of precipitation is 90%. New rainfall amounts less than a tenth of an inch possible. Precip chance 87%.',
				'TUESDAY... Mostly sunny, with a high near 63. Precip chance 14%.',
				'TUESDAY NIGHT... Partly cloudy, with a low around 43. Precip chance 3%.',
				'WEDNESDAY... A chance of rain showers after 7am. Partly sunny, with a high near 61. Chance of precipitation is 30%. Precip chance 25%.',
				'WEDNESDAY NIGHT... Rain showers likely. Mostly cloudy, with a low around 46. Chance of precipitation is 60%. Precip chance 62%.',
				'THURSDAY... Rain showers likely. Mostly cloudy, with a high near 60. Chance of precipitation is 60%. Precip chance 62%.',
				'THURSDAY NIGHT... A chance of rain showers. Mostly cloudy, with a low around 41. Chance of precipitation is 30%. Precip chance 34%.',
				'FRIDAY... A slight chance of rain showers before 1pm. Mostly sunny, with a high near 59. Precip chance 23%.',
				'FRIDAY NIGHT... Mostly clear, with a low around 36. Precip chance 5%.',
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
