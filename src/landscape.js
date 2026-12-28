import * as T from "three";
import { buildLandmarks } from "./landmarks.js";
import { cliffs, stone } from "./ridges.js";
import { village } from "./village.js";
import {
  finish,
  park,
  parkEnd,
  shadeLength,
  cliffs as launches,
  cornices,
  caveWall,
  ice,
  lanes,
  line,
  surface,
  firstTree,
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

// Both crossed planes share a bend profile. Keep the lowest two rows
// rooted in the snow and let the more flexible crown take most of the wind.
export function treeGeometry(kind, distant = false) {
  const plane = distant
    ? new T.PlaneGeometry(1, 1, 2, 3)
    : new T.PlaneGeometry(1, 1, 4, 6);
  const pos = plane.attributes.position;
  const bend = new T.BufferAttribute(new Float32Array(pos.count), 1);
  const flexibility = { fir: 1, pine: 0.72, larch: 1.15 }[kind];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i);
    // Keep the central stem straight. The pine carries broad tufts high
    // above its bare trunk, while the finer larch branches sweep upwards.
    if (kind === "pine") {
      pos.setZ(
        i,
        0.22 * Math.sin(x * 4) * Math.cos(7 * y) * Math.max(0, 1 - 4 * y * y),
      );
    } else if (kind === "larch") {
      pos.setZ(i, 0.12 * Math.sin(x * 5) * Math.sin(13 * y));
      pos.setY(i, y + 0.14 * x * x * (1 - 4 * y * y));
    } else {
      pos.setZ(i, 0.15 * Math.sin(x * 5.5) * (0.5 - y) * Math.sin(11 * y));
    }
    const crown = Math.max(0, (y + 0.5) * 1.2 - 0.2);
    bend.setX(i, flexibility * crown * crown);
  }
  plane.setAttribute("bend", bend);
  return plane;
}

// Each mesh owns its samples and normals. Chunks with the same dimensions
// share the two-triangle pattern, including the denser takeoff rows.
export function snowGrid(xs, ds, indices) {
  const width = xs.length,
    rows = ds.length;
  const key = width + "x" + rows;
  if (!indices.has(key)) {
    const data = new Uint16Array((width - 1) * (rows - 1) * 6);
    let k = 0;
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < width - 1; i++) {
        const a = i + j * width,
          b = a + width;
        data[k++] = a;
        data[k++] = b;
        data[k++] = a + 1;
        data[k++] = b;
        data[k++] = b + 1;
        data[k++] = a + 1;
      }
    }
    indices.set(key, new T.BufferAttribute(data, 1));
  }
  const grid = new T.BufferGeometry();
  grid.setIndex(indices.get(key));
  const position = new T.BufferAttribute(new Float32Array(width * rows * 3), 3);
  const uv = new T.BufferAttribute(new Float32Array(width * rows * 2), 2);
  grid.setAttribute("position", position);
  grid.setAttribute("uv", uv);
  for (let j = 0; j < rows; j++) {
    const d = ds[rows - 1 - j];
    for (let i = 0; i < width; i++) {
      const x = xs[i],
        k = j * width + i;
      position.setXYZ(k, x, surface(x, d), -d);
      uv.setXY(k, (x + 256) / 512, (d + 64) / shadeLength);
    }
  }
  grid.computeVertexNormals();
  return grid;
}

