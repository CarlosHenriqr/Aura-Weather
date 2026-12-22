import { useId } from "react";
import { isNight, weatherKind } from "../lib/scene";

const CLOUD =
  "M27 78a17 17 0 0 1-1.500-33.900A25 25 0 0 1 73 38.500 20 20 0 1 1 76 78z";

const MOON = "M62 10a24 24 0 1 0 25 33A20 20 0 0 1 62 10z";

function Sun({ id, cx, cy, r }) {
  return <circle cx={cx} cy={cy} r={r} fill={`url(#${id}-sun)`} />;
}

function Precipitation({ kind }) {
  if (kind === "snow") {
    return [32, 50, 68].map((x, i) => (
      <circle key={x} cx={x} cy={i === 1 ? 94 : 88} r="3.600" fill="#f4f8fc" />
    ));
  }
  return (
    <g stroke="#8cc4f7" strokeWidth="5" strokeLinecap="round">
      <path d="m34 85-3.500 9M68 85l-3.500 9" />
      {kind === "rain" && <path d="m51 85-3.500 9" />}
    </g>
  );
}

// Formas suaves com uma leve granulação, como na referência visual
export function WeatherIcon({ icon, size = 32, label }) {
  const id = useId();
  const kind = weatherKind(icon);
  const night = isNight(icon);
  const wet = ["rain", "storm", "snow"].includes(kind);
  const grain = size > 80 ? `url(#${id}-grain)` : undefined;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 104 104"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      <defs>
        <linearGradient id={`${id}-sun`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fbd66b" />
          <stop offset="1" stopColor="#f3ac3b" />
        </linearGradient>
        <linearGradient id={`${id}-moon`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#f4f7fb" />
          <stop offset="1" stopColor="#b9c9dc" />
        </linearGradient>
        <linearGradient id={`${id}-front`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#fbfdff" />
          <stop offset="1" stopColor="#cfdae5" />
        </linearGradient>
        <linearGradient id={`${id}-back`} x1="0.200" y1="1" x2="0.900" y2="0">
          <stop stopColor="#aebccb" />
          <stop offset="1" stopColor={kind === "partly" && !night ? "#f1d9a2" : "#d3dce6"} />
        </linearGradient>
        {grain && (
          <filter id={`${id}-grain`} x="0" y="0" width="1" height="1">
            <feTurbulence type="fractalNoise" baseFrequency="1.900" numOctaves="2" seed="4" />
            <feColorMatrix values="0 0 0 0 .3  0 0 0 0 .38  0 0 0 0 .48  0 0 0 -1.500 0.900" />
            <feComposite in2="SourceGraphic" operator="in" />
            <feBlend in2="SourceGraphic" mode="multiply" />
          </filter>
        )}
      </defs>

      {kind === "clear" && !night && <Sun id={id} cx={52} cy={52} r={31} />}
      {kind === "clear" && night && (
        <path d={MOON} fill={`url(#${id}-moon)`} transform="translate(-34 -7) scale(1.350)" />
      )}

      {kind === "partly" && !night && <Sun id={id} cx={73} cy={32} r={20} />}
      {kind === "partly" && night && (
        <path d={MOON} fill={`url(#${id}-moon)`} transform="translate(19 0) scale(.850)" />
      )}

      {kind === "mist" && (
        <g stroke={`url(#${id}-front)`} strokeWidth="7" strokeLinecap="round">
          <path d="M22 34.010 74 34M14 50.010 90 50M28 66.010 84 66M20 82.010 64 82" />
        </g>
      )}

      {!["clear", "mist"].includes(kind) && (
        <g transform={wet ? "translate(0 -9)" : undefined}>
          <path
            d={CLOUD}
            fill={`url(#${id}-back)`}
            filter={grain}
            transform="translate(15 -2) scale(.880)"
          />
          <path
            d={CLOUD}
            fill={`url(#${id}-front)`}
            filter={grain}
            transform="translate(-6 24) scale(.780)"
          />
        </g>
      )}
      {wet && <Precipitation kind={kind} />}
      {kind === "storm" && (
        <path d="M54 72 43 88h9l-4 13 14-17h-9l5-12z" fill={`url(#${id}-sun)`} />
      )}
    </svg>
  );
}
