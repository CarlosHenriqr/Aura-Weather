import { describe, expect, test } from "vitest";
import {
  cityDate,
  cityTime,
  compassPoint,
  dewPoint,
  humanizeDates,
  includeCurrent,
  weekday,
  windKmh,
} from "../src/lib/format";
import { isNight, photoGrade, sceneFor, sunHeight, weatherKind } from "../src/lib/scene";

describe("formatação", () => {
  test("vento da API (m/s) vira km/h", () => expect(windKmh(4.2)).toBe(15));

  test("hora e data são as da cidade, não as do aparelho", () => {
    const now = "2026-12-22T01:30:00.000Z";
    expect(cityTime(now, -3 * 3600)).toBe("22:30");
    expect(cityDate(Date.parse(now), -3 * 3600)).toBe("2026-12-21");
    expect(cityTime(now, 9 * 3600)).toBe("10:30");
  });

  test("datas viram dias da semana", () => {
    expect(weekday("2026-12-22", "2026-12-22")).toBe("Hoje");
    expect(weekday("2026-12-23", "2026-12-22")).toBe("Quarta");
    expect(weekday("2026-12-26", "2026-12-22")).toBe("Sábado");
    expect(humanizeDates("Chuva esperada para 2026-12-23.", "2026-12-22")).toBe(
      "Chuva esperada para quarta."
    );
  });
});

describe("condições", () => {
  test("graus viram o ponto cardeal de onde o vento vem", () => {
    expect([0, 45, 100, 225, 350].map(compassPoint)).toEqual([
      "norte", "nordeste", "leste", "sudoeste", "norte",
    ]);
  });

  test("ponto de orvalho: igual à temperatura com o ar saturado, menor com o ar seco", () => {
    expect(dewPoint(20, 100)).toBe(20);
    expect(dewPoint(25, 50)).toBe(14);
  });

  test("a temperatura de agora entra na mínima e na máxima só de hoje", () => {
    const days = ["2026-12-22", "2026-12-23"].map((date) => ({ date, tempMin: -3, tempMax: 0 }));
    expect(includeCurrent(days, "2026-12-22", -4).map((d) => d.tempMin)).toEqual([-4, -3]);
    expect(includeCurrent(days, "2026-12-22", 2)[0].tempMax).toBe(2);
  });
});

describe("paisagem", () => {
  const sunrise = "2026-12-22T09:00:00Z";
  const sunset = "2026-12-22T21:00:00Z";
  const at = (time) => sunHeight(Date.parse(time), sunrise, sunset);

  test("o sol segue o nascer e o pôr da cidade", () => {
    expect(at("2026-12-22T15:00:00Z")).toBeCloseTo(1);
    expect(at(sunrise)).toBeCloseTo(0);
    expect(at(sunset)).toBeCloseTo(0);
    expect(at("2026-12-23T03:00:00Z")).toBeCloseTo(-1);
    expect(at("2026-12-22T03:00:00Z")).toBeCloseTo(-1);
  });

  test("sem nascer e pôr do sol, como no verão polar, usa um valor válido", () => {
    expect(sunHeight(Date.now(), undefined, undefined)).toBeGreaterThan(0);
  });

  test("a foto escurece à noite e perde cor com o céu fechado", () => {
    const grade = (sun, gloom) => photoGrade({ sun, gloom, mist: 0.1 });
    expect(grade(-0.8, 0).brightness).toBeLessThan(grade(0.9, 0).brightness);
    expect(grade(0.9, 0.9).saturation).toBeLessThan(grade(0.9, 0).saturation);
    expect(grade(0.9, 0)).toMatchObject({ night: 0, dusk: 0, mist: 0 });
    expect(grade(-0.8, 0)).toMatchObject({ night: 1, dusk: 0 });
  });

  test("o ícone da OpenWeather define o clima e a noite", () => {
    expect(["01d", "02n", "04d", "09d", "10n", "11d", "13d", "50d"].map(weatherKind)).toEqual([
      "clear", "partly", "cloudy", "rain", "rain", "storm", "snow", "mist",
    ]);
    expect(isNight("01n")).toBe(true);
    const scene = sceneFor({ current: { icon: "13d" }, details: { sunrise, sunset } }, Date.parse(sunset));
    expect(scene).toMatchObject({ kind: "snow", snow: 1 });
  });
});
