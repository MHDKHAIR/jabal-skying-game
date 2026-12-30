import {
  caves,
  caveRadius,
  caveLength,
  clamp,
  finish,
  region,
  surface,
} from "./mountain.js";
import { cable } from "./resort.js";

export const forecasts = {
  sunny: { label: "Sunny", snow: 0, wind: 0 },
  sunnyWind: { label: "Sunny & Windy", snow: 0, wind: 1 },
  snowyWind: { label: "Snowy & Windy", snow: 1, wind: 1 },
  snowy: { label: "Snowy", snow: 1, wind: 0 },
  blizzard: { label: "Blizzard", snow: 1, wind: 1, mist: 1, blizzard: 1 },
};

export function weatherChoice(value, legacySnow = false) {
  if (value === "auto" || Object.hasOwn(forecasts, value)) return value;
  return legacySnow ? "snowy" : "sunny";
}

// A region change starts a fresh race timer but keeps the weather moving.
export function weatherTime(run) {
  return run.time + run.weatherOffset;
}

function ramp(t) {
  const u = clamp(t, 0, 1);
  return u * u * (3 - 2 * u);
}

export function weatherLabel({ snow, wind, mist, blizzard }) {
  if (blizzard >= 0.5) return "Blizzard";
  if (snow >= 0.8) return "Heavy snow";
  if (snow >= 0.18) return "Snow";
  if (mist >= 0.4) return "Fog";
  return wind >= 0.5 ? "Windy" : "Clear";
}

// Sample the same moving front at a rider, a lift cabin or a map destination.
// The wind leads the cloud bank, which wraps the high peaks before snow falls.
export function forecast(choice, time = 0, point = { x: 0, d: 0 }) {
  if (choice !== "auto") return forecasts[choice];
  const { x, d, jump = 0, ride } = point;
  const y = ride ? cable(d) - 2.4 : surface(x, d) + jump;
  return stormAt(region, time, x, d, y);
}

export function stormAt(place, time, x, d, y) {
  const elevation = clamp(1 + y / 1400, 0, 1);
  const { period, valley, climb, crosswind } = place.storm;
  const arrival =
    valley +
    climb * (0.65 * (1 - d / finish) + 0.35 * elevation) +
    (crosswind * x) / place.eastPeak.x;
  // Signed seconds from the nearest crest. All bands fade out before wrap.
  const age = time - arrival;
  const t = age - period * Math.round(age / period);
  const wind =
    ramp((t + 32) / 17) * ramp((19 - t) / 20) * (0.72 + 0.28 * elevation);
  const mist =
    ramp((t + 25) / 10) * ramp((26 - t) / 14) * (0.42 + 0.38 * elevation);
  const snow =
    ramp((t + 15) / 12) * ramp((22 - t) / 16) * (0.58 + 0.42 * elevation);
  // Only the upper mountain catches the strongest part of the front.
  const blizzard =
    ramp((elevation - 0.65) / 0.25) * ramp((t + 8) / 8) * ramp((9 - t) / 8);
  return { snow, wind, mist, blizzard };
}

// Use the simulation clock so blowing snow, visibility and sound peak together.
export function gustStrength(run) {
  const time = weatherTime(run);
  return 0.78 + 0.15 * Math.sin(time * 1.45) + 0.07 * Math.sin(time * 0.63);
}

export function visibility(run, reach) {
  const wing = run.sport === "wing";
  const clear = reach + (wing ? 15 : 0);
  const cloudy = wing ? 155 : 86;
  const normal = clear + (cloudy - clear) * Math.max(run.snow, run.mist);
  if (!run.blizzard) return normal;
  // Keep nearby trail markers visible and allow more lead time in flight.
  const limit = (wing ? 140 : 76) - (wing ? 52 : 34) * gustStrength(run);
  return normal + (limit - normal) * run.blizzard;
}

export function sheltered(run) {
  return (
    !!run.ride ||
    (run.sport !== "wing" &&
      caves.some(
        (c) =>
          Math.abs(run.x - c.x) < caveRadius &&
          Math.abs(run.d - c.d) < caveLength / 2,
      ))
  );
}

// Set the initial conditions immediately. Subsequent changes reach 95% in
// six seconds. Integrate wind travel so switching modes never teleports flakes.
export function updateWeather(run, target, dt = 0) {
  const blend = dt ? 1 - Math.exp(-dt / 2) : 1;
  run.snow += (target.snow - run.snow) * blend;
  run.mist += ((target.mist ?? 0) - run.mist) * blend;
  run.blizzard += ((target.blizzard ?? 0) - run.blizzard) * blend;
  run.wind += (target.wind - run.wind) * blend;
  const gust = gustStrength(run);
  run.windTravel +=
    Math.sign(region.storm.crosswind) *
    run.wind *
    dt *
    (4 + 7 * gust + run.blizzard * 14 * gust ** 2);
  // Record the layer with the run so a replay seek never depends on render time.
  const snowfall = sheltered(run) ? 0 : run.snow;
  const rate = snowfall > run.clothingSnow ? 0.19 : 0.085 + 0.003 * run.speed;
  run.clothingSnow +=
    (snowfall - run.clothingSnow) * (1 - Math.exp(-rate * dt));
}
