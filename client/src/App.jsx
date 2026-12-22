import { useEffect, useMemo, useState } from "react";
import { AccountSheet } from "./components/AccountSheet";
import { ConditionCards } from "./components/ConditionCards";
import { CurrentCard } from "./components/CurrentCard";
import { AlertsCard, DaysCard, HoursCard } from "./components/ForecastCards";
import { SavedCityCards } from "./components/SavedCityCards";
import { Scenery } from "./components/Scenery";
import { Toolbar } from "./components/Toolbar";
import { useAuth } from "./hooks/useAuth";
import { useCity, useHomeCity } from "./hooks/useCity";
import { useCityPhoto } from "./hooks/useCityPhoto";
import { useCityTransition } from "./hooks/useCityTransition";
import { useSavedCities } from "./hooks/useSavedCities";
import { useWeather } from "./hooks/useWeather";
import { cityDate, cityTime, includeCurrent } from "./lib/format";
import { locateCity } from "./lib/location";
import { prefersReducedMotion } from "./lib/motion";
import { DEFAULT_SCENE, materialDim, sceneFor } from "./lib/scene";

function useNow() {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
}

function WeatherError({ error, city, onRetry, onSearch }) {
  const notFound = error.status === 404;
  return (
    <section className="card notice" role="alert">
      <h1>{notFound ? "Cidade não encontrada" : "Não foi possível carregar o clima"}</h1>
      <p>
        {notFound
          ? `Não há dados para “${city}”. Confira o nome ou acrescente a sigla do país, como “Recife, BR”.`
          : error.message}
      </p>
      <button type="button" className="primary-button" onClick={notFound ? onSearch : onRetry}>
        {notFound ? "Pesquisar outra cidade" : "Tentar novamente"}
      </button>
    </section>
  );
}

export default function App() {
  const home = useHomeCity();
  if (home) return <Dashboard home={home} />;
  return (
    <main className="app">
      <section className="card notice" role="status">
        <p>Buscando sua localização…</p>
      </section>
    </main>
  );
}

function Dashboard({ home }) {
  const [city, selectCity] = useCity(home);
  const [accountOpen, setAccountOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState(null);
  const now = useNow();
  const auth = useAuth();
  const weather = useWeather(city);
  const photo = useCityPhoto(city);
  const saved = useSavedCities(auth.user, auth.expire);

  const { data, leaving, containerRef } = useCityTransition(weather.data);
  // A paisagem começa a mudar já com os dados novos, enquanto os textos saem
  const scene = useMemo(
    () => (weather.data ? sceneFor(weather.data, now) : DEFAULT_SCENE),
    [weather.data, now]
  );
  const today = data && cityDate(now, data.details.timezone);
  const days = data && includeCurrent(data.forecast, today, data.current.temperature);
  const savedCity =
    data &&
    saved.cities.find((c) => c.city === data.current.city && c.country === data.current.country);

  useEffect(() => {
    document.title = data ? `${data.current.temperature}° em ${data.current.city}` : "Aura Weather";
  }, [data]);

  async function runSaved(action) {
    setSaving(true);
    setNotice(null);
    try {
      await action();
    } catch (err) {
      if (err.status === 401) auth.expire();
      setNotice(err.message);
    } finally {
      setSaving(false);
    }
  }

  function changeCity(next) {
    setNotice(null);
    selectCity(next);
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  }

  async function goToMyCity() {
    setLocating(true);
    setNotice(null);
    try {
      changeCity(await locateCity());
    } catch (err) {
      setNotice(err.message);
    } finally {
      setLocating(false);
    }
  }

  function toggleSaved() {
    if (!auth.user) {
      setAccountOpen(true);
      return;
    }
    runSaved(() =>
      savedCity
        ? saved.remove(savedCity.id)
        : saved.save({ cityName: data.current.city, country: data.current.country })
    );
  }

  return (
    <>
      <Scenery scene={scene} photo={photo} />

      <div className="app" style={{ "--material-dim": materialDim(scene) }}>
        <Toolbar
          user={auth.user}
          search={{ open: searchOpen, onOpenChange: setSearchOpen, onSelect: changeCity }}
          locating={locating}
          onLocate={goToMyCity}
          onAccount={() => setAccountOpen(true)}
        />

        <main aria-busy={weather.loading}>
          {notice && (
            <p className="card toast" role="alert">
              {notice}
            </p>
          )}

          {weather.error && (
            <WeatherError
              error={weather.error}
              city={city}
              onRetry={weather.retry}
              onSearch={() => setSearchOpen(true)}
            />
          )}

          {!weather.error && !data && (
            <section className="card notice" role="status">
              <p>Carregando o clima…</p>
            </section>
          )}

          {!weather.error && data && (
            <div
              ref={containerRef}
              className={`cards${weather.loading ? " is-loading" : ""}${leaving ? " is-leaving" : ""}`}
            >
              <div className="cards-column">
                <CurrentCard
                  weather={data}
                  star={{ saved: Boolean(savedCity), busy: saving || leaving, onToggle: toggleSaved }}
                  today={days.find((day) => day.date === today)}
                  localTime={cityTime(new Date(now).toISOString(), data.details.timezone)}
                />
                <AlertsCard alerts={data.alerts} today={today} />
              </div>
              <div className="cards-column">
                <HoursCard hours={data.hourly} />
                <DaysCard days={days} today={today} />
              </div>
              <ConditionCards weather={data} now={now} />
              <SavedCityCards
                cities={saved.cities}
                activeId={savedCity?.id}
                error={saved.error}
                onSelect={changeCity}
                onRemove={(id) => runSaved(() => saved.remove(id))}
              />
            </div>
          )}
        </main>
      </div>

      {accountOpen && (
        <AccountSheet auth={auth} photo={photo} onClose={() => setAccountOpen(false)} />
      )}
    </>
  );
}
