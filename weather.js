"use strict";

const WEATHER_LIMIT = 16;
const WEATHER_VARIABLES = "temperature_2m_min,temperature_2m_max";
const SEASONS_TO_SAMPLE = 5;

async function getWeatherData(endpoint, params, signal) {
  const url = new URL(endpoint);
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
    referrerPolicy: "no-referrer"
  });
  if (!response.ok) throw new Error("Weather provider returned " + response.status);
  return response.json();
}

async function findPlaces(query, signal) {
  const data = await getWeatherData("https://geocoding-api.open-meteo.com/v1/search", {
    name: query, count: 8, language: "en"
  }, signal);
  return (data.results ?? []).filter(place => Number.isInteger(place.id) && place.name &&
    Number.isFinite(place.latitude) && Number.isFinite(place.longitude)).map(place => {
    const admin = place.admin2 && place.admin2 !== place.name ? place.admin2 : place.admin1;
    return {
      id: place.id,
      name: place.name,
      label: [...new Set([place.name, admin, place.admin1, place.country].filter(Boolean))].join(", "),
      lat: place.latitude,
      lon: place.longitude,
      elevation: place.elevation,
      timezone: place.timezone || "UTC"
    };
  });
}

function addWeatherDays(date, days) {
  const result = new Date(date + "T00:00:00Z");
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function weatherDateAt(timezone) {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts();
  const date = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return [date.year, date.month, date.day].join("-");
}

function seasonalDate(date, year) {
  const [, month, day] = date.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return new Date(Date.UTC(year, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10);
}

function temperatureDays(data, start, end) {
  const daily = data.daily;
  return (daily?.time ?? []).flatMap((date, index) => {
    const low = daily.temperature_2m_min?.[index];
    const high = daily.temperature_2m_max?.[index];
    return date >= start && date <= end && Number.isFinite(low) && Number.isFinite(high) && low <= high
      ? [{ low, high }] : [];
  });
}

function temperaturePercentile(values, share) {
  values.sort((a, b) => a - b);
  return values[Math.round((values.length - 1) * share)];
}

async function getTripWeather(place, start, nights, signal) {
  const end = addWeatherDays(start, nights);
  const today = weatherDateAt(place.timezone);
  const params = {
    latitude: place.lat, longitude: place.lon, daily: WEATHER_VARIABLES, timezone: place.timezone
  };
  if (Number.isFinite(place.elevation)) params.elevation = place.elevation;

  if (start >= today && end <= addWeatherDays(today, WEATHER_LIMIT - 1)) {
    const forecast = await getWeatherData("https://api.open-meteo.com/v1/forecast", {
      ...params, forecast_days: WEATHER_LIMIT
    }, signal);
    const days = temperatureDays(forecast, start, end);
    if (days.length === nights + 1) {
      return {
        kind: "forecast",
        low: Math.min(...days.map(day => day.low)),
        high: Math.max(...days.map(day => day.high))
      };
    }
  }

  // Sample similar dates from the five most recent seasons with time to have archive data.
  let year = Number(today.slice(0, 4));
  if (addWeatherDays(seasonalDate(start, year), nights + 7) > addWeatherDays(today, -10)) year -= 1;
  const history = await Promise.allSettled(Array.from({ length: SEASONS_TO_SAMPLE }, async (_, index) => {
    const anniversary = seasonalDate(start, year - index);
    const rangeStart = addWeatherDays(anniversary, -7);
    const rangeEnd = addWeatherDays(anniversary, nights + 7);
    const data = await getWeatherData("https://archive-api.open-meteo.com/v1/archive", {
      ...params, start_date: rangeStart, end_date: rangeEnd, models: "era5_land"
    }, signal);
    return temperatureDays(data, rangeStart, rangeEnd);
  }));
  const seasons = history.filter(result => result.status === "fulfilled" && result.value.length === nights + 15);
  if (seasons.length < 3) throw new Error("Too few comparable seasons");
  const days = seasons.flatMap(result => result.value);
  return {
    kind: "seasonal", seasons: seasons.length,
    low: temperaturePercentile(days.map(day => day.low), 0.10),
    high: temperaturePercentile(days.map(day => day.high), 0.90)
  };
}
