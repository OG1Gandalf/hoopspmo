type Props = {
  value: number; // 0..1
  size?: number;
  label: string; // shown in the centre
  sublabel?: string;
};

export function ProgressRing({ value, size = 112, label, sublabel }: Props) {
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.min(1, Math.max(0, value));

  return (
    <div
      role="img"
      aria-label={`${Math.round(clamped * 100)} percent complete`}
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" strokeWidth={stroke} className="stroke-muted" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - clamped)}
          className="stroke-primary transition-[stroke-dashoffset] duration-700"
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div className="leading-tight">
          <div className="text-xl font-extrabold tabular-nums">{label}</div>
          {sublabel ? <div className="text-[0.7rem] font-medium text-muted-foreground">{sublabel}</div> : null}
        </div>
      </div>
    </div>
  );
}
