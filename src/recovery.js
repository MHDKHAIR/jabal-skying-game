import {
  clamp,
  finish,
  westLimit,
  eastLimit,
  surface,
  trees,
} from "./mountain.js";
import { walkable } from "./resort.js";

export const riseSeconds = 1.4;
export const pickupReach = 1.55;
const dist = (a, b) => Math.hypot(a.x - b.x, a.d - b.d);
export function nearestGear(r) {
  if (!r.dropped) return null;
  const gear = r.dropped.reduce((a, b) => (dist(r, a) < dist(r, b) ? a : b));
  const angle = Math.atan2(gear.x - r.x, gear.d - r.d) - r.turn;
  return { gear, range: dist(r, gear), angle };
}

export function collectGear(r) {
  const next = nearestGear(r);
  if (!next || r.stun || r.travel !== "boots" || next.range > pickupReach)
    return false;
  const rest = r.dropped.filter((g) => g !== next.gear);
  r.dropped = rest.length ? rest : null;
  r.carry = true;
  r.resets++;
  return true;
}

// Ragdolls can slide behind a trunk or beyond the playable edge. Find
// walkable snow near the hips, then keep every pickup reachable on foot.
export function recoverySite(r, hips) {
  const probe = { treeIndex: 0 };
  const x = clamp(hips.x, westLimit, eastLimit),
    d = clamp(-hips.z, 0, finish - 0.1);
  while (trees[probe.treeIndex]?.d < d - 32) probe.treeIndex++;
  function clear(x, d) {
    return (
      x >= westLimit &&
      x <= eastLimit &&
      d >= 0 &&
      d < finish &&
      walkable(probe, x, d)
    );
  }
  for (let radius = 0; radius <= 18; radius += 0.4) {
    for (let i = 0; i < 24; i++) {
      const px = x + radius * Math.sin((i * Math.PI) / 12),
        pd = d + radius * Math.cos((i * Math.PI) / 12);
      if (clear(px, pd)) return { x: px, d: pd, clear };
    }
  }
  return { x: r.x, d: r.d, clear };
}

function restingGear(r, spot) {
  const p = r.fall.points;
  const board = r.sport === "board";
  return (board ? [0] : [0, 1]).map((id) => {
    const nose = board ? p.ankle0 : p["nose" + id],
      tail = board ? p.ankle1 : p["tail" + id];
    const start = tail.clone().lerp(nose, board ? 0.5 : 0.78 / 1.72);
    const turn = Math.atan2(nose.x - tail.x, tail.z - nose.z);
    const dx = start.x - spot.x,
      dd = -start.z - spot.d;
    const range = clamp(Math.hypot(dx, dd), 2.6, 10);
    const direction = board ? 0.23 : Math.atan2(dx, dd);
    // Prefer where the ski landed. A detached board slides downhill.
    for (let i = 0; i < 32; i++) {
      const angle =
        direction + (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 16;
      const sx = Math.sin(angle),
        sd = Math.cos(angle);
      let length = 0;
      while (length < range) {
        const t = Math.min(range, length + 0.25);
        if (!spot.clear(spot.x + t * sx, spot.d + t * sd)) break;
        length = t;
      }
      if (length >= 2.3)
        return {
          id,
          start,
          turn,
          x: spot.x + length * sx,
          d: spot.d + length * sd,
        };
    }
    return { id, start, turn, x: spot.x, d: spot.d };
  });
}

export function standUp(r) {
  const spot = recoverySite(r, r.fall.points.hips);
  r.dropped = restingGear(r, spot);
  r.rising = { fall: r.fall, start: r.time, turn: r.turn };
  Object.assign(r, {
    x: spot.x,
    d: spot.d,
    travel: "boots",
    switchRide: false,
    stance: 0,
    carry: false,
    fall: null,
    stun: riseSeconds,
    requested: false,
    turn: 0,
    lean: 0,
    skid: 0,
    speed: 0,
    tuck: 0,
    impact: 0,
    gait: 0,
    stride: 0,
    walkSpeed: 0,
    sink: 0,
    depth: 0,
    load: 0,
    balance: 0,
    airtime: 0,
    treeIndex: 0,
  });
  r.resets++;
  r.turn = nearestGear(r).angle;
  const sn = Math.sin(r.turn),
    cs = Math.cos(r.turn),
    y = surface(r.x, r.d);
  r.pitch = Math.atan(surface(r.x + sn, r.d + cs) - y);
  r.bank = Math.atan(surface(r.x + cs, r.d - sn) - y);
}
