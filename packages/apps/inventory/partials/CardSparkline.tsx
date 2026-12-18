import { useId, useMemo } from "react";

const WIDTH = 240;
const HEIGHT = 56;
const PAD_TOP = 10;
const PAD_BOTTOM = 6;

function buildSmoothPath(points: { x: number; y: number }[]): string {
  if (points.length === 0) return "";
  if (points.length === 1) {
    return `M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)} L ${WIDTH} ${points[0]!.y.toFixed(2)}`;
  }

  let d = `M ${points[0]!.x.toFixed(2)} ${points[0]!.y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i]!;
    const p1 = points[i + 1]!;
    const midX = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C ${midX} ${p0.y.toFixed(2)}, ${midX} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

/** Subtle reactive area-line sparkline positioned in a KPI card's background. */
export function CardSparkline({
  values,
  color = "var(--chart-1)",
}: {
  values: readonly number[];
  color?: string;
}) {
  const gradId = useId().replace(/:/g, "");

  const { linePath, areaPath, lastPoint, hasSignal } = useMemo(() => {
    const clean = values.map((v) => (Number.isFinite(v) ? v : 0));
    const usable =
      clean.length >= 2
        ? clean
        : clean.length === 1
          ? [clean[0]!, clean[0]!]
          : [0, 0];

    const minVal = Math.min(...usable);
    const maxVal = Math.max(...usable);
    const span = maxVal - minVal;
    const anyNonZero = usable.some((v) => v !== 0);
    const usableHeight = HEIGHT - PAD_TOP - PAD_BOTTOM;

    const pts = usable.map((val, idx) => {
      const x = (idx / (usable.length - 1)) * WIDTH;
      let y: number;
      if (!anyNonZero) {
        // Flat baseline at bottom when there is no recorded activity yet
        y = HEIGHT - PAD_BOTTOM;
      } else if (span === 0) {
        // Constant non-zero value stays suspended nicely mid-height
        y = PAD_TOP + usableHeight * 0.45;
      } else {
        const normalized = (val - minVal) / span;
        y = HEIGHT - PAD_BOTTOM - normalized * usableHeight;
      }
      return { x, y };
    });

    const line = buildSmoothPath(pts);
    const first = pts[0]!;
    const last = pts[pts.length - 1]!;
    const area = `${line} L ${last.x.toFixed(2)} ${HEIGHT} L ${first.x.toFixed(2)} ${HEIGHT} Z`;

    return {
      linePath: line,
      areaPath: area,
      lastPoint: last,
      hasSignal: anyNonZero,
    };
  }, [values]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-0 z-0 h-11 overflow-hidden"
    >
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        preserveAspectRatio="none"
        className="size-full"
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop
              offset="0%"
              stopColor={color}
              stopOpacity={hasSignal ? 0.16 : 0.05}
            />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>

        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth={1.6}
          strokeOpacity={hasSignal ? 0.45 : 0.16}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        {hasSignal && (
          <circle
            cx={lastPoint.x}
            cy={lastPoint.y}
            r={2.2}
            fill={color}
            fillOpacity={0.8}
          />
        )}
      </svg>
    </div>
  );
}
