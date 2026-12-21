import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

// Build one vertex-coloured mesh per moving part. Small details share the same
// draw call as the garment, regardless of how many panels it contains.
const textile = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.83,
});
const shell = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.36,
  metalness: 0.1,
});
const rubber = new T.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.59,
});
export const black = "#111721",
  trim = "#364458",
  steel = "#bfcbd1",
  white = "#f3f6f6";
export function part(parent, name, draw, finish = "cloth") {
  const pieces = [];
  function add(g, color, at = [0, 0, 0], angles = [0, 0, 0]) {
    const count = g.attributes.position.count;
    if (!g.attributes.color) {
      const array = new Float32Array(count * 3),
        c = new T.Color(color);
      for (let i = 0; i < count; i++) c.toArray(array, 3 * i);
      g.setAttribute("color", new T.BufferAttribute(array, 3));
    }
    g.deleteAttribute("uv");
    g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)));
    g.translate(...at);
    pieces.push(g);
  }
  function box(c, at, size, r = 0.004, angles) {
    add(new RoundedBoxGeometry(...size, 1, r), c, at, angles);
  }
  function oval(c, at, r, angles) {
    add(new T.SphereGeometry(1, 16, 10).scale(...r), c, at, angles);
  }
  function cord(c, points, width = 0.003) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(path, points.length * 3, width, 6, false), c);
  }
  // Loft elliptical sections [height, half width, half depth, depth offset].
  // Stagger the small folds around the circumference, darkening their troughs.
  function loft(
    color,
    profile,
    { wrinkle = 0, seed = 1, at, angles, segments = 22, power = 1 } = {},
  ) {
    const pos = [],
      rgb = [],
      indices = [];
    const signed = (x) => Math.sign(x) * Math.abs(x) ** power;
    const base = profile[0][0],
      top = profile.at(-1)[0];
    const rows = [
      [base, 0.001, 0.001, profile[0][3]],
      ...profile,
      [top, 0.001, 0.001, profile.at(-1)[3]],
    ];
    rows.forEach(([h, w, d, z = 0], j) => {
      const t = (h - base) / (top - base);
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const wave =
          Math.sin(48 * t + seed + 2.6 * Math.cos(2 * a + 8 * t)) +
          0.45 * Math.sin(76 * t + 3 * Math.sin(3 * a + seed));
        const f = wrinkle * Math.sin(t * Math.PI) * wave;
        const bulge = 1 + f + 0.31 * wrinkle * Math.sin(6 * a + 4 * t + seed);
        pos.push(
          signed(Math.sin(a)) * w * bulge,
          h + wrinkle * 0.06 * Math.sin(3 * a + 17 * t) * Math.sin(t * Math.PI),
          z - signed(Math.cos(a)) * d * bulge,
        );
        const tint = typeof color === "function" ? color(t, a) : color;
        const shade =
          (0.94 + 0.06 * Math.cos(a * 2) + Math.min(0.06, 3 * f)) *
          (0.84 + 0.16 * Math.sin(t * Math.PI));
        const co = new T.Color(tint).multiplyScalar(shade);
        rgb.push(co.r, co.g, co.b);
        if (j > 0) {
          const n = (j - 1) * segments + i,
            b = (j - 1) * segments + ((i + 1) % segments);
          indices.push(n, n + segments, b, b, n + segments, b + segments);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setAttribute("color", new T.Float32BufferAttribute(rgb, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, null, at, angles);
  }
  draw({ box, oval, loft, cord, add });
  const merged = mergeGeometries(
    pieces.map((g) => (g.index ? g.toNonIndexed() : g)),
  );
  const mesh = new T.Mesh(
    merged,
    finish === "cloth" ? textile : finish === "polish" ? shell : rubber,
  );
  mesh.name = name;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

// Interpolate sizing stations to leave room for fabric folds along long panels.
export function cut(profile, rows = 30) {
  return Array.from({ length: rows + 1 }, (_, i) => {
    const y = profile[0][0] + ((profile.at(-1)[0] - profile[0][0]) * i) / rows;
    const index = profile.findIndex((p) => p[0] >= y);
    if (index <= 0) return index === 0 ? profile[0] : profile.at(-1);
    const a = profile[index - 1],
      b = profile[index],
      u = (y - a[0]) / (b[0] - a[0]);
    return [
      y,
      ...[1, 2, 3].map((j) => (a[j] || 0) * (1 - u) + (b[j] || 0) * u),
    ];
  });
}
