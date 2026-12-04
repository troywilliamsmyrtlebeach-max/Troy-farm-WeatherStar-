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
				// generated 2026-12-04T09:07:18+00:00 forecast through Wednesday, verified this run). Written in the screenshot format (generator
				// style) with precip chance on every period, like the live path.
				'OVERNIGHT... Mostly cloudy, with a low around 56. Northeast wind around 1 mph. Precip chance 6%.',
				'FRIDAY... Patchy fog before 8am, then patchy fog and a slight chance of rain showers. Mostly cloudy. High near 75, with temperatures falling to around 69 in the afternoon. East wind 1 to 6 mph. Chance of precipitation is 20%. Precip chance 16%.',
				'FRIDAY NIGHT... Patchy fog before 8pm, then patchy fog and a slight chance of rain showers between 8pm and 9pm, then a chance of rain showers and patchy fog between 9pm and 11pm, then areas of fog and a chance of rain showers between 11pm and midnight, then a chance of rain showers and patchy fog between midnight and 1am, then areas of fog and a chance of rain showers between 1am and 5am, then rain showers likely and areas of fog. Mostly cloudy, with a low around 66. South wind around 5 mph. Chance of precipitation is 60%. New rainfall amounts less than a tenth of an inch possible. Precip chance 56%.',
				'SATURDAY... A chance of rain showers and patchy fog before 7am, then patchy fog and a slight chance of rain showers between 7am and 8am, then a chance of rain showers and patchy fog between 8am and 5pm. Partly sunny, with a high near 78. Southwest wind 2 to 7 mph. Chance of precipitation is 30%. New rainfall amounts less than a tenth of an inch possible. Precip chance 29%.',
				'SATURDAY NIGHT... A slight chance of rain showers before 7pm. Partly cloudy, with a low around 62. Northwest wind around 1 mph. Chance of precipitation is 20%. Precip chance 20%.',
				'SUNDAY... Mostly cloudy, with a high near 75. Precip chance 6%.',
				'SUNDAY NIGHT... A chance of showers and thunderstorms after 1am. Mostly cloudy, with a low around 67. Chance of precipitation is 30%. Precip chance 31%.',
				'MONDAY... Showers and thunderstorms. Mostly cloudy, with a high near 78. Chance of precipitation is 90%. Precip chance 87%.',
				'MONDAY NIGHT... Showers and thunderstorms. Mostly cloudy, with a low around 55. Chance of precipitation is 90%. Precip chance 87%.',
				'TUESDAY... A slight chance of rain showers before 7am. Mostly sunny, with a high near 65. Precip chance 17%.',
				'TUESDAY NIGHT... Mostly cloudy, with a low around 47. Precip chance 13%.',
				'WEDNESDAY... A chance of rain showers after 7am. Partly sunny, with a high near 62. Chance of precipitation is 40%. Precip chance 39%.',
				'WEDNESDAY NIGHT... Rain showers likely. Mostly cloudy, with a low around 51. Chance of precipitation is 70%. Precip chance 71%.',
				'THURSDAY... Rain showers likely. Mostly cloudy, with a high near 65. Precip chance 73%.',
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
