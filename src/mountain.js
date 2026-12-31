import { zermatt, rockies } from "./regions.js";
export const upper = 2400;
export const finish = upper + 2400;
export const stationGap = 1188;
export const shadeLength = finish + 192;
export const cliffs = [
  { name: "West Cliff", x: -43, d: 12 },
  { name: "East Cliff", x: 126, d: 12 },
];
export const ledgeHeight = 43;
export const crestD = -48;
export const upperLimit = -54;
export const jumpGap = 118;
export const park = { name: "Freestyle Park", x: -43, d: upper };
export const lips = Array.from({ length: 12 }, (_, i) => park.d + 45 + 200 * i);
export const parkEnd = lips.at(-1) + 100;
export function inPark(x, d, width = 13) {
  return d >= park.d && d <= parkEnd && Math.abs(x - park.x) <= width;
}
export const westLimit = -206;
export const eastLimit = 398;
export const shadeWidth = eastLimit - westLimit + 100;
export const saddleX = 212;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// World coordinates in metres, with positive d pointing down the mountain (-Z).
export let region,
  altitude,
  eastPeak,
  lake,
  caves,
  cornices,
  shoulder,
  avalancheZones,
  features,
  gates,
  trees;
export const kestrel = zermatt.eastPeak;
let waterline;

// Only change regions between sessions. All terrain readers, including the
// renderer and collision queries, see the same set of live ES module bindings.
export function loadMountain(next) {
  region = next;
  ({ altitude, eastPeak, lake, caves, cornices, shoulder } = region);
  avalancheZones = [...region.gullies, shoulder];
  features = [...caves, ...cornices];
  waterline = slope(lake.x, lake.d);
  gates = Array.from({ length: 24 }, (_, i) => {
    const d = 50 + 200 * i;
    return { x: line(d), d };
  });
  trees = [];
  if (region === rockies) populateRockies();
  else populateZermatt();
  populateUpperGlades();
  // Carve out the remote sites after planting so existing seeded forests
  // and public routes keep their positions.
  const { cabin, drop, cavern, jumps } = region;
  caves = [...caves, cavern];
  cornices = [...cornices, jumps, { ...jumps, d: jumps.d + jumpGap }];
  features = [...caves, ...cornices];
  trees = trees.filter(({ x, d }) => {
    // Keep an open approach, escape edges and a tapering debris fan.
    for (const face of region.gullies) {
      const u = d - face.d;
      if (
        u > -18 &&
        u < 196 &&
        Math.abs(x - face.x) < 27 + 3 * Math.cos(u / 16)
      )
        return false;
    }
    if (d < 0 && x > -90 && x < 166) return false;
    if (
      d < 30 &&
      cliffs.some((p) => Math.abs(p.x - x) < 32) &&
      height(x, d) > slope(x, d) + 4
    )
      return false;
    if (x < saddleX) return true;
    for (const point of [cabin, drop, cavern, jumps]) {
      const u = d - point.d;
      const approach = point === cavern || point === jumps ? -65 : -10;
      if (
        Math.abs(u - approach) < 11 &&
        x >= Math.min(point.x, eastPeak.x) - 10 &&
        x <= Math.max(point.x, eastPeak.x) + 10
      )
        return false;
      if (
        point === jumps &&
        u >= -82 &&
        u <= jumpGap + 78 &&
        Math.abs(x - point.x) < 14
      )
        return false;
      if (point === cavern && Math.abs(u) < 85 && Math.abs(x - point.x) < 19)
        return false;
      if (Math.hypot(x - point.x, u) < 21) return false;
    }
    return true;
  });
  trees.sort((a, b) => a.d - b.d);
}
export function shore(x, d) {
  return Math.hypot((x - lake.x) / lake.rx, (d - lake.d) / lake.rd);
}
export function ice(x, d) {
  return Math.abs(d - lake.d) < lake.rd && shore(x, d) < 1;
}
function smooth(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}
function slope(x, d) {
  if (region === rockies) {
    // Broad rollers on Timber Run and folded gullies below the western walls.
    const gullies = smooth((Math.abs(x) - 48) / 78);
    return (
      -0.29 * d +
      4.8 * Math.sin(d / 51) -
      1.8 * Math.sin(d / 19) +
      0.6 * Math.sin(x / 8 + d / 24) +
      gullies *
        (6 * Math.sin(x / 32 - d / 91) + 2.5 * Math.cos(x / 17 + d / 40)) +
      Math.max(0, -x - 164) ** 2 * 0.005
    );
  }
  return (
    -0.29 * d +
    2.6 * Math.sin(d / 31) +
    1.4 * Math.sin(x / 17 + d / 22) +
    0.32 * Math.sin(d / 7 + x / 11) +
    0.24 * Math.cos(x / 5 - d / 9) +
    Math.max(0, Math.abs(x) - 170) ** 2 * 0.004
  );
}
export const caveRadius = 9,
  caveLength = 46,
  wallWidth = 6;
