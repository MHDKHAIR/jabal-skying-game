import { ice } from "./mountain.js";
import * as T from "three";

// Each strip is bounded in world space. Only bridge two consecutive contacts.
// Vertices are written into a fixed ring so a long descent cannot grow memory.
export function tracks(scene, height, nodes) {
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
  geometry.setDrawRange(0, 0);
  const mat =
    nodes?.tracks() ??
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      vertexShader: `
    varying vec2 mark;
    void main(){mark=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
      fragmentShader: `
    varying vec2 mark;
    void main(){
      float x=mark.x;
      float wall=smoothstep(.04,.44,-x)*(1.-smoothstep(.42,.64,-x));
      float ridge=smoothstep(.4,.68,abs(x));
      vec3 color=mix(vec3(.30,.48,.68),vec3(.09,.20,.39),wall);
      color=mix(color,vec3(1.),ridge);
      float opacity=(1.-smoothstep(.73,1.,abs(x)))*(.33+.38*mark.y+.26*wall);
      gl_FragColor=vec4(color,opacity);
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

// Alternate heel and toe stamps at the planted foot. Tilt the prints to
// match the local pitch and cross-slope just as the boots do.
export function bootprints(scene, height) {
  const limit = 384;
  const geometry = new T.PlaneGeometry(1, 1);
  geometry.rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({
    color: 0x547497,
    opacity: 0.46,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const marks = new T.InstancedMesh(geometry, material, limit * 2);
  marks.count = 0;
  marks.frustumCulled = false;
  scene.add(marks);
  const step = new T.Object3D();
  let last = null,
    index = 0;
  function update(run, scale) {
    if (
      ice(run.x, run.d) ||
      run.travel !== "boots" ||
      run.ride ||
      run.gait < 0.25
    ) {
      last = null;
      return;
    }
    const beat = Math.floor(run.stride / Math.PI + 0.5);
    if (beat !== last && last !== null) {
      const side = beat % 2 === 0 ? -1 : 1;
      const { x, d, turn, pitch, bank } = run;
      step.rotation.set(pitch, -turn, bank, "YXZ");
      const a = side * scale * 0.113;
      for (const toe of [0, 1]) {
        const f = (toe ? 0.12 : -0.064) * scale;
        const px = x + a * Math.cos(turn) + f * Math.sin(turn);
        const pd = d - a * Math.sin(turn) + f * Math.cos(turn);
        step.position.set(px, height(px, pd) + 0.012, -pd);
        step.scale.set(0.132 * scale, 1, (toe ? 0.19 : 0.106) * scale);
        step.updateMatrix();
        marks.setMatrixAt(index++ % (limit * 2), step.matrix);
      }
      marks.count = Math.min(index, limit * 2);
      marks.instanceMatrix.needsUpdate = true;
    }
    last = beat;
  }
  update.reset = () => {
    marks.count = index = 0;
    last = null;
  };
  return update;
}
