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
				// generated 2026-12-06T15:43:15+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'TODAY... Patchy fog. Mostly cloudy, with a high near 74. Southeast wind around 6 mph. Precip chance 3%.',
				'TONIGHT... Patchy fog before 10pm, then a slight chance of rain showers. Mostly cloudy, with a low around 66. South wind 3 to 13 mph, with gusts as high as 20 mph. Chance of precipitation is 20%. Precip chance 22%.',
				'MONDAY... Rain showers. Mostly cloudy. High near 76, with temperatures falling to around 69 in the afternoon. Southwest wind 5 to 13 mph, with gusts as high as 20 mph. Chance of precipitation is 90%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 89%.',
				'MONDAY NIGHT... A chance of rain showers before 1am. Partly cloudy, with a low around 46. North wind 2 to 7 mph. Chance of precipitation is 50%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 50%.',
				'TUESDAY... Mostly sunny, with a high near 61. Northeast wind 3 to 9 mph. Precip chance 4%.',
				'TUESDAY NIGHT... Partly cloudy, with a low around 42. Precip chance 2%.',
				'WEDNESDAY... A slight chance of rain showers after 1pm. Partly sunny, with a high near 61. Precip chance 16%.',
				'WEDNESDAY NIGHT... A chance of rain showers. Mostly cloudy, with a low around 44. Chance of precipitation is 40%. Precip chance 42%.',
				'THURSDAY... A chance of rain showers. Mostly cloudy, with a high near 62. Chance of precipitation is 40%. Precip chance 42%.',
				'THURSDAY NIGHT... A slight chance of rain showers before 1am. Mostly cloudy, with a low around 41. Precip chance 21%.',
				'FRIDAY... Sunny, with a high near 57. Precip chance 13%.',
				'FRIDAY NIGHT... Mostly clear, with a low around 35. Precip chance 2%.',
				'SATURDAY... Sunny, with a high near 61. Precip chance 5%.',
				'SATURDAY NIGHT... Partly cloudy, with a low around 45. Precip chance 12%.',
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
