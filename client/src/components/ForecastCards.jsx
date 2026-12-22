import { capitalize, humanizeDates, weekday } from "../lib/format";
import { AlertIcon } from "./icons";
import { WeatherIcon } from "./WeatherIcon";

function Alerts({ alerts, today }) {
  return (
    <ul className="alerts">
      {alerts.map((alert) => (
        <li key={alert.type}>
          <AlertIcon />
          <div>
            <strong>{alert.title}</strong>
            <p>{humanizeDates(alert.message, today)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Hours({ hours }) {
  const anyRain = hours.some((hour) => hour.precipitation > 0);
  return (
    // Rolável com o teclado quando não cabe na tela
    <ol className="hours" tabIndex={0} aria-label="Próximas 24 horas">
      {hours.map((hour) => (
        <li key={hour.time}>
          <span>{hour.localTime}</span>
          <WeatherIcon icon={hour.icon} size={38} label={hour.description} />
          <strong>{hour.temperature}°</strong>
          {anyRain && (
            <span className="hours-rain">
              {hour.precipitation > 0 && (
                <>
                  <span className="visually-hidden">Chance de chuva: </span>
                  {hour.precipitation}%
                </>
              )}
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

function Days({ days, today }) {
  const min = Math.min(...days.map((d) => d.tempMin));
  const range = Math.max(...days.map((d) => d.tempMax)) - min || 1;

  return (
    <ol className="days">
      {days.map((day) => (
        <li key={day.date}>
          <span className="days-name">{weekday(day.date, today)}</span>
          <WeatherIcon icon={day.icon} size={34} label={capitalize(day.description)} />
          <span className="days-min">
            <span className="visually-hidden">Mínima </span>
            {day.tempMin}°
          </span>
          <span className="days-range" aria-hidden="true">
            <span
              style={{
                left: `${((day.tempMin - min) / range) * 100}%`,
                right: `${100 - ((day.tempMax - min) / range) * 100}%`,
              }}
            />
          </span>
          <span className="days-max">
            <span className="visually-hidden">Máxima </span>
            {day.tempMax}°
          </span>
        </li>
      ))}
    </ol>
  );
}

export function AlertsCard({ alerts, today }) {
  if (alerts.length === 0) return null;
  return (
    <section className="card" aria-label="Alertas">
      <Alerts alerts={alerts} today={today} />
    </section>
  );
}

export function HoursCard({ hours }) {
  return (
    <section className="card" aria-labelledby="hours-title">
      <h2 id="hours-title">Próximas 24 horas</h2>
      <Hours hours={hours} />
    </section>
  );
}

export function DaysCard({ days, today }) {
  return (
    <section className="card days-card" aria-labelledby="days-title">
      <h2 id="days-title">Próximos dias</h2>
      <Days days={days} today={today} />
    </section>
  );
}
