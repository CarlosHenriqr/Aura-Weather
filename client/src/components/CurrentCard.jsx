import { capitalize, countryName } from "../lib/format";
import { RollingNumber } from "./RollingNumber";
import { WeatherIcon } from "./WeatherIcon";

export function CurrentCard({ weather, today, localTime }) {
  const { current } = weather;

  return (
    <section className="card current" aria-labelledby="city-name">
      <header>
        <h1 id="city-name">{current.city}</h1>
        <p>{countryName(current.country)}</p>
        <p>Hoje, {localTime}</p>
      </header>
      <div className="current-now">
        <p className="current-temperature">
          <RollingNumber value={current.temperature} />°
        </p>
        <WeatherIcon icon={current.icon} size={176} />
      </div>
      <div className="current-summary">
        <p className="current-description">{capitalize(current.description)}</p>
        {today && (
          <p>
            Máxima {today.tempMax}°, mínima {today.tempMin}°
          </p>
        )}
        <p>Sensação de {current.feelsLike}°</p>
      </div>
    </section>
  );
}
