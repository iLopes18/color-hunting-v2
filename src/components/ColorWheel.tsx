import { SLICE_ANGLE_DEG, WHEEL_SLICES } from '../lib/wheel';

interface ColorWheelProps {
  rotationDeg: number;
  isPointerTicking: boolean;
  isSpinning: boolean;
  onCenterClick?: () => void;
}

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function describeSlicePath(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, radius, startAngle);
  const end = polarToCartesian(cx, cy, radius, endAngle);
  return [
    `M ${cx} ${cy}`,
    `L ${start.x.toFixed(3)} ${start.y.toFixed(3)}`,
    `A ${radius} ${radius} 0 0 1 ${end.x.toFixed(3)} ${end.y.toFixed(3)}`,
    'Z',
  ].join(' ');
}

export function ColorWheel({
  rotationDeg,
  isPointerTicking,
  isSpinning,
  onCenterClick,
}: ColorWheelProps) {
  const size = 440;
  const cx = size / 2;
  const cy = size / 2;
  const outerBezelRadius = 204;
  const wheelRadius = 188;
  const labelRadius = 122;

  const pegAngles = Array.from({ length: 10 }, (_, idx) => idx * (360 / 10));

  return (
    <div className="relative w-full max-w-[440px] aspect-square mx-auto select-none">
      {/* Top mechanical pointer */}
      <div
        aria-hidden="true"
        className="absolute left-1/2 -top-1 z-20 -translate-x-1/2 pointer-events-none"
      >
        <div
          style={{
            transform: isPointerTicking ? 'rotate(-16deg)' : 'rotate(0deg)',
            transformOrigin: '50% 10px',
            transition: 'transform 70ms cubic-bezier(0.16, 1, 0.3, 1)',
          }}
        >
          <svg width="38" height="48" viewBox="0 0 38 48" fill="none">
            <path
              d="M19 45L6 13C4.5 9.2 7.3 5 11.4 5H26.6C30.7 5 33.5 9.2 32 13L19 45Z"
              fill="#18181B"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <circle cx="19" cy="14" r="4" fill="#F4F4F1" />
          </svg>
        </div>
      </div>

      {/* Main SVG wheel */}
      <svg
        viewBox={`0 0 ${size} ${size}`}
        className="w-full h-full drop-shadow-[0_14px_28px_rgba(24,24,27,0.12)]"
        role="img"
        aria-label="Roda das cores com 5 fatias iguais: Vermelho, Verde, Amarelo, Castanho e Branco"
      >
        {/* Outer bezel */}
        <circle cx={cx} cy={cy} r={outerBezelRadius} fill="#18181B" />
        <circle
          cx={cx}
          cy={cy}
          r={outerBezelRadius - 4}
          fill="none"
          stroke="#3F3F46"
          strokeWidth="1.5"
        />

        {/* Rotating wheel group */}
        <g
          style={{
            transform: `rotate(${rotationDeg}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            willChange: isSpinning ? 'transform' : 'auto',
          }}
        >
          {WHEEL_SLICES.map((slice, index) => {
            const startAngle = index * SLICE_ANGLE_DEG;
            const endAngle = (index + 1) * SLICE_ANGLE_DEG;
            const midAngle = startAngle + SLICE_ANGLE_DEG / 2;
            const labelPos = polarToCartesian(cx, cy, labelRadius, midAngle);
            const textRotation =
              midAngle > 90 && midAngle < 270 ? midAngle + 180 : midAngle;

            return (
              <g key={slice.id}>
                <path
                  d={describeSlicePath(cx, cy, wheelRadius, startAngle, endAngle)}
                  fill={slice.hex}
                  stroke="#18181B"
                  strokeWidth="2.5"
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill={slice.textHex}
                  textAnchor="middle"
                  dominantBaseline="central"
                  transform={`rotate(${textRotation} ${labelPos.x} ${labelPos.y})`}
                  className="font-display font-bold tracking-tight"
                  style={{ fontSize: '18px' }}
                >
                  {slice.label}
                </text>
              </g>
            );
          })}

          {/* Inner crisp border ring */}
          <circle
            cx={cx}
            cy={cy}
            r={wheelRadius}
            fill="none"
            stroke="#18181B"
            strokeWidth="3"
          />

          {/* Perimeter pegs */}
          {pegAngles.map((angle) => {
            const peg = polarToCartesian(cx, cy, outerBezelRadius - 8, angle);
            return (
              <circle
                key={angle}
                cx={peg.x}
                cy={peg.y}
                r="3.2"
                fill="#E4E4E7"
                stroke="#18181B"
                strokeWidth="1"
              />
            );
          })}
        </g>

        {/* Center hub */}
        <g
          onClick={onCenterClick}
          className={onCenterClick ? 'cursor-pointer' : undefined}
        >
          <circle
            cx={cx}
            cy={cy}
            r="34"
            fill="#18181B"
            stroke="#FFFFFF"
            strokeWidth="3"
          />
          <circle
            cx={cx}
            cy={cy}
            r="22"
            fill="none"
            stroke="#52525B"
            strokeWidth="1.2"
          />
          <circle cx={cx} cy={cy} r="6" fill="#F4F4F1" />
        </g>
      </svg>
    </div>
  );
}
