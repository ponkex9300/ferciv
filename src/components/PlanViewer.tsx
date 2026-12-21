import { useState } from "react";
import type { PointerEvent } from "react";
import {
  appendMeasuredSegment,
  createPlanViewport,
  getNiceScaleBarLength,
  getPlanAnchor,
  getSegmentDimensionGeometry,
} from "../services/planBuilder";
import type { Measurement, Plan, Point2D } from "../types";

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 650;

interface PlanViewerProps {
  plan: Plan;
  pendingMeasurement: Measurement | null;
  busy: boolean;
  onPlace: (plan: Plan) => Promise<void>;
}

interface DragState {
  origin: Point2D;
  current: Point2D;
  startClientX: number;
  startClientY: number;
}

function formatPlanLength(lengthMeters: number, unit: Plan["unit"]): string {
  const value = unit === "cm" ? lengthMeters * 100 : lengthMeters;
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 }).format(value);
}

function formatPlanUncertainty(uncertaintyMeters: number, unit: Plan["unit"]): string {
  const value = unit === "cm" ? uncertaintyMeters * 100 : uncertaintyMeters;
  if (value <= 0) return "0";
  const decimalPlaces = Math.min(8, Math.max(0, 1 - Math.floor(Math.log10(value))));
  const factor = 10 ** decimalPlaces;
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: decimalPlaces,
  }).format(Math.ceil(value * factor) / factor);
}

