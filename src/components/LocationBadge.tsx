import type { Coordinates } from "../types";

interface LocationBadgeProps {
  coords: Coordinates | null;
  address: string | null;
}

function LocationBadge({ coords, address }: LocationBadgeProps) {
  if (!coords) {
    return <span className="location-badge">Ubicación no disponible</span>;
  }

  const latitude = coords.lat.toFixed(6);
  const longitude = coords.lng.toFixed(6);
  const accuracy = new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: coords.accuracy < 10 ? 1 : 0,
  }).format(coords.accuracy);

  return (
    <span className="location-badge">
      {address && <span className="location-address">{address}</span>}
      <span>
        {latitude}, {longitude}
      </span>
      <span>Precisión GPS: ±{accuracy} m</span>
    </span>
  );
}

export default LocationBadge;
