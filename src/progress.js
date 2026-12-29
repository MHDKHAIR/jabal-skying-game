import { weatherChoice } from "./weather.js";
import { dayMinutes, rates, startMinute } from "./daylight.js";
import { regionById, regions, zermatt } from "./regions.js";
import { eastPeak, region } from "./mountain.js";
import { discoverySites, unlocked } from "./resort.js";
export const goals = [
  ["First tracks", "Ride 100 m in one run", 100, (r) => r.distance >= 100],
  ["Air time", "Land a jump", 100, (r) => r.bestAir > 0],
  [
    "Into the trees",
    "Venture 70 m from either summit line",
    150,
    (r) => Math.min(Math.abs(r.x), Math.abs(r.x - eastPeak.x)) >= 70,
  ],
  [
    "Gate keeper",
    "Pass 5 gates in a single descent",
    150,
    (r) => r.passed >= 5,
  ],
  ["Full throttle", "Reach 90 km/h", 200, (r) => r.top >= 90],
  ["Powder day", "Ride 500 m in snowy weather", 200, (r) => r.powder >= 500],
  ["Valley bound", "Finish a descent", 250, (r) => !!r.downhillResult],
  [
    "Clean line",
    "Finish with no crashes or resets",
    350,
    (r) => r.downhillResult?.clean,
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
    (r) => r.parkLandings >= 5,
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
    (r) => r.flightResult?.complete,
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
export function discover(r, profile) {
  if (r.air || r.ride || r.stun || r.sport === "wing") return;
  for (const site of discoverySites) {
    const point = site.visit ?? site;
    if (
      Math.abs(point.d - r.d) > 12 ||
      Math.hypot(point.x - r.x, point.d - r.d) > 12 ||
      unlocked(site, profile)
    )
      continue;
    profile.discoveries ??= {};
    (profile.discoveries[region.id] ??= []).push(site.id);
    save(profile);
    return site;
  }
}
// Leave legacy Zermatt scores in place so old profiles remain readable.
const emptyRecords = {
  boardTime4800: 0,
  skiTime4800: 0,
  boardPark: 0,
  flightBest: 0,
  record: 0,
  parkBest: 0,
};
export function recordsFor(profile) {
  const selected = regionById(profile.region);
  if (selected === zermatt) return profile;
  profile.regionalRecords ??= {};
  return (profile.regionalRecords[selected.id] ??= { ...emptyRecords });
}
export function load() {
  const initial = {
    skier: 0,
    quality: "auto",
    showFps: false,
    activity: "normal",
    region: zermatt.id,
    discoveries: {},
    ...emptyRecords,
    weather: "sunny",
    minute: startMinute,
    timeMode: "auto",
    sound: true,
    ambience: 85,
    effects: 90,
    earned: [],
  };
  try {
    const { snow, weather, ...saved } =
      JSON.parse(localStorage.getItem("jabal-v1")) ?? {};
    if (typeof saved.showFps !== "boolean") delete saved.showFps;
    if (
      !Number.isFinite(saved.minute) ||
      saved.minute < 0 ||
      saved.minute >= dayMinutes
    )
      delete saved.minute;
    if (
      typeof saved.timeMode !== "string" ||
      !Object.hasOwn(rates, saved.timeMode)
    )
      delete saved.timeMode;
    for (const key of ["ambience", "effects"]) {
      if (!Number.isFinite(saved[key]) || saved[key] < 0 || saved[key] > 100)
        delete saved[key];
    }
    saved.region = regionById(saved.region).id;
    const found = saved.discoveries;
    saved.discoveries = {};
    for (const { id } of regions) {
      if (Array.isArray(found?.[id]))
        saved.discoveries[id] = [
          ...new Set(found[id].filter((key) => typeof key === "string")),
        ];
    }
    const records = saved.regionalRecords;
    if (records && typeof records === "object" && !Array.isArray(records)) {
      for (const id of Object.keys(records)) {
        const best = records[id];
        records[id] = { ...emptyRecords };
        for (const key of Object.keys(emptyRecords)) {
          if (Number.isFinite(best?.[key]) && best[key] >= 0)
            records[id][key] = best[key];
        }
      }
    } else delete saved.regionalRecords;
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

function countLabel(n, noun) {
  return n + " " + noun + (n === 1 ? "" : "s");
}

// Results are immutable events. Consume each once in live play, even when
// several simulation ticks run in the same display frame.
export function recordResults(profile, before, r) {
  const bests = recordsFor(profile);
  const messages = [];
  const downhill = r.downhillResult,
    park = r.parkResult,
    flight = r.flightResult;
  if (downhill && downhill !== before.downhillResult) {
    const key = downhill.sport === "board" ? "boardTime4800" : "skiTime4800";
    const best = !bests[key] || downhill.elapsed < bests[key];
    if (best) bests[key] = downhill.elapsed;
    messages.push(
      "Downhill · " +
        downhill.elapsed.toFixed(1) +
        " s · " +
        countLabel(downhill.passed, "gate") +
        (best ? " · Best time" : ""),
    );
  }
  if (r.gateResult && r.gateResult !== before.gateResult)
    messages.push(
      "Valley · " + countLabel(r.gateResult.passed, "gate") + " · Untimed",
    );
  if (park && park !== before.parkResult) {
    const key = park.sport === "board" ? "boardPark" : "parkBest";
    if (park.sport !== "mixed") bests[key] = Math.max(bests[key], park.score);
    messages.push(
      "Park · " +
        countLabel(park.jumps, "jump") +
        " · " +
        park.score +
        " pts" +
        (park.sport === "mixed" ? " · Mixed gear" : ""),
    );
  }
  if (flight && flight !== before.flightResult) {
    if (flight.complete)
      bests.flightBest = Math.max(bests.flightBest, flight.score);
    messages.push(
      "Flight · " +
        countLabel(flight.rings, "ring") +
        " · " +
        flight.score +
        " pts",
    );
  }
  if (messages.length) save(profile);
  return messages;
}
