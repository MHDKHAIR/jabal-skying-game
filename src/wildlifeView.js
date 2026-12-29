import * as T from "three";
import { uploadInstances } from "./instances.js";
import { random } from "./mountain.js";
import { animalModels } from "./animals.js";
import { habitats, wildlifePose } from "./wildlife.js";

// Snow-covered banks over a recessed tunnel. The inner vault, threshold,
// sloping roof and back wall share the same floor as the animal.
function shelters(group, ground) {
  const positions = [],
    colors = [],
    color = new T.Color();
  const rock = new T.DodecahedronGeometry(1);
  const stone = rock.attributes.position;
  const rand = random(7832);
  function face(a, b, c, tint) {
    positions.push(...a, ...b, ...c);
    color.setHex(tint);
    for (let i = 0; i < 3; i++) colors.push(color.r, color.g, color.b);
  }
  for (const h of habitats()) {
    if (!h.den) continue;
    const s = h.kind === "hare" ? 0.77 : 1;
    const cs = Math.cos(h.turn),
      sn = Math.sin(h.turn);
    function point(width, y, depth) {
      const x = h.x + cs * width - sn * depth,
        d = h.d - sn * width - cs * depth;
      return [x, ground(x, d) + y, -d];
    }
    const rings = [
      [0.54 * s, 0.83 * s, 1.8, 0x161821],
      [0.61 * s, 0.91 * s, 0, 0x303037],
      [0.82 * s, 1.12 * s, -0.12, 0x766f67],
      [1.05 * s, 1.29 * s, 0.14, 0x989184],
      [1.89 * s, 1.47 * s, 0.81, 0xd6e0ec],
      [2.21 * s, 1.31 * s, 1.63, 0xd6e0ec],
      [1.74 * s, 0.81 * s, 2.48, 0xd6e0ec],
      [1.11 * s, -0.14, 3.21, 0xd6e0ec],
    ];
    let prior;
    for (const [w, y, z, tint] of rings) {
      const arch = [];
      for (let j = 0; j <= 12; j++) {
        const a = (j * Math.PI) / 12;
        const uneven = 1 + 0.097 * Math.sin(j * 13.4 + h.x + z);
        const p = point(
          w * Math.cos(a) * uneven,
          y * Math.sin(a) * uneven - 0.055,
          z,
        );
        arch.push(p);
        if (!j) continue;
        if (!prior) face(arch[j - 1], p, point(0, -0.04, z), tint);
        else {
          face(prior[j - 1], prior[j], p, tint);
          face(prior[j - 1], p, arch[j - 1], tint);
        }
      }
      prior = arch;
    }
    // Broken rock around the mouth with irregular snow on upper facets.
    // Bake into the bank mesh so all refuges still use one draw call.
    for (const side of [-1, 1]) {
      for (let k = 0; k < 5; k++) {
        const x = side * s * (0.93 + rand() * 0.18 + 0.17 * k);
        const z = rand() * 0.5 - 0.29;
        const w = s * (0.29 + rand() * 0.22),
          hgt = s * (0.47 + rand() * 0.31) * (1 - 0.16 * k);
        const skew = rand() * 0.43;
        const vertex = (i) =>
          point(
            x + stone.getX(i) * w + stone.getY(i) * skew * side,
            (stone.getY(i) + 0.26) * hgt,
            z + stone.getZ(i) * w * 1.32,
          );
        for (let i = 0; i < stone.count; i += 3) {
          const top =
            (stone.getY(i) + stone.getY(i + 1) + stone.getY(i + 2)) / 3;
          face(
            vertex(i),
            vertex(i + 1),
            vertex(i + 2),
            top > 0.37 ? 0xd6e0ec : top < 0 ? 0x45454a : 0x746f68,
          );
        }
      }
    }
    // Darken the snow progressively into the opening.
    for (let i = 0; i < 6; i++) {
      const z = i * 0.3;
      const a = point(-0.56 * s, 0.022, z),
        b = point(0.56 * s, 0.022, z);
      const c = point(-0.56 * s, 0.022, z + 0.3),
        d = point(0.56 * s, 0.022, z + 0.3);
      const shade = [
        0x697586, 0x495669, 0x333846, 0x242735, 0x161922, 0x11131a,
      ][i];
      face(a, b, c, shade);
      face(b, c, d, shade);
    }
  }
  rock.dispose();
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({
      side: T.DoubleSide,
      vertexColors: true,
      flatShading: true,
    }),
  );
  group.add(mesh);
}

