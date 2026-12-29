export const upper = 2400;
export const finish = upper + 2400;
export const stationGap = 1188;
export const shadeLength = finish + 192;
export const cliffs = [
  { name: "West Cliff", x: -43, d: 12 },
  { name: "East Cliff", x: 126, d: 12 },
];
export const ledgeHeight = 43;
export const park = { name: "Freestyle Park", x: -43, d: upper };
export const lips = Array.from({ length: 12 }, (_, i) => park.d + 45 + 200 * i);
export const parkEnd = lips.at(-1) + 100;
export function inPark(x, d, width = 13) {
  return d >= park.d && d <= parkEnd && Math.abs(x - park.x) <= width;
}
export const westLimit = -206;
export const eastLimit = 398;
export const shadeWidth = eastLimit - westLimit + 100;
export const kestrel = { name: "Kestrel Peak", x: 348, d: 0 };
export const saddleX = 212;
export const altitude = 3100 + 0.29 * upper;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export function random(seed) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}

// World coordinates in metres, with positive d pointing down the mountain (-Z).
export const lake = {
  name: "Crystal Lake",
  x: -150,
  d: upper + 790,
  rx: 36,
  rd: 23,
};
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
  return (
    -0.29 * d +
    2.6 * Math.sin(d / 31) +
    1.4 * Math.sin(x / 17 + d / 22) +
    0.32 * Math.sin(d / 7 + x / 11) +
    0.24 * Math.cos(x / 5 - d / 9) +
    Math.max(0, Math.abs(x) - 170) ** 2 * 0.004
  );
}
const waterline = slope(lake.x, lake.d);
export const caves = [
  { name: "Blue Ice Cave", x: -142, d: upper + 256 },
  { name: "Eagle Cave", x: 165, d: upper + 1328 },
];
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
export const cornices = [
  { name: "Eagle Drop", x: 142, d: upper + 256 },
  { name: "Glacier Drop", x: -166, d: upper + 1840 },
];
export const shoulder = { name: "West Shoulder", x: -194, d: upper + 1600 };

// A wind-built crest above Glacier Drop. The lee side rolls down to
// Glacier, tapering out before the groomed snow and the existing lip.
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
export function height(x, d) {
  const natural = terrain(x, d);
  // Both takeoffs are part of the snow mesh. Level out at the rim and
  // drop steeply onto the open snow underneath the flight line.
  if (d < 20) {
    for (const cliff of cliffs) {
      const width = smooth((17 - Math.abs(x - cliff.x)) / 10);
      if (width)
        return (
          natural +
          (ledgeHeight - 0.29 * cliff.d - natural) *
            width *
            (1 - smooth((d - cliff.d) / 8))
        );
    }
  }
  if (d < park.d - 40 || d > parkEnd + 40 || Math.abs(x - park.x) >= 20)
    return natural;
  const blend =
    smooth((20 - Math.abs(x - park.x)) / 9) *
    smooth((d - park.d + 40) / 40) *
    smooth((parkEnd + 40 - d) / 40);
  return natural + (parkBase(x - park.x, d) + ramp(x, d) - natural) * blend;
}
// A broad west face above Eagle Ridge. The crest winds away from the
// summit and flattens into a wooded basin near the valley floor.
function kestrelFace(x, d) {
  const crest = kestrel.x + 8 + 14 * Math.sin(d / 133) - 9 * Math.sin(d / 69);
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
  if (x >= saddleX) return kestrelFace(x, d);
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
    return (base + bank) * (1 - blend) + kestrelFace(x, d) * blend;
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
    12 * Math.sin(d / 68) -
    7 * Math.sin(d / 39) +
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
export function powderDepth(x, d, snow) {
  if (ice(x, d) || (d <= 12 && cliffs.some((p) => Math.abs(x - p.x) <= 7)))
    return 0;
  const edge = Math.abs(trailOffset(x, d)) - (inPark(x, d, 18) ? 13 : 10);
  const t = clamp((edge + 0.9) / 4.2, 0, 1);
  const drifts =
    0.26 +
    0.095 * Math.sin(0.11 * x + 0.058 * d) +
    0.064 * Math.cos(0.17 * x - 0.12 * d);
  return (
    t *
    t *
    (3 - 2 * t) *
    (drifts + 0.16 * snow + 0.24 * smooth((edge - 6) / 12))
  );
}

export const gates = Array.from({ length: 24 }, (_, i) => {
  const d = 50 + 200 * i;
  return { x: line(d), d };
});
export const trees = [];
const rand = random(153);
for (let d = -10; d < finish + 70; d += 6) {
  for (let x = -231; x < 231; x += 6) {
    const px = x + rand() * 5,
      pd = d + rand() * 5;
    const dist = Math.min(...[-1, 0, 1].map((n) => Math.abs(px - line(pd, n))));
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
      if (saplings() > 0.45 + 0.3 * Math.cos(0.057 * d + lane + side)) continue;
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

const approaches = [...cornices, ...caves];
function clearing(x, d) {
  return (
    shore(x, d) < 1.21 ||
    (d < park.d && d > park.d - 95 && x >= park.x - 14 && x < 0) ||
    (d <= 11 && x >= cliffs[0].x - 7 && x <= cliffs[1].x + 7) ||
    inPark(x, d, 18) ||
    (d < 105 && cliffs.some((p) => Math.abs(x - p.x) < 19)) ||
    approaches.some((p) => Math.abs(x - p.x) < 9 && Math.abs(d - p.d) < 66) ||
    caves.some((c) => Math.abs(x - c.x) < 17 && Math.abs(d - c.d) < 28) ||
    Math.abs(trailOffset(x, d)) < 12.5 ||
    (x > 16 &&
      x < 69 &&
      Math.abs(d - 18 - stationGap * Math.round((d - 18) / stationGap)) < 33) ||
    Math.abs(x - 36) < 6
  );
}
for (let i = trees.length - 1; i >= 0; i--)
  if (clearing(trees[i].x, trees[i].d)) trees.splice(i, 1);

// Fill gaps between existing stands without moving the original trunks.
// Each jittered row stays at least four metres from the next new row.
function fillForest() {
  const scatter = random(913);
  const landmarks = [...approaches, lake];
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

// The collision loop stops at the first trunk beyond the skier.
trees.sort((a, b) => a.d - b.d);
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
const species = random(255);
const crownWidth = { fir: 0.39, pine: 0.66, larch: 0.45 };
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
  if (x > 138 && d < 380 + 34 * Math.sin(x / 17)) trees.splice(i, 1);
}
for (let row = 350; row < finish; row += 8) {
  for (let col = 240; col < eastLimit + 12; col += 8) {
    const x = col + 4 * easternForest(),
      d = row + 4 * easternForest();
    const density = 0.31 + 0.19 * Math.cos(x / 20 + d / 43);
    if (
      easternForest() > density * smooth((d - 350) / 330) ||
      Math.abs(x - kestrel.x) < 14 + 5 * Math.sin(d / 41)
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
trees.sort((a, b) => a.d - b.d);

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
