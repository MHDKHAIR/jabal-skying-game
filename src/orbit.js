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
    radius = 5,
    followScale = 1,
    chaseRadius = 5;
  const reset = (scale = 1) => {
    active = false;
    followScale = scale;
  };
  function rotate(dx, dy, width, height) {
    active = true;
    yaw -= (dx * Math.PI * 2) / width;
    pitch = clamp(pitch + (dy * Math.PI) / height, -0.92, 1.43);
  }
  function zoom(delta) {
    active = true;
    zoomBy(Math.exp(delta * 0.0012));
  }
  // Pinching the chase view changes distance without locking its heading.
  function zoomBy(factor) {
    radius = clamp(radius * factor, active ? 1.65 : 2.6, 14);
    if (!active) followScale = radius / chaseRadius;
  }
  function apply(camera, focus, riding = false) {
    if (!active) {
      offset.subVectors(camera.position, focus);
      yaw = Math.atan2(offset.x, offset.z);
      chaseRadius = offset.length();
      pitch = Math.asin(offset.y / chaseRadius);
      radius = chaseRadius;
      // A full traverse can put the default chase camera inside the uphill bank.
      if (
        followScale === 1 &&
        camera.position.y >
          surface(camera.position.x, -camera.position.z) + 0.31
      )
        return;
      radius = clamp(chaseRadius * followScale, 2.6, 14);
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
        chalets.some(
          (h) =>
            Math.abs(x - h.x) < 4.28 &&
            Math.abs(d - h.d) < 4.53 &&
            target.y < surface(h.x, h.d) + 7.8,
        )
      ) {
        reach = Math.max(0.55, distance - desired / 32);
        break;
      }
      rise = Math.max(rise, (surface(x, d) + 0.31 - focus.y) / distance);
    }
    const obstructed = rise > offset.y || reach < desired;
    offset.y = rise;
    camera.position.copy(focus).addScaledVector(offset, reach);
    if (active || obstructed) camera.lookAt(focus);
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
    // Copy the camera controls without retaining the retired scene.
    copyTo(target) {
      if (active) target.setAngle(yaw, pitch, radius);
      else target.reset(followScale);
    },
    setAngle(azimuth, elevation, distance) {
      active = true;
      yaw = azimuth;
      pitch = elevation;
      radius = distance;
    },
    rotate,
    zoom,
    zoomBy,
    apply,
    reset,
  };
}
