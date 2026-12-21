import type { Coordinates } from "../types";

export const GEOCODING_ATTRIBUTION_URL = "https://www.openstreetmap.org/copyright";
export const GEOCODING_ATTRIBUTION_TEXT = "© OpenStreetMap contributors";

type GeocodingErrorCode = "offline" | "network" | "http" | "timeout";

export class GeocodingError extends Error {
  constructor(
    message: string,
    readonly code: GeocodingErrorCode,
  ) {
    super(message);
    this.name = "GeocodingError";
  }
}

interface NominatimResponse {
  display_name?: unknown;
}

const addressCache = new Map<string, string>();
const pendingRequests = new Map<string, Promise<string | null>>();
let nextRequestAt = 0;

function cacheKey(coords: Coordinates): string {
  return `${coords.lat.toFixed(5)},${coords.lng.toFixed(5)}`;
}

async function respectRateLimit(): Promise<void> {
  const requestAt = Math.max(Date.now(), nextRequestAt);
  nextRequestAt = requestAt + 1100;
  const wait = requestAt - Date.now();
  if (wait > 0) {
    await new Promise<void>((resolve) => window.setTimeout(resolve, wait));
  }
}

async function requestAddress(coords: Coordinates): Promise<string | null> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    throw new GeocodingError(
      "No hay conexión. Se guardarán las coordenadas y podrás completar la dirección después.",
      "offline",
    );
  }

  await respectRateLimit();
  const url = new URL("https://nominatim.openstreetmap.org/reverse");
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(coords.lat),
    lon: String(coords.lng),
    zoom: "18",
    addressdetails: "1",
  }).toString();

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);
  try {
    // Browsers send their own User-Agent and Referer; custom User-Agent headers are forbidden.
    const response = await fetch(url, {
      signal: controller.signal,
      headers: { "Accept-Language": "es" },
    });
    if (!response.ok) {
      throw new GeocodingError(
        `El servicio de direcciones respondió con el código ${response.status}.`,
        "http",
      );
    }
    const result = (await response.json()) as NominatimResponse;
    return typeof result.display_name === "string" ? result.display_name : null;
  } catch (error) {
    if (error instanceof GeocodingError) throw error;
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new GeocodingError("La búsqueda de dirección agotó el tiempo de espera.", "timeout");
    }
    throw new GeocodingError(
      "No se pudo conectar al servicio de direcciones. Las coordenadas se conservarán.",
      "network",
    );
  } finally {
    window.clearTimeout(timeout);
  }
}

export function reverseGeocode(coords: Coordinates): Promise<string | null> {
  const key = cacheKey(coords);
  if (addressCache.has(key)) return Promise.resolve(addressCache.get(key) ?? null);

  const pending = pendingRequests.get(key);
  if (pending) return pending;

  const request = requestAddress(coords)
    .then((address) => {
      if (address) addressCache.set(key, address);
      return address;
    })
    .finally(() => {
      pendingRequests.delete(key);
    });
  pendingRequests.set(key, request);
  return request;
}
