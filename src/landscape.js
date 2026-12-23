import * as T from "three";
import { buildLandmarks } from "./landmarks.js";
import { cliffs, stone } from "./ridges.js";
import { village } from "./village.js";
import {
  finish,
  cornices,
  caveWall,
  ice,
  lanes,
  line,
  surface,
  lips,
  trees,
  gates,
} from "./mountain.js";

import { snowSurface } from "./snow.js";
// Sample the exact two triangles rendered in a cell, including the denser
// park lip grid. The physics surface is smooth between the mesh vertices.
function cell(values, v) {
  let lo = 0,
    hi = values.length - 1;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (values[mid] <= v) lo = mid;
    else hi = mid;
  }
  return lo;
}
export function meshHeight({ xs, ds, position }, x, d) {
  const i = cell(xs, x),
    j = cell(ds, d);
  const u = (x - xs[i]) / (xs[i + 1] - xs[i]);
  const v = (d - ds[j]) / (ds[j + 1] - ds[j]);
  const row = xs.length;
  const k = (ds.length - 1 - j) * row + i;
  // PlaneGeometry connects the lower left and upper right in (x,d).
  return (
    position.getY(k) * (1 - Math.max(u, v)) +
    position.getY(k - row + 1) * Math.min(u, v) +
    position.getY(k + 1) * Math.max(0, u - v) +
    position.getY(k - row) * Math.max(0, v - u)
  );
}