export function landscape(scene, treeMaps, materials, detail, nodes) {
  const town = village(scene);
  const height = surface;
  const ground = snowSurface(treeMaps, materials, detail, nodes);
  const rocks = (nodes?.stone ?? stone)(
    materials,
    detail,
    ground.userData.storm,
    scene.fog,
  );
  const firstCave = buildLandmarks(scene, materials);
  const rider = { value: new T.Vector3() };
  const windTime = { value: 0 };
  const windStrength = { value: 0 };
  function treeShader(shader) {
    shader.uniforms.rider = rider;
    shader.uniforms.storm = ground.userData.storm;
    shader.uniforms.windTime = windTime;
    shader.uniforms.windStrength = windStrength;
    shader.vertexShader =
      "varying vec3 canopy; attribute float bend; uniform float windTime, windStrength;\n" +
      shader.vertexShader.replace(
        "#include <project_vertex>",
        `
      // The two planes have different rotations but share a centre and height.
      // Bend after instancing so gusts travel across the slope in world space.
      vec2 centre=instanceMatrix[3].xz;
      float height=instanceMatrix[1].y;
      float gust=sin(1.45*windTime-dot(centre,vec2(.17,-.05)));
      float sway=sin(3.1*windTime+height*.83-dot(centre,vec2(.36,.09)));
      float flex=bend*height*mix(.009,.064,windStrength);
      canopy=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      canopy.xz+=flex*vec2(.43+.42*gust+.15*sway, -.12-.1*gust+.13*sway);
      vec4 mvPosition=viewMatrix*vec4(canopy,1.);
      gl_Position=projectionMatrix*mvPosition;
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
  }
  const models = Object.entries(treeMaps).map(([kind, map]) => {
    const options = {
      map,
      alphaTest: kind === "larch" ? 0.32 : 0.44,
      side: T.DoubleSide,
    };
    const material = nodes
      ? nodes.tree(
          options,
          rider,
          windTime,
          windStrength,
          ground.userData.storm,
        )
      : new T.MeshBasicMaterial(options);
    if (!nodes) material.onBeforeCompile = treeShader;
    return {
      kind,
      geometry: treeGeometry(kind),
      distant: treeGeometry(kind, true),
      material,
    };
  });
  const marker = new T.BoxGeometry();
  const ob = new T.Object3D();
  const chunks = [];
  const indices = new Map();
  for (let start = -64; start < finish + 64; start += 128) {
    const chunk = new T.Group();
    scene.add(chunk);
    const ridge = new T.Group();
    scene.add(ridge);
    cliffs(ridge, start, rocks);

    // Add closely spaced rows and columns around each takeoff for a precise lip.
    const nearLip = lips.some((d) => d >= start - 5 && d < start + 142);
    const xs = Array.from({ length: 193 }, (_, i) => ((i - 96) * 512) / 192);
    const ds = Array.from({ length: 49 }, (_, i) => start + (i * 128) / 48);
    for (const lip of cornices) {
      for (let i = -16; i <= 6; i++) {
        const row = lip.d + i;
        if (row > start && row < start + 128 && !ds.includes(row)) ds.push(row);
      }
      ds.sort((a, b) => a - b);
    }
    if (nearLip) {
      for (const edge of [park.x - 5, park.x + 5])
        if (!xs.includes(edge)) xs.push(edge);
      for (const lip of lips)
        for (let i = -14; i <= 5; i++) {
          if (lip + i > start && lip + i < start + 128 && !ds.includes(lip + i))
            ds.push(lip + i);
        }
      xs.sort((a, b) => a - b);
      ds.sort((a, b) => a - b);
    }
    if (start < 0) {
      for (const { d } of launches) {
        for (let i = 0; i <= 8; i++) if (!ds.includes(d + i)) ds.push(d + i);
      }
      ds.sort((a, b) => a - b);
    }
    const grid = snowGrid(xs, ds, indices);
    const forests = [];
    chunks.push({
      start,
      chunk,
      ridge,
      xs,
      ds,
      position: grid.attributes.position,
      forests,
    });
    const snow = new T.Mesh(grid, ground);
    snow.receiveShadow = true;
    chunk.add(snow);
    const local = trees.slice(firstTree(start), firstTree(start + 128));
    // Keep one draw per species per strip even when its detail changes.
    for (const { kind, geometry, distant, material } of models) {
      const group = local.filter((t) => t.kind === kind);
      if (!group.length) continue;
      const forest = new T.InstancedMesh(geometry, material, group.length * 2);
      forest.name = kind;
      group.forEach(({ x, d, h, width }, i) => {
        ob.position.set(x, height(x, d) + h * 0.46, -d);
        ob.scale.set(width * h, h, width * h);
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
      forests.push({ forest, geometry, distant });
      chunk.add(forest);
    }
    const posts = [];
    const post = (x, d, y, w, h, depth, c) =>
      posts.push({ x, d, y: height(x, d) + y, w, h, depth, c });
    for (const launch of launches) {
      if (launch.d < start || launch.d >= start + 128) continue;
      for (const side of [-1, 1]) {
        const x = launch.x + side * 5;
        post(x, launch.d, 1.3, 0.12, 2.6, 0.12, 0x203951);
        post(x + side * 0.55, launch.d, 2, 1.1, 0.8, 0.1, 0xff511b);
      }
    }
    for (const d of lips) {
      if (d < start || d >= start + 128) continue;
      for (const s of [-1, 1]) {
        const x = park.x + s * 5;
        post(x, d, 1, 0.11, 2.1, 0.11, 0x203951);
        post(x + s * 0.36, d, 1.58, 0.72, 1.14, 0.055, 0xff3f18);
        for (let i = 0; i < 3; i++)
          post(x + s * 0.36, d, 1.39 + i * 0.24, 0.44, 0.087, 0.07, 0xffffff);
      }
    }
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
        if (d >= park.d && d <= parkEnd)
          post(park.x + s * 13, d, 0.65, 0.12, 1.5, 0.12, 0x19578e);
        for (const lane of lanes) {
          const x = line(d, lane) + s * 10;
          if (ice(x, d) || caveWall(x, d, 1)) continue;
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
    town(r);
    rider.value.set(x, y + 0.83, -d);
    windTime.value = r.time;
    windStrength.value = r.wind;
    ground.userData.storm.value = weather;
    const reach = [280, 370, 430][detail.value];
    const near = [52, 80, 128][detail.value];
    const far = scene.fog.far * 1.65 + 25;
    for (const { start, chunk, ridge, forests } of chunks) {
      ridge.visible = start + 128 > d - 660 && start < d + 660;
      chunk.visible =
        start + 128 > d - (r.travel === "ski" && !orbit ? 12 : reach) &&
        start < d + reach;
      if (!chunk.visible) continue;
      const dz = Math.max(0, start - d, d - start - 128);
      for (const { forest, geometry, distant } of forests) {
        forest.visible = dz < far;
        forest.geometry = dz < near ? geometry : distant;
      }
    }
  }

  draw.height = (x, d) => meshHeight(chunks[Math.floor((d + 64) / 128)], x, d);
  draw.firstCave = firstCave;
  return draw;
}