export function caveWall(x, d, padding = 0) {
  return caves.find((c) => {
    const offset = Math.abs(x - c.x);
    return (
      Math.abs(d - c.d) < caveLength / 2 + padding &&
      offset > caveRadius - padding &&
      offset < caveRadius + wallWidth + padding
    );
  });
}
// The lee side of the western shoulder tapers out before the groomed snow.
function shoulderRise(x, d) {
  const u = d - shoulder.d;
  if (x > -155 || u <= -85 || u >= 185) return 0;
  const crest = -184 + 3 * Math.sin(u / 31);
  const distance = (x - crest) / (x < crest ? 19 : 23);
  return (
    9 *
    smooth((u + 85) / 75) *
    smooth((185 - u) / 86) *
    smooth(1 - Math.abs(distance))
  );
}
function drift(x, d) {
  for (const lip of cornices) {
    const u = d - lip.d;
    if (u < -16 || u > 6) continue;
    const width = smooth((11 - Math.abs(x - lip.x)) / 5);
    return 1.85 * width * (u <= 0 ? (1 + u / 16) ** 2 : 1 - smooth(u / 6));
  }
  return 0;
}
// Both launches grow out of the same high ridge. The climb starts behind
// the top lift and levels off before the path forks along the crest.
function summit(x, d, natural) {
  const rim = ledgeHeight - 0.29 * cliffs[0].d;
  const ridge = smooth((x + 120) / 62) * smooth((205 - x) / 57);
  const high = rim + 2.8 + 1.4 * Math.sin(x / 16) + 0.65 * Math.cos(x / 7);
  let y = natural + (high - natural) * ridge * smooth(d / crestD);
  for (const cliff of cliffs) {
    const u = x - cliff.x;
    if (Math.abs(u) > 44) continue;
    const rise = smooth((cliff.d - d) / 58);
    const ledge = rim + (high - rim) * rise;
    // Keep a flat launch lip between the flags, with offset ribs on the
    // flanks and a longer apron of talus downslope.
    const reach = cliff.x < 0 ? 30 : 20;
    const flank = smooth(
      (Math.abs(u) - 6) /
        (reach - 6 + 10 * rise + 2.2 * Math.sin(d / 5 + cliff.x)),
    );
    const face = smooth(
      (d - cliff.d - 1.6 * flank * Math.sin(u / 3)) / (10 + 5 * flank),
    );
    const rib =
      Math.sin(u * 0.81 + d * 0.22) + 0.6 * Math.cos(d * 0.71 - u * 0.35);
    const weight = (1 - flank) * (1 - face);
    y += (ledge - y) * weight + 6 * weight * (1 - weight) * rib * (1 - rise);
  }
  return y;
}
export function height(x, d) {
  const natural = terrain(x, d);
  if (d < 30 && x > -120 && x < 205) return summit(x, d, natural);
  if (d < park.d - 40 || d > parkEnd + 40 || Math.abs(x - park.x) >= 20)
    return natural;
  const blend =
    smooth((20 - Math.abs(x - park.x)) / 9) *
    smooth((d - park.d + 40) / 40) *
    smooth((parkEnd + 40 - d) / 40);
  return natural + (parkBase(x - park.x, d) + ramp(x, d) - natural) * blend;
}
function eastFace(x, d) {
  if (region === rockies) {
    // Elk's steep summit feeds into two long ribs above the fir glades.
    const crest = eastPeak.x + 19 * Math.sin(d / 116);
    const flank = smooth(1 - Math.abs(x - crest) / 135);
    const ribs = 7 * Math.cos((x - crest) / 18 + Math.sin(d / 72));
    return (
      -0.29 * d +
      3.6 * Math.sin(d / 54) +
      smooth((finish - d) / 660) *
        ((22 + 46 * smooth(1 - d / 830)) * flank + ribs * smooth(d / 410)) +
      0.004 * Math.max(0, x - eastLimit + 18) ** 2
    );
  }
  const crest = eastPeak.x + 8 + 14 * Math.sin(d / 133) - 9 * Math.sin(d / 69);
  const flank = (x - crest) / (x < crest ? 166 : 95);
  const rise = 12 + 40 * smooth(1 - d / 1050) + 6 * Math.sin(d / 195);
  const folds =
    3.2 * Math.sin(x / 23 + d / 53) + 1.6 * Math.cos(x / 16 - d / 34);
  return (
    -0.29 * d +
    2.4 * Math.sin(d / 39) +
    smooth((finish - d) / 550) *
      (rise * smooth(1 - Math.abs(flank)) + folds * smooth(d / 360)) +
    0.003 * Math.max(0, x - eastLimit + 12) ** 2
  );
}
function terrain(x, d) {
  if (x >= saddleX) {
    const base = eastFace(x, d);
    for (const p of [region.cabin, region.drop]) {
      if (Math.abs(d - p.d) > 32 || Math.abs(x - p.x) > 32) continue;
      const blend = smooth((32 - Math.hypot(x - p.x, d - p.d)) / 20);
      return base + (eastFace(p.x, p.d) - base) * blend;
    }
    return base + drift(x, d);
  }
  const base = slope(x, d) + drift(x, d) + shoulderRise(x, d);
  // Rounded snow banks break up the valley between runs. Taper them to
  // zero at the piste, around the cable and in the station plazas.
  if (Math.abs(x) < 15) return base;
  const verge = smooth((Math.abs(pisteOffset(x, d)) - 10) / 16);
  const room =
    smooth((Math.abs(x - 36) - 7) / 12) *
    smooth(
      (Math.abs(d - 18 - stationGap * Math.round((d - 18) / stationGap)) - 36) /
        32,
    );
  const bank =
    verge *
    smooth((Math.abs(x) - 15) / 12) *
    room *
    (2.6 +
      1.65 * Math.sin(x * 0.13 + d * 0.057) +
      1.28 * Math.sin(x * 0.088 - d * 0.107));
  if (x > 180) {
    const blend = smooth((x - 180) / (saddleX - 180));
    return (base + bank) * (1 - blend) + eastFace(x, d) * blend;
  }
  if (Math.abs(d - lake.d) > 64 || Math.abs(x - lake.x) > 93)
    return base + bank;
  const land = smooth((shore(x, d) - 1.1) / 1.42);
  return waterline + (base + bank - waterline) * land;
}
export const lanes = [-2, -1, 0, 1, 2];
export function line(d, lane = 0) {
  if (Math.abs(lane) === 2)
    return (
      Math.sign(lane) * (154 + 9 * Math.sin(d / 73) + 5 * Math.sin(d / 39))
    );
  return (
    region.bend * Math.sin(d / 68) +
    region.wave * Math.sin(d / 39) +
    lane * (88 + 11 * Math.cos(d / 50))
  );
}
// Signed cross-trail coordinate shared with the groomer and the snow model.
function pisteOffset(x, d) {
  const centre = line(d);
  const span = 88 + 11 * Math.cos(d / 50);
  const offset =
    x - centre - clamp(Math.round((x - centre) / span), -1, 1) * span;
  const outer = x - line(d, x < 0 ? -2 : 2);
  return Math.abs(offset) < Math.abs(outer) ? offset : outer;
}
export function trailOffset(x, d) {
  const trail = pisteOffset(x, d);
  return inPark(x, d, Math.abs(trail)) ? x - park.x : trail;
}

