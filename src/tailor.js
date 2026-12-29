import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { snowTile } from "./snow.js";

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

// Project the grain in each garment's own space. Powder stays attached through
// a tuck or flip, with most settling on shoulders, folds and upper surfaces.
let grain;
export function weatherproof(root, nodes) {
  if (!grain) {
    grain = new T.DataTexture(snowTile(128), 128, 128);
    grain.wrapS = grain.wrapT = T.RepeatWrapping;
    grain.magFilter = T.LinearFilter;
    grain.minFilter = T.LinearMipmapLinearFilter;
    grain.generateMipmaps = true;
    grain.needsUpdate = true;
  }
  const layer = { value: 0 };
  const materials = new Map();
  root.traverse((mesh) => {
    const base = mesh.material;
    if (base !== textile && base !== shell && mesh.name !== "Ski boot") return;
    if (!materials.has(base)) {
      const mat = nodes?.outerwear(grain, layer) ?? base.clone();
      mat.roughness = base.roughness;
      mat.metalness = base.metalness;
      if (!nodes)
        mat.onBeforeCompile = (shader) => {
          shader.uniforms.grain = { value: grain };
          shader.uniforms.layer = layer;
          const varying = "varying vec3 clothPoint; varying float facing;\n";
          shader.vertexShader =
            varying +
            shader.vertexShader.replace(
              "#include <begin_vertex>",
              "#include <begin_vertex>\nclothPoint = position; facing = normal.y;",
            );
          shader.fragmentShader =
            varying +
            "uniform sampler2D grain; uniform float layer;\n" +
            shader.fragmentShader.replace(
              "#include <color_fragment>",
              `
          #include <color_fragment>
          vec2 p = clothPoint.xy + clothPoint.z * vec2(.73, -.52);
          vec3 fleck = texture2D(grain, p * 5.).rgb;
          vec3 mottle = texture2D(grain, (clothPoint.zy - clothPoint.x * .37) * 1.8).rgb;
          float tooth = fleck.r + mottle.g - 1.;
          float settled = layer * (.53 + .56 * facing) + (fleck.b + mottle.b - 1.) * .67 + tooth * .32;
          float dust = layer * (.04 + .9 * smoothstep(.56, .81, settled));
          diffuseColor.rgb = mix(diffuseColor.rgb * (1. + .32 * tooth),
            vec3(.76,.86,.97) * (.88 + .21 * fleck.r), dust);`,
            );
        };
      materials.set(base, mat);
    }
    mesh.material = materials.get(base);
  });
  return layer;
}
export const black = "#111721",
  trim = "#364458",
  steel = "#bfcbd1",
  white = "#f3f6f6";
// A garment's shape depends on its cut (left/right or jacket build), while
// each outfit has its own dye. Share immutable buffers across independent rigs.
const shapes = new Map();
export function part(parent, name, draw, finish = "cloth", variant = 0) {
  const key = name + ":" + variant;
  if (!shapes.has(key)) shapes.set(key, buildShape(draw));
  const { geometry, panels } = shapes.get(key);
  const dressed = new T.BufferGeometry();
  dressed.setIndex(geometry.index);
  dressed.setAttribute("position", geometry.attributes.position);
  dressed.setAttribute("normal", geometry.attributes.normal);
  const rgb = new Float32Array(geometry.attributes.position.count * 3);
  const palette = new Map();
  let panel = 0,
    offset = 0;
  // Replay only the color choices. The loft samples keep the original
  // panel boundaries and shading at the folds of the fabric.
  function paint(color) {
    const { count, samples } = panels[panel++];
    for (let i = 0; i < count; i++) {
      const tint =
        typeof color === "function"
          ? color(samples[3 * i], samples[3 * i + 1])
          : color;
      if (!palette.has(tint)) palette.set(tint, new T.Color(tint));
      const c = palette.get(tint);
      const shade = samples ? samples[3 * i + 2] : 1;
      rgb[offset++] = c.r * shade;
      rgb[offset++] = c.g * shade;
      rgb[offset++] = c.b * shade;
    }
  }
  draw({ box: paint, oval: paint, loft: paint, cord: paint });
  dressed.setAttribute("color", new T.BufferAttribute(rgb, 3));
  const mesh = new T.Mesh(
    dressed,
    finish === "cloth" ? textile : finish === "polish" ? shell : rubber,
  );
  mesh.name = name;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function buildShape(draw) {
  const pieces = [];
  const panels = [];
  function add(g, at = [0, 0, 0], angles = [0, 0, 0], samples) {
    const count = g.attributes.position.count;
    panels.push({ count, samples });
    // Rounded boxes arrive unindexed. Give them sequential indices so
    // merging keeps the shared vertices in the larger lofts and tubes.
    if (!g.index)
      g.setIndex(
        new T.BufferAttribute(
          Uint16Array.from({ length: count }, (_, i) => i),
          1,
        ),
      );
    g.deleteAttribute("uv");
    g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)));
    g.translate(...at);
    pieces.push(g);
  }
  function box(_, at, size, r = 0.004, angles) {
    add(
      r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size),
      at,
      angles,
    );
  }
  function oval(_, at, r, angles) {
    add(new T.SphereGeometry(1, 16, 10).scale(...r), at, angles);
  }
  function cord(_, points, width = 0.003) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
    add(new T.TubeGeometry(path, points.length * 3, width, 6, false));
  }
  // Loft elliptical sections [height, half width, half depth, depth offset].
  // Stagger the small folds around the circumference, darkening their troughs.
  function loft(
    _,
    profile,
    { wrinkle = 0, seed = 1, at, angles, segments = 22, power = 1 } = {},
  ) {
    const pos = [],
      indices = [];
    const signed = (x) => Math.sign(x) * Math.abs(x) ** power;
    const base = profile[0][0],
      top = profile.at(-1)[0];
    const rows = [
      [base, 0.001, 0.001, profile[0][3]],
      ...profile,
      [top, 0.001, 0.001, profile.at(-1)[3]],
    ];
    const samples = new Float64Array(rows.length * segments * 3);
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
        const shade =
          (0.94 + 0.06 * Math.cos(a * 2) + Math.min(0.06, 3 * f)) *
          (0.84 + 0.16 * Math.sin(t * Math.PI));
        const k = (j * segments + i) * 3;
        samples[k] = t;
        samples[k + 1] = a;
        samples[k + 2] = shade;
        if (j > 0) {
          const n = (j - 1) * segments + i,
            b = (j - 1) * segments + ((i + 1) % segments);
          indices.push(n, n + segments, b, b, n + segments, b + segments);
        }
      }
    });
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    add(g, at, angles, samples);
  }
  draw({ box, oval, loft, cord });
  return { geometry: mergeGeometries(pieces), panels };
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