function stamps(group, ground, tint) {
  const geo = new T.CircleGeometry(1, 9);
  geo.rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    color: 0x405a75,
    transparent: true,
    opacity: 0.43,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const prints = new T.InstancedMesh(geo, material, 4096);
  const shade = new T.InstancedMesh(geo, material.clone(), 16);
  shade.material.opacity = 0.25;
  for (const mesh of [prints, shade]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  const part = new T.Object3D();
  function mark(mesh, a, x, d, w, l) {
    const sn = Math.sin(a.turn),
      cs = Math.cos(a.turn);
    const px = a.x + x * cs + d * sn,
      pd = a.d - x * sn + d * cs;
    const y = ground(px, pd);
    const pitch = Math.atan(
      (ground(px + sn * l, pd + cs * l) - ground(px - sn * l, pd - cs * l)) /
        (2 * l),
    );
    const bank = Math.atan(
      (ground(px + cs * w, pd - sn * w) - ground(px - cs * w, pd + sn * w)) /
        (2 * w),
    );
    part.position.set(px, y + 0.012, -pd);
    part.rotation.set(pitch, -a.turn, bank, "YXZ");
    part.scale.set(w, 1, l);
    part.updateMatrix();
    mesh.setMatrixAt(mesh.count++, part.matrix);
  }
  let last, budget;
  function update(frame, r, limit) {
    material.color.set(0x405a75).multiply(tint);
    shade.material.color.copy(material.color);
    if (last === frame && limit === budget) return;
    last = frame;
    budget = limit;
    prints.count = 0;
    for (
      let i = frame.prints.length - 1;
      i >= Math.max(0, frame.prints.length - limit);
      i--
    ) {
      const a = frame.prints[i];
      const fade = Math.min(1, (55 - frame.age + a.age) / 14);
      if (fade <= 0) break;
      if (Math.abs(a.d - r.d) > 68 || Math.abs(a.x - r.x) > 68) continue;
      const dot = (x, d, w, l) => mark(prints, a, x, d, w * fade, l * fade);
      if (a.kind === "hare") {
        for (const s of [-1, 1]) {
          dot(s * 0.064, 0.085, 0.032, 0.077);
          dot(s * 0.039, -0.078 + s * 0.023, 0.023, 0.038);
        }
      } else if (a.kind === "fox") {
        dot(a.side * 0.067, 0, 0.047, 0.044);
        for (const s of [-1, 0, 1])
          dot(
            a.side * 0.067 + s * 0.034,
            0.067 - Math.abs(s) * 0.012,
            0.016,
            0.021,
          );
      } else {
        for (const s of [-1, 1])
          dot(a.side * 0.113 + s * 0.031, 0, 0.024, 0.077);
      }
    }
    uploadInstances(prints);
  }
  return { update, shade, mark };
}

export function wildlifeView(group, ground, tint = new T.Color()) {
  shelters(group, ground);
  const models = animalModels(group),
    tracks = stamps(group, ground, tint);
  const homes = habitats();
  const near = [];
  return function draw(r, quality) {
    const frame = r.wildlife;
    group.visible = !!frame;
    if (!frame) return;
    const { animals, reach, prints } = quality.wildlife;
    near.length = 0;
    const far = Math.min(reach, quality.reach * (1 - r.snow) + 86 * r.snow);
    for (let id = 0; id < homes.length; id++) {
      const a = frame.current[id];
      if (a.state === "hidden") continue;
      const bird = homes[id].kind === "eagle";
      const dist = (a.x - r.x) ** 2 + (a.d - r.d) ** 2;
      if (dist < (bird ? Math.max(far, 155) : far) ** 2)
        near.push({ id, dist, bird });
    }
    near.sort((a, b) => a.dist - b.dist);
    models.begin();
    tracks.shade.count = 0;
    let count = 0;
    for (const { id, dist, bird } of near) {
      if (!bird && ++count > animals) continue;
      const a = wildlifePose(frame, id, r.time);
      const kind = homes[id].kind;
      models.draw(kind, a, id, r.time, ground, dist < 55 ** 2);
      if (!bird && dist < 60 ** 2) {
        const w = kind === "hare" ? 0.15 : kind === "fox" ? 0.2 : 0.36;
        tracks.mark(tracks.shade, a, 0, 0, w, w * 1.85);
      }
    }
    models.end();
    uploadInstances(tracks.shade);
    tracks.update(frame, r, prints);
  };
}
