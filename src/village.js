import * as T from "three";
import { stations, towers, towerGap, cable, chalets } from "./resort.js";
import { height, region } from "./mountain.js";
import { rockies } from "./regions.js";

// Batch the wooden buildings, window frames, snow caps and lift hardware.
function batch(parent, build, material = new T.MeshLambertMaterial()) {
  const parts = [];
  const box = (color, x, y, d, w, h, l, roll = 0, pitch = 0) =>
    parts.push({ color, x, y, d, w, h, l, roll, pitch });
  build(box);
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), material, parts.length);
  const ob = new T.Object3D();
  parts.forEach(({ color, x, y, d, w, h, l, roll, pitch }, i) => {
    ob.position.set(x, y, -d);
    ob.scale.set(w, h, l);
    ob.rotation.set(pitch, 0, roll);
    ob.updateMatrix();
    mesh.setMatrixAt(i, ob.matrix);
    mesh.setColorAt(i, new T.Color(color));
  });
  parent.add(mesh);
  return mesh;
}
const dark = 0x293d51,
  wood = 0x763e27,
  trim = 0x462e25,
  snow = 0xf5fbff,
  red = 0xe03c1d;
function cabin(box) {
  box(red, 0, 0, 0, 2.38, 0.83, 2.04);
  box(0x234461, 0, 1.08, 0, 2.32, 1.41, 2);
  box(red, 0, 1.86, 0, 2.4, 0.21, 2.1);
  box(snow, 0, 2, 0, 2.39, 0.12, 2.12);
  box(dark, 0, 2.56, 0, 0.15, 1.2, 0.15);
  box(dark, 0, 3.2, 0, 0.36, 0.25, 0.68);
  for (const s of [-1, 1]) {
    for (const x of [-1.12, 0, 1.12]) box(dark, x, 1.09, s, 0.086, 1.39, 0.11);
    if (region === rockies) {
      box(snow, 0, 0, s * 1.03, 0.83, 0.83, 0.028);
      box(red, 0, 0, s * 1.05, 0.32, 0.32, 0.028, Math.PI / 4);
    } else {
      box(snow, 0, 0, s * 1.03, 0.47, 0.12, 0.028);
      box(snow, 0, 0, s * 1.03, 0.12, 0.47, 0.028);
    }
    box(dark, 1.15 * s, 1.08, 0, 0.12, 1.44, 0.1);
  }
}
export function village(group) {
  const windows = [];
  const pane = (...part) => windows.push(part);
  const fixed = batch(group, (box) => {
    for (const [i, { x, d }] of chalets.entries()) {
      const y = height(x, d);
      const timber = [wood, 0x985732, 0x684437, 0x8c4a26][i % 4];
      const accent = [0xbd341e, 0x235151, 0x355880][i % 3];
      if (chalets[i] === region.cabin) {
        // A low timber refuge. The uphill porch faces the approach.
        box(0x596068, x, y - 0.22, d, 8, 1.3, 7);
        for (let j = 0; j < 10; j++)
          box(
            j % 2 ? wood : timber,
            x,
            y + 0.51 + j * 0.26,
            d,
            j % 2 ? 8.3 : 8,
            0.27,
            j % 2 ? 7 : 7.3,
          );
        for (let j = 0; j < 10; j++)
          box(timber, x, y + 3.1 + j * 0.26, d, 8 - j * 0.8, 0.28, 7);
        for (const s of [-1, 1]) {
          box(trim, x + s * 2.18, y + 4.22, d, 5.48, 0.3, 9.3, -s * 0.56);
          box(snow, x + s * 2.18, y + 4.48, d, 5.5, 0.32, 9.4, -s * 0.56);
          box(trim, x + s * 2.46, y + 1.79, d - 3.66, 1.54, 1.37, 0.18);
          pane(snow, x + s * 2.46, y + 1.79, d - 3.78, 1.26, 1.1, 0.1);
          box(trim, x + s * 2.46, y + 1.79, d - 3.86, 0.09, 1.1, 0.1);
        }
        box(0x49525b, x + 2.55, y + 4.7, d + 1, 0.78, 3, 0.78);
        box(trim, x, y + 1.46, d - 3.72, 1.76, 2.52, 0.23);
        box(region.banner, x, y + 1.46, d - 3.88, 1.4, 2.27, 0.1);
        box(wood, x, y + 0.16, d - 4.1, 2.8, 0.42, 1.36);
        continue;
      }
      if (region === rockies) {
        // Stacked logs with alternating ends above the stone foundation.
        box(0x5d6266, x, y - 1.4, d, 8, 3.4, 7);
        for (let j = 0; j < 8; j++)
          box(
            j % 2 ? timber : wood,
            x,
            y + 0.42 + j * 0.28,
            d,
            j % 2 ? 8.4 : 8,
            0.29,
            j % 2 ? 7 : 7.24,
          );
      } else box(0xd7d3c7, x, y - 0.3, d, 8, 5.6, 7);
      box(timber, x, y + 3.75, d, 8, 3.1, 7);
      for (let j = 0; j < 7; j++)
        box(timber, x, y + 5.33 + 0.25 * j, d, 8 - 0.99 * j, 0.26, 7);
      for (const side of [-1, 1]) {
        const roof = side * 2.35;
        box(trim, x + roof, y + 6.01, d, 5.35, 0.35, 9, -side * 0.434);
        box(snow, x + roof, y + 6.28, d, 5.39, 0.37, 9.12, -side * 0.434);
        box(wood, x, y + 2.42, d + side * 3.97, 8.35, 0.22, 1.26);
        box(trim, x, y + 3.42, d + side * 4.52, 8.32, 0.11, 0.14);
        box(snow, x, y + 3.52, d + side * 4.52, 8.34, 0.12, 0.15);
        for (let j = -10; j <= 10; j++)
          box(timber, x + 0.38 * j, y + 2.96, d + side * 4.5, 0.18, 0.94, 0.13);
        for (const dx of [-2.52, 0, 2.52]) {
          for (const level of [1.32, 4.05]) {
            const z = d + side * 3.53;
            box(trim, x + dx, y + level, z, 1.34, 1.64, 0.12);
            const lit =
              (i + side + Math.round(dx) + Math.floor(level)) % 4 !== 0;
            (lit ? pane : box)(
              lit ? (i % 2 ? 0xffdaa4 : snow) : 0x41607a,
              x + dx,
              y + level,
              z + side * 0.08,
              1.16,
              1.42,
              0.09,
            );
            box(trim, x + dx, y + level, z + side * 0.16, 0.07, 1.5, 0.07);
            box(trim, x + dx, y + level, z + side * 0.16, 1.17, 0.071, 0.07);
            for (const shutter of [-1, 1])
              box(
                accent,
                x + dx + shutter * 0.92,
                y + level,
                z,
                0.41,
                1.61,
                0.14,
              );
          }
          pane(0xffdaa4, x + side * 4.04, y + 4.02, d + dx, 0.12, 1.44, 1.25);
          box(trim, x + side * 4.12, y + 4.02, d + dx, 0.09, 1.48, 0.075);
        }
      }
      box(0x756557, x + 2.7, y + 6.32, d + 0.8, 0.76, 2.82, 0.81);
      box(snow, x + 2.7, y + 7.82, d + 0.8, 0.95, 0.26, 1);
    }
    const pad = region.drop;
    box(dark, pad.x - 8, height(pad.x, pad.d) + 2, pad.d, 0.12, 4.6, 0.12);
    towers.forEach((d, i) => {
      const y = height(36, d),
        h = cable(d) - y;
      box(dark, 36, y + h * 0.5, d, 0.62, h, 0.6);
      box(red, 36, y + 0.68, d, 0.92, 1.95, 0.93);
      box(dark, 36, y + h - 0.2, d, 6.6, 0.38, 0.51);
      if (i % 12 === 0) {
        box(red, 36, y + h + 0.35, d, 8, 0.99, 5);
        box(snow, 36, y + h + 0.97, d, 8.2, 0.29, 5.2);
        for (const z of [-2.51, 2.51]) {
          pane(snow, 36, y + h - 0.18, d + z, 7.7, 0.18, 0.16);
          for (const side of [-1, 1])
            pane(snow, 36 + side * 2.8, y + h + 0.31, d + z, 1.55, 0.4, 0.12);
          box(snow, 36, y + h + 0.37, d + z, 0.76, 0.19, 0.06);
          box(snow, 36, y + h + 0.37, d + z, 0.19, 0.76, 0.06);
        }
      }
      if (i === towers.length - 1) return;
      for (let j = 0; j < 6; j++) {
        const a = d + (j * towerGap) / 6,
          b = d + ((j + 1) * towerGap) / 6;
        const rise = cable(b) - cable(a);
        for (const x of [34, 38])
          box(
            dark,
            x,
            cable(a) + rise / 2,
            (a + b) / 2,
            0.055,
            0.055,
            Math.hypot(b - a, rise) + 0.04,
            0,
            Math.atan2(rise, b - a),
          );
      }
    });
  });
  fixed.receiveShadow = true;
  const glass = new T.MeshBasicMaterial();
  batch(group, (box) => windows.forEach((part) => box(...part)), glass);
  const amber = new T.Color(0xffc071);
  // The stations are farther apart than the view distance. One light
  // can serve every platform, including after a replay seek or fast travel.
  const platform = new T.PointLight(0xffb560, 0, 23, 2);
  group.add(platform);
  const { x, d } = region.drop;
  const sock = new T.Group();
  sock.position.set(x - 8, height(x, d) + 4, -d);
  const orange = new T.MeshLambertMaterial({
    color: 0xff511b,
    side: T.DoubleSide,
  });
  const white = new T.MeshLambertMaterial({ color: snow, side: T.DoubleSide });
  for (let i = 0; i < 5; i++) {
    const section = new T.Mesh(
      new T.CylinderGeometry(
        0.41 - 0.052 * i,
        0.462 - 0.052 * i,
        0.57,
        12,
        1,
        true,
      ),
      i % 2 ? white : orange,
    );
    section.rotation.z = -Math.PI / 2;
    section.position.x = 0.28 + i * 0.56;
    sock.add(section);
  }
  group.add(sock);
  const car = batch(group, cabin);
  const gondolas = Array.from({ length: 36 }, (_, i) => {
    const m = car.clone();
    group.add(m);
    return m;
  });
  return (r, night) => {
    glass.color.set(0x41607a).lerp(amber, night);
    const station = stations.reduce((a, b) =>
      Math.abs(r.d - a.d) < Math.abs(r.d - b.d) ? a : b,
    );
    platform.position.set(station.x, cable(station.d) - 0.65, -station.d);
    platform.intensity = 158 * night;
    sock.visible = Math.abs(r.d - d) < 320;
    sock.rotation.set(
      0,
      0.35 * Math.sin(r.time * 1.6),
      -0.38 + 0.19 * Math.sin(r.time * 3),
      "YXZ",
    );
    const ride = r.ride;
    car.visible = !!ride;
    if (ride)
      car.position.set(ride.to < ride.from ? 34 : 38, cable(r.d) - 3.2, -r.d);
    gondolas.forEach((m, i) => {
      const up = i % 2 === 0;
      const phase = (Math.floor(i / 2) / 18 + r.time / 528) % 1;
      const d =
        stations[0].d +
        (up ? 1 - phase : phase) * (stations.at(-1).d - stations[0].d);
      m.visible = Math.abs(r.d - d) < 315 && (!ride || Math.abs(r.d - d) > 35);
      if (m.visible) m.position.set(up ? 34 : 38, cable(d) - 3.2, -d);
    });
  };
}
