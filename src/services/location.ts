import type { Coordinates } from "../types";

export type LocationErrorCode =
  | "unsupported"
  | "permission-denied"
  | "position-unavailable"
  | "timeout"
  | "unknown";

export class LocationError extends Error {
  constructor(
    message: string,
    readonly code: LocationErrorCode,
  ) {
    super(message);
    this.name = "LocationError";
  }
}

export interface LocationResult {
  coords: Coordinates;
  lowAccuracy: boolean;
}

const LOW_ACCURACY_THRESHOLD_METERS = 50;

export function getCurrentLocation(): Promise<LocationResult> {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.reject(
      new LocationError("Este navegador no ofrece acceso a la ubicación.", "unsupported"),
    );
  }

  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (
          !Number.isFinite(coords.latitude) ||
          !Number.isFinite(coords.longitude) ||
          !Number.isFinite(coords.accuracy) ||
          coords.accuracy < 0
        ) {
          reject(
            new LocationError(
              "El dispositivo devolvió una ubicación no válida.",
              "position-unavailable",
            ),
          );
          return;
        }

        resolve({
          coords: {
            lat: coords.latitude,
            lng: coords.longitude,
            accuracy: coords.accuracy,
          },
          lowAccuracy: coords.accuracy > LOW_ACCURACY_THRESHOLD_METERS,
        });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          reject(
            new LocationError(
              "Permiso de ubicación denegado. Puedes habilitarlo en los ajustes del navegador.",
              "permission-denied",
            ),
          );
        } else if (error.code === error.TIMEOUT) {
          reject(
            new LocationError(
              "La ubicación tardó demasiado. Comprueba el GPS e inténtalo de nuevo.",
              "timeout",
            ),
          );
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          reject(
            new LocationError(
              "No se pudo determinar la ubicación. Comprueba la señal GPS.",
              "position-unavailable",
            ),
          );
        } else {
          reject(new LocationError("No se pudo obtener la ubicación.", "unknown"));
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    );
  });
}
