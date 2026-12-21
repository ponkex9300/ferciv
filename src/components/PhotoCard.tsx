import { useEffect, useState } from "react";
import { reverseGeocode } from "../services/geocoding";
import { loadPhotoBlob } from "../services/storage";
import type { Photo } from "../types";
import LocationBadge from "./LocationBadge";

interface PhotoCardProps {
  photo: Photo;
  first: boolean;
  last: boolean;
  onAddressUpdate: (photoId: string, address: string) => Promise<void>;
  onDelete: (photoId: string) => Promise<void>;
  onReorder: (photoId: string, direction: "up" | "down") => Promise<void>;
}

function PhotoCard({ photo, first, last, onAddressUpdate, onDelete, onReorder }: PhotoCardProps) {
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let createdUrl: string | null = null;

    void loadPhotoBlob(photo.blobKey)
      .then((blob) => {
        if (!blob) throw new Error("No se encontró el archivo de esta fotografía.");
        createdUrl = URL.createObjectURL(blob);
        if (cancelled) URL.revokeObjectURL(createdUrl);
        else setImageUrl(createdUrl);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? `No se pudo cargar la fotografía: ${loadError.message}`
              : "No se pudo cargar la fotografía.",
          );
        }
      });

    return () => {
      cancelled = true;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [photo.blobKey]);

  async function completeAddress() {
    if (!photo.coords) return;
    setBusy(true);
    setError(null);
    try {
      const address = await reverseGeocode(photo.coords);
      if (!address) {
        setError("No se encontró una dirección para estas coordenadas.");
        return;
      }
      await onAddressUpdate(photo.id, address);
    } catch (addressError) {
      setError(
        addressError instanceof Error ? addressError.message : "No se pudo completar la dirección.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (actionError) {
      setError(
        actionError instanceof Error ? actionError.message : "No se pudo completar esta acción.",
      );
    } finally {
      setBusy(false);
    }
  }

  const takenAt = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(photo.takenAt);

  return (
    <article className="photo-card">
      <div className="photo-image-wrap">
        {imageUrl ? (
          <img
            className="photo-image"
            src={imageUrl}
            alt={`Fotografía tomada el ${takenAt}`}
            loading="lazy"
          />
        ) : (
          <div className="photo-image photo-image-placeholder" role="status">
            {error ? "No se pudo cargar la imagen" : "Cargando fotografía…"}
          </div>
        )}
        <LocationBadge coords={photo.coords} address={photo.address} />
      </div>
      <div className="photo-card-content">
        <p className="photo-date">{takenAt}</p>
        {photo.coords && !photo.address && (
          <button className="text-button" type="button" disabled={busy} onClick={completeAddress}>
            {busy ? "Buscando dirección…" : "Completar dirección"}
          </button>
        )}
        <div className="photo-actions">
          <button
            className="icon-action"
            type="button"
            aria-label="Mover fotografía antes"
            title="Mover antes"
            disabled={first || busy}
            onClick={() => void runAction(() => onReorder(photo.id, "up"))}
          >
            ↑
          </button>
          <button
            className="icon-action"
            type="button"
            aria-label="Mover fotografía después"
            title="Mover después"
            disabled={last || busy}
            onClick={() => void runAction(() => onReorder(photo.id, "down"))}
          >
            ↓
          </button>
          <button
            className="delete-button"
            type="button"
            disabled={busy}
            onClick={() => void runAction(() => onDelete(photo.id))}
          >
            Eliminar
          </button>
        </div>
        {error && (
          <p className="inline-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </article>
  );
}

export default PhotoCard;
