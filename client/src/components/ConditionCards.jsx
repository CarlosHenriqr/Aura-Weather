import { useState } from "react";
import { cityTime, compassPoint, dewPoint, windKmh } from "../lib/format";

// Acumula as voltas para a seta girar sempre pelo caminho mais curto
function useShortestTurn(degrees) {
  const [turn, setTurn] = useState(degrees);
  const delta = ((((degrees - turn) % 360) + 540) % 360) - 180;
  if (delta !== 0 && !Number.isNaN(delta)) setTurn(turn + delta);
  return turn;
}

function Compass({ degrees }) {
  // A direção informa de onde o vento vem; a seta aponta para onde ele vai
  const turn = useShortestTurn(degrees + 180);
  return (
    <svg className="compass" viewBox="4 4 72 72" aria-hidden="true">
      <circle cx="40" cy="40" r="35" />
      <path d="M40 5v6M75 40h-6M40 75v-6M5 40h6" />
      <path
        className="compass-arrow"
        style={{ transform: `rotate(${turn}deg)` }}
        d="M40 60V21M32 29l8-8 8 8"
      />
    </svg>
  );
}

function WindCard({ speed, degrees }) {
  return (
    <section className="card tile" aria-labelledby="wind-title">
      <h2 id="wind-title">Vento</h2>
      <p className="tile-value">{windKmh(speed)} km/h</p>
      {degrees !== undefined && (
        <>
          <Compass degrees={degrees} />
          <p className="tile-note">Vem do {compassPoint(degrees)}</p>
        </>
      )}
    </section>
  );
}

function SunCard({ sunrise, sunset, timezone, now }) {
  const rise = Date.parse(sunrise);
  const progress = (now - rise) / (Date.parse(sunset) - rise);
  const isUp = progress >= 0 && progress <= 1;

  return (
    <section className="card tile" aria-labelledby="sun-title">
      <h2 id="sun-title">Sol</h2>
      <svg className="sun-path" viewBox="0 0 140 78" aria-hidden="true">
        <path d="M10 70a60 60 0 0 1 120 0" />
        <path className="sun-horizon" d="M2 70h136" />
        <circle
          cx="10"
          cy="70"
          r="7"
          style={{
            transform: `rotate(${180 * Math.min(1, Math.max(0, progress))}deg)`,
            opacity: isUp ? 1 : 0,
          }}
        />
      </svg>
      <dl className="sun-times">
        <div>
          <dt>Nasce</dt>
          <dd>{cityTime(sunrise, timezone)}</dd>
        </div>
        <div>
          <dt>Se põe</dt>
          <dd>{cityTime(sunset, timezone)}</dd>
        </div>
      </dl>
    </section>
  );
}

function HumidityCard({ humidity, temperature }) {
  return (
    <section className="card tile" aria-labelledby="humidity-title">
      <h2 id="humidity-title">Umidade</h2>
      <p className="tile-value">{humidity}%</p>
      <p className="tile-note">Ponto de orvalho em {dewPoint(temperature, humidity)}°</p>
    </section>
  );
}

function AirCard({ details }) {
  const facts = [
    ["Pressão", `${details.pressure} hPa`],
    ...(details.visibility === undefined
      ? []
      : [["Visibilidade", `${(details.visibility / 1000).toLocaleString("pt-BR")} km`]]),
    ["Nuvens", `${details.cloudiness}%`],
  ];

  return (
    <section className="card tile" aria-labelledby="air-title">
      <h2 id="air-title">Atmosfera</h2>
      <dl className="air-facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export function ConditionCards({ weather, now }) {
  const { current, details } = weather;
  return (
    <div className="tiles">
      <WindCard speed={current.windSpeed} degrees={current.windDirection} />
      <SunCard {...details} now={now} />
      <HumidityCard humidity={current.humidity} temperature={current.temperature} />
      <AirCard details={details} />
    </div>
  );
}
