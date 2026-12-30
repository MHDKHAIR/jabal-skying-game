import {
  caves,
  caveLength,
  caveRadius,
  clamp,
  cliffs,
  ice,
  region,
  stormDepth,
  surface,
} from "./mountain.js";
import { forecasts, stormAt } from "./weather.js";

// Grid nodes cover both summits, the upper ridge and the valley. Keep depths
// in metres. Only two new arrays per half second enter the replay buffer.
export const grid = { x: -208, d: -64, dx: 16, dd: 32, cols: 39, rows: 153 };
const { cols, rows, dx, dd } = grid;
const size = cols * rows;
export const maxDrift = 0.26;
const interval = 0.5;

function openSnow(x, d) {
  return (
    !ice(x, d) &&
    !(d <= 12 && cliffs.some((p) => Math.abs(x - p.x) <= 7)) &&
    !caves.some(
      (c) =>
        Math.abs(x - c.x) < caveRadius && Math.abs(d - c.d) < caveLength / 2,
    )
  );
}

// Use the same linear filtering as the ground material. Check shelter at the
// exact point so a narrow cave or the edge of a lake never collects powder.
export function sampleSnow(values, x, d) {
  if (!values || !openSnow(x, d)) return 0;
  const u = clamp((x - grid.x) / dx, 0, cols - 1);
  const v = clamp((d - grid.d) / dd, 0, rows - 1);
  const i = Math.min(cols - 2, Math.floor(u));
  const j = Math.min(rows - 2, Math.floor(v));
  const k = i + j * cols;
  const a = values[k] + (values[k + 1] - values[k]) * (u - i);
  const b =
    values[k + cols] + (values[k + cols + 1] - values[k + cols]) * (u - i);
  return a + (b - a) * (v - j);
}

function field(place) {
  const heights = new Float32Array(size);
  const exposure = new Float32Array(size);
  const direction = Math.sign(place.storm.crosswind);
  for (let k = 0; k < size; k++) {
    const x = grid.x + (k % cols) * dx;
    const d = grid.d + Math.floor(k / cols) * dd;
    const y = surface(x, d);
    heights[k] = y;
    // Exposed shoulders shed snow faster than the lee of a ridge.
    const rise = y - surface(x - direction * dx, d);
    exposure[k] = openSnow(x, d) ? clamp(0.45 + 0.22 * rise, 0.04, 1) : 0;
  }
  let pack = {
    depth: new Float32Array(size),
    deposited: new Float32Array(size),
  };
  const transport = new Float32Array(size);
  function advance(choice, time) {
    const fixed = forecasts[choice];
    if (choice === "sunny") return;
    const depth = pack.depth.slice();
    const deposited = pack.deposited.slice();
    transport.fill(0);
    for (let k = 0; k < size; k++) {
      if (!exposure[k]) continue;
      const col = k % cols;
      const local =
        fixed ??
        stormAt(
          place,
          time,
          grid.x + col * dx,
          grid.d + Math.floor(k / cols) * dd,
          heights[k],
        );
      const { snow, wind, blizzard = 0 } = local;
      const fall = snow * 0.005 * interval;
      // Older powder settles into the base at saturation. The total falling
      // through the air keeps rising so even a full drift can bury new marks.
      depth[k] += Math.min(fall, Math.max(0, stormDepth - depth[k]));
      deposited[k] += fall;
      if (
        !wind ||
        col + direction < 0 ||
        col + direction >= cols ||
        !exposure[k + direction]
      )
        continue;
      transport[k] =
        depth[k] * wind * exposure[k] * (0.12 + 0.08 * blizzard) * interval;
    }
    // All fluxes use the pre-transport layer. A gust can only move snow one
    // cell per step, and snow that cannot fit downwind stays at its source.
    for (let k = 0; k < size; k++) {
      if (!transport[k]) continue;
      const to = k + direction;
      const moved = Math.min(transport[k], Math.max(0, maxDrift - depth[to]));
      depth[k] -= moved;
      depth[to] += moved;
      deposited[to] += moved;
    }
    pack = { depth, deposited };
  }
  return { advance, current: () => pack };
}

// Cache the terrain of each visited region. Its storm continues while away.
// The mutable session stays outside run snapshots, which share frozen layers.
export function snowSeason() {
  const fields = new Map();
  let tick = 0;
  return (choice, time) => {
    if (!fields.has(region)) fields.set(region, field(region));
    const target = Math.floor((time + 1e-8) / interval);
    while (tick < target) {
      const middle = (tick++ + 0.5) * interval;
      for (const f of fields.values()) f.advance(choice, middle);
    }
    return fields.get(region).current();
  };
}
