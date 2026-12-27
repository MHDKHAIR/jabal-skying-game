import { clamp } from "./mountain.js";

export const warmAfter = 30;

// Each rider owns a clock. It advances on simulation ticks so pausing,
// switching cameras and seeking in replay cannot trigger a gesture.
export function updateIdle(r, dt, moving) {
  const active =
    moving ||
    r.air ||
    r.ride ||
    r.stun ||
    r.fall ||
    r.rising ||
    r.seat ||
    r.sport === "wing" ||
    r.state === "lift";
  r.stillTime = active ? 0 : r.stillTime + dt;
  if (r.stillTime > warmAfter + 1e-8) {
    r.warmPhase = r.stillTime - warmAfter;
    r.warmBlend = 1;
  } else if (r.warmBlend) {
    // Finish lowering the arms as the first step or turn begins.
    r.warmBlend = Math.max(0, r.warmBlend - dt * 3.5);
    if (!r.warmBlend) r.warmPhase = 0;
  }
}

function ease(x) {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
}

// Overlapping breathing, weight transfer and occasional glances keep the
// resting pose alive even between bouts of rubbing gloves and shrugging.
export function idleMotion(r, style, amount) {
  const seed = style.phase + (r.id ?? 0) * 1.71;
  const t = r.time + seed;
  const breath = amount * Math.sin(t * 1.87 + 0.32 * Math.sin(t * 0.7));
  const shift =
    amount * (0.72 * Math.sin(t * 1.1) + 0.28 * Math.sin(t * 0.57 + 0.9));
  const glance =
    amount *
    (0.14 * Math.sin(t * 0.77) +
      0.29 * Math.sin(t * 1.43) * ease(Math.sin(t * 0.63) * 2));
  const phase = (r.warmPhase ?? 0) % (15 + 2 * Math.sin(seed));
  const warm = amount * (r.warmBlend ?? 0);
  const rub = warm * ease(phase / 0.78) * ease((5.9 - phase) / 0.85);
  const lift = rub * ease((phase - 2.6) / 0.7) * ease((4.85 - phase) / 0.65);
  const shrug = warm * ease((phase - 5.5) / 0.6) * ease((9.3 - phase) / 0.9);
  const squeeze = shrug * (0.5 + 0.5 * Math.sin(phase * 5.1 + seed));
  return {
    breath,
    shift,
    glance: glance * (1 - rub),
    rub,
    lift,
    shrug,
    squeeze,
    friction: rub * Math.sin(phase * 17 + seed) * (1 - 0.84 * lift),
    shiver: shrug * Math.sin(phase * 23 + seed),
    chin: 0.17 * rub + 0.15 * lift + 0.09 * shrug,
    flex: 0.016 * rub + 0.042 * squeeze + 0.009 * shrug,
  };
}
