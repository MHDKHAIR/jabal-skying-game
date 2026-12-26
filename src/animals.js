import * as T from "three";

// All animals share a pair of instanced meshes. Build the articulated pose
// in metres, facing local -Z, then write the parts into this frame's batch.
export function animalModels(group) {
  const coat = new T.MeshStandardMaterial({
    roughness: 0.92,
    flatShading: true,
  });
  const fur = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), coat, 1400);
  const tips = new T.InstancedMesh(new T.ConeGeometry(1, 2, 7), coat, 600);
  const root = new T.Object3D(),
    part = new T.Object3D(),
    color = new T.Color();
  for (const mesh of [fur, tips]) {
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    group.add(mesh);
  }
  const matrix = new T.Matrix4();
  function shape(c, x, y, z, w, h, l, pitch = 0, roll = 0, mesh = fur) {
    part.position.set(x, y, z);
    part.rotation.set(pitch, 0, roll, "ZXY");
    part.scale.set(w, h, l);
    part.updateMatrix();
    matrix.multiplyMatrices(root.matrix, part.matrix);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count++, color.setHex(c));
  }
  const dark = 0x211b20,
    cream = 0xffefd5;
  function eagle(a, time, detail) {
    const flap =
      Math.sin(time * 8) * Math.max(0, Math.cos(time * 1.52 + a.phase));
    const brown = 0x503120,
      gold = 0xbf813e;
    shape(brown, 0, 0, 0, 0.135, 0.14, 0.44);
    shape(gold, 0, 0.04, -0.36, 0.108, 0.107, 0.17);
    shape(0xefa72b, 0, 0.02, -0.521, 0.05, 0.05, 0.079);
    shape(0x31232a, 0, 0.01, 0.4, 0.204, 0.044, 0.25);
    for (const s of [-1, 1]) {
      const bend = 0.11 + 0.53 * flap;
      const y = 0.49 * Math.sin(bend),
        x = 0.49 * Math.cos(bend);
      shape(
        brown,
        s * x * 0.56,
        y * 0.56,
        -0.03,
        0.37,
        0.068,
        0.24,
        0,
        s * bend,
      );
      const tip = bend - 0.15 + 0.16 * Math.cos(time * 8) * Math.abs(flap);
      shape(
        0x412822,
        s * (x + 0.21 * Math.cos(tip)),
        y + 0.21 * Math.sin(tip),
        0,
        0.335,
        0.047,
        0.208,
        0,
        s * tip,
      );
      if (!detail) continue;
      shape(dark, s * 0.09, 0.075, -0.409, 0.018, 0.017, 0.019);
      for (let i = 0; i < 7; i++) {
        const len = 0.405 - 0.01 * Math.abs(i - 3);
        shape(
          0x281f23,
          s * (x + len * Math.cos(tip)),
          y + len * Math.sin(tip),
          -0.156 + i * 0.063,
          0.222 - 0.01 * Math.abs(i - 2),
          0.021,
          0.049,
          0,
          s * (tip + 0.045 * i),
        );
      }
    }
  }

  function draw(kind, a, id, time, ground, detail) {
    if (kind === "eagle") {
      root.position.set(a.x, a.y, -a.d);
      root.scale.setScalar(1);
      root.rotation.set(0, -a.turn, a.bank, "YXZ");
      root.updateMatrix();
      eagle(a, time, detail);
      return;
    }
    const hare = kind === "hare",
      fox = kind === "fox",
      ibex = kind === "ibex",
      small = hare || fox;
    const c = hare ? 0xe2e6eb : fox ? 0xc24c17 : ibex ? 0x806451 : 0x98603a;
    const trim = hare ? 0xabb1ba : fox ? 0x79351b : ibex ? 0x493a35 : 0x593624;
    const size =
      (hare ? 0.32 : fox ? 0.47 : ibex ? 0.83 : 1.06) *
      (1 + 0.055 * Math.sin(id * 5));
    const gait = Math.min(1, a.speed * 1.4);
    const cycle = a.phase * Math.PI * 2;
    const hop = hare ? Math.max(0, Math.sin(cycle)) * 0.44 * gait : 0;
    const lift = 0.023 * Math.cos(2 * cycle) * gait + hop;
    const breath = 0.012 * Math.sin(time * 3 + id);
    const sn = Math.sin(a.turn),
      cs = Math.cos(a.turn);
    const y = ground(a.x, a.d);
    function floor(x, z) {
      return (
        (ground(
          a.x + size * (cs * x + sn * z),
          a.d + size * (cs * z - sn * x),
        ) -
          y) /
        size
      );
    }
    const pitch = Math.atan(floor(0, 0.5) - floor(0, -0.5));
    const bank = Math.atan(floor(0.5, 0) - floor(-0.5, 0));
    root.position.set(a.x, y, -a.d);
    root.rotation.set(pitch, -a.turn, bank, "YXZ");
    root.scale.setScalar(size);
    root.updateMatrix();
    const torso = (hare ? 0.47 : fox ? 0.68 : 0.94) + lift + breath;
    shape(
      c,
      0,
      torso,
      0,
      hare ? 0.296 : 0.234,
      hare ? 0.354 : 0.3,
      fox ? 0.78 : 0.644,
    );
    shape(c, 0, torso + 0.012, 0.355, 0.25, 0.31, 0.32);
    if (detail) shape(cream, 0, torso - 0.16, -0.29, 0.183, 0.163, 0.34);
    const graze =
      (1 - a.alert) * (1 - gait) * (0.5 + 0.5 * Math.sin(time * 1.23 + id));
    const reach = small ? 0.21 : 0.62;
    const angle = graze * 2.12 + 0.36;
    const headY = torso + reach * Math.cos(angle);
    const headZ = -(fox ? 0.8 : 0.52) - reach * Math.sin(angle);
    shape(
      c,
      0,
      (torso + headY) * 0.5,
      (headZ - 0.43) * 0.5,
      0.178,
      reach * 0.6 + 0.14,
      0.208,
      -angle,
    );
    shape(c, 0, headY, headZ, 0.183, 0.194, 0.238, -graze * 0.4);
    const noseY = headY - 0.069 - graze * 0.105;
    shape(
      hare ? cream : trim,
      0,
      noseY,
      headZ - 0.18,
      0.127,
      0.105,
      hare ? 0.092 : 0.193,
      -graze * 0.46,
    );
    if (detail)
      shape(
        dark,
        0,
        noseY - 0.008,
        headZ - (hare ? 0.27 : 0.354),
        0.068,
        0.052,
        0.053,
      );
    for (const s of [-1, 1]) {
      if (detail)
        shape(
          dark,
          s * 0.151,
          headY + 0.046,
          headZ - 0.115,
          0.034,
          0.04,
          0.039,
        );
      const ear = hare ? 0.306 : 0.15;
      const twitch = 0.28 + Math.sin(time * 2.8 + s + id) * 0.11 + gait * 0.34;
      shape(
        hare ? trim : c,
        s * 0.139,
        headY + ear * 1.14,
        headZ + 0.073,
        0.084,
        ear,
        0.069,
        twitch,
        -s * 0.32,
        fox ? tips : fur,
      );
      if (hare && detail)
        shape(
          dark,
          s * 0.212,
          headY + 0.575,
          headZ + 0.143,
          0.048,
          0.09,
          0.046,
          twitch,
          -s * 0.32,
        );
      if (!small && (ibex || id % 2 === 0)) {
        for (let k = 0; k < 4; k++) {
          const bend = 0.18 + 0.43 * k;
          const hx = s * (0.105 + 0.045 * k);
          const hy = headY + 0.18 + 0.155 * Math.sin(0.51 * k) * 2.14;
          const hz = headZ + 0.03 + 0.12 * k ** 1.35;
          shape(
            ibex ? trim : 0xceb18a,
            hx,
            hy,
            hz,
            0.06 - k * 0.01,
            0.181,
            0.056 - k * 0.009,
            bend,
            -s * 0.28,
          );
          if (!ibex && detail && k > 0)
            shape(
              0xe2c8a0,
              hx,
              hy + 0.104,
              hz - 0.06,
              0.029,
              0.16,
              0.029,
              -0.32,
              0,
              tips,
            );
        }
      }
      for (const end of [-1, 1]) {
        const phase =
          cycle + (hare ? (end === 1 ? 0.62 : 0) : s * end === 1 ? Math.PI : 0);
        const step = Math.sin(phase) * 0.26 * gait;
        const foot =
          (hare ? 0.085 : 0.065) +
          lift +
          (hare ? 0 : Math.max(0, Math.cos(phase)) * 0.22 * gait);
        const legX = s * 0.142,
          legZ = end * (fox ? 0.5 : 0.37);
        const knee = foot + (torso - foot) * 0.51;
        const bend = 0.09 * end + step * 0.52;
        shape(
          c,
          legX,
          (knee + torso) * 0.5,
          legZ + bend / 2,
          hare ? 0.144 : 0.105,
          (torso - knee) * 0.68,
          0.126,
          -Math.atan2(bend, torso - knee),
        );
        shape(
          fox ? dark : trim,
          legX,
          (knee + foot) / 2,
          legZ + (step + bend) / 2,
          0.056,
          (knee - foot) * 0.65 + 0.02,
          0.058,
          Math.atan2(bend - step, knee - foot),
        );
        if (detail)
          shape(
            hare ? cream : dark,
            legX,
            foot,
            legZ + step - 0.029,
            0.062,
            0.069,
            hare ? 0.16 : 0.096,
          );
      }
    }
    const wag = Math.sin(time * 3 + id) * 0.103;
    if (fox) {
      shape(c, wag, torso - 0.077, 0.978, 0.142, 0.17, 0.54, 0.31);
      shape(cream, wag, torso - 0.2, 1.387, 0.103, 0.11, 0.217, 0.31);
    } else shape(cream, wag * 0.23, torso + 0.004, 0.647, 0.097, 0.126, 0.113);
  }
  return {
    begin() {
      fur.count = tips.count = 0;
    },
    draw,
    end() {
      for (const mesh of [fur, tips]) {
        mesh.visible = mesh.count > 0;
        mesh.instanceMatrix.needsUpdate = true;
        if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      }
    },
  };
}
