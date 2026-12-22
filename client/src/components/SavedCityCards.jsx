import { capitalize, countryName } from "../lib/format";
import { TrashIcon } from "./icons";
import { WeatherIcon } from "./WeatherIcon";

function SavedCity({ city, active, onSelect, onRemove }) {
  const country = countryName(city.country);
  return (
    <li>
      <button
        type="button"
        className="card city-card"
        aria-current={active || undefined}
        disabled={Boolean(city.error)}
        onClick={() => onSelect(`${city.city},${city.country}`)}
      >
        <span>
          <span className="city-card-name">{city.city}</span>
          <span className="city-card-country">{country}</span>
        </span>
        {!city.error && (
          <>
            <WeatherIcon icon={city.icon} size={40} />
            <span className="city-card-temperature">{city.temperature}°</span>
          </>
        )}
        <span className="city-card-description">
          {city.error ? "Clima indisponível agora" : capitalize(city.description)}
        </span>
      </button>
      <button
        type="button"
        className="icon-button city-card-remove"
        aria-label={`Remover ${city.city}, ${country}`}
        onClick={() => onRemove(city.id)}
      >
        <TrashIcon />
      </button>
    </li>
  );
}

export function SavedCityCards({ cities, activeId, error, onSelect, onRemove }) {
  if (cities.length === 0 && !error) return null;

  return (
    <section aria-labelledby="saved-title">
      <h2 id="saved-title" className="section-title">
        Suas cidades
      </h2>
      {error && (
        <p className="card form-error" role="alert">
          {error}
        </p>
      )}
      <ul className="city-cards">
        {cities.map((city) => (
          <SavedCity
            key={city.id}
            city={city}
            active={city.id === activeId}
            onSelect={onSelect}
            onRemove={onRemove}
          />
        ))}
      </ul>
    </section>
  );
}
