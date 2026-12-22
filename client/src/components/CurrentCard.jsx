import { capitalize, countryName } from "../lib/format";
import { StarIcon } from "./icons";
import { RollingNumber } from "./RollingNumber";
import { WeatherIcon } from "./WeatherIcon";

export function CurrentCard({ weather, star, today, localTime }) {
  const { current } = weather;

  return (
    <section className="card current" aria-labelledby="city-name">
      <header>
        <div>
          <div className="current-title">
            <h1 id="city-name">{current.city}</h1>
            <button
              type="button"
              className="icon-button"
              aria-pressed={star.saved}
              aria-label={star.saved ? "Remover das cidades salvas" : "Salvar cidade"}
              disabled={star.busy}
              onClick={star.onToggle}
            >
              <StarIcon filled={star.saved} />
            </button>
          </div>
          <p>{countryName(current.country)}</p>
          <p>Hoje, {localTime}</p>
        </div>
        <WeatherIcon icon={current.icon} size={104} />
      </header>
      <div>
        <p className="current-temperature">
          <RollingNumber value={current.temperature} />°
        </p>
        <div className="current-summary">
          <p className="current-description">{capitalize(current.description)}</p>
          {today && (
            <p>
              Máxima {today.tempMax}°, mínima {today.tempMin}°
            </p>
          )}
          <p>Sensação de {current.feelsLike}°</p>
        </div>
      </div>
    </section>
  );
}
