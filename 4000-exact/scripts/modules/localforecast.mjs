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
				// generated 2026-12-09T23:29:23+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'TONIGHT... Rain before 2am, then rain and patchy fog. Cloudy, with a low around 46. North wind around 2 mph. Chance of precipitation is 90%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 85%.',
				'THURSDAY... Rain likely and patchy fog before 7am, then a chance of rain showers and patchy fog between 7am and noon, then patchy fog and a slight chance of rain showers between noon and 3pm. Cloudy, with a high near 58. West wind 0 to 3 mph. Chance of precipitation is 70%. New rainfall amounts between a tenth and quarter of an inch possible. Precip chance 74%.',
				'THURSDAY NIGHT... Partly cloudy, with a low around 41. West wind 3 to 12 mph. Precip chance 12%.',
				'FRIDAY... Sunny, with a high near 56. West wind 9 to 14 mph, with gusts as high as 21 mph. Precip chance 0%.',
				'FRIDAY NIGHT... Clear, with a low around 32. Northwest wind 1 to 6 mph. Precip chance 0%.',
				'SATURDAY... Sunny, with a high near 56. Precip chance 0%.',
				'SATURDAY NIGHT... Partly cloudy, with a low around 40. Precip chance 1%.',
				'SUNDAY... Partly sunny, with a high near 70. Precip chance 11%.',
				'SUNDAY NIGHT... Rain showers after 7pm. Mostly cloudy, with a low around 58. Chance of precipitation is 90%. Precip chance 88%.',
				'MONDAY... Rain showers before 7am, then showers and thunderstorms. Cloudy, with a high near 71. Chance of precipitation is 90%. Precip chance 91%.',
				'MONDAY NIGHT... Showers and thunderstorms likely. Mostly cloudy, with a low around 55. Chance of precipitation is 70%. Precip chance 74%.',
				'TUESDAY... A chance of rain showers. Partly sunny, with a high near 66. Chance of precipitation is 40%. Precip chance 35%.',
				'TUESDAY NIGHT... A chance of rain showers. Partly cloudy, with a low around 42. Chance of precipitation is 30%. Precip chance 27%.',
				'WEDNESDAY... A chance of rain showers before 1pm. Mostly sunny, with a high near 58. Precip chance 27%.',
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
