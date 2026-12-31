import { airCourse } from "./sports.js";
export { newPlayerRun as newRun, step, recover } from "./run.js";
import * as T from "three";
import { createRenderer, firstSubmission, monitorDevice } from "./renderer.js";
import { createSkier, skiers } from "./skier.js";
import { ski } from "./kit.js";
import { snowboard } from "./sports.js";
import { riseSeconds } from "./recovery.js";
import { rideYaw } from "./freestyle.js";
export { skiers };
export { recorder } from "./replay.js";
export { replayPlayer } from "./player.js";
export { mountMap } from "./atlas.js";
import { fps, sample } from "./replay.js";
export { snapshot, interpolate } from "./suspension.js";
import { previewPose } from "./motion.js";
import { landscape } from "./landscape.js";
import { wildlifeView } from "./wildlifeView.js";
import { trafficView } from "./trafficView.js";
export { traffic } from "./traffic.js";
export { wildlife } from "./wildlife.js";
import { cable, chalets } from "./resort.js";
import { orbitCamera } from "./orbit.js";
import { suspension } from "./suspension.js";
import { effects } from "./effects.js";
import {
  caves,
  caveRadius,
  caveLength,
  caveWall,
  surface,
  clamp,
} from "./mountain.js";

import { alpineSky } from "./sky.js";
import { daylight } from "./daylight.js";
import { visibility } from "./weather.js";
import { burialCover, shovelSeconds, slideShake } from "./avalanche.js";
import { presets, qualityKey } from "./quality.js";

// Keep decoded source images across a renderer reset. GPU texture objects
// belong to one view only. Failed downloads stay retryable.
const images = new Map();
async function loadMap(url) {
  if (!images.has(url))
    images.set(url, await new T.ImageLoader().loadAsync(url));
  const texture = new T.Texture(images.get(url));
  texture.needsUpdate = true;
  return texture;
}

function lights(scene) {
  const ambient = new T.HemisphereLight(0xe9f3ff, 0xa7bada, 1.58);
  const sun = new T.DirectionalLight(0xfff5e4, 2.1);
  scene.add(ambient, sun, sun.target);
  return { ambient, sun };
}

function mountainLights(scene) {
  const { sun, ambient } = lights(scene);
  // Keep the light count constant so crossing dusk doesn't recompile materials.
  const lamp = new T.SpotLight(0xfff1d5, 0, 34, 0.52, 0.82, 1);
  scene.add(lamp, lamp.target);
  const warm = new T.Color(0xff9951);
  const twilight = new T.Color(0xffbb95);
  const clear = new T.Color(0xbdd6ef);
  const cloudy = new T.Color(0xd0dbe7);
  const haze = new T.Color();
  const snowTint = new T.Color();
  function update(r, y, light, cover) {
    const { day, dusk, direct, night } = light;
    const sign = light.y < 0 ? -1 : 1;
    const { x, d, turn } = r;
    const moon = sign < 0;
    sun.target.position.set(x, y, -d);
    sun.position
      .set(sign * light.x, Math.max(0.22, Math.abs(light.y)), sign * light.z)
      .setLength(17)
      .add(sun.target.position);
    sun.color.set(moon ? 0x94bbff : 0xfff5e4);
    if (!moon) sun.color.lerp(warm, dusk);
    sun.intensity = direct * (moon ? 0.54 : 2.54) * (1 - 0.88 * cover);
    ambient.color.set(0x739be2).lerp(clear, dusk).lerp(newDay, day);
    ambient.groundColor.set(0x526fa4).lerp(ground, day);
    ambient.intensity = 0.55 + 0.97 * day + cover * (0.23 + 1.06 * day);
    // Tracks and spray use unlit materials. Match the surrounding snow
    // without applying the full terrain lighting shader to every particle.
    snowTint.setRGB(0.055, 0.105, 0.22).lerp(newDay, day);
    snowTint.r += dusk * 0.08;
    haze.copy(clear).lerp(cloudy, cover);
    scene.fog.color
      .set(0x172d51)
      .lerp(haze, day)
      .lerp(twilight, dusk * (0.52 - 0.33 * cover));

    const dx = Math.sin(turn),
      dd = Math.cos(turn);
    const ahead = r.travel === "ski" ? 9 : 6;
    lamp.position.set(x + dx * 0.35, y + r.jump + 1.55, -d - dd * 0.35);
    const tx = x + dx * ahead,
      td = d + dd * ahead;
    lamp.target.position.set(tx, surface(tx, td), -td);
    lamp.intensity = r.ride || r.fall || r.sport === "wing" ? 0 : night * 21;
    if (r.burial && !r.burial.dig && r.time >= r.burial.settled) {
      // Reuse the headlamp as patrol's search beam as they approach.
      const hips = r.fall.points.hips;
      const approach = Math.max(0, r.burial.rescue - r.time - shovelSeconds);
      lamp.position.set(hips.x + 1.2 + approach, hips.y + 2.8, hips.z + 1.8);
      lamp.target.position.copy(hips);
      lamp.intensity =
        night * 18 * T.MathUtils.smoothstep(r.time - r.burial.settled, 0, 1.2);
    }
  }
  const newDay = new T.Color(0xe9f3ff);
  const ground = new T.Color(0xa7bada);
  return { sun, ambient, snowTint, update };
}

