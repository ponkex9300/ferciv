import { useState } from "react";
import {
  createPlanDxf,
  createPlanPdf,
  createPlanSvg,
  getProjectExportMetadata,
} from "../services/exporters";
import type { Plan, Project } from "../types";

interface ExportMenuProps {
  project: Project;
  plan: Plan;
}

type ExportFormat = "svg" | "pdf" | "dxf";

const formatLabels: Record<ExportFormat, string> = {
  svg: "SVG",
  pdf: "PDF",
  dxf: "DXF",
};

function safeFilename(value: string): string {
  return (
    value
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase() || "proyecto"
  );
}

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.style.display = "none";
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function ExportMenu({ project, plan }: ExportMenuProps) {
  const [exporting, setExporting] = useState<ExportFormat | null>(null);
  const [feedback, setFeedback] = useState("");
  const [error, setError] = useState<string | null>(null);
  const canExport = plan.walls.length > 0;

  async function exportFile(format: ExportFormat) {
    if (!canExport) return;
    setExporting(format);
    setFeedback("");
    setError(null);
    try {
      const metadata = getProjectExportMetadata(project);
      const blob =
        format === "svg"
          ? createPlanSvg(plan, metadata)
          : format === "pdf"
            ? await createPlanPdf(plan, metadata)
            : createPlanDxf(plan, metadata);
      downloadBlob(blob, `${safeFilename(project.name)}-plano.${format}`);
      setFeedback(`Plano exportado en formato ${formatLabels[format]}.`);
    } catch (exportError) {
      setError(
        exportError instanceof Error
          ? exportError.message
          : `No se pudo exportar el plano en ${formatLabels[format]}.`,
      );
    } finally {
      setExporting(null);
    }
  }

  return (
    <section className="export-menu" aria-labelledby="export-menu-title">
      <div>
        <p className="eyebrow">ARCHIVOS</p>
        <h2 id="export-menu-title">Exportar plano</h2>
        <p>Descarga las cotas, la escala gráfica y la incertidumbre estimada.</p>
      </div>
      <div className="export-buttons">
        {(["svg", "pdf", "dxf"] as const).map((format) => (
          <button
            className="secondary-button"
            key={format}
            type="button"
            disabled={!canExport || exporting !== null}
            onClick={() => void exportFile(format)}
          >
            {exporting === format
              ? `Preparando ${formatLabels[format]}…`
              : `Descargar ${formatLabels[format]}`}
          </button>
        ))}
      </div>
      {error && (
        <p className="inline-error" role="alert">
          {error}
        </p>
      )}
      {feedback && (
        <p className="capture-feedback" role="status">
          {feedback}
        </p>
      )}
    </section>
  );
}

export default ExportMenu;
