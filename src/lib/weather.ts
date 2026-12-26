import type { DailyWeather, WeatherCache } from "./types";
import { addDaysIso, todayIso } from "./calculations";

export const WEATHER_STORAGE_KEY = "gastrack:weather:v1";

export interface ZipPreset {
  zip: string;
  cityLabel: string;
  lat: number;
  lon: number;
}

/** Built-in SE North Carolina ZIP presets so local EGS homeowners work instantly without a lookup. */
export const NC_ZIP_PRESETS: Record<string, ZipPreset> = {
  "28425": { zip: "28425", cityLabel: "Burgaw, NC", lat: 34.5513, lon: -77.9255 },
  "28401": { zip: "28401", cityLabel: "Wilmington, NC", lat: 34.2257, lon: -77.9447 },
  "28403": { zip: "28403", cityLabel: "Wilmington, NC", lat: 34.2216, lon: -77.8936 },
  "28405": { zip: "28405", cityLabel: "Wilmington, NC", lat: 34.2693, lon: -77.8569 },
  "28409": { zip: "28409", cityLabel: "Wilmington, NC", lat: 34.1427, lon: -77.8919 },
  "28411": { zip: "28411", cityLabel: "Wilmington, NC", lat: 34.2943, lon: -77.7989 },
  "28412": { zip: "28412", cityLabel: "Wilmington, NC", lat: 34.1566, lon: -77.9261 },
  "28443": { zip: "28443", cityLabel: "Hampstead, NC", lat: 34.3674, lon: -77.7105 },
  "28445": { zip: "28445", cityLabel: "Holly Ridge, NC", lat: 34.4963, lon: -77.5477 },
  "28457": { zip: "28457", cityLabel: "Rocky Point, NC", lat: 34.4357, lon: -77.8825 },
  "28435": { zip: "28435", cityLabel: "Currie, NC", lat: 34.4671, lon: -78.1008 },
  "28421": { zip: "28421", cityLabel: "Atkinson, NC", lat: 34.5288, lon: -78.1744 },
  "28451": { zip: "28451", cityLabel: "Leland, NC", lat: 34.2563, lon: -78.0447 },
  "28460": { zip: "28460", cityLabel: "Sneads Ferry, NC", lat: 34.5518, lon: -77.3944 },
  "28461": { zip: "28461", cityLabel: "Southport, NC", lat: 33.9216, lon: -78.0203 },
  "28459": { zip: "28459", cityLabel: "Shallotte, NC", lat: 33.9724, lon: -78.3856 },
  "28466": { zip: "28466", cityLabel: "Wallace, NC", lat: 34.7357, lon: -77.9944 },
  "28540": { zip: "28540", cityLabel: "Jacksonville, NC", lat: 34.7541, lon: -77.4302 },
};

export function loadWeatherCache(zip: string): WeatherCache | null {
  try {
    const raw = localStorage.getItem(WEATHER_STORAGE_KEY);
    if (!raw) return null;
    const all = JSON.parse(raw) as Record<string, WeatherCache>;
    return all[zip] ?? null;
  } catch {
    return null;
  }
}

export function saveWeatherCache(cache: WeatherCache): void {
  try {
    const raw = localStorage.getItem(WEATHER_STORAGE_KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, WeatherCache>) : {};
    all[cache.zip] = cache;
    localStorage.setItem(WEATHER_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage quota errors
  }
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 6500): Promise<any> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function resolveZipLocation(zip: string): Promise<ZipPreset | null> {
  const clean = zip.trim().slice(0, 5);
  if (!/^\d{5}$/.test(clean)) return null;
  if (NC_ZIP_PRESETS[clean]) return NC_ZIP_PRESETS[clean]!;

  const data = await fetchJsonWithTimeout(`https://api.zippopotam.us/us/${clean}`);
  const place = data?.places?.[0];
  if (!place) return null;
  const lat = Number(place.latitude);
  const lon = Number(place.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;
  const cityLabel = `${place["place name"]}, ${place["state abbreviation"]}`;
  return { zip: clean, cityLabel, lat, lon };
}

function mergeOpenMeteoDaily(
  target: Record<string, DailyWeather>,
  daily: {
    time?: string[];
    temperature_2m_mean?: (number | null)[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
  } | null,
): void {
  if (!daily?.time) return;
  for (let i = 0; i < daily.time.length; i++) {
    const date = daily.time[i];
    if (!date) continue;
    const maxF = daily.temperature_2m_max?.[i];
    const minF = daily.temperature_2m_min?.[i];
    const meanRaw = daily.temperature_2m_mean?.[i];
    const meanF =
      meanRaw !== null && meanRaw !== undefined
        ? meanRaw
        : maxF !== null && maxF !== undefined && minF !== null && minF !== undefined
          ? (maxF + minF) / 2
          : null;
    if (meanF === null || !Number.isFinite(meanF)) continue;
    target[date] = {
      date,
      meanF: Math.round(meanF * 10) / 10,
      minF: Math.round((minF ?? meanF) * 10) / 10,
      maxF: Math.round((maxF ?? meanF) * 10) / 10,
    };
  }
}

/**
 * Fetch and cache daily temperatures (°F) for a US ZIP code covering [startDate, endDate].
 * Gracefully returns cached data when offline with zero console/page errors.
 */
export async function fetchLocalWeather(
  zip: string,
  startDate: string,
  endDate: string = todayIso(),
): Promise<WeatherCache | null> {
  const cleanZip = zip.trim().slice(0, 5);
  const cached = loadWeatherCache(cleanZip);

  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return cached;
  }

  const loc = await resolveZipLocation(cleanZip);
  if (!loc) return cached;

  const days: Record<string, DailyWeather> = { ...(cached?.days ?? {}) };
  const today = todayIso();
  const safeEnd = endDate > today ? today : endDate;
  const archiveEnd = addDaysIso(today, -2);
  const safeStart = startDate < addDaysIso(today, -365) ? addDaysIso(today, -365) : startDate;

  const requests: Promise<any>[] = [];

  if (safeStart <= archiveEnd) {
    const endForArchive = safeEnd < archiveEnd ? safeEnd : archiveEnd;
    const archiveUrl =
      `https://archive-api.open-meteo.com/v1/archive?latitude=${loc.lat}&longitude=${loc.lon}` +
      `&start_date=${safeStart}&end_date=${endForArchive}` +
      `&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto`;
    requests.push(fetchJsonWithTimeout(archiveUrl));
  }

  const recentUrl =
    `https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}` +
    `&past_days=14&forecast_days=1&daily=temperature_2m_mean,temperature_2m_max,temperature_2m_min&temperature_unit=fahrenheit&timezone=auto`;
  requests.push(fetchJsonWithTimeout(recentUrl));

  const results = await Promise.all(requests);
  for (const res of results) {
    if (res?.daily) mergeOpenMeteoDaily(days, res.daily);
  }

  if (Object.keys(days).length === 0) return cached;

  const nextCache: WeatherCache = {
    zip: cleanZip,
    cityLabel: loc.cityLabel,
    lat: loc.lat,
    lon: loc.lon,
    updatedAt: new Date().toISOString(),
    days,
  };
  saveWeatherCache(nextCache);
  return nextCache;
}
