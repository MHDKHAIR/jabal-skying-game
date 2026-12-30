import * as T from "three";
import { uploadInstances } from "./instances.js";
import { buildLandmarks, launchRocks } from "./landmarks.js";
import { cliffs, stone, summitBackdrop } from "./ridges.js";
import { village } from "./village.js";
import { rockies } from "./regions.js";
import {
  region,
  finish,
  westLimit,
  eastLimit,
  eastPeak,
  park,
  parkEnd,
  cliffs as launches,
  crestD,
  jumpGap,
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

import { streamSnow } from "./terrain.js";
import { snowSurface } from "./snow.js";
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

export function landscape(scene, treeMaps, materials, detail, nodes) {
  const town = village(scene);
  const ground = snowSurface(treeMaps, materials, detail, nodes);
  const rocks = (nodes?.stone ?? stone)(
    materials,
    detail,
    ground.userData.storm,
    scene.fog,
  );
  const firstCave = buildLandmarks(scene, materials);
  const headwall = summitBackdrop(rocks);
  headwall.add(launchRocks(rocks));
  scene.add(headwall);
  const rider = { value: new T.Vector3() };
  const windTime = { value: 0 };
  const windStrength = { value: 0 };
  function treeShader(shader) {
    shader.uniforms.skyTint = materials.tint;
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
      "varying vec3 canopy; uniform vec3 rider,skyTint; uniform float storm;\n" +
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
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.48,.58,.67),.24*storm)*skyTint;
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
          materials.tint,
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
  const chunks = [];
  for (let start = -64; start < finish + 64; start += 128) {
    const chunk = new T.Group();
    scene.add(chunk);
    chunks.push({ start, chunk });
  }
  const scenery = streamScenery(scene, models, rocks);
  const snow = streamSnow(chunks, ground);
  let lastD,
    replaying = false;
  function draw(d, weather, x, y, r, orbit, replay, light) {
    if (replaying !== replay) {
      holdLiveWindow(chunks, replay);
      replaying = replay;
    }
    town(r, light.night);
    headwall.visible = d < 660;
    rider.value.set(x, y + 0.83, -d);
    windTime.value = r.time;
    windStrength.value = r.wind;
    ground.userData.storm.value = weather;
    ground.userData.updateSnow(r.pack);
    ground.userData.updateShadows(r);
    const far = scene.fog.far * 1.65 + 25;
    const forward = r.travel === "ski" && !orbit;
    const seek = Math.abs(d - lastD) > 128;
    lastD = d;
    const { reach, near } = snow.update(
      d,
      detail.value,
      r.sport === "wing",
      seek ? { forward } : null,
    );
    scenery(chunks, d);
    for (const slot of chunks) {
      const { start, chunk } = slot;
      const dz = Math.max(0, start - d, d - start - 128);
      chunk.visible =
        start + 128 > d - (forward ? 12 : reach) && start < d + reach;
      if (!chunk.visible) continue;
      for (const { forest, geometry, distant } of slot.props.forests) {
        forest.visible = dz < far;
        forest.geometry = dz < near ? geometry : distant;
      }
    }
  }

  draw.height = snow.height;
  draw.firstCave = firstCave;
  return draw;
}

// Snapshot the live window only on entry. A seek cannot pin more terrain.
// The first live draw after replay releases the hold before streaming.
export function holdLiveWindow(chunks, hold) {
  for (const slot of chunks) {
    slot.liveSnow = hold && !!slot.strip;
    slot.liveRidge = hold && !!slot.ridge;
  }
}

