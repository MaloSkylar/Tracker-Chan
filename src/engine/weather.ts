/**
 * Weather hook. Wired into the engine but switched off: flip WEATHER_ENABLED and plug in a
 * provider (for example Open-Meteo, which is free and needs no key) to turn it on.
 * Lines for each condition already exist in the banks (weather_rain, weather_snow, ...).
 */
export const WEATHER_ENABLED = false;

export type WeatherCondition = 'rain' | 'snow' | 'heat' | 'cold' | 'clear';

export interface WeatherProvider {
  /** Current condition near the user, or null when unknown. Never throws. */
  current(): Promise<WeatherCondition | null>;
}

export const noWeather: WeatherProvider = { current: async () => null };

let provider: WeatherProvider = noWeather;

export function setWeatherProvider(p: WeatherProvider) {
  provider = p;
}

export async function currentWeather(): Promise<WeatherCondition | null> {
  if (!WEATHER_ENABLED) return null;
  try {
    return await provider.current();
  } catch {
    return null;
  }
}
