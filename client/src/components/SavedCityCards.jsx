import { capitalize, countryName } from "../lib/format";
import { WeatherIcon } from "./WeatherIcon";

// Troca de cidade com um toque; remover e pesquisar ficam na folha Cidades
export function SavedCityCards({ cities, activeId, onSelect }) {
  const available = cities.filter((city) => !city.error);
  if (available.length === 0) return null;

  return (
    <section aria-labelledby="saved-title">
      <h2 id="saved-title" className="section-title">
        Suas cidades
      </h2>
      <ul className="city-cards">
        {available.map((city) => (
          <li key={city.id}>
            <button
              type="button"
              className="card city-card"
              aria-current={city.id === activeId || undefined}
              onClick={() => onSelect(`${city.city},${city.country}`)}
            >
              <span>
                <span className="city-card-name">{city.city}</span>
                <span className="city-card-country">{countryName(city.country)}</span>
              </span>
              <WeatherIcon icon={city.icon} size={40} />
              <span className="city-card-temperature">{city.temperature}°</span>
              <span className="city-card-description">{capitalize(city.description)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
