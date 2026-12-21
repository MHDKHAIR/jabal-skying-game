import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

export const skiers = [
  {
    name: "Luca",
    coat: "#ff3c12",
    pants: "#182435",
    helmet: "#172338",
    pack: "#242936",
  },
  {
    name: "Nora",
    coat: "#19c4c9",
    pants: "#243149",
    helmet: "#ffffff",
    pack: "#203952",
  },
  {
    name: "Felix",
    coat: "#ffc229",
    pants: "#143943",
    helmet: "#102434",
    pack: "#414453",
  },
  {
    name: "Mia",
    coat: "#ed426c",
    pants: "#282343",
    helmet: "#e9edf8",
    pack: "#272139",
  },
];

export function createSkier(style) {
  const root = new T.Group();
  const black = "#131c29",
    gray = "#576778",
    white = "#f6fafc";
  const materials = new Map();
  function mesh(parent, geometry, color, x, y, z) {
    if (!materials.has(color))
      materials.set(
        color,
        new T.MeshStandardMaterial({ color, roughness: 0.68 }),
      );
    const m = new T.Mesh(geometry, materials.get(color));
    m.position.set(x, y, z);
    parent.add(m);
    m.castShadow = true;
    return m;
  }
  function box(parent, c, w, h, d, x, y, z, r = 0.016) {
    return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), c, x, y, z);
  }
  function oval(parent, c, w, h, d, x, y, z) {
    const m = mesh(parent, new T.SphereGeometry(1, 20, 14), c, x, y, z);
    m.scale.set(w, h, d);
    return m;
  }
  function limb(parent, c, a, b, r1, r2) {
    const m = mesh(parent, new T.CylinderGeometry(r2, r1, 1, 14), c, 0, 0, 0);
    const up = new T.Vector3(0, 1, 0);
    return (start = a, end = b) => {
      const p = new T.Vector3(...start),
        q = new T.Vector3(...end);
      m.position.lerpVectors(p, q, 0.5);
      const dir = q.sub(p);
      m.scale.y = dir.length() + 0.016;
      m.quaternion.setFromUnitVectors(up, dir.normalize());
    };
  }
  const body = new T.Group();
  root.add(body);
  oval(body, style.pants, 0.201, 0.135, 0.145, 0, 0, 0);
  box(body, style.coat, 0.43, 0.55, 0.31, 0, 0.285, 0, 0.12);
  oval(body, style.coat, 0.235, 0.127, 0.148, 0, 0.46, 0);
  box(body, black, 0.014, 0.51, 0.018, 0, 0.3, -0.155);
  box(body, style.coat, 0.43, 0.15, 0.32, 0, 0.08, 0, 0.052);
  oval(body, style.coat, 0.2, 0.111, 0.19, 0, 0.54, 0.04);
  oval(body, black, 0.127, 0.141, 0.129, 0, 0.651, 0);
  oval(body, style.helmet, 0.16, 0.17, 0.172, 0, 0.743, -0.025);
  oval(body, gray, 0.164, 0.043, 0.175, 0, 0.721, -0.025);
  oval(
    body,
    "#ed6311",
    0.153,
    0.076,
    0.085,
    0,
    0.71,
    -0.152,
  ).material.roughness = 0.15;
  box(body, white, 0.076, 0.018, 0.012, 0, 0.721, 0.148);
  box(body, style.pack, 0.302, 0.44, 0.17, 0, 0.286, 0.19, 0.076);
  box(body, black, 0.264, 0.316, 0.075, 0, 0.26, 0.26, 0.047);
  box(body, gray, 0.235, 0.005, 0.012, 0, 0.345, 0.298);
  box(body, style.coat, 0.04, 0.063, 0.01, 0, 0.28, 0.301);
  box(body, white, 0.026, 0.008, 0.01, 0, 0.28, 0.309);
  box(body, white, 0.008, 0.026, 0.01, 0, 0.28, 0.309);
  const sides = [-1, 1].map((s) => {
    box(body, black, 0.058, 0.165, 0.33, s * 0.139, 0.495, 0.026, 0.028);
    box(body, black, 0.053, 0.359, 0.032, s * 0.138, 0.309, -0.141).rotation.z =
      s * 0.102;
    oval(body, style.helmet, 0.039, 0.079, 0.07, s * 0.137, 0.655, -0.013);
    const foot = new T.Group();
    root.add(foot);
    box(foot, black, 0.114, 0.035, 1.81, 0, 0.027, -0.123);
    box(foot, style.coat, 0.115, 0.008, 0.24, 0, 0.046, 0.64);
    box(foot, white, 0.115, 0.008, 0.045, 0, 0.046, 0.494);
    box(foot, style.coat, 0.114, 0.035, 0.224, 0, 0.074, -1.123).rotation.x =
      0.31;
    box(foot, gray, 0.123, 0.078, 0.42, 0, 0.08, 0);
    box(foot, black, 0.145, 0.22, 0.295, 0, 0.185, -0.01, 0.046);
    for (let i = 0; i < 2; i++)
      box(foot, style.coat, 0.15, 0.034, 0.2, 0, 0.17 + 0.061 * i, 0.032);
    const calf = limb(root, style.pants, null, null, 0.093, 0.092);
    const thigh = limb(root, style.pants, null, null, 0.097, 0.113);
    const knee = oval(root, style.pants, 0.098, 0.1, 0.098, 0, 0, 0);
    const upper = limb(body, style.coat, null, null, 0.094, 0.084);
    const lower = limb(body, style.coat, null, null, 0.084, 0.057);
    const elbow = oval(body, style.coat, 0.087, 0.089, 0.085, 0, 0, 0);
    const glove = oval(body, black, 0.067, 0.088, 0.071, 0, 0, 0);
    const pole = limb(body, black, null, null, 0.012, 0.008);
    const ring = oval(body, black, 0.045, 0.013, 0.045, 0, 0, 0);
    return (lean, tuck, jump, phase, brake, grab) => {
      const holding = grab === s;
      foot.position.x = s * (0.172 + brake * 0.072 + jump * 0.039);
      foot.position.y = holding ? 0.22 * jump : 0;
      foot.rotation.x = holding ? 0.22 : 0;
      foot.rotation.y = s * brake * 0.21;
      foot.rotation.z = -lean * 0.27;
      const k = [
        s * 0.16 + lean * 0.101,
        0.518 - 0.09 * tuck,
        0.035 - 0.228 - 0.081 * tuck - 0.114 * jump,
      ];
      if (holding) {
        k[0] += 0.09 * s;
        k[1] += 0.14;
      }
      calf([foot.position.x, 0.24 + foot.position.y, 0.024], k);
      knee.position.set(...k);
      thigh(k, [s * 0.105 + body.position.x, body.position.y, body.position.z]);
      const swing = s * Math.sin(phase) * 0.07 * (1 - tuck);
      const e = [s * (0.299 + 0.15 * jump), 0.225 + 0.1 * jump, 0.149 + swing];
      const hand = [
        s * (0.401 + 0.32 * jump - 0.29 * tuck),
        0.067 + 0.28 * tuck + 0.293 * jump + swing,
        -0.084 - 0.216 * tuck + swing,
      ];
      if (holding) {
        const target = new T.Vector3(
          foot.position.x,
          foot.position.y + 0.04,
          -0.29,
        );
        target
          .sub(body.position)
          .applyQuaternion(body.quaternion.clone().invert());
        hand.splice(0, 3, ...target.toArray());
        e[0] = s * 0.295;
        e[1] = 0.13;
        e[2] = -0.08;
      }
      const tip = [
        hand[0] + s * (0.219 + 0.28 * tuck),
        hand[1] - 0.97 + 0.44 * tuck + 0.63 * jump,
        hand[2] + 0.634 + 0.472 * tuck + 0.24 * jump,
      ];
      upper([s * 0.189, 0.47, 0], e);
      lower(e, hand);
      elbow.position.set(...e);
      glove.position.set(...hand);
      pole(hand, tip);
      ring.position.set(...tip);
    };
  });
  function pose(lean, tuck, jump, phase, brake, grab) {
    body.position.set(
      0.204 * lean,
      0.829 -
        0.173 * tuck -
        0.088 * Math.abs(lean) -
        0.113 * jump +
        0.011 * Math.sin(phase),
      0.083 + tuck * 0.119,
    );
    body.rotation.set(
      -0.273 - 0.587 * tuck + 0.123 * jump,
      lean * 0.21 + (grab || 0) * 0.24,
      -lean * 0.329,
    );
    for (const side of sides) side(lean, tuck, jump, phase, brake, grab);
  }
  pose(0, 0, 0, 0, 0);
  return { root, pose };
}
