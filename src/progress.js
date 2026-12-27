import { finish } from "./mountain.js";
import { weatherChoice } from "./weather.js";
export const goals = [
  ["First tracks", "Ride 100 m in one run", 100, (r) => r.distance >= 100],
  ["Air time", "Land a jump", 100, (r) => r.bestAir > 0],
  [
    "Into the trees",
    "Venture 70 m from the centre",
    150,
    (r) => Math.abs(r.x) >= 70,
  ],
  [
    "Gate keeper",
    "Pass 5 gates in a single descent",
    150,
    (r) => r.passed >= 5,
  ],
  ["Full throttle", "Reach 90 km/h", 200, (r) => r.top >= 90],
  ["Powder day", "Ride 500 m in snowy weather", 200, (r) => r.powder >= 500],
  ["Valley bound", "Finish a descent", 250, (r) => r.done],
  [
    "Clean line",
    "Finish with no crashes or resets",
    350,
    (r) => r.done && !r.hits,
  ],
  [
    "Slalom ace",
    "Pass all 24 gates in one descent",
    500,
    (r) => r.passed === 24,
  ],
  ["Upside down", "Land a front, back or side flip", 200, (r) => r.flips > 0],
  ["Full circle", "Land a 360° spin", 150, (r) => r.spins > 0],
  ["Combo artist", "Land two tricks in one jump", 300, (r) => r.combos > 0],
  [
    "Park regular",
    "Land five scoring jumps in one park run",
    400,
    (r) => r.park && r.landed >= 5,
  ],
  [
    "Fresh lines",
    "Ride 150 m in loose snow off the trails",
    250,
    (r) => r.offPiste >= 150,
  ],
  ["First hike", "Walk 40 m in boots or on skis", 125, (r) => r.walked >= 40],
  [
    "Above the pines",
    "Ride a gondola between stations",
    175,
    (r) => r.rides > 0,
  ],
  [
    "Sideways",
    "Snowboard 300 m in one run",
    150,
    (r) => r.boardDistance >= 300,
  ],
  ["Board style", "Land a snowboard trick", 250, (r) => r.boardTricks > 0],
  ["Air corridor", "Fly through 5 rings", 250, (r) => r.rings >= 5],
  [
    "Safe descent",
    "Complete the wingsuit course",
    350,
    (r) => r.sport === "wing" && r.done && r.d >= finish && !r.rescued,
  ],
  [
    "Pinpoint",
    "Fly through the centre of 6 rings",
    400,
    (r) => r.precision >= 6,
  ],
];
export const xp = (profile) =>
  goals.reduce(
    (sum, [, , value], i) => sum + (profile.earned.includes(i) ? value : 0),
    0,
  );
export function save(profile) {
  try {
    localStorage.setItem("jabal-v1", JSON.stringify(profile));
  } catch {}
}
export function load() {
  const initial = {
    skier: 0,
    sport: "ski",
    quality: "auto",
    activity: "normal",
    boardBest: 0,
    boardPark: 0,
    flightBest: 0,
    weather: "sunny",
    sound: true,
    ambience: 85,
    effects: 90,
    earned: [],
    best: 0,
    record: 0,
    parkBest: 0,
  };
  try {
    const { snow, weather, ...saved } =
      JSON.parse(localStorage.getItem("jabal-v1")) ?? {};
    for (const key of ["ambience", "effects"]) {
      if (!Number.isFinite(saved[key]) || saved[key] < 0 || saved[key] > 100)
        delete saved[key];
    }
    return { ...initial, ...saved, weather: weatherChoice(weather, snow) };
  } catch {
    return initial;
  }
}
export function check(r, p) {
  const unlocked = [];
  goals.forEach(([name, , points, test], i) => {
    if (r.sport === "wing" && i < 16) return;
    if (!p.earned.includes(i) && test(r)) {
      p.earned.push(i);
      unlocked.push(name + "  ·  +" + points + " XP");
    }
  });
  if (unlocked.length) save(p);
  return unlocked;
}
