import { clamp, firstTree, ice, region, surface, trees } from "./mountain.js";
import { stations, towers } from "./resort.js";
import { gustStrength, sheltered, weatherTime } from "./weather.js";
import { slideFront, warningSeconds } from "./avalanche.js";

const unit = (n) => clamp(n, 0, 1);

// Listen from the player, with stereo left/right following the camera.
function locate(r, right, source, reach, vertical = r.jump) {
  const x = source.x - r.x,
    d = source.d - r.d;
  const distance = Math.hypot(x, d, vertical);
  return {
    level: unit(1 - distance / reach) ** 2,
    pan: clamp((x * right.x + d * right.d) / Math.max(3, distance), -1, 1),
  };
}

function forest(r, right) {
  let weight = 0,
    lateral = 0;
  for (let i = firstTree(r.d - 24); trees[i]?.d < r.d + 24; i++) {
    const t = trees[i];
    const x = t.x - r.x,
      d = t.d - r.d;
    const range = x ** 2 + d ** 2 + r.jump ** 2;
    const contribution = (unit(1 - range / 576) * t.h) / 9;
    weight += contribution;
    lateral += contribution * (x * right.x + d * right.d);
  }
  return {
    density: unit(weight / 6),
    pan: lateral / (24 * Math.max(1, weight)),
  };
}

// Keep the audio graph bounded even on a busy trail. Mix the strongest
// pass on each side and fade moving sources across the centre.
export function soundscape(r, right, brake) {
  const gust = gustStrength(r);
  const wind = r.wind * gust;
  const exposure = sheltered(r) ? 0.18 : 1;
  const squall = r.blizzard * gust ** 2;
  const upwind = -Math.sign(region.storm.crosswind) * right.x;
  const speed = unit(r.speed / 36);
  const grounded = !r.air && !r.stun && !r.ride && r.sport !== "wing";
  const glide = grounded && r.travel === "ski" ? Math.sqrt(speed) : 0;
  const powder = unit(r.depth / 0.44);
  const edge = unit(Math.abs(r.lean) + Math.abs(r.skid) + Number(!!brake));
  const slick = ice(r.x, r.d);
  const scrape = glide * (0.34 + edge * 0.66);
  const canopy = r.canopy || 0;
  const woods = forest(r, right);
  const layers = {
    breeze: [
      exposure * (0.055 + wind * 0.14 + speed * 0.21 + squall * 0.12),
      300 + exposure * (speed * 860 + 440 * wind + 300 * squall),
    ],
    howl: [exposure * squall * 0.24, 240 + 420 * gust, upwind * 0.65],
    trees: [
      exposure * woods.density * (0.015 + wind * 0.089 + squall * 0.04),
      1200 + 800 * gust,
      woods.pan,
    ],
    snowfall: [
      exposure * r.snow * (0.023 + 0.018 * wind + 0.035 * squall),
      3100 + 500 * gust,
    ],
    edge: [
      scrape * (1 - powder) * (slick ? 0.21 : 0.13),
      (slick ? 3550 : r.sport === "board" ? 860 : 1250) + 740 * edge,
    ],
    powder: [glide * powder * (0.24 + 0.09 * edge), 560 + 440 * speed],
    avalanche: [0, 120, 0],
    fabric: [
      canopy * (0.085 + 0.035 * Math.sin(17 * r.time)),
      740 + 330 * gust,
    ],
    motor: [r.ride ? 0.045 : 0, 92 + 2 * Math.sin(5 * r.time), 0],
    left: [0, 1000, 0],
    right: [0, 1000, 0],
  };
  if (!r.ride) {
    if (r.slide && weatherTime(r) < r.slide.end) {
      const front = slideFront(r.slide, weatherTime(r));
      const { level, pan } = locate(r, right, front, 125);
      const moving = weatherTime(r) >= r.slide.start + warningSeconds;
      layers.avalanche = [
        level * (moving ? 0.95 : 0.43),
        moving ? 220 + 8 * front.speed : 120,
        pan,
      ];
    }
    for (const station of stations) {
      const { level, pan } = locate(r, right, station, 44);
      if (level) layers.motor = [level * 0.052, 82, pan];
    }
    for (const rider of r.traffic?.riders ?? []) {
      if (rider.fall || rider.jump || rider.travel !== "ski" || rider.speed < 1)
        continue;
      const { level, pan } = locate(r, right, rider, 23);
      if (!level) continue;
      const volume = level * unit(rider.speed / 17) * 0.22;
      const side = pan < 0 ? "left" : "right";
      if (volume > layers[side][0])
        layers[side] = [
          volume,
          1000 + 54 * rider.speed + 620 * Math.abs(rider.lean),
          pan,
        ];
    }
  }
  return layers;
}

function wildlifeCue(r, right) {
  let best;
  for (const a of r.wildlife?.current ?? []) {
    const bird = a.kind === "eagle";
    if (bird ? a.state !== "visit" : a.state !== "flee") continue;
    const vertical = bird ? surface(r.x, r.d) + r.jump - a.y : r.jump;
    const { level, pan } = locate(r, right, a, bird ? 68 : 36, vertical);
    if (level > (best?.level ?? 0)) best = { name: a.kind, level, pan };
  }
  return best;
}

// Detect transitions once per displayed frame. Keep this state outside
// the simulation so a replay seek cannot spend a cue or modify a score.
export function soundEvents() {
  let prior,
    nextCall = 0;
  return (r, right, play) => {
    const beat = Math.floor(r.stride / Math.PI + 0.5);
    const tower = r.ride && towers.findIndex((d) => Math.abs(d - r.d) < 4);
    const before = prior;
    prior = {
      beat,
      tower,
      ride: !!r.ride,
      canopy: r.canopy,
      landing: r.landing,
      slide: r.slide,
      resets: r.resets,
    };
    if (!before) {
      nextCall = r.time + 0.5;
      return;
    }
    if (r.canopy && !before.canopy) play("open");
    if (r.slide && r.slide !== before.slide) {
      const { level, pan } = locate(r, right, r.slide.path[0], 95);
      if (level) play("fracture", level, pan);
    }
    if (r.ride && tower >= 0 && before.tower !== tower) play("pulley");
    if (!r.ride && before.ride) play("pulley");
    if (r.sport !== "wing" && r.landing && r.landing !== before.landing)
      play(r.stun ? "crash" : "land", r.stun ? 1 : 0.22 + r.impact * 0.78);
    if (
      r.travel !== "ski" &&
      !r.ride &&
      !r.stun &&
      r.resets === before.resets &&
      (r.gait > 0.25 || r.pivotStep > 0.4) &&
      beat !== before.beat
    )
      play(
        ice(r.x, r.d) ? "ice" : "step",
        r.travel === "boots" ? 1 : 0.6,
        beat % 2 ? -0.18 : 0.18,
      );
    if (r.time >= nextCall && r.wildlife && !r.ride) {
      const cue = wildlifeCue(r, right);
      if (cue) play(cue.name, cue.level, cue.pan);
      nextCall = r.time + (cue ? 6 + 2 * Math.sin(r.time) : 0.2);
    }
  };
}
