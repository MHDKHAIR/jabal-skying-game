import * as T from "three";
import { part, cut, trim, black, white } from "./tailor.js";
import { rings } from "./flight.js";

export function snowboard(parent, style) {
  return part(
    parent,
    "Snowboard",
    ({ loft, box, cord }) => {
      const profile = cut(
        [
          [-0.81, 0.042, 0.009, 0.09],
          [-0.77, 0.12, 0.009, 0.063],
          [-0.69, 0.153, 0.011, 0.024],
          [-0.59, 0.15, 0.014, 0.012],
          [0, 0.127, 0.015, 0.018],
          [0.59, 0.15, 0.014, 0.012],
          [0.69, 0.153, 0.011, 0.024],
          [0.77, 0.12, 0.009, 0.063],
          [0.81, 0.042, 0.009, 0.09],
        ],
        56,
      );
      loft(
        (t, a) =>
          t < 0.1 || t > 0.85
            ? style.coat
            : t > 0.8
              ? white
              : Math.cos(a) > 0
                ? style.panels
                : black,
        profile,
        { angles: [-Math.PI / 2, 0, 0], power: 0.33, segments: 20 },
      );
      for (const s of [-1, 1]) {
        cord(
          white,
          profile.map(([d, w, , y]) => [s * w, y, -d]),
          0.002,
        );
        const turn = -Math.PI / 2 - s * 0.22;
        box(trim, [0, 0.045, s * 0.273], [0.146, 0.038, 0.281], 0.015, [
          0,
          turn,
          0,
        ]);
        box(
          style.accent,
          [-0.117, 0.124, s * 0.3],
          [0.128, 0.182, 0.04],
          0.016,
          [0, turn, 0],
        );
        box(white, [0.086, 0.115, s * 0.25], [0.14, 0.033, 0.041], 0.012, [
          0,
          turn,
          0,
        ]);
        for (let j = 0; j < 3; j++)
          box(
            j === 2 ? style.accent : white,
            [0, 0.032, s * (0.46 + j * 0.042)],
            [0.2, 0.006, 0.022],
            0.002,
            [0, 0.22, 0],
          );
      }
    },
    "polish",
  );
}

// An inflated, ribbed fabric panel stretched between two moving seams.
function fabric(parent, style) {
  const g = new T.BufferGeometry(),
    n = 16;
  const pos = new T.BufferAttribute(new Float32Array((n + 1) ** 2 * 3), 3);
  const colors = [],
    indices = [];
  const ink = new T.Color();
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      const a = j * (n + 1) + i;
      if (i < n && j < n)
        indices.push(a, a + 1, a + n + 1, a + n + 1, a + 1, a + n + 2);
      ink.set(
        i <= 1 || i >= 15 || j === 16
          ? style.panels
          : i === 3 || j === 13
            ? white
            : style.coat,
      );
      ink.multiplyScalar(i % 2 ? 0.93 : 0.68);
      colors.push(ink.r, ink.g, ink.b);
    }
  g.setIndex(indices);
  g.setAttribute("position", pos);
  // Keep the vertex layout stable when compiling before the first flight.
  g.setAttribute(
    "normal",
    new T.BufferAttribute(new Float32Array(pos.array.length), 3),
  );
  g.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  const mesh = new T.Mesh(
    g,
    new T.MeshStandardMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      roughness: 0.76,
    }),
  );
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  parent.add(mesh);
  const a = new T.Vector3(),
    b = new T.Vector3(),
    v = new T.Vector3();
  return (start, end, left, right, normal) => {
    for (let j = 0; j <= n; j++) {
      const f = j / n;
      a.lerpVectors(start, end, f);
      b.lerpVectors(left, right, f);
      for (let i = 0; i <= n; i++) {
        v.lerpVectors(a, b, i / n).addScaledVector(
          normal,
          (0.055 + 0.009 * (i % 2)) *
            Math.sin((i * Math.PI) / n) *
            Math.sin(f * Math.PI),
        );
        pos.setXYZ(j * (n + 1) + i, v.x, v.y, v.z);
      }
    }
    pos.needsUpdate = true;
    g.computeVertexNormals();
  };
}
function parachute(parent, style) {
  return part(parent, "Ram air canopy", ({ box, cord }) => {
    for (let i = -6; i <= 6; i++) {
      const x = i * 0.386,
        y = 5.2 - 0.21 * x * x;
      box(
        Math.abs(i) === 4 ? white : Math.abs(i) > 4 ? style.panels : style.coat,
        [x, y, 0],
        [0.43, 0.35, 1.78],
        0.15,
        [0, 0, -0.34 * x],
      );
      if (i % 2 === 0)
        for (const side of [-1, 1])
          cord(
            trim,
            [
              [0.17 * Math.sign(i), 1.43, 0],
              [x * 0.51, 2.91, side * 0.32],
              [x, y - 0.08, side * 0.72],
            ],
            0.009,
          );
    }
  });
}
export function wingsuit(parent, style) {
  const group = new T.Group();
  parent.add(group);
  const wings = [fabric(group, style), fabric(group, style)],
    tail = fabric(group, style);
  const chute = parachute(group, style);
  function update(joints, r) {
    const { sides, spine } = joints;
    const normal = new T.Vector3(0, 0, 1).applyQuaternion(spine);
    for (const i of [0, 1]) {
      const s = sides[i];
      wings[i](s.shoulder, s.hip, s.wrist, s.knee, normal);
    }
    tail(sides[0].hip, sides[0].ankle, sides[1].hip, sides[1].ankle, normal);
    chute.visible = r.canopy > 0;
    chute.scale.set(r.canopy, 0.38 + 0.62 * r.canopy, r.canopy);
  }
  return { group, update };
}

export function airCourse(scene) {
  const group = new T.Group();
  scene.add(group);
  const hoop = new T.TorusGeometry(9, 0.34, 8, 64);
  const arc = new T.TorusGeometry(9, 0.38, 8, 4, 0.24);
  const orange = new T.MeshBasicMaterial({ color: 0xff4b17, fog: false });
  const blue = new T.MeshBasicMaterial({ color: 0x145185, fog: false });
  const pearl = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const markers = rings.map(({ x, y, d }) => {
    const ring = new T.Mesh(hoop, orange);
    for (let j = 0; j < 8; j++) {
      const band = new T.Mesh(arc, pearl);
      band.rotation.z = (j * Math.PI) / 4 - 0.12;
      ring.add(band);
    }
    ring.position.set(x, y, -d);
    ring.rotation.x = -0.282;
    group.add(ring);
    return ring;
  });
  function draw(r) {
    group.visible = r.sport === "wing" && !r.canopy;
    if (!group.visible) return;
    markers.forEach((mesh, i) => {
      mesh.visible = i >= r.ringIndex && i <= r.ringIndex + 1;
      mesh.material = i === r.ringIndex ? orange : blue;
    });
  }
  draw.firstRing = markers[0];
  return draw;
}