export async function createView(target, initialQuality, requested) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const orbit = orbitCamera(),
    review = orbitCamera(),
    focus = new T.Vector3();
  const { renderer, nodes } = await createRenderer(target, requested);
  const canvas = renderer.domElement;
  const device = monitorDevice(renderer);
  let quality = presets[qualityKey(initialQuality)];
  const detail = { value: quality.detail };
  let maxScale = Math.min(window.devicePixelRatio, quality.ratio);
  renderer.setPixelRatio(maxScale);
  let scale = maxScale,
    slow = 0,
    fast = 0;
  // Scale back the drawing buffer on software renderers and slower phones.
  function adapt(dt) {
    if (!dt || quality === presets.high) return;
    slow = dt > 0.038 ? slow + 1 : 0;
    fast = dt < 0.019 ? fast + 1 : 0;
    if (slow >= 5 || fast >= 150) {
      const minScale = Math.min(
        maxScale,
        Math.max(0.4, Math.min(0.8, 520 / canvas.clientWidth)),
      );
      const next = clamp(scale * (slow ? 0.78 : 1.08), minScale, maxScale);
      if (Math.abs(next - scale) > 0.01) {
        scale = next;
        renderer.setPixelRatio(scale);
      }
      slow = fast = 0;
    }
  }
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene();
  const drawRings = airCourse(scene);
  const camera = new T.PerspectiveCamera(58, 1, 0.08, 860);
  const locker = new T.Scene();
  const portrait = new T.PerspectiveCamera(30, 1, 0.1, 10);
  const fill = lights(locker);
  fill.sun.position.set(-4, 6, 5);
  fill.sun.intensity = 2.84;
  const rim = new T.DirectionalLight(0xbde5ff, 3.8);
  rim.position.set(1, 2, -4);
  locker.add(rim);
  const riders = [];
  const looseGear = new T.Group();
  scene.add(looseGear);
  const equipment = new Map();
  function drawGear(r) {
    looseGear.visible = !!r.dropped;
    if (!r.dropped) return;
    for (const mesh of looseGear.children) mesh.visible = false;
    for (const g of r.dropped) {
      const key = r.style.name + r.sport + g.id;
      if (!equipment.has(key))
        equipment.set(
          key,
          r.sport === "board"
            ? snowboard(looseGear, r.style)
            : ski(looseGear, r.style, g.id * 2 - 1),
        );
      const mesh = equipment.get(key);
      mesh.visible = true;
      mesh.scale.setScalar(r.style.scale);
      const sn = Math.sin(g.turn),
        cs = Math.cos(g.turn);
      const y = terrain.height(g.x, g.d);
      const pitch = Math.atan(terrain.height(g.x + sn, g.d + cs) - y);
      const bank = Math.atan(terrain.height(g.x + cs, g.d - sn) - y);
      mesh.rotation.set(pitch, -g.turn, bank, "YXZ");
      mesh.position.set(g.x, y + 0.034, -g.d);
      if (r.rising) {
        const slide = T.MathUtils.smoothstep(r.time - r.rising.start, 0, 0.72);
        mesh.position.lerp(g.start, 1 - slide);
        mesh.position.y = Math.max(
          mesh.position.y,
          terrain.height(mesh.position.x, -mesh.position.z) + 0.034,
        );
      }
    }
  }
  const shadow = new T.Mesh(
    new T.PlaneGeometry(3, 2.4),
    nodes
      ? nodes.shadow()
      : new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          vertexShader: `varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
          fragmentShader: `varying vec2 v;void main(){vec2 p=v-.5;gl_FragColor=vec4(.02,.07,.16,.51*exp(-dot(p,p)*22.));}`,
        }),
  );
  shadow.rotation.x = -Math.PI * 0.5;
  locker.add(shadow);
  function shadows(sun) {
    if (sun.shadow.mapSize.x !== quality.shadow) {
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
      sun.shadow.mapSize.setScalar(quality.shadow);
    }
  }
  function setQuality(key) {
    quality = presets[qualityKey(key)];
    detail.value = deferred.length ? 0 : quality.detail;
    let loading;
    if (quality.detail && deferred.length)
      loading = loadDetail().catch((error) =>
        console.warn(
          "Keeping simplified surfaces until the next graphics change.",
          error,
        ),
      );
    maxScale = Math.min(window.devicePixelRatio, quality.ratio);
    scale = maxScale;
    slow = fast = 0;
    renderer.setPixelRatio(scale);
    if (light) shadows(light.sun);
    return loading;
  }
  const textures = {
    alps: "/alps.webp",
    uphill: "/uphill.webp",
    fir: "/fir.png",
    pine: "/pine.png",
    larch: "/larch.png",
    clouds: "/clouds.jpg",
    snowColor: "/snow-color.jpg",
    snowNormal: "/snow-normal.jpg",
    snowArm: "/snow-arm.jpg",
    rockColor: "/rock-color.jpg",
    rockNormal: "/rock-normal.jpg",
  };
  // Performance skips the scanned surfaces. Keep texture references stable
  // for the cave materials and uniforms if the player changes presets later.
  const optional = ["snowColor", "snowNormal", "snowArm", "rockNormal"];
  const deferred = [];
  let upgrading;
  function loadTexture(file) {
    if (quality.detail || !optional.includes(file))
      return loadMap(textures[file]);
    const flat = document.createElement("canvas");
    flat.width = flat.height = 1;
    const ctx = flat.getContext("2d");
    ctx.fillStyle = "#8080ff";
    ctx.fillRect(0, 0, 1, 1);
    const texture = new T.CanvasTexture(flat);
    deferred.push({ file, texture });
    return texture;
  }
  function loadDetail() {
    return (upgrading ??= Promise.all(
      deferred.map(({ file }) => loadMap(textures[file])),
    )
      .then((maps) => {
        maps.forEach((map, i) => {
          const { texture } = deferred[i];
          // The placeholder's GPU allocation is only one pixel.
          texture.dispose();
          texture.source = map.source;
          texture.needsUpdate = true;
        });
        deferred.length = 0;
        detail.value = quality.detail;
      })
      .finally(() => {
        upgrading = null;
      }));
  }
  let setup,
    terrain,
    animals,
    drawTraffic,
    sky,
    fx,
    playbackFx,
    light,
    player,
    treeMaps,
    materials,
    support;
  const pivot = new T.Vector3(),
    spin = new T.Quaternion(),
    euler = new T.Euler();
  function prepare() {
    return (setup ??= Promise.all(
      [
        "alps",
        "uphill",
        "fir",
        "pine",
        "larch",
        "snowColor",
        "snowNormal",
        "snowArm",
        "rockColor",
        "rockNormal",
        "clouds",
      ].map(loadTexture),
    )
      .then(
        ([
          map,
          uphill,
          fir,
          pine,
          larch,
          snowColor,
          snowNormal,
          snowArm,
          rockColor,
          rockNormal,
          clouds,
        ]) => {
          if (device.lost) return;
          materials = { snowColor, snowNormal, snowArm, rockColor, rockNormal };
          for (const t of Object.values(materials)) {
            t.wrapT = t.wrapS = T.RepeatWrapping;
            t.anisotropy = Math.min(
              4,
              nodes
                ? renderer.getMaxAnisotropy()
                : renderer.capabilities.getMaxAnisotropy(),
            );
          }
          snowColor.colorSpace = rockColor.colorSpace = T.SRGBColorSpace;
          map.colorSpace = T.SRGBColorSpace;
          uphill.colorSpace = T.SRGBColorSpace;
          treeMaps = { fir, pine, larch };
          for (const texture of Object.values(treeMaps))
            texture.colorSpace = T.SRGBColorSpace;
          clouds.colorSpace = T.SRGBColorSpace;
          clouds.wrapS = T.RepeatWrapping;
          sky = alpineSky(scene, map, uphill, clouds, nodes);
          materials.tint = sky.tint;
          materials.photo = map;
          materials.uphill = uphill;
          light = mountainLights(scene);
          const sun = light.sun;
          sun.castShadow = true;
          shadows(sun);
          Object.assign(sun.shadow.camera, {
            left: -4,
            right: 4,
            top: 4,
            bottom: -4,
            near: 1,
            far: 36,
          });
          sun.shadow.normalBias = 0.018;
          sun.shadow.bias = -0.0002;
          scene.fog = new T.Fog(0xc0d9ef, 105, 360);
        },
      )
      .catch((error) => {
        deferred.length = 0;
        setup = null;
        throw error;
      }));
  }
  function size(cam) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    const ratio = renderer.getPixelRatio();
    if (
      canvas.width !== Math.floor(w * ratio) ||
      canvas.height !== Math.floor(h * ratio)
    )
      renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.updateProjectionMatrix();
  }
  function select(index) {
    player?.root.removeFromParent();
    player = riders[index] ??= createSkier(skiers[index], nodes);
    player.root.position.set(0, 0, 0);
    player.root.rotation.set(0, 0, 0);
    player.root.visible = true;
  }
  let lastPreview = 0;
  function preview(index, t, settings) {
    const changed =
      player !== riders[index] || !player || player.root.parent !== locker;
    if (!changed && t - lastPreview < 1 / 40) return;
    if (scale !== maxScale) {
      scale = maxScale;
      renderer.setPixelRatio(scale);
    }
    if (changed) {
      select(index);
      locker.add(player.root);
    }
    const dt = changed ? 0 : t - lastPreview;
    lastPreview = t;
    size(portrait);
    const { zoom, angle, pose } = settings;
    const stage = {
      ...previewPose(pose, Math.max(0, t - settings.start)),
      sport: settings.sport,
      skid: 0,
      canopy: 0,
    };
    const flying = stage.sport === "wing";
    const c = zoom
      ? pose === "tuck"
        ? 1.02
        : pose === "carve"
          ? 1.18
          : 1.38
      : pose === "tuck"
        ? 0.71
        : 0.82;
    const dist =
      (zoom ? 2.08 : 4.47) *
      Math.max(
        1,
        (zoom ? 0.64 : pose === "boots" || flying ? 1.04 : 0.89) /
          portrait.aspect,
      );
    portrait.position.set(0, c + (zoom ? 0.11 : 0.64), dist);
    portrait.lookAt(0, c * skiers[index].scale, 0);
    // Rotate around the hips so the whole suit fits in the portrait.
    player.root.rotation.set(flying ? 1.06 : 0, Math.PI + angle, 0, "YXZ");
    const pivot = 0.98 * skiers[index].scale;
    player.root.position
      .set(0, -pivot, 0)
      .applyQuaternion(player.root.quaternion);
    player.root.position.y += pivot;
    player.pose(stage, {}, dt);
    renderer.render(locker, portrait);
  }
  function start(index, followScale = 1) {
    support = suspension();
    orbit.reset(followScale);
    if (!terrain) {
      terrain = landscape(scene, treeMaps, materials, detail, nodes);
      const wildlifeGroup = new T.Group(),
        trafficGroup = new T.Group();
      animals = wildlifeView(wildlifeGroup, terrain.height, light.snowTint);
      drawTraffic = trafficView(
        trafficGroup,
        terrain.height,
        nodes,
        light.snowTint,
      );
      scene.add(wildlifeGroup, trafficGroup);
    }
    select(index);
    scene.add(player.root);
    disposeEffects(fx);
    disposeEffects(playbackFx);
    playbackFx = null;
    fx = createEffects();
  }
  function disposeEffects(group) {
    if (!group) return;
    group.traverse((o) => {
      if (!o.isSprite) o.geometry?.dispose();
      o.material?.map?.dispose();
      o.material?.dispose();
      if (o.isInstancedMesh) o.dispose();
    });
    scene.remove(group);
  }
  function createEffects() {
    const group = new T.Group();
    scene.add(group);
    group.update = effects(
      group,
      terrain.height,
      player.root.scale.x,
      nodes,
      light.snowTint,
    );
    return group;
  }

  // Snow can take the whole clip to bury a print. Restore all contacts on a
  // seek, but only simulate short-lived spray for the final three seconds.
  function restoreMarks(group, frames, end) {
    const first = Math.max(0, end - 3 * fps);
    for (let i = 0; i < first; i += 3) {
      const { r, motion } = frames[i];
      group.update.marks(r, motion.brake);
    }
    return first;
  }
  function restoreTracks(frames) {
    const first = restoreMarks(fx, frames, frames.length);
    for (let i = first; i < frames.length; i += 3) {
      const { r, motion } = frames[i];
      fx.update(r, 3 / fps, motion.brake, orbit.active, true);
    }
  }

  async function dispose() {
    device.stop();
    // Shared clothing materials can otherwise retain the retired renderer
    // through their dispose listeners, even after its canvas is detached.
    const used = new Set();
    for (const root of [scene, locker, ...riders.map((rig) => rig?.root)]) {
      root?.traverse(({ material }) => {
        if (Array.isArray(material)) material.forEach((m) => used.add(m));
        else if (material) used.add(material);
      });
    }
    try {
      for (const material of used) material.dispose();
    } finally {
      await renderer.dispose();
      if (!device.lost && !nodes) renderer.forceContextLoss();
    }
  }

  // Rebuild recent marks on a seek. Live ski tracks, springs and camera
  // angles remain untouched while reviewing the recording.
  let cursor;
  function beginReplay() {
    playbackFx ??= createEffects();
    fx.visible = false;
    playbackFx.visible = true;
    playbackFx.update.reset();
    cursor = -1;
    review.reset();
  }
  function endReplay() {
    fx.visible = true;
    playbackFx.visible = false;
  }
  function playback(frames, position, dt) {
    const current = sample(frames, position);
    const tick = Math.floor(position);
    if (cursor < 0 || tick < cursor || tick - cursor > fps) {
      playbackFx.update.reset();
      cursor = restoreMarks(playbackFx, frames, tick) - 1;
    }
    while (cursor < tick) {
      const { r, motion } = frames[++cursor];
      if (cursor % 3 === 0)
        playbackFx.update(r, 3 / fps, motion.brake, review.active, true);
    }
    draw(current.r, dt, {}, current);
    return current.r;
  }

  function photo() {
    // Capture just the scene at a consistent resolution, even if dynamic
    // resolution reduced the on-screen drawing buffer during play.
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    try {
      renderer.setPixelRatio(1);
      const ratio = 1920 / Math.max(w, h);
      renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false);
      renderer.render(scene, camera);
      return canvas.toDataURL("image/jpeg", 0.96);
    } finally {
      renderer.setPixelRatio(scale);
      renderer.setSize(w, h, false);
      renderer.render(scene, camera);
    }
  }

  let compiled = false;
  async function prepareMaterials(flying) {
    if (compiled) return;
    // Both caves use the same material variants. Include the first one
    // even though the summit camera cannot see it, plus the flight shaders.
    const gear = player.flightGear().group;
    gear.visible = true;
    const cave = terrain.firstCave;
    const ring = drawRings.firstRing;
    const offscreen = [...(cave?.children ?? []), ring];
    for (const mesh of offscreen) mesh.frustumCulled = false;
    try {
      for (const object of [cave, gear, ring]) {
        if (device.lost) return;
        if (object) await renderer.compileAsync(object, camera, scene);
      }
      compiled = true;
    } finally {
      gear.visible = flying;
      for (const mesh of offscreen) mesh.frustumCulled = true;
    }
  }
  async function firstFrame(r, controls, dt = 0) {
    draw(r, dt, controls);
    // Keep the simulation clock stopped until the first frame is ready.
    await Promise.all([
      firstSubmission(renderer),
      prepareMaterials(r.sport === "wing"),
    ]);
  }

  function draw(r, dt, controls, recorded) {
    const weather = Math.max(r.snow, r.mist);
    adapt(dt);
    size(camera);
    const cameraControl = recorded ? review : orbit;
    const { x, d, turn, lean, tuck, jump } = r,
      y = surface(x, d);
    const { sun, ambient } = light;
    const solar = daylight(r.minute);
    light.update(r, y, solar, weather);
    sky.update(r.time, weather, r.windTravel, solar, r.blizzard);

    scene.fog.near = 94 - 90 * weather;
    scene.fog.far = visibility(r, quality.reach);
    const cover = burialCover(r) * (r.burial?.full ? 1 : 0.6);
    if (cover) {
      scene.fog.near = T.MathUtils.lerp(scene.fog.near, 4, cover);
      scene.fog.far = T.MathUtils.lerp(scene.fog.far, 16, cover);
      sun.intensity *= 1 - cover * 0.65;
      ambient.intensity *= 1 - cover * 0.3;
    }
    const cave =
      jump < 8 &&
      caves.find(
        (c) =>
          Math.abs(c.x - x) < caveRadius &&
          Math.abs(c.d - d) < caveLength / 2 + 5,
      );
    if (cave) {
      const shade = T.MathUtils.smoothstep(
        caveLength / 2 + 5 - Math.abs(cave.d - d),
        0,
        10,
      );
      sun.intensity *= 1 - 0.91 * shade;
      ambient.intensity *= 1 - 0.34 * shade;
    }
    const wing = r.sport === "wing";
    if (wing) {
      sun.position.y += jump;
      sun.target.position.y += jump;
    }
    const fallen = r.fall?.points.hips;
    terrain(
      fallen ? -fallen.z : d,
      weather,
      fallen?.x ?? x,
      fallen ? fallen.y - 0.83 : y + jump,
      r,
      cameraControl.active,
      !!recorded,
      solar,
    );
    animals(r, quality);
    drawTraffic(r, quality);
    drawGear(r);
    drawRings(r);
    const air = r.air;
    const body = support(r, dt, terrain.height, recorded?.body);
    const motion = player.pose(r, controls, dt, body, recorded?.motion);
    const root = player.root;
    root.visible = !r.ride;
    root.quaternion.copy(body.rotation);
    root.position.set(x, body.rootY, -d);
    if (air) {
      // Rotate the rigid skier and skis about the hips while keeping the camera upright.
      pivot
        .set(0, 0.77 * player.root.scale.x, 0)
        .applyQuaternion(root.quaternion);
      root.position.add(pivot);
      spin.setFromEuler(
        euler.set(air.pitch, air.yaw + rideYaw(r), air.roll, "YXZ"),
      );
      root.quaternion.multiply(spin);
      root.position.sub(
        pivot
          .set(0, 0.77 * player.root.scale.x, 0)
          .applyQuaternion(root.quaternion),
      );
    } else if (r.fall) {
      root.quaternion.identity();
      root.position.copy(r.fall.points.hips);
    }
    if (recorded) playbackFx.update(r, 0, motion.brake, cameraControl.active);
    else fx.update(r, dt, motion.brake, cameraControl.active);
    const { back, cameraY } = body;
    const chase =
      turn *
      (0.49 + 0.34 * T.MathUtils.smoothstep(Math.abs(turn), 0.8, Math.PI / 2));
    camera.position.set(
      x - back * Math.sin(chase),
      cameraY,
      back * Math.cos(chase) - d,
    );
    camera.rotation.set(-0.33 - jump * 0.002, -chase, -lean * 0.038, "YXZ");
    const walkBlend = wing || air || r.fall ? 0 : 1 - r.stance;
    if (walkBlend > 0.001) {
      const chasePosition = camera.position.clone(),
        chaseRotation = camera.quaternion.clone();
      let back = Math.max(4.05, 2.52 / camera.aspect);
      const dx = Math.sin(turn),
        dd = Math.cos(turn);
      // Keep the follow camera outside cabin walls and above the snow.
      for (let b = 0.35; b < back; b += 0.2) {
        if (
          chalets.some(
            (h) =>
              Math.abs(h.x - x + b * dx) < 4.2 &&
              Math.abs(h.d - d + b * dd) < 3.8,
          )
        )
          back = Math.max(0.82, b - 0.25);
      }
      const cx = x - back * dx,
        cd = d - back * dd;
      const eye = Math.max(surface(cx, cd) + 1.2, y + 2.24);
      camera.position.set(cx, eye, -cd);
      camera.lookAt(x, y + 1.01, -d);
      camera.position.lerp(chasePosition, 1 - walkBlend);
      camera.quaternion.slerp(chaseRotation, 1 - walkBlend);
    }
    if (r.ride) {
      const carX = r.ride.to < r.ride.from ? 34 : 38;
      camera.position.set(carX - 5, cable(d) + 0.35, 7 - d);
      camera.lookAt(carX, cable(d) - 2.4, -d);
    }
    camera.fov = 56 + r.speed * 0.22 + Math.min(6, jump * 1.25);
    camera.fov = T.MathUtils.lerp(camera.fov, 52, walkBlend);
    focus.set(x, body.y + 1, -d);
    if (r.ride)
      focus.set(r.ride.to < r.ride.from ? 34 : 38, cable(d) - 2.4, -d);
    if (r.fall || r.rising) {
      const fall = r.fall ?? r.rising.fall;
      const t = r.rising
        ? 1 - T.MathUtils.smoothstep(r.time - r.rising.start, 0, riseSeconds)
        : T.MathUtils.smoothstep(fall.age, 0, 0.34);
      if (r.fall) camera.fov += (1 - t) * fall.speed * 0.22;
      focus.lerp(fall.focus, t);
      // Briefly frame both bodies during a rider collision. Ease back to
      // the player before the other rider gets up, including on replay.
      const other =
        fall.riderId === undefined
          ? null
          : r.traffic?.riders.find((a) => a.id === fall.riderId)?.fall;
      const pair =
        other && !r.rising
          ? t * (1 - T.MathUtils.smoothstep(fall.age, 0.72, 1.15))
          : 0;
      const separation = pair ? Math.min(9, focus.distanceTo(other.focus)) : 0;
      if (pair) focus.lerp(other.focus, pair * 0.45);
      const prior = camera.quaternion.clone();
      const distance =
        Math.max(5.1, 2.8 / camera.aspect) + pair * (1.6 + separation * 0.66);
      let heading = (r.rising?.turn ?? turn) * 0.49 + pair * 0.55;
      // Look down across the shoulder so the uphill bank cannot hide the rescue.
      if (r.burial) {
        heading = 0.32;
        focus.y += 0.48 * t;
      }
      if (r.rising) {
        // Arc around the rider when the nearest pickup is behind them.
        const angle = turn - heading;
        heading += (1 - t) * Math.atan2(Math.sin(angle), Math.cos(angle));
      }
      camera.position.lerp(
        new T.Vector3(
          focus.x - distance * Math.sin(heading),
          focus.y + distance * (r.burial ? 1 : 0.58 + pair * 0.28),
          focus.z + distance * Math.cos(heading),
        ),
        t,
      );
      camera.lookAt(focus);
      camera.quaternion.slerp(prior, 1 - t);
    }
    if (wing) {
      const c = r.canopy;
      const distance = Math.max(4.25, 2.55 / camera.aspect) + c * 5;
      camera.fov = 62;
      camera.position.set(
        x - distance * Math.sin(turn * 0.72),
        focus.y + distance * 0.56 + c,
        -d + distance * Math.cos(turn * 0.72),
      );
      camera.rotation.set(
        -0.33 + 0.42 * (r.pitch + 0.282) * (1 - c),
        -turn * 0.72,
        r.bank * 0.14,
        "YXZ",
      );
      focus.y += c * 1.54;
      if (c) {
        const glide = camera.quaternion.clone();
        camera.lookAt(focus);
        camera.quaternion.slerp(glide, 1 - T.MathUtils.smoothstep(c, 0, 1));
      }
    }
    cameraControl.apply(camera, focus, !!r.ride);
    const shake = reducedMotion.matches ? 0 : slideShake(r);
    if (shake) {
      camera.rotateX(shake * 0.009 * Math.sin(47 * r.time));
      camera.rotateZ(shake * 0.012 * Math.sin(33 * r.time));
    }
    if (
      !wing &&
      caves.some((c) => Math.abs(x - c.x) < 32 && Math.abs(d - c.d) < 40)
    ) {
      // Clip both the chase and orbit cameras before the rock or ice.
      const ray = camera.position.clone().sub(focus);
      for (let i = 1; i <= 32; i++) {
        const p = focus.clone().addScaledVector(ray, i / 32);
        if (
          caveWall(p.x, -p.z, 0.25) ||
          (cave &&
            Math.abs(p.z + cave.d) < caveLength / 2 &&
            p.y >
              surface(p.x, -p.z) +
                8 -
                0.5 * Math.max(0, Math.abs(p.x - cave.x) - 4) ** 1.45)
        ) {
          camera.position
            .copy(focus)
            .addScaledVector(ray, Math.max(2, i - 1) / 32);
          camera.lookAt(focus);
          break;
        }
      }
    }
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
  }
  return {
    canvas,
    device,
    dispose,
    restoreTracks,
    orbit,
    // World-space camera right, including the live orbit and flight bank.
    get cameraRight() {
      const m = camera.matrixWorld.elements;
      return { x: m[0], d: -m[8] };
    },
    review,
    beginReplay,
    endReplay,
    playback,
    photo,
    prepare,
    preview,
    start,
    firstFrame,
    draw,
    setQuality,
    panoramaUrl: textures.alps,
  };
}
