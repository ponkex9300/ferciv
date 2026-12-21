import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import MeasureCanvas from "../components/MeasureCanvas";
import { estimateRealLength, createManualScale } from "../services/scale";
import { getStorageErrorMessage, loadPhotoBlob } from "../services/storage";
import { useProjectStore } from "../store/useProjectStore";
import type { Measurement, Point2D } from "../types";
import type { MeasurementEstimate } from "../services/scale";

const INITIAL_TOUCH_TOLERANCE_PIXELS = 2;

function formatMeters(value: number): string {
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: 4,
  }).format(value);
}

function formatUncertainty(value: number): string {
  if (value <= 0) return "0";
  const decimalPlaces = Math.min(10, Math.max(0, 1 - Math.floor(Math.log10(value))));
  const multiplier = 10 ** decimalPlaces;
  const roundedUp = Math.ceil(value * multiplier) / multiplier;
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: decimalPlaces,
  }).format(roundedUp);
}

function Measure() {
  const project = useProjectStore((state) => state.project);
  const updatePhotoScale = useProjectStore((state) => state.updatePhotoScale);
  const addMeasurement = useProjectStore((state) => state.addMeasurement);
  const photos = project?.photos ?? [];
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [points, setPoints] = useState<Point2D[]>([]);
  const [pointTolerancePixels, setPointTolerancePixels] = useState(INITIAL_TOUCH_TOLERANCE_PIXELS);
  const [calibrationMode, setCalibrationMode] = useState(true);
  const [referenceLabel, setReferenceLabel] = useState("");
  const [referenceLengthCm, setReferenceLengthCm] = useState("");
  const [referenceUncertaintyMm, setReferenceUncertaintyMm] = useState("");
  const [measurementLabel, setMeasurementLabel] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedPhoto = photos.find((photo) => photo.id === selectedPhotoId) ?? photos[0];

  useEffect(() => {
    if (photos.length === 0) {
      setSelectedPhotoId(null);
      return;
    }
    if (!photos.some((photo) => photo.id === selectedPhotoId)) {
      setSelectedPhotoId(photos[0].id);
    }
  }, [photos, selectedPhotoId]);

  useEffect(() => {
    if (!selectedPhoto) return;
    setPoints([]);
    setPointTolerancePixels(INITIAL_TOUCH_TOLERANCE_PIXELS);
    setCalibrationMode(!selectedPhoto.scale);
    setFeedback("");
    setError(null);
  }, [selectedPhoto?.id]);

  useEffect(() => {
    if (!selectedPhoto) {
      setImageUrl(null);
      return;
    }

    let cancelled = false;
    let objectUrl: string | null = null;
    setImageError(null);
    setImageUrl(null);

    void loadPhotoBlob(selectedPhoto.blobKey)
      .then((blob) => {
        if (!blob) throw new Error("No se encontró el archivo de la fotografía.");
        objectUrl = URL.createObjectURL(blob);
        if (cancelled) URL.revokeObjectURL(objectUrl);
        else setImageUrl(objectUrl);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setImageError(getStorageErrorMessage(loadError));
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [selectedPhoto?.blobKey]);

  function addPoint(point: Point2D, tolerancePixels: number) {
    if (points.length >= 2) return;
    setPoints((current) => (current.length < 2 ? [...current, point] : current));
    setPointTolerancePixels((current) => Math.max(current, tolerancePixels));
    setError(null);
    setFeedback("");
  }

  function clearPoints() {
    setPoints([]);
    setPointTolerancePixels(INITIAL_TOUCH_TOLERANCE_PIXELS);
    setError(null);
    setFeedback("");
  }

  async function saveScale() {
    if (!selectedPhoto || points.length !== 2) return;
    if (!referenceLabel.trim() || !referenceLengthCm.trim() || !referenceUncertaintyMm.trim()) {
      setError("Completa la referencia, su longitud y su incertidumbre.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const scale = createManualScale({
        pointA: points[0],
        pointB: points[1],
        referenceLengthMeters: Number(referenceLengthCm) / 100,
        referenceLengthUncertaintyMeters: Number(referenceUncertaintyMm) / 1000,
        referenceLabel,
        pointSelectionTolerancePixels: pointTolerancePixels,
      });
      await updatePhotoScale(selectedPhoto.id, scale);
      setCalibrationMode(false);
      clearPoints();
      setFeedback(
        `Escala guardada: ${formatMeters(scale.pixelsPerMeter)} px/m. La incertidumbre de la referencia es ±${formatUncertainty(scale.referenceLengthUncertaintyMeters)} m.`,
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la escala.");
    } finally {
      setSaving(false);
    }
  }

  let estimate: MeasurementEstimate | null = null;
  let estimateError: string | null = null;
  if (selectedPhoto?.scale && !calibrationMode && points.length === 2) {
    try {
      estimate = estimateRealLength(
        points[0],
        points[1],
        selectedPhoto.scale,
        pointTolerancePixels,
      );
    } catch (calculationError) {
      estimateError =
        calculationError instanceof Error
          ? calculationError.message
          : "No se pudo estimar la medida.";
    }
  }

  async function saveMeasurement() {
    if (!selectedPhoto?.scale || !estimate || points.length !== 2) return;
    if (!measurementLabel.trim()) {
      setError("Escribe una etiqueta para identificar esta medida.");
      return;
    }

    const measurement: Measurement = {
      id: crypto.randomUUID(),
      photoId: selectedPhoto.id,
      pointA: points[0],
      pointB: points[1],
      realLengthMeters: estimate.realLengthMeters,
      uncertaintyMeters: estimate.uncertaintyMeters,
      label: measurementLabel.trim(),
    };

    setSaving(true);
    setError(null);
    try {
      await addMeasurement(measurement);
      setMeasurementLabel("");
      clearPoints();
      setFeedback(
        `${measurement.label}: ${formatMeters(measurement.realLengthMeters)} ±${formatUncertainty(measurement.uncertaintyMeters)} m.`,
      );
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la medida.");
    } finally {
      setSaving(false);
    }
  }

  if (photos.length === 0) {
    return (
      <section className="page-section">
        <p className="eyebrow">PASO 2</p>
        <h1>Escala y medidas</h1>
        <p className="lead">Primero agrega fotografías al proyecto.</p>
        <Link className="primary-button" to="/capture">
          Ir a capturar
        </Link>
      </section>
    );
  }

  const photoMeasurements =
    project?.measurements.filter((measurement) => measurement.photoId === selectedPhoto?.id) ?? [];

  return (
    <section className="page-section">
      <p className="eyebrow">PASO 2 · {project?.name}</p>
      <h1>Escala y medidas</h1>
      <p className="lead">
        Selecciona una foto, calibra una referencia conocida y marca dos puntos para medir.
      </p>

      <label className="measure-photo-select">
        Fotografía
        <select
          value={selectedPhoto?.id ?? ""}
          onChange={(event) => setSelectedPhotoId(event.currentTarget.value)}
        >
          {photos.map((photo, index) => (
            <option key={photo.id} value={photo.id}>
              Foto {index + 1} ·{" "}
              {new Intl.DateTimeFormat("es-MX", {
                dateStyle: "short",
                timeStyle: "short",
              }).format(photo.takenAt)}
            </option>
          ))}
        </select>
      </label>

      {selectedPhoto && (
        <>
          {selectedPhoto.scale && !calibrationMode && (
            <div className="scale-summary">
              <p>
                Escala calibrada con <strong>{selectedPhoto.scale.referenceLabel}</strong>:{" "}
                {formatMeters(selectedPhoto.scale.pixelsPerMeter)} px/m.
              </p>
              <p>
                Tolerancia de referencia: ±
                {formatUncertainty(selectedPhoto.scale.referenceLengthUncertaintyMeters)} m.
              </p>
              <button
                className="text-button"
                type="button"
                onClick={() => {
                  setCalibrationMode(true);
                  clearPoints();
                }}
              >
                Recalibrar escala
              </button>
            </div>
          )}

          <div className="measure-instructions">
            <strong>
              {calibrationMode
                ? "Marca los dos extremos de una referencia visible en la foto."
                : "Marca dos puntos del elemento que quieres medir."}
            </strong>
            <p>
              {calibrationMode
                ? "Usa un objeto de longitud conocida que esté en el mismo plano que lo que medirás."
                : "La medida solo es válida para elementos en el mismo plano que la referencia (por ejemplo, una pared vista de frente). La perspectiva afecta el resultado."}
            </p>
          </div>

          {imageUrl ? (
            <MeasureCanvas imageUrl={imageUrl} points={points} onAddPoint={addPoint} />
          ) : (
            <div className="empty-state" role={imageError ? "alert" : "status"}>
              {imageError ?? "Cargando fotografía…"}
            </div>
          )}

          <p className="measure-point-count" aria-live="polite">
            {points.length} de 2 puntos seleccionados. La tolerancia táctil se estima en ±2 píxeles
            de pantalla por punto y se convierte a píxeles de imagen.
          </p>

          {calibrationMode ? (
            <div className="measure-form">
              <label>
                Nombre de la referencia
                <input
                  type="text"
                  value={referenceLabel}
                  onChange={(event) => setReferenceLabel(event.currentTarget.value)}
                  placeholder="Ej. regla metálica"
                  maxLength={60}
                />
              </label>
              <div className="measure-input-row">
                <label>
                  Longitud real (cm)
                  <input
                    type="number"
                    min="0.1"
                    step="any"
                    value={referenceLengthCm}
                    onChange={(event) => setReferenceLengthCm(event.currentTarget.value)}
                    placeholder="10"
                  />
                </label>
                <label>
                  Incertidumbre (± mm)
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={referenceUncertaintyMm}
                    onChange={(event) => setReferenceUncertaintyMm(event.currentTarget.value)}
                    placeholder="1"
                  />
                </label>
              </div>
              <p className="measure-note">
                Indica la tolerancia real de la medida de referencia; no se presupone que el objeto
                tenga una longitud exacta.
              </p>
              <div className="measure-form-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={clearPoints}
                  disabled={points.length === 0 || saving}
                >
                  Borrar puntos
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => void saveScale()}
                  disabled={points.length !== 2 || saving}
                >
                  {saving ? "Guardando…" : "Calibrar escala"}
                </button>
              </div>
            </div>
          ) : (
            <div className="measure-form">
              {estimate && (
                <p className="measurement-estimate" role="status" aria-live="polite">
                  Estimación: {formatMeters(estimate.realLengthMeters)} ±
                  {formatUncertainty(estimate.uncertaintyMeters)} m
                </p>
              )}
              {estimate && (
                <label>
                  Etiqueta de la medida
                  <input
                    type="text"
                    value={measurementLabel}
                    onChange={(event) => setMeasurementLabel(event.currentTarget.value)}
                    placeholder="Ej. Largo de pared A"
                    maxLength={80}
                  />
                </label>
              )}
              <div className="measure-form-actions">
                <button
                  className="secondary-button"
                  type="button"
                  onClick={clearPoints}
                  disabled={points.length === 0 || saving}
                >
                  Borrar puntos
                </button>
                <button
                  className="primary-button"
                  type="button"
                  onClick={() => void saveMeasurement()}
                  disabled={!estimate || !measurementLabel.trim() || saving}
                >
                  {saving ? "Guardando…" : "Guardar medida"}
                </button>
              </div>
            </div>
          )}

          {(error || estimateError) && (
            <p className="inline-error" role="alert">
              {error ?? estimateError}
            </p>
          )}
          {feedback && (
            <p className="capture-feedback" role="status">
              {feedback}
            </p>
          )}

          {photoMeasurements.length > 0 && (
            <section className="saved-measurements" aria-labelledby="saved-measurements-title">
              <h2 id="saved-measurements-title">Medidas guardadas</h2>
              <ul>
                {photoMeasurements.map((measurement) => (
                  <li key={measurement.id}>
                    <span>{measurement.label}</span>
                    <strong>
                      {formatMeters(measurement.realLengthMeters)} ±
                      {formatUncertainty(measurement.uncertaintyMeters)} m
                    </strong>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </section>
  );
}

export default Measure;
