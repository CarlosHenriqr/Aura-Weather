export function windKmh(metersPerSecond) {
  return Math.round(metersPerSecond * 3.6);
}

export function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const countries = new Intl.DisplayNames("pt-BR", { type: "region" });

// "CA" → "Canadá"
export function countryName(code) {
  return code ? countries.of(code) : "";
}

// Hora local da cidade, não a do aparelho
export function cityTime(isoDate, timezoneSeconds) {
  return new Date(Date.parse(isoDate) + timezoneSeconds * 1000).toISOString().slice(11, 16);
}

export function cityDate(now, timezoneSeconds) {
  return new Date(now + timezoneSeconds * 1000).toISOString().slice(0, 10);
}

export function weekday(date, today) {
  if (date === today) return "Hoje";
  const name = new Date(`${date}T12:00:00Z`).toLocaleDateString("pt-BR", {
    weekday: "long",
    timeZone: "UTC",
  });
  return capitalize(name.replace("-feira", ""));
}

// Datas AAAA-MM-DD dentro do texto dos alertas viram o dia da semana
export function humanizeDates(text, today) {
  return text.replace(/\d{4}-\d{2}-\d{2}/g, (date) => weekday(date, today).toLowerCase());
}

// A previsão de hoje só cobre as horas que faltam; a temperatura de agora também conta
export function includeCurrent(days, today, temperature) {
  return days.map((day) =>
    day.date === today
      ? {
          ...day,
          tempMin: Math.min(day.tempMin, temperature),
          tempMax: Math.max(day.tempMax, temperature),
        }
      : day
  );
}

const COMPASS = ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"];

export function compassPoint(degrees) {
  return COMPASS[Math.round(degrees / 45) % 8];
}

// Fórmula de Magnus: a temperatura em que a umidade do ar começa a condensar
export function dewPoint(temperature, humidity) {
  const gamma = Math.log(humidity / 100) + (17.62 * temperature) / (243.12 + temperature);
  return Math.round((243.12 * gamma) / (17.62 - gamma));
}
