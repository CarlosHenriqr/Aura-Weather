// Código do ícone da OpenWeather → tipo de clima
const KINDS = {
  "01": "clear",
  "02": "partly",
  "03": "cloudy",
  "04": "cloudy",
  "09": "rain",
  10: "rain",
  11: "storm",
  13: "snow",
  50: "mist",
};

export function weatherKind(icon) {
  return KINDS[icon?.slice(0, 2)] ?? "cloudy";
}

export function isNight(icon) {
  return icon?.endsWith("n") ?? false;
}

// clouds: cobertura · gloom: quanto o céu fecha · mist: neblina · snow: neve no chão
const ATMOSPHERE = {
  clear: { clouds: 0.02, gloom: 0, mist: 0.1, snow: 0 },
  partly: { clouds: 0.5, gloom: 0.05, mist: 0.12, snow: 0 },
  cloudy: { clouds: 0.8, gloom: 0.35, mist: 0.2, snow: 0 },
  rain: { clouds: 0.95, gloom: 0.65, mist: 0.45, snow: 0 },
  storm: { clouds: 1, gloom: 0.9, mist: 0.35, snow: 0 },
  snow: { clouds: 0.85, gloom: 0.3, mist: 0.45, snow: 1 },
  mist: { clouds: 0.6, gloom: 0.3, mist: 0.95, snow: 0 },
};

// Altura do sol: 1 ao meio-dia, 0 no nascer e no pôr, -1 no meio da noite
export function sunHeight(now, sunrise, sunset) {
  const rise = Date.parse(sunrise);
  const set = Date.parse(sunset);
  const day = set - rise;
  if (!(day > 0)) return 0.7;

  if (now >= rise && now <= set) return Math.sin((Math.PI * (now - rise)) / day);
  const night = 86_400_000 - day;
  const sinceSet = now > set ? now - set : now - set + 86_400_000;
  return -Math.sin(Math.PI * Math.min(1, Math.max(0, sinceSet / night)));
}

export function sceneFor(weather, now) {
  const kind = weatherKind(weather.current.icon);
  const { sunrise, sunset } = weather.details;
  return { kind, sun: sunHeight(now, sunrise, sunset), ...ATMOSPHERE[kind] };
}

// Quanto o material dos cartões escurece a paisagem: mais em cena clara, para o texto branco continuar legível
export function materialDim({ kind, sun }) {
  return sun < 0.2 || kind === "storm" ? 0.74 : 0.56;
}

export const DEFAULT_SCENE = { kind: "partly", sun: 0.35, ...ATMOSPHERE.partly };
