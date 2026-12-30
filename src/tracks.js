import { ice, random } from "./mountain.js";
import { sampleSnow } from "./snowpack.js";
import * as T from "three";

// Remember the cumulative deposit at each contact. A mark under a stationary
// rider still fills in, and wind scouring the surface cannot uncover old marks.
function burial(limit, fade) {
  const marks = new Array(limit);
  let layer;
  return {
    update(pack, count) {
      if (layer === pack) return;
      layer = pack;
      if (!pack) return;
      for (let i = 0; i < Math.min(count, limit); i++) {
        const m = marks[i];
        if (!m.left) continue;
        const fill = sampleSnow(pack.deposited, m.x, m.d) - m.start;
        const left = 1 - T.MathUtils.smoothstep(fill, 0, m.depth);
        if (left < m.left) {
          fade(i, left, left / m.left);
          m.left = left;
        }
      }
    },
    record(slot, x, d, depth) {
      marks[slot] = {
        x,
        d,
        depth,
        start: sampleSnow(layer?.deposited, x, d),
        left: 1,
      };
    },
  };
}

// Each strip is bounded in world space. Only bridge two consecutive contacts.
// Vertices are written into a fixed ring so a long descent cannot grow memory.
export function tracks(scene, height, nodes, tint = new T.Color()) {
  const limit = 2048;
  const geometry = new T.BufferGeometry();
  const positions = new T.BufferAttribute(
    new Float32Array(limit * 8 * 3),
    3,
  ).setUsage(T.DynamicDrawUsage);
  const uv = new T.BufferAttribute(new Float32Array(limit * 8 * 2), 2).setUsage(
    T.DynamicDrawUsage,
  );
  const index = [];
  for (let i = 0; i < limit * 8; i += 4)
    index.push(i, i + 1, i + 2, i + 1, i + 2, i + 3);
  geometry.setIndex(index);
  geometry.setAttribute("position", positions);
  geometry.setAttribute("uv", uv);
  const imprint = new T.BufferAttribute(
    new Float32Array(limit * 8),
    1,
  ).setUsage(T.DynamicDrawUsage);
  geometry.setAttribute("imprint", imprint);
  const cover = burial(limit, (slot, left) => {
    imprint.array.fill(left, slot * 8, slot * 8 + 8);
    imprint.needsUpdate = true;
  });
  geometry.setDrawRange(0, 0);
  const mat =
    nodes?.tracks(tint) ??
    new T.ShaderMaterial({
      uniforms: { tint: { value: tint } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `
    attribute float imprint;
    varying vec3 mark;
    void main(){mark=vec3(uv,imprint);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
      fragmentShader: `
    uniform vec3 tint;
    varying vec3 mark;
    void main(){
      float x=mark.x;
      float wall=smoothstep(.04,.44,-x)*(1.-smoothstep(.42,.64,-x));
      float ridge=smoothstep(.4,.68,abs(x));
      vec3 color=mix(vec3(.30,.48,.68),vec3(.09,.20,.39),wall);
      color=mix(color,vec3(1.),ridge);
      float opacity=(1.-smoothstep(.73,1.,abs(x)))*(.33+.38*mark.y+.26*wall);
      gl_FragColor=vec4(color*tint,opacity*mark.z);
      #include <colorspace_fragment>
    }
  `,
    });
  const mesh = new T.Mesh(geometry, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  scene.add(mesh);
  let previous = null,
    cursor = 0;
  function record(p, q) {
    const base = (cursor % limit) * 8;
    cover.record(cursor % limit, q.x, q.d, 0.032 + 0.048 * q.pressure);
    imprint.array.fill(1, base, base + 8);
    imprint.needsUpdate = true;
    for (let ski = 0; ski < 2; ski++) {
      const side = ski * 2 - 1;
      for (let j = 0; j < 2; j++) {
        const sample = j ? q : p;
        for (let edge = 0; edge < 2; edge++) {
          // Collapse the unused strip for single-board tracks.
          const offset =
            sample.spacing === 0 && ski === 1
              ? 0
              : side * sample.spacing + (edge * 2 - 1) * sample.width;
          const x = sample.x + offset * Math.cos(sample.turn);
          const d = sample.d - offset * Math.sin(sample.turn);
          const i = base + ski * 4 + j * 2 + edge;
          positions.setXYZ(i, x, height(x, d) + 0.009, -d);
          uv.setXY(i, edge * 2 - 1, sample.pressure);
        }
      }
    }
    positions.addUpdateRange(base * 3, 24);
    uv.addUpdateRange(base * 2, 16);
    cursor++;
  }
  function update(r, brake, scale = 1) {
    cover.update(r.pack, cursor);
    if (
      ice(r.x, r.d) ||
      r.sport === "wing" ||
      r.travel === "boots" ||
      r.ride ||
      r.air ||
      r.stun ||
      r.speed < 0.35
    ) {
      previous = null;
      return;
    }
    const edge = Math.abs(r.lean) * Math.min(1, r.speed / 9);
    const target = {
      x: r.x,
      d: r.d,
      turn: r.turn,
      resets: r.resets,
      spacing: (0.154 + 0.055 * edge + 0.112 * brake) * scale,
      width: (0.084 + 0.054 * brake + 0.045 * edge + 0.091 * r.depth) * scale,
      pressure: Math.min(
        1,
        0.15 * edge + 1.5 * r.depth + 0.29 * brake + 0.5 * r.impact,
      ),
    };
    if (r.sport === "board") {
      target.spacing = 0;
      target.width = (0.17 + Math.abs(r.skid) * 0.31 + r.depth * 0.085) * scale;
    }
    if (previous && previous.resets === target.resets) {
      const dist = Math.hypot(previous.x - target.x, previous.d - target.d);
      if (dist < 0.18) return;
      if (dist < 6) {
        const count = Math.ceil(dist / 0.34);
        let p = previous;
        for (let n = 1; n <= count; n++) {
          const q = n === count ? target : {};
          if (q !== target)
            for (const key of Object.keys(target))
              q[key] = T.MathUtils.lerp(previous[key], target[key], n / count);
          record(p, q);
          p = q;
        }
        positions.needsUpdate = uv.needsUpdate = true;
        mesh.visible = true;
        geometry.setDrawRange(0, Math.min(cursor, limit) * 12);
      }
    }
    previous = target;
  }
  update.reset = () => {
    mesh.visible = false;
    geometry.setDrawRange(0, 0);
    cursor = 0;
    previous = null;
  };
  return update;
}

// Signed distance in metres from the rounded heel, instep and toe.
function outline(x, f) {
  const width =
    0.055 +
    0.008 * Math.tanh((f - 0.045) * 38) -
    0.009 * Math.exp(-((f - 0.006) ** 2) * 1200);
  const side = Math.abs(x) - width + 0.039;
  const end = Math.abs(f - 0.05) - 0.118;
  return (
    Math.hypot(Math.max(0, side), Math.max(0, end)) +
    Math.min(0, Math.max(side, end)) -
    0.039
  );
}

// A shared relief mesh and a filtered tread mask keep the entire walking
// trail in one draw. The floor stays on the snow mesh, with displaced powder
// standing above it. Bake occlusion into the inner wall and individual lugs.
function sole() {
  const geometry = new T.PlaneGeometry(0.2, 0.4, 12, 24);
  geometry.rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const rand = random(724);
  for (let i = 0; i < position.count; i++) {
    const edge = outline(position.getX(i), 0.05 - position.getZ(i));
    position.setY(
      i,
      Math.exp(-(((edge - 0.009) / 0.012) ** 2)) * (0.68 + 0.32 * rand()),
    );
  }
  const pixels = new Uint8Array(96 * 192 * 4);
  const smooth = T.MathUtils.smoothstep;
  for (let i = 0; i < pixels.length / 4; i++) {
    const x = (((i % 96) + 0.5) / 96 - 0.5) * 0.2;
    const f = ((Math.floor(i / 96) + 0.5) / 192 - 0.5) * 0.4 + 0.05;
    const noise = rand() - 0.5;
    const edge = outline(x, f) + 0.004 * noise;
    const wall =
      smooth(edge, -0.026, -0.006) * (1 - smooth(edge, -0.006, 0.008));
    const rim = smooth(edge, -0.005, 0.01);
    const tread = Math.abs((f + Math.abs(x) * 0.24) * 33.333);
    const lug =
      Math.abs(tread - Math.round(tread)) < 0.28 &&
      Math.abs(x) > 0.003 &&
      (f > 0.032 || f < -0.008);
    const light = (lug ? 0.21 : 0.44) - 0.19 * wall + 0.45 * rim + 0.06 * noise;
    const k = 4 * i;
    pixels[k] = Math.min(255, light * 204);
    pixels[k + 1] = Math.min(255, light * 231 + 12);
    pixels[k + 2] = Math.min(255, light * 249 + 35);
    pixels[k + 3] = (1 - smooth(edge, 0.012, 0.034)) * 238;
  }
  const map = new T.DataTexture(pixels, 96, 192);
  map.generateMipmaps = true;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return { geometry, map };
}

export function bootprints(scene, height, tint = new T.Color()) {
  const limit = 384;
  const { geometry, map } = sole();
  const material = new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  material.color = tint;
  const marks = new T.InstancedMesh(geometry, material, limit);
  marks.name = "Bootprints";
  marks.setColorAt(0, new T.Color());
  marks.count = 0;
  marks.visible = false;
  scene.add(marks);
  const step = new T.Matrix4();
  const shrink = new T.Vector3();
  const cover = burial(limit, (slot, left, ratio) => {
    marks.getMatrixAt(slot, step);
    step.scale(shrink.set(Math.sqrt(ratio), ratio, Math.sqrt(ratio)));
    marks.setMatrixAt(slot, step);
    marks.instanceMatrix.needsUpdate = true;
  });
  const shade = new T.Color();
  let last = null,
    resets,
    index = 0;
  function update(run, scale = 1) {
    cover.update(run.pack, index);
    if (
      ice(run.x, run.d) ||
      run.travel !== "boots" ||
      run.sport === "wing" ||
      run.stun ||
      run.air ||
      run.ride ||
      run.gait < 0.25
    ) {
      last = null;
      return;
    }
    const beat = Math.floor(run.stride / Math.PI + 0.5);
    if (beat !== last && last !== null && resets === run.resets) {
      // Cross the same mid-stance in reverse when walking backwards.
      const side = Math.max(last, beat) % 2 === 0 ? -1 : 1;
      const { x, d, turn } = run;
      const a = side * scale * 0.113;
      const sin = Math.sin(turn + side * 0.072),
        cos = Math.cos(turn + side * 0.072);
      const px = x + a * Math.cos(turn) + 0.05 * scale * sin;
      const pd = d - a * Math.sin(turn) + 0.05 * scale * cos;
      const depth = Math.min(1, run.depth / 0.55);
      const width = scale * (1 + 0.14 * depth);
      const across =
        (height(px + 0.08 * cos, pd - 0.08 * sin) -
          height(px - 0.08 * cos, pd + 0.08 * sin)) /
        0.16;
      const along =
        (height(px + 0.15 * sin, pd + 0.15 * cos) -
          height(px - 0.15 * sin, pd - 0.15 * cos)) /
        0.3;
      step.set(
        width * cos,
        0,
        -scale * sin,
        px,
        width * across,
        0.012 + 0.048 * depth,
        -scale * along,
        height(px, pd) + 0.005,
        width * sin,
        0,
        scale * cos,
        -pd,
        0,
        0,
        0,
        1,
      );
      const slot = index++ % limit;
      cover.record(slot, px, pd, 0.045 + 0.05 * depth);
      marks.setMatrixAt(slot, step);
      marks.setColorAt(slot, shade.setScalar(1.08 - 0.32 * depth));
      marks.count = Math.min(index, limit);
      // Cull the whole batch when the player leaves the walking area.
      marks.boundingSphere = null;
      marks.visible = true;
      marks.instanceMatrix.needsUpdate = marks.instanceColor.needsUpdate = true;
    }
    last = beat;
    resets = run.resets;
  }
  update.reset = () => {
    marks.count = index = 0;
    marks.visible = false;
    last = null;
  };
  return update;
}
