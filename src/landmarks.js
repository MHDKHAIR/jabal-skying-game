import * as T from "three";
import {
  caves,
  caveLength,
  caveRadius,
  wallWidth,
  height,
  random,
} from "./mountain.js";
import { ledgeHeight } from "./flight.js";

// Sweep a closed horseshoe section downhill. The snow remains the floor,
// so tracks, bindings and the side walls follow the same terrain.
function passage(cave, rock, ice, snow) {
  const a = caveRadius,
    b = a + wallWidth;
  const section = [
    [-b, -2],
    [-b, 5],
    [-b + 1, 10],
    [-10, 13],
    [-4, 15],
    [3, 14],
    [10, 13],
    [b - 1, 9],
    [b, 5],
    [b, -2],
    [a, -2],
    [a, 4],
    [8, 7],
    [5, 9],
    [1, 10],
    [-4, 9.5],
    [-8, 7],
    [-a, 4],
    [-a, -2],
  ];
  const n = section.length,
    rows = 24,
    rand = random(cave.d);
  const points = [];
  for (let i = 0; i <= rows; i++) {
    const d = cave.d + caveLength * (i / rows - 0.5);
    for (const [j, [u, v]] of section.entries()) {
      const x = cave.x + u + (v > 4 ? (rand() - 0.5) * 1.45 : 0);
      const z =
        d +
        (i === 0 || i === rows
          ? v > 4
            ? (rand() - 0.5) * 3
            : 0
          : (rand() - 0.5) * 1.1);
      const floor = height(x, z);
      points.push(
        new T.Vector3(x, floor + v + (rand() - 0.5) * (j >= 10 ? 0.85 : 2), -z),
      );
    }
  }
  const vertices = [],
    uv = [],
    geo = new T.BufferGeometry();
  function face(i, j, k) {
    const p = points[i],
      q = points[j],
      r = points[k];
    const normal = new T.Triangle(p, q, r).getNormal(new T.Vector3());
    const cap = Math.abs(normal.z) > 0.85;
    for (const v of [p, q, r]) {
      vertices.push(v.x, v.y, v.z);
      uv.push(
        (cap || Math.abs(normal.y) > 0.65 ? v.x : v.y) / 5,
        (cap ? v.y : v.z) / 5,
      );
    }
  }
  for (let j = 0; j < n; j++) {
    const first = vertices.length / 3;
    for (let i = 0; i < rows; i++) {
      const s = i * n + j,
        t = i * n + ((j + 1) % n);
      face(s, t, s + n);
      face(t, t + n, s + n);
    }
    geo.addGroup(
      first,
      6 * rows,
      j >= 10 && j < 18 ? 1 : j >= 2 && j < 7 ? 2 : 0,
    );
  }
  const first = vertices.length / 3;
  const ends = T.ShapeUtils.triangulateShape(
    section.map(([x, y]) => new T.Vector2(x, y)),
    [],
  );
  for (const [i, j, k] of ends) {
    face(i, j, k);
    face(rows * n + i, rows * n + k, rows * n + j);
  }
  geo.addGroup(first, vertices.length / 3 - first, 0);
  geo.setAttribute("position", new T.Float32BufferAttribute(vertices, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.computeVertexNormals();
  return new T.Mesh(geo, [rock, ice, snow]);
}

export function buildLandmarks(scene, materials) {
  const rock = new T.MeshStandardMaterial({
    map: materials.rockColor,
    normalMap: materials.rockNormal,
    side: T.DoubleSide,
    roughness: 0.94,
  });
  const ice = new T.MeshStandardMaterial({
    color: 0x609ac6,
    emissive: 0x09233d,
    normalMap: materials.rockNormal,
    roughness: 0.39,
    side: T.DoubleSide,
  });
  const snow = new T.MeshStandardMaterial({
    color: 0xe6f5ff,
    normalMap: materials.snowNormal,
    side: T.DoubleSide,
  });
  const stone = new T.IcosahedronGeometry(1, 0);
  const rand = random(153);
  for (const c of caves) {
    scene.add(passage(c, rock, ice, snow));
    const blocks = new T.InstancedMesh(stone, rock, 30);
    const teeth = new T.InstancedMesh(stone, ice, 18);
    const block = new T.Object3D(),
      tooth = new T.Object3D();
    let rocks = 0,
      icicles = 0;
    scene.add(blocks, teeth);
    // Broken strata and overhanging ice frame both mouths.
    for (const end of [-1, 1]) {
      for (let i = -7; i <= 7; i++) {
        const u = i * 1.73,
          x = c.x + u,
          d = c.d + (end * caveLength) / 2;
        const high = height(x, d) + 12.6 - 0.028 * u * u;

        block.position.set(x, high, -d);
        block.scale.set(1.6 + rand(), 2 + rand() * 1.5, 1.2 + rand());
        block.rotation.set(rand() * 0.6, rand(), rand() * 0.8);
        block.updateMatrix();
        blocks.setMatrixAt(rocks++, block.matrix);
        if (Math.abs(i) < 5) {
          tooth.position.set(x, high - 2.4, -d);
          tooth.scale.set(0.63 + rand(), 1.2 + rand() * 1.45, 1 + rand());
          tooth.rotation.z = (rand() - 0.5) * 0.45;
          tooth.updateMatrix();
          teeth.setMatrixAt(icicles++, tooth.matrix);
        }
      }
    }
  }

  const cliff = new T.Group();
  const outline = new T.Shape();
  outline.moveTo(-2, 1);
  for (const [x, d] of [
    [2, 1],
    [4, -1],
    [9, -3],
    [11, -8],
    [16, -12],
    [14, -23],
    [-14, -23],
    [-12, -10],
    [-8, -4],
    [-4, -3],
  ])
    outline.lineTo(x, d);
  for (const [depth, material] of [
    [52, rock],
    [0.36, snow],
  ]) {
    const geo = new T.ExtrudeGeometry(outline, { depth, bevelEnabled: false });
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6);
    geo.rotateX(-Math.PI / 2);
    const mesh = new T.Mesh(geo, material);
    mesh.position.y = ledgeHeight - depth - (material === rock ? 0.36 : 0);
    cliff.add(mesh);
  }
  scene.add(cliff);
  return (r) => {
    cliff.visible = !!r.cliff && r.d < 400;
  };
}