// Loose snow depth in metres. The piste boundary feathers into wind drifts.
export const stormDepth = 0.16;
export function powderDepth(x, d, cover) {
  if (ice(x, d) || (d <= 12 && cliffs.some((p) => Math.abs(x - p.x) <= 7)))
    return 0;
  const edge = Math.abs(trailOffset(x, d)) - (inPark(x, d, 18) ? 13 : 10);
  const t = clamp((edge + 0.9) / 4.2, 0, 1);
  const drifts =
    (region === rockies ? 0.32 : 0.26) +
    0.095 * Math.sin(0.11 * x + 0.058 * d) +
    0.064 * Math.cos(0.17 * x - 0.12 * d);
  return (
    t *
    t *
    (3 - 2 * t) *
    (drifts + stormDepth * cover + 0.24 * smooth((edge - 6) / 12))
  );
}

// The collision loop stops at the first trunk beyond the skier.
// Wildlife and sound queries must leave the player's collision cursor alone.
export function firstTree(d) {
  let lo = 0,
    hi = trees.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (trees[mid].d < d) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}
function clearing(x, d) {
  return (
    shore(x, d) < 1.21 ||
    (d < park.d && d > park.d - 95 && x >= park.x - 14 && x < 0) ||
    (d <= 11 && x >= cliffs[0].x - 7 && x <= cliffs[1].x + 7) ||
    inPark(x, d, 18) ||
    (d < 105 && cliffs.some((p) => Math.abs(x - p.x) < 19)) ||
    features.some((p) => Math.abs(x - p.x) < 9 && Math.abs(d - p.d) < 66) ||
    caves.some((c) => Math.abs(x - c.x) < 17 && Math.abs(d - c.d) < 28) ||
    Math.abs(trailOffset(x, d)) < 12.5 ||
    (x > 16 &&
      x < 69 &&
      Math.abs(d - 18 - stationGap * Math.round((d - 18) / stationGap)) < 33) ||
    Math.abs(x - 36) < 6
  );
}
const crownWidth = { fir: 0.39, pine: 0.66, larch: 0.45 };

