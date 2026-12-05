import type { BurndownPoint } from "@/lib/cycle";

const W = 360;
const H = 140;
const PAD = { top: 12, right: 12, bottom: 24, left: 28 };

export function BurndownChart({ series }: { series: BurndownPoint[] }) {
  if (series.length === 0) {
    return <p className="text-sm text-muted-foreground">Add tasks to this cycle to see a burndown.</p>;
  }
  const max = Math.max(1, ...series.map((p) => Math.max(p.ideal, p.actual ?? 0)));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (series.length === 1 ? innerW / 2 : (i / (series.length - 1)) * innerW);
  const y = (value: number) => PAD.top + innerH - (value / max) * innerH;
  const ideal = series.map((p, i) => `${x(i)},${y(p.ideal)}`).join(" ");
  const actualPts = series.filter((p) => p.actual !== null);
  const actual = actualPts.map((p) => `${x(series.indexOf(p))},${y(p.actual ?? 0)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full" role="img" aria-label="Burndown of remaining tasks">
      <line x1={PAD.left} y1={PAD.top} x2={PAD.left} y2={H - PAD.bottom} className="stroke-border" strokeWidth="1" />
      <line x1={PAD.left} y1={H - PAD.bottom} x2={W - PAD.right} y2={H - PAD.bottom} className="stroke-border" strokeWidth="1" />
      <polyline fill="none" points={ideal} className="stroke-muted-foreground/50" strokeWidth="1.5" strokeDasharray="4 3" />
      {actualPts.length > 0 ? (
        <polyline fill="none" points={actual} className="stroke-primary" strokeWidth="2.5" strokeLinejoin="round" />
      ) : null}
      {actualPts.map((p) => (
        <circle
          key={p.date}
          cx={x(series.indexOf(p))}
          cy={y(p.actual ?? 0)}
          r="3"
          className="fill-primary"
        />
      ))}
      {series.map((p, i) =>
        i === 0 || i === series.length - 1 || i % Math.ceil(series.length / 7) === 0 ? (
          <text key={p.date} x={x(i)} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[10px]">
            {p.label}
          </text>
        ) : null,
      )}
      <text x={4} y={PAD.top + 4} className="fill-muted-foreground text-[10px]">
        {max}
      </text>
    </svg>
  );
}

export function VelocityChart({ points }: { points: { id: string; label: string; value: number }[] }) {
  if (points.length === 0) {
    return <p className="text-sm text-muted-foreground">Complete a cycle to start a velocity history.</p>;
  }
  const max = Math.max(1, ...points.map((p) => p.value));
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;
  const gap = 8;
  const barW = Math.max(8, (innerW - gap * (points.length - 1)) / points.length);
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-36 w-full" role="img" aria-label="Velocity, completed tasks per cycle">
      {points.map((p, i) => {
        const h = (p.value / max) * innerH;
        const bx = PAD.left + i * (barW + gap);
        return (
          <g key={p.id}>
            <rect x={bx} y={PAD.top + innerH - h} width={barW} height={h} rx="4" className="fill-primary/80" />
            <text x={bx + barW / 2} y={H - 6} textAnchor="middle" className="fill-muted-foreground text-[9px]">
              {p.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
