import { Vector3 } from "three";
import { clamp, surface } from "./mountain.js";
import { chalets } from "./resort.js";

// A world-space heading lets the skier turn underneath a stationary viewpoint.
// Synchronize with the automatic camera while inactive so a drag starts there.
export function orbitCamera() {
  const offset = new Vector3(),
    target = new Vector3();
  let active = false,
    yaw = 0,
    pitch = 0,
    radius = 5;
  const reset = () => {
    active = false;
  };
  function rotate(dx, dy, width, height) {
    active = true;
    yaw -= (dx * Math.PI * 2) / width;
    pitch = clamp(pitch + (dy * Math.PI) / height, -0.92, 1.43);
  }
  function zoom(delta) {
    active = true;
    radius = clamp(radius * Math.exp(delta * 0.0012), 1.65, 14);
  }
  function apply(camera, focus, park, riding = false) {
    if (!active) {
      offset.subVectors(camera.position, focus);
      yaw = Math.atan2(offset.x, offset.z);
      radius = offset.length();
      pitch = Math.asin(offset.y / radius);
      return;
    }
    offset.set(
      Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      Math.cos(yaw) * Math.cos(pitch),
    );
    // Raise the ray over the snow, including any ridge between the two ends.
    // Shorten it before a chalet instead of letting a wall hide the skier.
    // Leave room for the cabin's near face and its full width on phones.
    const desired = riding
      ? Math.max(
          radius,
          1.65 +
            1.65 /
              (Math.tan((camera.fov * Math.PI) / 360) *
                Math.min(1, camera.aspect)),
        )
      : radius;
    let reach = desired,
      rise = offset.y;
    for (let i = 1; i <= 32; i++) {
      const distance = (i * desired) / 32;
      target.copy(focus).addScaledVector(offset, distance);
      const x = target.x,
        d = -target.z;
      if (
        !park &&
        chalets.some(
          (h) =>
            Math.abs(x - h.x) < 4.28 &&
            Math.abs(d - h.d) < 4.53 &&
            target.y < surface(h.x, h.d, false) + 7.8,
        )
      ) {
        reach = Math.max(0.55, distance - desired / 32);
        break;
      }
      rise = Math.max(rise, (surface(x, d, park) + 0.31 - focus.y) / distance);
    }
    offset.y = rise;
    camera.position.copy(focus).addScaledVector(offset, reach);
    camera.lookAt(focus);
  }
  return {
    get active() {
      return active;
    },
    get yaw() {
      return yaw;
    },
    get pitch() {
      return pitch;
    },
    setAngle(azimuth, elevation, distance) {
      active = true;
      yaw = azimuth;
      pitch = elevation;
      radius = distance;
    },
    rotate,
    zoom,
    apply,
    reset,
  };
}
