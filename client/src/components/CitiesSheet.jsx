import { useState } from "react";
import { countryName } from "../lib/format";
import { SearchIcon, TrashIcon } from "./icons";
import { Sheet } from "./Sheet";
import { WeatherIcon } from "./WeatherIcon";

function SavedCity({ city, onSelect, onRemove }) {
  return (
    <li>
      <button
        type="button"
        className="saved-city"
        disabled={Boolean(city.error)}
        onClick={() => onSelect(`${city.city},${city.country}`)}
      >
        <span>
          <strong>{city.city}</strong>
          <small>
            {countryName(city.country)}, {city.error ? "clima indisponível agora" : city.description}
          </small>
        </span>
        {!city.error && (
          <>
            <WeatherIcon icon={city.icon} size={36} />
            <span className="saved-city-temperature">{city.temperature}°</span>
          </>
        )}
      </button>
      <button
        type="button"
        className="icon-button"
        aria-label={`Remover ${city.city}, ${countryName(city.country)}`}
        onClick={() => onRemove(city.id)}
      >
        <TrashIcon />
      </button>
    </li>
  );
}

export function CitiesSheet({ user, saved, onSelect, onRemove, onSignIn, onClose }) {
  const [query, setQuery] = useState("");

  function submit(event) {
    event.preventDefault();
    const city = query.trim();
    if (city) onSelect(city);
  }

  return (
    <Sheet title="Cidades" onClose={onClose}>
      <form role="search" className="search-form" onSubmit={submit}>
        <label htmlFor="city-search">Nome da cidade</label>
        <div className="search-field">
          <SearchIcon />
          <input
            id="city-search"
            type="search"
            enterKeyHint="search"
            autoComplete="off"
            autoFocus
            maxLength={100}
            placeholder="Recife, BR"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <button type="submit" className="primary-button">
          Pesquisar
        </button>
      </form>

      <h3>Salvas</h3>
      {!user && (
        <div className="sheet-empty">
          <p>Entre na sua conta para salvar cidades e ver o clima de todas de uma vez.</p>
          <button type="button" className="secondary-button" onClick={onSignIn}>
            Entrar
          </button>
        </div>
      )}
      {user && saved.status === "loading" && <p className="sheet-empty">Carregando cidades…</p>}
      {user && saved.error && (
        <p className="form-error" role="alert">
          {saved.error}
        </p>
      )}
      {user && saved.status === "ready" && saved.cities.length === 0 && (
        <p className="sheet-empty">Toque na estrela de uma cidade para salvá-la aqui.</p>
      )}
      {user && saved.cities.length > 0 && (
        <ul className="saved-cities">
          {saved.cities.map((city) => (
            <SavedCity key={city.id} city={city} onSelect={onSelect} onRemove={onRemove} />
          ))}
        </ul>
      )}
    </Sheet>
  );
}