// Generate the upper saddle separately so its groves can change without
// shifting the seeded forests farther down either mountain.
function upperSaddle(x, d) {
  return region === rockies
    ? x > 118 && d < 410 + 38 * Math.sin(x / 20)
    : x > 138 && d < 380 + 34 * Math.sin(x / 17);
}

function populateUpperGlades() {
  const canadian = region === rockies;
  const rand = random(canadian ? 1023 : 681);
  const crossing = canadian ? 104 : 82;
  const landingX = canadian ? 282 : 290;
  const secondary = canadian ? "pine" : "larch";
  // Leave the summit climb open above the first row.
  for (let row = 12; row < 450; row += 7) {
    for (let col = 124; col < eastLimit; col += 7) {
      const x = col + 3 * rand();
      const d = row + 3 * rand();
      if (!upperSaddle(x, d) || clearing(x, d)) continue;
      // Frame the summit banners, then open a traverse to the outer piste.
      if (Math.abs(x - eastPeak.x) < 15 + 3 * Math.sin(d / 32)) continue;
      if (x < eastPeak.x && Math.abs(d - crossing) < 32 + 5 * Math.sin(x / 19))
        continue;
      // Leave space for the East Cliff approach, touchdown and runout.
      if (
        d > 135 &&
        d < 350 &&
        Math.abs(x - Math.min(landingX, 107 + 0.8 * d)) < 22
      )
        continue;
      const stand = Math.cos(x / 15 + d / 24) + Math.sin(x / 27 - d / 17);
      if (rand() > 0.47 + 0.22 * stand) continue;
      const kind = rand() < (canadian ? 0.72 : 0.55) ? "fir" : secondary;
      const h = (canadian ? 7 : 5) + 8 * rand();
      trees.push({ x, d, h, kind, width: crownWidth[kind] });
    }
  }
}