export function landscape(scene, fir, park, materials, detail) {
  const town = park ? null : village(scene);
  const height = (x, d) => surface(x, d, park);
  const ground = snowSurface(park, fir, materials, detail);
  const rocks = stone(materials, detail, ground.userData.storm);
  const landmarks = !park && buildLandmarks(scene, materials);
  const rider = { value: new T.Vector3() };
  const pine = new T.MeshBasicMaterial({
    map: fir,
    alphaTest: 0.44,
    side: T.DoubleSide,
  });
  // Wrap the crossed boughs around a central stem. Shade the lower canopy
  // and screen-door fade only the branches that obscure the follow camera.
  const plane = new T.PlaneGeometry(1, 1, 6, 6);
  const pos = plane.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    pos.setZ(i, 0.15 * Math.sin(x * 5.5) * (0.5 - y) * Math.sin(11 * y));
  }
  pine.onBeforeCompile = (shader) => {
    shader.uniforms.rider = rider;
    shader.uniforms.storm = ground.userData.storm;
    shader.vertexShader =
      "varying vec3 canopy;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      #include <project_vertex>
      canopy=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
    `,
      );
    shader.fragmentShader =
      "varying vec3 canopy; uniform vec3 rider; uniform float storm;\n" +
      shader.fragmentShader.replace(
        "#include <alphatest_fragment>",
        `
      #include <alphatest_fragment>
      vec3 ray=normalize(cameraPosition-rider);
      vec3 offset=canopy-rider;
      float along=dot(ray,offset);
      if(along>0.) {
        float gap=length(offset-ray*along);
        float hide=max(1.-smoothstep(.72,1.9,gap),1.-smoothstep(1.6,3.,distance(cameraPosition,canopy)));
        float dice=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
        if(dice<hide*smoothstep(.0,.8,along)) discard;
      }
      vec3 cold=vec3(.58,.71,.88);
      float warmth=smoothstep(.03,.94,vMapUv.y-.29*(vMapUv.x-.5));
      diffuseColor.rgb*=mix(cold,vec3(1.14,1.11,1.04),warmth);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.58,.67),.24*storm);
    `,
      );
  };
  const marker = new T.BoxGeometry();
  const ob = new T.Object3D();
  const chunks = [];
  for (let start = -64; start < finish + 64; start += 128) {
    const chunk = new T.Group();
    scene.add(chunk);
    const ridge = new T.Group();
    scene.add(ridge);
    cliffs(ridge, start, park, rocks);

    // Add closely spaced rows and columns around each takeoff for a precise lip.
    const nearLip = park && lips.some((d) => d >= start - 5 && d < start + 142);
    const xs = Array.from({ length: 193 }, (_, i) => ((i - 96) * 512) / 192);
    const ds = Array.from({ length: 49 }, (_, i) => start + (i * 128) / 48);
    if (!park)
      for (const lip of cornices) {
        for (let i = -16; i <= 6; i++) {
          const row = lip.d + i;
          if (row > start && row < start + 128 && !ds.includes(row))
            ds.push(row);
        }
        ds.sort((a, b) => a - b);
      }
    if (nearLip) {
      xs.push(-5, 5);
      for (const lip of lips)
        for (let i = -14; i <= 5; i++) {
          if (lip + i > start && lip + i < start + 128) ds.push(lip + i);
        }
      xs.sort((a, b) => a - b);
      ds.sort((a, b) => a - b);
    }
    const grid = new T.PlaneGeometry(512, 128, xs.length - 1, ds.length - 1);
    const { position, uv } = grid.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = xs[i % xs.length],
        d = ds[ds.length - 1 - Math.floor(i / xs.length)];
      position.setXYZ(i, x, height(x, d), -d);
      uv.setXY(i, (x + 256) / 512, (d + 64) / 2560);
    }
    chunks.push({ start, chunk, ridge, xs, ds, position });
    grid.computeVertexNormals();
    const snow = new T.Mesh(grid, ground);
    snow.receiveShadow = true;
    chunk.add(snow);
    const local = trees.filter(
      (t) =>
        t.d >= start && t.d < start + 128 && (!park || Math.abs(t.x) >= 18),
    );
    const forest = new T.InstancedMesh(plane, pine, local.length * 2);
    local.forEach(({ x, d, h }, i) => {
      ob.position.set(x, height(x, d) + h * 0.46, -d);
      ob.scale.set((0.39 + 0.073 * Math.cos(d * 7)) * h, h, h * 0.41);
      for (let a = 0; a < 2; a++) {
        ob.rotation.y = 0.59 * Math.sin(x * 11) + a * 1.52;
        ob.updateMatrix();
        forest.setMatrixAt(i * 2 + a, ob.matrix);
        forest.setColorAt(
          i * 2 + a,
          new T.Color().setScalar(
            0.85 + 0.17 * Math.sin(x) + 0.08 * Math.sin(5 * d + a),
          ),
        );
      }
    });
    chunk.add(forest);
    const posts = [];
    const post = (x, d, y, w, h, depth, c) =>
      posts.push({ x, d, y: height(x, d) + y, w, h, depth, c });
    if (park)
      for (const d of lips) {
        if (d < start || d >= start + 128) continue;
        for (const s of [-1, 1]) {
          const x = s * 5;
          post(x, d, 1, 0.11, 2.1, 0.11, 0x203951);
          post(x + s * 0.36, d, 1.58, 0.72, 1.14, 0.055, 0xff3f18);
          for (let i = 0; i < 3; i++)
            post(x + s * 0.36, d, 1.39 + i * 0.24, 0.44, 0.087, 0.07, 0xffffff);
        }
      }
    if (!park)
      for (const { x, d } of gates) {
        if (d < start || d >= start + 128) continue;
        for (const s of [-1, 1]) {
          post(x + s * 6, d, 1.25, 0.085, 2.85, 0.085, 0xfa3216);
          post(x + s * 6.72, d, 2.12, 1.42, 0.84, 0.05, 0xff3816);
          post(x + s * 6.72, d, 2.12, 0.51, 0.133, 0.066, 0xffffff);
          post(x + s * 6.72, d, 2.12, 0.133, 0.51, 0.066, 0xffffff);
        }
      }
    for (let d = start + 16; d < start + 128; d += 32) {
      for (const s of [-1, 1]) {
        for (const lane of park ? [0] : lanes) {
          const x = park ? s * 13 : line(d, lane) + s * 10;
          if (ice(x, d, park) || (!park && caveWall(x, d, 1))) continue;
          post(x, d, 0.61, 0.09, 1.52, 0.09, 0x19578e);
          post(x, d, 1.31, 0.14, 0.212, 0.14, 0xffffff);
        }
      }
    }
    if (start <= finish && start + 128 > finish) {
      for (let x = -210; x <= 210; x += 2)
        post(x, finish, 0.05, 2, 0.07, 1, x % 4 ? 0x18202d : 0xffffff);
    }
    const poles = new T.InstancedMesh(
      marker,
      new T.MeshLambertMaterial(),
      posts.length,
    );
    posts.forEach(({ x, d, y, w, h, depth, c }, i) => {
      ob.position.set(x, y, -d);
      ob.rotation.y = 0;
      ob.scale.set(w, h, depth);
      ob.updateMatrix();
      poles.setMatrixAt(i, ob.matrix);
      poles.setColorAt(i, new T.Color(c));
    });
    chunk.add(poles);
  }
  function draw(d, weather, x, y, r, orbit) {
    town?.(r);
    if (landmarks) landmarks(r);
    rider.value.set(x, y + 0.83, -d);
    ground.userData.storm.value = weather;
    const reach = [280, 370, 430][detail.value];
    for (const { start, chunk, ridge } of chunks) {
      ridge.visible = start + 128 > d - 660 && start < d + 660;
      chunk.visible =
        start + 128 > d - (r.travel === "ski" && !orbit ? 12 : reach) &&
        start < d + reach;
    }
  }

  draw.height = (x, d) => meshHeight(chunks[Math.floor((d + 64) / 128)], x, d);
  return draw;
}
