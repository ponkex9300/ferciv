import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ExportMenu from "../components/ExportMenu";
import PlanViewer from "../components/PlanViewer";
import { getStorageErrorMessage } from "../services/storage";
import { useProjectStore } from "../store/useProjectStore";
import type { Plan as ProjectPlan } from "../types";

const EMPTY_PLAN: ProjectPlan = { walls: [], unit: "m" };

function Plan() {
  const project = useProjectStore((state) => state.project);
  const updatePlan = useProjectStore((state) => state.updatePlan);
  const [selectedMeasurementId, setSelectedMeasurementId] = useState("");
  const [pendingMeasurementId, setPendingMeasurementId] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);

  const plan = project?.plan ?? EMPTY_PLAN;
  const measurements = project?.measurements ?? [];
  const usedMeasurementIds = new Set(plan.walls.map((wall) => wall.measurementId));
  const availableMeasurements = measurements.filter(
    (measurement) => !usedMeasurementIds.has(measurement.id),
  );
  const selectedMeasurement = availableMeasurements.find(
    (measurement) => measurement.id === selectedMeasurementId,
  );
  const pendingMeasurement = measurements.find(
    (measurement) => measurement.id === pendingMeasurementId,
  );

  useEffect(() => {
    if (
      selectedMeasurementId &&
      !availableMeasurements.some((measurement) => measurement.id === selectedMeasurementId)
    ) {
      setSelectedMeasurementId("");
    }
    if (
      pendingMeasurementId &&
      !availableMeasurements.some((measurement) => measurement.id === pendingMeasurementId)
    ) {
      setPendingMeasurementId("");
    }
  }, [availableMeasurements, pendingMeasurementId, selectedMeasurementId]);

  async function persistPlan(nextPlan: ProjectPlan, successMessage: string) {
    setBusy(true);
    setError(null);
    setFeedback("");
    try {
      await updatePlan(nextPlan);
      setFeedback(successMessage);
    } catch (saveError) {
      setError(getStorageErrorMessage(saveError));
      throw saveError;
    } finally {
      setBusy(false);
    }
  }

  async function placePlan(nextPlan: ProjectPlan): Promise<void> {
    const placed = pendingMeasurement;
    try {
      await persistPlan(
        nextPlan,
        placed ? `“${placed.label}” se añadió y conectó al plano.` : "Plano guardado.",
      );
      setPendingMeasurementId("");
    } catch {
      return;
    }
  }

  function changeUnit(unit: ProjectPlan["unit"]) {
    void persistPlan({ ...plan, unit }, `Unidad del plano: ${unit}.`).catch(() => undefined);
  }

  function undoLastSegment() {
    if (!plan.walls.length) return;
    void persistPlan(
      { ...plan, walls: plan.walls.slice(0, -1) },
      "Se deshizo el último segmento.",
    ).catch(() => undefined);
  }

  if (!project) return null;

  return (
    <section className="page-section">
      <p className="eyebrow">PASO 3 · {project.name}</p>
      <h1>Plano del proyecto</h1>
      <p className="lead">
        Añade las medidas guardadas como paredes. Arrastra para orientar cada segmento; se ajusta a
        90° y se conecta al anterior.
      </p>

      {measurements.length === 0 ? (
        <div className="empty-state" role="status">
          <span className="empty-state-icon" aria-hidden="true">
            PLANO
          </span>
          <p>Guarda medidas calibradas para comenzar a dibujar el plano.</p>
          <Link className="text-link" to="/measure">
            Ir a Escala y medidas
          </Link>
        </div>
      ) : (
        <>
          <div className="plan-controls">
            <label>
              Unidad de cotas
              <select
                value={plan.unit}
                disabled={busy}
                onChange={(event) => {
                  const unit = event.currentTarget.value;
                  if (unit === "m" || unit === "cm") changeUnit(unit);
                }}
              >
                <option value="m">Metros (m)</option>
                <option value="cm">Centímetros (cm)</option>
              </select>
            </label>
            <label>
              Medida disponible
              <select
                value={selectedMeasurementId}
                disabled={busy || availableMeasurements.length === 0}
                onChange={(event) => setSelectedMeasurementId(event.currentTarget.value)}
              >
                <option value="">Selecciona una medida</option>
                {availableMeasurements.map((measurement) => (
                  <option key={measurement.id} value={measurement.id}>
                    {measurement.label} · {measurement.realLengthMeters.toFixed(2)} ±
                    {measurement.uncertaintyMeters.toFixed(3)} m
                  </option>
                ))}
              </select>
            </label>
            <button
              className="secondary-button"
              type="button"
              disabled={!selectedMeasurement || busy}
              onClick={() => {
                if (!selectedMeasurement) return;
                setPendingMeasurementId(selectedMeasurement.id);
                setFeedback("");
                setError(null);
              }}
            >
              Añadir al plano
            </button>
            <button
              className="text-button undo-plan-button"
              type="button"
              disabled={!plan.walls.length || busy}
              onClick={undoLastSegment}
            >
              Deshacer último segmento
            </button>
          </div>

          {availableMeasurements.length === 0 && plan.walls.length > 0 && (
            <p className="measure-note plan-availability">
              Todas las medidas guardadas ya están en el plano. Puedes deshacer el último segmento
              para volver a usarlo.
            </p>
          )}

          <PlanViewer
            plan={plan}
            pendingMeasurement={pendingMeasurement ?? null}
            busy={busy}
            onPlace={placePlan}
          />

          {(error || feedback) && (
            <p
              className={error ? "inline-error" : "capture-feedback"}
              role={error ? "alert" : "status"}
            >
              {error ?? feedback}
            </p>
          )}
          {plan.walls.length > 0 && <ExportMenu project={project} plan={plan} />}
        </>
      )}
    </section>
  );
}

export default Plan;
