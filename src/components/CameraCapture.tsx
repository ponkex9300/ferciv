import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { capturePhoto, startCamera, stopCamera } from "../services/camera";
import { getCurrentLocation } from "../services/location";
import type { Coordinates } from "../types";

interface CapturedPhoto {
  blob: Blob;
  takenAt: number;
  coords: Coordinates | null;
  locationMessage: string;
}

interface CameraCaptureProps {
  onCapture: (photo: CapturedPhoto) => Promise<string>;
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Ocurrió un error inesperado al capturar la foto.";
}

function CameraCapture({ onCapture }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const activeStream = useRef<MediaStream | null>(null);
  const [cameraAvailable, setCameraAvailable] = useState(true);
  const [cameraActive, setCameraActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  useEffect(
    () => () => {
      if (activeStream.current) stopCamera(activeStream.current);
    },
    [],
  );

  async function enableCamera() {
    const video = videoRef.current;
    if (!video) {
      setCameraAvailable(false);
      return;
    }

    setCameraError(null);
    try {
      const stream = await startCamera(video);
      activeStream.current = stream;
      setCameraActive(true);
    } catch (error) {
      setCameraAvailable(false);
      setCameraError(errorMessage(error));
    }
  }

  async function saveCapture(image: Promise<Blob>, takenAt: number) {
    setBusy(true);
    setFeedback("Capturando foto y solicitando ubicación…");
    setCameraError(null);
    const location = Promise.resolve().then(getCurrentLocation);
    const [imageResult, locationResult] = await Promise.allSettled([image, location]);

    if (imageResult.status === "rejected") {
      setCameraError(errorMessage(imageResult.reason));
      setBusy(false);
      return;
    }

    let coords: Coordinates | null = null;
    let locationMessage = "";
    if (locationResult.status === "fulfilled") {
      coords = locationResult.value.coords;
      if (locationResult.value.lowAccuracy) {
        const accuracy = new Intl.NumberFormat("es-MX", { maximumFractionDigits: 1 }).format(
          coords.accuracy,
        );
        locationMessage = `La precisión GPS es baja (±${accuracy} m); se guardó el valor real.`;
      }
    } else {
      locationMessage = errorMessage(locationResult.reason);
    }

    try {
      const result = await onCapture({
        blob: imageResult.value,
        takenAt,
        coords,
        locationMessage,
      });
      setFeedback(result);
    } catch (error) {
      setCameraError(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  function takePhoto() {
    if (!videoRef.current || !cameraActive) return;
    const takenAt = Date.now();
    void saveCapture(capturePhoto(videoRef.current), takenAt);
  }

  function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setCameraError("El archivo seleccionado no es una imagen.");
      return;
    }
    void saveCapture(Promise.resolve(file), Date.now());
  }

  return (
    <div className="capture-panel">
      <div className={`camera-frame${cameraAvailable ? "" : " camera-frame-fallback"}`}>
        <video
          ref={videoRef}
          className="camera-video"
          autoPlay
          playsInline
          muted
          aria-label="Vista previa de la cámara"
        />
        {!cameraAvailable && (
          <div className="camera-placeholder">
            <span className="empty-state-icon" aria-hidden="true">
              FOTO
            </span>
            <p>Activa la cámara o selecciona una imagen del dispositivo.</p>
          </div>
        )}
      </div>
      <div className="camera-controls">
        {cameraAvailable && (
          <>
            {!cameraActive && (
              <button
                className="secondary-button"
                type="button"
                disabled={busy}
                onClick={() => void enableCamera()}
              >
                Activar cámara
              </button>
            )}
            <button
              className="primary-button"
              type="button"
              disabled={busy || !cameraActive}
              onClick={takePhoto}
            >
              {busy ? "Guardando…" : "Tomar fotografía"}
            </button>
          </>
        )}
        <button
          className="secondary-button"
          type="button"
          disabled={busy}
          onClick={() => fileInputRef.current?.click()}
        >
          Elegir foto del dispositivo
        </button>
        <input
          ref={fileInputRef}
          className="visually-hidden"
          type="file"
          accept="image/*"
          capture="environment"
          aria-label="Seleccionar o tomar una fotografía"
          onChange={chooseFile}
        />
      </div>
      <p className="camera-hint">
        Se solicitará ubicación de alta precisión al tomar cada foto. La captura continúa aunque el
        permiso GPS no esté disponible.
      </p>
      {cameraError && (
        <p className="inline-error" role="alert">
          {cameraError}
        </p>
      )}
      {feedback && (
        <p className="capture-feedback" role="status" aria-live="polite">
          {feedback}
        </p>
      )}
    </div>
  );
}

export default CameraCapture;
