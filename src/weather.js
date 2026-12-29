import { caves, caveRadius, caveLength } from "./mountain.js";

// Adjacent stages change one condition at a time, including the wrap to sun.
export const forecasts = {
  sunny: { label: "Sunny", snow: 0, wind: 0 },
  sunnyWind: { label: "Sunny & Windy", snow: 0, wind: 1 },
  snowyWind: { label: "Snowy & Windy", snow: 1, wind: 1 },
  snowy: { label: "Snowy", snow: 1, wind: 0 },
};
const stages = Object.values(forecasts);
export const stageSeconds = 25;

export function weatherChoice(value, legacySnow = false) {
  if (value === "auto" || Object.hasOwn(forecasts, value)) return value;
  return legacySnow ? "snowy" : "sunny";
}

export function forecast(choice, time = 0) {
  return choice === "auto"
    ? stages[Math.floor(time / stageSeconds) % stages.length]
    : forecasts[choice];
}

// Set the initial conditions immediately. Subsequent changes reach 95% in
// six seconds. Integrate wind travel so switching modes never teleports flakes.
export function updateWeather(run, target, dt = 0) {
  const blend = dt ? 1 - Math.exp(-dt / 2) : 1;
  run.snow += (target.snow - run.snow) * blend;
  run.wind += (target.wind - run.wind) * blend;
  run.windTravel += run.wind * dt * (9 + 2 * Math.sin(run.time * 1.45));
  // Record the layer with the run so a replay seek never depends on render time.
  const sheltered =
    run.ride ||
    (run.sport !== "wing" &&
      caves.some(
        (c) =>
          Math.abs(run.x - c.x) < caveRadius &&
          Math.abs(run.d - c.d) < caveLength / 2,
      ));
  const snowfall = sheltered ? 0 : run.snow;
  const rate = snowfall > run.clothingSnow ? 0.19 : 0.085 + 0.003 * run.speed;
  run.clothingSnow +=
    (snowfall - run.clothingSnow) * (1 - Math.exp(-rate * dt));
}
