import * as T from "three";
import { rockies } from "./regions.js";
import { region, surface, westLimit, eastLimit } from "./mountain.js";

// Continuous in world coordinates, including where adjacent terrain chunks meet.
// A broad glacial valley, buttresses and fractured strata at progressively smaller scales.
function ridgeRow(side, d) {
  const a = d + side * 323;
  const edge = side === 1 ? eastLimit : -westLimit;
  const toe = edge + 10 + 6 * Math.sin(a * 0.031) + 4 * Math.sin(a * 0.09);
  const crag =
    0.5 +
    0.26 * Math.cos(0.032 * a) +
    0.18 * Math.sin(0.053 * a + 1.1) +
    0.12 * Math.sin(0.11 * a);
  const peak =
    region === rockies
      ? 110 + 105 * crag + 32 * Math.cos(a * 0.009)
      : 54 + 77 * crag + 18 * Math.sin(a * 0.017);
  const base = surface(side * toe, d) - 9;
  return (t) => {
    const x = toe + 8 + 92 * t;
    const strata =
      10 * Math.abs(Math.sin(a * 0.08 + t * 4)) +
      6 * Math.sin(a * 0.26 - t * 6) +
      2.8 * Math.cos(a * 0.67 - t * 21) +
      1.8 * Math.sin(1.67 * a + t * 59);
    const y =
      base +
      peak *
        (region === rockies
          ? Math.min(1, t * 1.9) ** 0.72
          : Math.sin(Math.PI * 0.72 * t) ** 1.38) +
      strata * Math.min(1, 10 * t);
    const face =
      x +
      Math.sin(10 * t) * 7 +
      Math.sin(21 * t + a * 0.023) * 3 +
      strata * 0.33;
    return [side * face, y, -d];
  };
}
export function ridgePoint(side, d, t) {
  return ridgeRow(side, d)(t);
}
export function stone({ rockColor, rockNormal }, detail, storm) {
  const mat = new T.MeshStandardMaterial({
    map: rockColor,
    normalMap: rockNormal,
    roughness: 0.86,
    side: T.DoubleSide,
    transparent: true,
  });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.quality = detail;
    shader.uniforms.storm = storm;
    shader.fragmentShader =
      "uniform float storm; uniform float quality;\n" +
      shader.fragmentShader
        .replace(
          "#include <fog_fragment>",
          `
          // Keep rock relief readable above the more humid valley floor.
          float range=length(vViewPosition);
          float haze=mix(.57*smoothstep(52.,580.,range),smoothstep(12.,165.,range),storm);
          gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,haze);
          gl_FragColor.a=1.-smoothstep(480.,660.,range);
        `,
        )
        .replace(
          "#include <map_fragment>",
          `
      vec3 rock=texture2D(map,vMapUv).rgb;
      vec3 axis=normalize(transformDirectionByInverseViewMatrix(vNormal,viewMatrix));
      float up=abs(axis.y);
      float frost=smoothstep(.52,.79,up+(rock.g-.27)*.74);
      diffuseColor.rgb=mix(rock*vec3(.85,.94,1.13),vec3(.85,.925,1.),frost);
    `,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
      if(quality>.5){
        vec3 strata=texture2D(normalMap,vNormalMapUv).xyz*2.-1.;
        strata.xy*=mix(.91,.15,frost);
        normal=normalize(tbn*strata);
      }
    `,
        );
  };
  return mat;
}
// Continue beyond the uphill boundary with a folded ridge. The first
// row tucks under the snow so turning across the saddle reveals no seam.
export function summitBackdrop(material) {
  const grid = new T.PlaneGeometry(1, 1, 160, 40);
  const { position, uv } = grid.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = (uv.getX(i) - 0.5) * 840 + 96;
    const t = 1 - uv.getY(i);
    const d = -60 - 206 * t;
    const peak =
      112 +
      62 * Math.sin(x / 69) +
      34 * Math.cos(x / 23) +
      11 * Math.sin(x / 6);
    const stone =
      11 * Math.sin(x / 8 + d / 22) +
      5 * Math.cos(x / 3 - d / 14) +
      3 * Math.sin(x + d / 2);
    const base = surface(Math.min(eastLimit, Math.max(westLimit, x)), -64);
    const y =
      base - 3 + (peak + stone) * t + Math.min(1, t * 4) * (8 + stone * 0.55);
    position.setXYZ(i, x, y, -d);
    uv.setXY(i, x / 29, (y - d * 0.4) / 24);
  }
  grid.computeVertexNormals();
  return new T.Mesh(grid, material);
}

export function cliffs(chunk, start, material) {
  for (const side of [-1, 1]) {
    const face = chunk.children[side === -1 ? 0 : 1];
    const grid = face?.geometry ?? new T.PlaneGeometry(1, 1, 32, 48);
    const { position, uv } = grid.attributes;
    // All 33 vertices in a row share the same ground sample and peak.
    for (let row = 0; row < position.count; row += 33) {
      const d = start + 128 * Math.fround(1 - row / (33 * 48));
      const point = ridgeRow(side, d);
      for (let i = row; i < row + 33; i++) {
        const u = (i - row) / 32;
        const t = side === 1 ? u : 1 - u;
        const p = point(t);
        position.setXYZ(i, ...p);
        uv.setXY(i, d / 24 + t * 0.7, (p[1] + 0.14 * d + 56 * t) / 24);
      }
    }
    grid.computeVertexNormals();
    if (!face) chunk.add(new T.Mesh(grid, material));
    else {
      position.needsUpdate = uv.needsUpdate = true;
      grid.boundingSphere = grid.boundingBox = null;
    }
  }
}
