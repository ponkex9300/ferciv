import Drawing from "dxf-writer";
import {
  createPlanViewport,
  getNiceScaleBarLength,
  getPlanBounds,
  getSegmentDimensionGeometry,
} from "./planBuilder";
import type { Plan, Project, Segment } from "../types";

export interface PlanExportMetadata {
  projectName: string;
  createdAt: number;
  location: string;
}

function formatValue(value: number, unit: Plan["unit"]): string {
  const converted = unit === "cm" ? value * 100 : value;
  return new Intl.NumberFormat("es-MX", { maximumFractionDigits: 2 }).format(converted);
}

function formatUncertainty(value: number, unit: Plan["unit"]): string {
  const converted = unit === "cm" ? value * 100 : value;
  if (converted <= 0) return "0";
  const decimalPlaces = Math.min(8, Math.max(0, 1 - Math.floor(Math.log10(converted))));
  const factor = 10 ** decimalPlaces;
  return new Intl.NumberFormat("es-MX", {
    maximumFractionDigits: decimalPlaces,
  }).format(Math.ceil(converted * factor) / factor);
}

function dimensionLabel(segment: Segment, unit: Plan["unit"]): string {
  return `${segment.label}: ${formatValue(segment.lengthMeters, unit)} ±${formatUncertainty(segment.uncertaintyMeters, unit)} ${unit}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function getProjectExportMetadata(project: Project): PlanExportMetadata {
  const locatedPhoto = project.photos.find((photo) => photo.address || photo.coords);
  let location = "Sin ubicación registrada";
  if (locatedPhoto?.address) {
    location = locatedPhoto.address;
  } else if (locatedPhoto?.coords) {
    const { lat, lng, accuracy } = locatedPhoto.coords;
    location = `${lat.toFixed(6)}, ${lng.toFixed(6)} (precisión GPS ±${Math.ceil(accuracy)} m)`;
  }

  return {
    projectName: project.name,
    createdAt: project.createdAt,
    location,
  };
}

export function createPlanSvg(plan: Plan, metadata: PlanExportMetadata): Blob {
  const width = 1000;
  const height = 700;
  const viewport = createPlanViewport(plan, width, height - 50, 60);
  const date = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
  }).format(metadata.createdAt);
  const walls = plan.walls
    .map((segment) => {
      const dimension = getSegmentDimensionGeometry(segment, viewport);
      return `
        <line x1="${dimension.start.x}" y1="${dimension.start.y}" x2="${dimension.end.x}" y2="${dimension.end.y}" class="wall"/>
        <line x1="${dimension.start.x}" y1="${dimension.start.y}" x2="${dimension.extensionStart.x}" y2="${dimension.extensionStart.y}" class="extension"/>
        <line x1="${dimension.end.x}" y1="${dimension.end.y}" x2="${dimension.extensionEnd.x}" y2="${dimension.extensionEnd.y}" class="extension"/>
        <line x1="${dimension.dimensionStart.x}" y1="${dimension.dimensionStart.y}" x2="${dimension.dimensionEnd.x}" y2="${dimension.dimensionEnd.y}" class="dimension"/>
        <text x="${dimension.labelPoint.x}" y="${dimension.labelPoint.y - 8}" class="dimension-label">${escapeXml(dimensionLabel(segment, plan.unit))}</text>
      `;
    })
    .join("");
  const scaleBarMeters = getNiceScaleBarLength(110 / viewport.scale);
  const scaleBarWidth = scaleBarMeters * viewport.scale;
  const scaleBarY = height - 34;
  const scaleBarX = 64;

  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <title>${escapeXml(metadata.projectName)} — Plano</title>
  <desc>Plano con cotas e incertidumbre estimada. Unidad: ${plan.unit}.</desc>
  <style>
    text { font-family: Arial, sans-serif; fill: #172032; }
    .wall { stroke: #172032; stroke-width: 4; fill: none; }
    .extension { stroke: #8893a3; stroke-width: 1.5; }
    .dimension { stroke: #846500; stroke-width: 1.5; }
    .dimension-label { font-size: 15px; text-anchor: middle; }
  </style>
  <rect width="100%" height="100%" fill="#ffffff"/>
  <text x="50" y="34" font-size="24" font-weight="700">${escapeXml(metadata.projectName)}</text>
  <text x="50" y="55" font-size="13">Fecha: ${escapeXml(date)} · Ubicación de referencia: ${escapeXml(metadata.location)}</text>
  ${walls}
  <line x1="${scaleBarX}" y1="${scaleBarY}" x2="${scaleBarX + scaleBarWidth}" y2="${scaleBarY}" stroke="#172032" stroke-width="3"/>
  <line x1="${scaleBarX}" y1="${scaleBarY - 5}" x2="${scaleBarX}" y2="${scaleBarY + 5}" stroke="#172032" stroke-width="2"/>
  <line x1="${scaleBarX + scaleBarWidth}" y1="${scaleBarY - 5}" x2="${scaleBarX + scaleBarWidth}" y2="${scaleBarY + 5}" stroke="#172032" stroke-width="2"/>
  <text x="${scaleBarX}" y="${scaleBarY + 22}" font-size="13">Escala gráfica: ${escapeXml(formatValue(scaleBarMeters, plan.unit))} ${plan.unit}</text>
</svg>`;

  return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
}