export function streamScenery(scene, models, rocks) {
  const height = surface;
  const marker = new T.BoxGeometry();
  const ob = new T.Object3D();
  const paint = new T.MeshLambertMaterial();
  // Reassign batches leaving the window before allocating for incoming strips.
  const spare = new Map();
  const ridges = [];
  function batch(geometry, material, count) {
    const mesh = spare.get(material)?.pop();
    if (mesh && mesh.instanceMatrix.count >= count) {
      mesh.count = count;
      mesh.boundingSphere = null;
      mesh.boundingBox = null;
      return mesh;
    }
    mesh?.dispose();
    const result = new T.InstancedMesh(
      geometry,
      material,
      2 ** Math.ceil(Math.log2(count)),
    );
    result.count = count;
    return result;
  }
  function recycle(mesh) {
    mesh.removeFromParent();
    if (!spare.has(mesh.material)) spare.set(mesh.material, []);
    spare.get(mesh.material).push(mesh);
  }
  function populate({ start, chunk }) {
    const forests = [];
    const local = trees.slice(firstTree(start), firstTree(start + 128));
    // Keep one draw per species per strip even when its detail changes.
    for (const { kind, geometry, distant, material } of models) {
      const group = local.filter((t) => t.kind === kind);
      if (!group.length) continue;
      const forest = batch(geometry, material, group.length * 2);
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
      uploadInstances(forest);
      forests.push({ forest, geometry, distant });
      chunk.add(forest);
    }
    const posts = [];
    const post = (x, d, y, w, h, depth, c) =>
      posts.push({ x, d, y: height(x, d) + y, w, h, depth, c });
    if (start < 0) {
      const blaze = (x, d) => {
        post(x, d, 0.8, 0.13, 1.9, 0.13, 0x563c30);
        post(x, d, 1.54, 0.18, 0.46, 0.18, 0xff511b);
        post(x, d, 1.55, 0.19, 0.09, 0.19, 0xffffff);
      };
      for (let x = launches[0].x; x <= launches[1].x; x += 10)
        blaze(x, crestD - 3);
      for (let d = crestD; d <= 4; d += 10) {
        blaze(30, d);
        for (const c of launches) blaze(c.x + Math.sign(c.x) * 4, d);
      }
      for (const side of [-1, 1]) {
        const x = 34 + side * 6;
        post(x, crestD - 4, 1.35, 0.14, 3, 0.14, 0x563c30);
        post(x + side * 0.54, crestD - 4, 2.4, 1.05, 0.65, 0.1, 0xff511b);
      }
    }
    const { drop, jumps } = region;
    if (drop.d >= start && drop.d < start + 128) {
      for (const side of [-1, 1]) {
        post(drop.x + side * 2, drop.d, 0.012, 0.68, 0.02, 6, 0xe85220);
        for (const end of [-1, 1])
          post(
            drop.x + side * 8,
            drop.d + end * 8,
            0.42,
            0.28,
            1,
            0.28,
            0xff511b,
          );
      }
      post(drop.x, drop.d, 0.012, 4, 0.02, 0.68, 0xe85220);
    }
    for (const d of [jumps.d, jumps.d + jumpGap]) {
      if (d < start || d >= start + 128) continue;
      for (const side of [-1, 1]) {
        post(jumps.x + side * 6, d, 0.78, 0.14, 1.85, 0.14, 0x4d3023);
        post(jumps.x + side * 6, d, 1.38, 0.22, 0.48, 0.22, region.banner);
      }
    }
    // Paired summit banners mark the start of the open face.
    const summitD = eastPeak.d + 9;
    if (summitD >= start && summitD < start + 128) {
      for (const side of [-1, 1]) {
        const x = eastPeak.x + side * 5;
        post(x, summitD, 1.65, 0.1, 3.7, 0.1, 0x203951);
        post(x + side * 0.42, summitD, 2.25, 0.84, 2.25, 0.06, region.banner);
        post(x + side * 0.42, summitD, 1.45, 0.85, 0.19, 0.07, 0xffffff);
      }
    }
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
        if (region === rockies) {
          post(x + s * 6.72, d, 2.12, 0.58, 0.84, 0.066, 0xffffff);
          post(x + s * 6.72, d, 2.12, 0.27, 0.29, 0.08, 0xb6283a);
        } else {
          post(x + s * 6.72, d, 2.12, 0.51, 0.133, 0.066, 0xffffff);
          post(x + s * 6.72, d, 2.12, 0.133, 0.51, 0.066, 0xffffff);
        }
      }
    }
    for (let d = start + 16; d < start + 128; d += 32) {
      if (d < 0) continue;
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
      for (let x = westLimit - 4; x <= eastLimit + 4; x += 2)
        post(x, finish, 0.05, 2, 0.07, 1, x % 4 ? 0x18202d : 0xffffff);
    }
    const poles = batch(marker, paint, posts.length);
    posts.forEach(({ x, d, y, w, h, depth, c }, i) => {
      ob.position.set(x, y, -d);
      ob.rotation.y = 0;
      ob.scale.set(w, h, depth);
      ob.updateMatrix();
      poles.setMatrixAt(i, ob.matrix);
      poles.setColorAt(i, new T.Color(c));
    });
    uploadInstances(poles);
    chunk.add(poles);
    return { forests, poles };
  }

  return function update(chunks, d) {
    for (const slot of chunks) {
      const { start, strip, props, ridge } = slot;
      if (!strip && props) {
        for (const { forest } of props.forests) recycle(forest);
        recycle(props.poles);
        slot.props = null;
      }
      const distance = Math.max(0, start - d, d - start - 128);
      if (ridge && !slot.liveRidge && distance > 756) {
        scene.remove(ridge);
        ridges.push(ridge);
        slot.ridge = null;
      }
    }
    for (const slot of chunks) {
      const { start, strip, props } = slot;
      if (strip && !props) slot.props = populate(slot);
      // Rock silhouettes fade out at 660 m, well beyond the snow fog.
      const distance = Math.max(0, start - d, d - start - 128);
      if (!slot.ridge && distance < 724) {
        slot.ridge = ridges.pop() ?? new T.Group();
        cliffs(slot.ridge, start, rocks);
        scene.add(slot.ridge);
      }
      if (slot.ridge) slot.ridge.visible = distance < 660;
    }
    for (const pool of spare.values()) while (pool.length) pool.pop().dispose();
    while (ridges.length)
      for (const face of ridges.pop().children) {
        face.dispose();
        face.geometry.dispose();
      }
  };
}
