import {
  caveWall,
  caveRadius,
  caveLength,
  wallWidth,
  clamp,
  trees,
} from "./mountain.js";
import { chalets, towers } from "./resort.js";

// Return a horizontal contact normal in the same x / downhill coordinates
// as the steering model. Sweep the segment so thin glances cannot tunnel.
function roundHit(r, x, d, radius, name, oldX, oldD) {
  const dx = r.x - oldX,
    dd = r.d - oldD;
  const reach = radius + 0.54;
  const x0 = oldX - x,
    d0 = oldD - d;
  const a = dx * dx + dd * dd;
  const b = x0 * dx + d0 * dd;
  const c = x0 * x0 + d0 * d0 - reach * reach;
  const disc = b * b - a * c;
  // First intersection of the motion segment with the expanded trunk.
  if (c > 0 && (!a || disc < 0 || b >= 0)) return;
  const t = c <= 0 ? 0 : (-b - Math.sqrt(disc)) / a;
  if (t > 1) return;
  const cx = oldX + dx * t - x,
    cd = oldD + dd * t - d;
  const dist = Math.hypot(cx, cd);
  return {
    name,
    x,
    d,
    radius,
    nx: dist ? cx / dist : -Math.sin(r.turn),
    nd: dist ? cd / dist : -Math.cos(r.turn),
  };
}

function fresh(r, x, d) {
  return (
    !r.graze || r.time >= r.graze.until || r.graze.x !== x || r.graze.d !== d
  );
}

export function obstacle(r, oldX, oldD) {
  if (!r.park) {
    const cave = caveWall(r.x, r.d, 0.54);
    if (cave && fresh(r, cave.x, cave.d)) {
      const side = Math.sign(r.x - cave.x);
      const mid = cave.x + side * (caveRadius + wallWidth / 2);
      const end = Math.abs(oldD - cave.d) >= caveLength / 2 + 0.54;
      return {
        name: "Cave wall",
        centre: cave,
        nx: end ? 0 : Math.sign(r.x - mid) || -side,
        nd: end ? -1 : 0,
        x: r.x,
        d: r.d,
      };
    }
    if (r.jump < 7)
      for (const h of chalets) {
        const dx = r.x - h.x,
          dd = r.d - h.d;
        const xGap = 4.4 - Math.abs(dx),
          dGap = 4.1 - Math.abs(dd);
        if (xGap > 0 && dGap > 0 && fresh(r, h.x, h.d)) {
          const nx = xGap < dGap ? Math.sign(dx) || 1 : 0,
            nd = nx ? 0 : Math.sign(dd) || 1;
          return {
            name: "Chalet",
            centre: h,
            nx,
            nd,
            x: h.x + nx * 4,
            d: h.d + nd * 3.5,
          };
        }
      }
    if (Math.abs(r.x - 36) < 1.6)
      for (const d of towers) {
        if (Math.abs(r.d - d) > 1.6 || !fresh(r, 36, d)) continue;
        const hit = roundHit(r, 36, d, 0.46, "Lift tower", oldX, oldD);
        if (hit) return hit;
      }
  }
  while (trees[r.treeIndex]?.d < oldD - 1) r.treeIndex++;
  for (let i = r.treeIndex; i < trees.length && trees[i].d <= r.d + 1; i++) {
    const t = trees[i];
    if ((r.park && Math.abs(t.x) < 18) || r.jump >= t.h || !fresh(r, t.x, t.d))
      continue;
    const hit = roundHit(r, t.x, t.d, 0.42, "Tree", oldX, oldD);
    if (hit) return hit;
  }
}

export function deflect(r, hit) {
  const x = Math.sin(r.turn),
    d = Math.cos(r.turn);
  const approach = -(x * hit.nx + d * hit.nd);
  if (r.air || approach > 0.43) return false;
  const bounce = 1.35 * Math.max(0, approach);
  r.turn = clamp(
    Math.atan2(x + bounce * hit.nx, d + bounce * hit.nd),
    -1.35,
    1.35,
  );
  r.speed *= 0.78 - 0.26 * Math.max(0, approach);
  r.x += hit.nx * 0.14;
  r.d += hit.nd * 0.14;
  r.impact = 0.65;
  r.graze = {
    x: hit.centre?.x ?? hit.x,
    d: hit.centre?.d ?? hit.d,
    until: r.time + 0.18,
  };
  r.landing = {
    grade: "Glancing hit",
    reason: hit.name + " · Speed reduced",
    time: r.time,
    score: 0,
  };
  return true;
}