export async function createPlanPdf(plan: Plan, metadata: PlanExportMetadata): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const document = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const pageWidth = document.internal.pageSize.getWidth();
  const pageHeight = document.internal.pageSize.getHeight();
  const date = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "long",
  }).format(metadata.createdAt);

  document.setFont("helvetica", "bold");
  document.setFontSize(18);
  document.text(metadata.projectName, 18, 16);
  document.setFont("helvetica", "normal");
  document.setFontSize(9);
  document.text(`Fecha: ${date}`, 18, 23);
  const locationLines = document.splitTextToSize(
    `Ubicación de referencia: ${metadata.location}`,
    pageWidth - 36,
  );
  document.text(locationLines, 18, 30);
  document.setFontSize(8);
  document.text(`Unidad: ${plan.unit}`, pageWidth - 18, 23, {
    align: "right",
  });

  const drawingTop = 42 + Math.max(0, locationLines.length - 1) * 4;
  const drawingHeight = pageHeight - drawingTop - 34;
  const drawingWidth = pageWidth - 36;
  const viewport = createPlanViewport(plan, drawingWidth, drawingHeight, 24);
  const offsetX = 18;
  const offsetY = drawingTop;

  document.setDrawColor(23, 32, 50);
  document.setLineWidth(0.8);
  for (const segment of plan.walls) {
    const dimension = getSegmentDimensionGeometry(segment, viewport, 14);
    document.setLineWidth(1.2);
    document.line(
      offsetX + dimension.start.x,
      offsetY + dimension.start.y,
      offsetX + dimension.end.x,
      offsetY + dimension.end.y,
    );
    document.setDrawColor(132, 101, 0);
    document.setLineWidth(0.25);
    document.line(
      offsetX + dimension.start.x,
      offsetY + dimension.start.y,
      offsetX + dimension.extensionStart.x,
      offsetY + dimension.extensionStart.y,
    );
    document.line(
      offsetX + dimension.end.x,
      offsetY + dimension.end.y,
      offsetX + dimension.extensionEnd.x,
      offsetY + dimension.extensionEnd.y,
    );
    document.line(
      offsetX + dimension.dimensionStart.x,
      offsetY + dimension.dimensionStart.y,
      offsetX + dimension.dimensionEnd.x,
      offsetY + dimension.dimensionEnd.y,
    );
    document.setTextColor(23, 32, 50);
    document.setFontSize(7);
    document.text(
      dimensionLabel(segment, plan.unit),
      offsetX + dimension.labelPoint.x,
      offsetY + dimension.labelPoint.y - 2,
      { align: "center" },
    );
    document.setDrawColor(23, 32, 50);
  }

  const scaleBarMeters = getNiceScaleBarLength(42 / viewport.scale);
  const scaleBarWidth = scaleBarMeters * viewport.scale;
  const scaleBarX = 20;
  const scaleBarY = pageHeight - 22;
  document.setLineWidth(0.8);
  document.line(scaleBarX, scaleBarY, scaleBarX + scaleBarWidth, scaleBarY);
  document.line(scaleBarX, scaleBarY - 2, scaleBarX, scaleBarY + 2);
  document.line(scaleBarX + scaleBarWidth, scaleBarY - 2, scaleBarX + scaleBarWidth, scaleBarY + 2);
  document.setFontSize(8);
  document.text(
    `Escala gráfica: ${formatValue(scaleBarMeters, plan.unit)} ${plan.unit}`,
    scaleBarX,
    scaleBarY + 6,
  );
  return document.output("blob");
}

export function createPlanDxf(plan: Plan, metadata: PlanExportMetadata): Blob {
  const drawing = new Drawing();
  drawing.setUnits("Meters");
  drawing.addLayer("Walls", Drawing.ACI.WHITE, "CONTINUOUS");
  drawing.addLayer("Dimensions", Drawing.ACI.YELLOW, "CONTINUOUS");
  drawing.addLayer("Metadata", Drawing.ACI.CYAN, "CONTINUOUS");

  drawing.setActiveLayer("Walls");
  for (const segment of plan.walls) {
    drawing.drawLine(segment.start.x, segment.start.y, segment.end.x, segment.end.y);
  }

  const bounds = getPlanBounds(plan);
  const span = Math.max(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);
  const offset = Math.max(span * 0.035, 0.1);
  const textHeight = Math.max(span * 0.02, 0.08);
  drawing.setActiveLayer("Dimensions");
  for (const segment of plan.walls) {
    const dx = segment.end.x - segment.start.x;
    const dy = segment.end.y - segment.start.y;
    const length = Math.hypot(dx, dy);
    const normal = length > 0 ? { x: -dy / length, y: dx / length } : { x: 0, y: 1 };
    const dimensionStart = {
      x: segment.start.x + normal.x * offset,
      y: segment.start.y + normal.y * offset,
    };
    const dimensionEnd = {
      x: segment.end.x + normal.x * offset,
      y: segment.end.y + normal.y * offset,
    };
    drawing.drawLine(segment.start.x, segment.start.y, dimensionStart.x, dimensionStart.y);
    drawing.drawLine(segment.end.x, segment.end.y, dimensionEnd.x, dimensionEnd.y);
    drawing.drawLine(dimensionStart.x, dimensionStart.y, dimensionEnd.x, dimensionEnd.y);
    drawing.drawText(
      (dimensionStart.x + dimensionEnd.x) / 2,
      (dimensionStart.y + dimensionEnd.y) / 2 + textHeight,
      textHeight,
      0,
      `${segment.label}: ${formatValue(segment.lengthMeters, plan.unit)} +/- ${formatUncertainty(segment.uncertaintyMeters, plan.unit)} ${plan.unit}`,
      "center",
      "middle",
    );
  }

  drawing.setActiveLayer("Metadata");
  drawing.drawText(bounds.minX, bounds.maxY + offset * 2, textHeight, 0, metadata.projectName);
  drawing.drawText(
    bounds.minX,
    bounds.maxY + offset,
    textHeight,
    0,
    `Ubicación: ${metadata.location}`,
  );
  return new Blob([drawing.toDxfString()], {
    type: "application/dxf;charset=utf-8",
  });
}
