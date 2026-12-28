// The middle of the pad coasts. Small moves near centre make gentle turns.
// The arrow centres still give full steering with one press.
export function padInput(x, y, walking) {
  const axis = (v) => {
    const magnitude = Math.min(1, Math.max(0, (Math.abs(v) - 0.14) / 0.86));
    return magnitude ? Math.sign(v) * magnitude ** 1.35 : 0;
  };
  return {
    steer: axis(x),
    walk: walking ? axis(-y) : 0,
  };
}

export function swipeTrick(dx, dy) {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? "leftSpin" : "rightSpin";
  return dy < 0 ? "front" : "back";
}

// Only contacts that start on open scenery belong to the camera. A finger
// holding a steering or action control never contributes to pinch distance.
export function cameraGesture() {
  const points = new Map();
  let pinching = false;
  function span() {
    const [a, b] = points.values();
    return Math.max(12, Math.hypot(a.x - b.x, a.y - b.y));
  }
  return {
    get ids() {
      return points.keys();
    },
    start(id, x, y, touch) {
      if (points.size >= 2 || (points.size && (!touch || pinching)))
        return false;
      points.set(id, { x, y, threshold: touch ? 6 : 0 });
      if (points.size === 2) pinching = true;
      return true;
    },
    move(id, x, y) {
      const p = points.get(id);
      if (!p) return;
      if (pinching) {
        // Lifting one finger must not accidentally turn off chase mode.
        if (points.size < 2) return;
        const before = span();
        p.x = x;
        p.y = y;
        const factor = before / span();
        if (factor !== 1) return { factor };
        return;
      }
      const dx = x - p.x,
        dy = y - p.y;
      if (Math.hypot(dx, dy) <= p.threshold) return;
      p.x = x;
      p.y = y;
      p.threshold = 0;
      return { dx, dy };
    },
    end(id) {
      points.delete(id);
      if (!points.size) pinching = false;
      return !points.size;
    },
  };
}
