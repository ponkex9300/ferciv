import { useEffect, useRef, useState } from "react";
import type { PointerEvent } from "react";
import type { Point2D } from "../types";

interface MeasureCanvasProps {
  imageUrl: string;
  points: Point2D[];
  onAddPoint: (point: Point2D, tolerancePixels: number) => void;
}

interface ImageSize {
  width: number;
  height: number;
}

function MeasureCanvas({ imageUrl, points, onAddPoint }: MeasureCanvasProps) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [imageSize, setImageSize] = useState<ImageSize | null>(null);
  const [displayWidth, setDisplayWidth] = useState(0);

  useEffect(() => {
    setImageSize(null);
    setDisplayWidth(0);
  }, [imageUrl]);

  useEffect(() => {
    function updateDisplayWidth() {
      setDisplayWidth(imageRef.current?.getBoundingClientRect().width ?? 0);
    }

    window.addEventListener("resize", updateDisplayWidth);
    return () => window.removeEventListener("resize", updateDisplayWidth);
  }, []);

  function addPoint(event: PointerEvent<SVGSVGElement>, position?: Point2D): void {
    if (!imageSize) return;
    event.preventDefault();
    const bounds = event.currentTarget.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const point = position ?? {
      x: ((event.clientX - bounds.left) / bounds.width) * imageSize.width,
      y: ((event.clientY - bounds.top) / bounds.height) * imageSize.height,
    };
    const clampedPoint = {
      x: Math.max(0, Math.min(imageSize.width, point.x)),
      y: Math.max(0, Math.min(imageSize.height, point.y)),
    };
    const tolerancePixels = (2 * imageSize.width) / bounds.width;
    onAddPoint(clampedPoint, tolerancePixels);
  }

  const displayScale = imageSize && displayWidth > 0 ? imageSize.width / displayWidth : 1;

  return (
    <div className="measure-canvas">
      <img
        ref={imageRef}
        src={imageUrl}
        alt="Fotografía para calibrar escala o marcar una medida"
        onLoad={(event) => {
          setImageSize({
            width: event.currentTarget.naturalWidth,
            height: event.currentTarget.naturalHeight,
          });
          setDisplayWidth(event.currentTarget.getBoundingClientRect().width);
        }}
      />
      {imageSize && (
        <svg
          className="measure-overlay"
          viewBox={`0 0 ${imageSize.width} ${imageSize.height}`}
          preserveAspectRatio="none"
          aria-label="Área táctil para marcar puntos sobre la fotografía"
          role="img"
          onPointerDown={addPoint}
        >
          {points.length === 2 && (
            <line
              className="measure-line"
              x1={points[0].x}
              y1={points[0].y}
              x2={points[1].x}
              y2={points[1].y}
            />
          )}
          {points.map((point, index) => (
            <g key={`${point.x}-${point.y}-${index}`}>
              <circle className="measure-point" cx={point.x} cy={point.y} r={10 * displayScale} />
              <text
                className="measure-point-label"
                x={point.x}
                y={point.y}
                fontSize={12 * displayScale}
              >
                {index === 0 ? "A" : "B"}
              </text>
            </g>
          ))}
        </svg>
      )}
      {!imageSize && (
        <p className="measure-image-loading" role="status">
          Cargando fotografía…
        </p>
      )}
    </div>
  );
}

export default MeasureCanvas;