function PlanViewer({ plan, pendingMeasurement, busy, onPlace }: PlanViewerProps) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const [feedback, setFeedback] = useState("");
  const viewport = createPlanViewport(plan, VIEW_WIDTH, VIEW_HEIGHT);
  const anchor = getPlanAnchor(plan);
  const anchorView = viewport.toViewPoint(anchor);
  const scaleBarMeters = getNiceScaleBarLength(110 / viewport.scale);
  let previewPlan: Plan | null = null;

  if (drag && pendingMeasurement) {
    const target = {
      x: anchor.x + drag.current.x - drag.origin.x,
      y: anchor.y + drag.current.y - drag.origin.y,
    };
    try {
      previewPlan = appendMeasuredSegment(plan, pendingMeasurement, target, "preview");
    } catch {
      previewPlan = null;
    }
  }

  function toWorldPoint(event: PointerEvent<SVGSVGElement>): Point2D | null {
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return null;
    return viewport.fromViewPoint({
      x: ((event.clientX - bounds.left) / bounds.width) * VIEW_WIDTH,
      y: ((event.clientY - bounds.top) / bounds.height) * VIEW_HEIGHT,
    });
  }

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    if (!pendingMeasurement || busy) return;
    const point = toWorldPoint(event);
    if (!point) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    setFeedback("");
    setDrag({
      origin: point,
      current: point,
      startClientX: event.clientX,
      startClientY: event.clientY,
    });
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    if (!drag) return;
    const point = toWorldPoint(event);
    if (point) setDrag({ ...drag, current: point });
  }

  function finishDrag(event: PointerEvent<SVGSVGElement>) {
    if (!drag || !pendingMeasurement) return;
    const distanceOnScreen = Math.hypot(
      event.clientX - drag.startClientX,
      event.clientY - drag.startClientY,
    );
    if (distanceOnScreen < 10) {
      setFeedback("Arrastra al menos 10 píxeles para orientar el segmento.");
      setDrag(null);
      return;
    }

    const endPoint = toWorldPoint(event) ?? drag.current;
    const directionTarget = {
      x: anchor.x + endPoint.x - drag.origin.x,
      y: anchor.y + endPoint.y - drag.origin.y,
    };
    try {
      const nextPlan = appendMeasuredSegment(
        plan,
        pendingMeasurement,
        directionTarget,
        crypto.randomUUID(),
      );
      setDrag(null);
      void onPlace(nextPlan).catch((error: unknown) => {
        setFeedback(error instanceof Error ? error.message : "No se pudo guardar el segmento.");
      });
    } catch (error) {
      setDrag(null);
      setFeedback(error instanceof Error ? error.message : "No se pudo crear el segmento.");
    }
  }

  function cancelDrag() {
    setDrag(null);
  }

  function renderSegment(segment: Plan["walls"][number], preview = false) {
    const geometry = getSegmentDimensionGeometry(segment, viewport);
    const length = formatPlanLength(segment.lengthMeters, plan.unit);
    const uncertainty = formatPlanUncertainty(segment.uncertaintyMeters, plan.unit);
    const unitLabel = plan.unit;

    return (
      <g
        key={segment.id}
        className={preview ? "plan-segment plan-segment-preview" : "plan-segment"}
      >
        <line
          className="plan-wall"
          x1={geometry.start.x}
          y1={geometry.start.y}
          x2={geometry.end.x}
          y2={geometry.end.y}
        />
        <line
          className="plan-extension"
          x1={geometry.start.x}
          y1={geometry.start.y}
          x2={geometry.extensionStart.x}
          y2={geometry.extensionStart.y}
        />
        <line
          className="plan-extension"
          x1={geometry.end.x}
          y1={geometry.end.y}
          x2={geometry.extensionEnd.x}
          y2={geometry.extensionEnd.y}
        />
        <line
          className="plan-dimension"
          x1={geometry.dimensionStart.x}
          y1={geometry.dimensionStart.y}
          x2={geometry.dimensionEnd.x}
          y2={geometry.dimensionEnd.y}
        />
        <text
          className="plan-dimension-label"
          x={geometry.labelPoint.x}
          y={geometry.labelPoint.y - 7}
        >
          {segment.label}: {length} ±{uncertainty} {unitLabel}
        </text>
      </g>
    );
  }

  const scaleBarWidth = scaleBarMeters * viewport.scale;
  const scaleBarX = 64;
  const scaleBarY = VIEW_HEIGHT - 50;

  return (
    <div className="plan-viewer">
      <svg
        className={`plan-svg${pendingMeasurement ? " is-drawable" : ""}`}
        viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
        role="img"
        aria-label={
          pendingMeasurement
            ? "Lienzo de plano. Arrastra para orientar y añadir el segmento seleccionado."
            : "Vista del plano con segmentos y cotas."
        }
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={finishDrag}
        onPointerCancel={cancelDrag}
      >
        <defs>
          <pattern id="plan-grid" width="25" height="25" patternUnits="userSpaceOnUse">
            <path d="M 25 0 L 0 0 0 25" className="plan-grid-line" />
          </pattern>
        </defs>
        <rect className="plan-background" x="0" y="0" width={VIEW_WIDTH} height={VIEW_HEIGHT} />
        <rect
          x="0"
          y="0"
          width={VIEW_WIDTH}
          height={VIEW_HEIGHT}
          fill="url(#plan-grid)"
          pointerEvents="none"
        />
        {plan.walls.map((wall) => renderSegment(wall))}
        {previewPlan &&
          previewPlan.walls.length > plan.walls.length &&
          renderSegment(previewPlan.walls[previewPlan.walls.length - 1], true)}
        <circle className="plan-anchor" cx={anchorView.x} cy={anchorView.y} r="8" />
        <line
          className="plan-scale-bar"
          x1={scaleBarX}
          y1={scaleBarY}
          x2={scaleBarX + scaleBarWidth}
          y2={scaleBarY}
        />
        <line
          className="plan-scale-bar"
          x1={scaleBarX}
          y1={scaleBarY - 5}
          x2={scaleBarX}
          y2={scaleBarY + 5}
        />
        <line
          className="plan-scale-bar"
          x1={scaleBarX + scaleBarWidth}
          y1={scaleBarY - 5}
          x2={scaleBarX + scaleBarWidth}
          y2={scaleBarY + 5}
        />
        <text className="plan-scale-label" x={scaleBarX} y={scaleBarY + 22}>
          Escala gráfica: {formatPlanLength(scaleBarMeters, plan.unit)} {plan.unit}
        </text>
        {!pendingMeasurement && plan.walls.length === 0 && (
          <text className="plan-empty-label" x={VIEW_WIDTH / 2} y={VIEW_HEIGHT / 2}>
            Selecciona una medida para comenzar
          </text>
        )}
      </svg>
      <p className="plan-viewer-hint" role="status" aria-live="polite">
        {feedback ||
          (pendingMeasurement
            ? `Arrastra para orientar “${pendingMeasurement.label}”. Se conectará al extremo resaltado y ajustará a 90°.`
            : "Selecciona una medida para habilitar el lienzo.")}
      </p>
    </div>
  );
}

export default PlanViewer;
