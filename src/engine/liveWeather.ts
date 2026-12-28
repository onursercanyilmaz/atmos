import { LiveWeatherResult, ThemeId } from '../types';

/**
 * Maps WMO weather interpretation code (Open-Meteo) to an Atmos theme.
 */
export function mapWmoToTheme(code: number, isDay: boolean): ThemeId {
  // Snowfall / Snow grains / Snow showers
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return 'snow';
  }
  // Drizzle / Rain / Freezing rain / Rain showers / Thunderstorm
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) {
    return 'rain';
  }
  // Clear night -> calm fireflies
  if (!isDay && code <= 2) {
    return 'fireflies';
  }
  // Fog / overcast day -> gentle sakura/autumn vibe
  if (code === 45 || code === 48) {
    return 'autumn';
  }
  return isDay ? 'sakura' : 'fireflies';
}

export function normalizeWind(windKmh: number): number {
  // Map 0..45 km/h to 0..1 gentle Atmos wind
  return Number(Math.max(-1, Math.min(1, windKmh / 45)).toFixed(2));
}

export async function fetchLiveWeatherByCity(cityQuery: string): Promise<LiveWeatherResult | null> {
  const query = cityQuery.trim();
  if (!query) return null;

  try {
    const geoUrl = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`;
    const geoRes = await fetch(geoUrl);
    if (!geoRes.ok) return null;
    const geoData = (await geoRes.json()) as {
      results?: { name: string; latitude: number; longitude: number }[];
    };
    const place = geoData.results?.[0];
    if (!place) return null;

    const wxUrl = `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,is_day,weather_code,wind_speed_10m`;
    const wxRes = await fetch(wxUrl);
    if (!wxRes.ok) return null;
    const wxData = (await wxRes.json()) as {
      current?: {
        temperature_2m: number;
        is_day: number;
        weather_code: number;
        wind_speed_10m: number;
      };
    };
    const cur = wxData.current;
    if (!cur) return null;

    const isDay = cur.is_day === 1;
    return {
      city: place.name,
      temperatureC: cur.temperature_2m,
      windKmh: cur.wind_speed_10m,
      weatherCode: cur.weather_code,
      isDay,
      suggestedTheme: mapWmoToTheme(cur.weather_code, isDay),
      suggestedWind: normalizeWind(cur.wind_speed_10m),
    };
  } catch {
    return null;
  }
}