function populateZermatt() {
  const rand = random(153);
  for (let d = -10; d < finish + 70; d += 6) {
    for (let x = -231; x < 231; x += 6) {
      const px = x + rand() * 5,
        pd = d + rand() * 5;
      const dist = Math.min(
        ...[-1, 0, 1].map((n) => Math.abs(px - line(pd, n))),
      );
      if (
        dist < 13 ||
        rand() > 0.23 + Math.sin(px / 19 + pd / 15) * 0.18 ||
        (pd < 100 && dist < 24)
      )
        continue;
      trees.push({ x: px, d: pd, h: 4 + rand() * 9 });
    }
  }

  // Stands of younger trees on the outer edge of each piste. Keep the
  // existing treeline deterministic, including the original large firs.
  const saplings = random(784);
  for (let d = 9; d < finish; d += 8) {
    for (const lane of [-1, 0, 1])
      for (const side of [-1, 1]) {
        if (saplings() > 0.45 + 0.3 * Math.cos(0.057 * d + lane + side))
          continue;
        const pd = d + saplings() * 5;
        const x = line(pd, lane) + side * (13.7 + saplings() * 5);
        trees.push({ x, d: pd, h: 3.2 + saplings() * 7.8 });
      }
  }
  // Frame the first turn and leave a wide area to try the controls.
  for (const [x, d, h] of [
    [-15, 17, 12],
    [16, 23, 11],
    [-16, 32, 8],
    [15, 38, 7],
    [-20, 18, 8],
    [21, 27, 13],
    [-22, 39, 14],
  ]) {
    trees.push({ x, d, h });
  }

  for (let i = trees.length - 1; i >= 0; i--)
    if (clearing(trees[i].x, trees[i].d)) trees.splice(i, 1);

  // Fill gaps between existing stands without moving the original trunks.
  // Each jittered row stays at least four metres from the next new row.
  function fillForest() {
    const scatter = random(913);
    const landmarks = [...features, lake];
    const existing = trees.slice().sort((a, b) => a.d - b.d);
    let first = 0;
    for (let row = 2; row < finish; row += 7) {
      while (existing[first]?.d < row - 4) first++;
      for (let col = -230; col < 230; col += 7) {
        const x = col + 3 * scatter(),
          d = row + 3 * scatter();
        const density = 0.36 + 0.17 * Math.cos(x / 23 - d / 31);
        if (scatter() > density || clearing(x, d)) continue;
        if (
          landmarks.some(
            (p) => Math.abs(x - p.x) < 10 && d > p.d - 65 && d < p.d + 55,
          )
        )
          continue;
        let crowded = false;
        for (let i = first; existing[i]?.d < d + 4; i++) {
          const t = existing[i];
          if ((t.x - x) ** 2 + (t.d - d) ** 2 < 16) {
            crowded = true;
            break;
          }
        }
        if (!crowded) trees.push({ x, d, h: 4 + 8 * scatter() });
      }
    }
  }
  fillForest();

  // Thin the treeline after generation so surrounding forests retain their
  // original positions. Leave the full width open to choose a crossing.
  for (let i = trees.length - 1; i >= 0; i--) {
    const { x, d } = trees[i];
    const u = d - shoulder.d;
    if (
      u > -28 &&
      u < 260 + 18 * Math.sin(x / 11) &&
      x > -203 + 3 * Math.cos(u / 17) &&
      x < -138 + 4 * Math.sin(u / 21)
    )
      trees.splice(i, 1);
  }

  const species = random(255);
  for (const tree of trees) {
    const { x, d } = tree;
    const grove = Math.sin(x / 30 + d / 45);
    const larch = Math.abs(x - line(d, -1)) < 36 ? 0.53 : 0.22;
    const roll = species();
    tree.kind =
      roll < larch + 0.1 * grove
        ? "larch"
        : roll > 0.69 + 0.1 * grove
          ? "pine"
          : "fir";
    tree.width = crownWidth[tree.kind] + 0.065 * Math.cos(d * 7);
  }

  // Clear the upper saddle after assigning species so existing tree models
  // elsewhere stay deterministic. Farther down, leave a glade below the peak.
  const easternForest = random(418);
  for (let i = trees.length - 1; i >= 0; i--) {
    const { x, d } = trees[i];
    if (upperSaddle(x, d)) trees.splice(i, 1);
  }
  for (let row = 350; row < finish; row += 8) {
    for (let col = 240; col < eastLimit + 12; col += 8) {
      const x = col + 4 * easternForest(),
        d = row + 4 * easternForest();
      const density = 0.31 + 0.19 * Math.cos(x / 20 + d / 43);
      if (
        easternForest() > density * smooth((d - 350) / 330) ||
        Math.abs(x - eastPeak.x) < 14 + 5 * Math.sin(d / 41)
      )
        continue;
      const kind = easternForest() < 0.68 ? "larch" : "fir";
      trees.push({
        x,
        d,
        h: 4 + 8 * easternForest(),
        kind,
        width: crownWidth[kind],
      });
    }
  }
}

function populateRockies() {
  const rand = random(779);
  for (let row = -10; row < finish + 50; row += 6) {
    for (let col = -220; col < eastLimit + 12; col += 6) {
      const x = col + 2 * rand(),
        d = row + 2 * rand();
      // Keep the crossing, landings and the line down from Elk Peak open.
      if (
        upperSaddle(x, d) ||
        Math.abs(x - eastPeak.x) < 15 + 5 * Math.sin(d / 63) ||
        (x < -136 && d > shoulder.d - 32 && d < shoulder.d + 286) ||
        clearing(x, d)
      )
        continue;
      const stand = Math.sin(x / 27 + d / 36) * Math.cos(d / 69);
      const density = (0.44 + 0.23 * stand) * (0.35 + 0.65 * smooth(d / 600));
      if (rand() > density) continue;
      const kind = rand() < 0.72 ? "fir" : "pine";
      trees.push({ x, d, h: 6 + 11 * rand(), kind, width: crownWidth[kind] });
    }
  }
}

loadMountain(zermatt);

// A straight park line with space on either side to bypass the jumps.
// The same surface is sampled by the ski contacts and the visible snow mesh.
export function parkBase(x, d) {
  return (
    -0.29 * d +
    0.6 * Math.sin(x / 17) +
    Math.max(0, Math.abs(x) - 170) ** 2 * 0.004
  );
}
export function ramp(x, d) {
  const i = Math.round((d - lips[0]) / 200);
  if (i < 0 || i >= lips.length) return 0;
  const offset = d - lips[i];
  if (offset < -14 || offset > 5) return 0;
  const side = clamp((8 - Math.abs(x - park.x)) / 3, 0, 1);
  const rise = offset <= 0 ? (1 + offset / 14) ** 2 : 1 - offset / 5;
  return side * rise * (i === 0 ? 2.85 : 2.55);
}
export const surface = height;
