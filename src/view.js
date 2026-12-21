import * as T from "three";
import { createSkier, skiers } from "./skier.js";
export { skiers };
import { landscape } from "./landscape.js";
import { effects } from "./effects.js";
import { height, clamp } from "./mountain.js";

function panorama(scene, map) {
  const mat = new T.ShaderMaterial({
    uniforms: {
      photo: { value: map },
      storm: { value: 0 },
      wide: { value: 1 },
      look: { value: 0 },
    },
    vertexShader: `
    varying vec2 v;
    void main(){v=uv; gl_Position=vec4(position.xy,1.,1.);}`,
    fragmentShader: `
    uniform sampler2D photo;
    uniform float storm,wide,look;
    varying vec2 v;
    void main(){
      vec2 uv=vec2(0.54+look+(v.x-.5)*min(.8,wide*.362),v.y*1.03-.03);
      vec3 mountain=texture2D(photo,clamp(uv,vec2(0.),vec2(1.))).rgb;
      float fog=clamp(.65+abs(v.y-.66)*1.3,0.,1.);
      vec3 overcast=mix(vec3(.48,.57,.67),vec3(.78,.83,.88),v.y);
      gl_FragColor=vec4(mix(mountain,overcast,storm*fog),1.);
      #include <colorspace_fragment>
    }`,
    depthWrite: false,
    depthTest: false,
  });
  const sky = new T.Mesh(new T.PlaneGeometry(2, 2), mat);
  sky.frustumCulled = false;
  sky.renderOrder = -100;
  scene.add(sky);
  return mat.uniforms;
}
function lights(scene) {
  const ambient = new T.HemisphereLight(0xe9f3ff, 0xa7bada, 1.58);
  const sun = new T.DirectionalLight(0xfff5e4, 2.1);
  scene.add(ambient, sun, sun.target);
  return { ambient, sun };
}

export function createView(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
  });
  const maxScale = Math.min(window.devicePixelRatio, 1.5);
  renderer.setPixelRatio(maxScale);
  let scale = maxScale,
    slow = 0,
    fast = 0;
  // Scale back the drawing buffer on software renderers and slower phones.
  function adapt(dt) {
    if (!dt) return;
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
  const camera = new T.PerspectiveCamera(58, 1, 0.08, 470);
  const locker = new T.Scene();
  const portrait = new T.PerspectiveCamera(30, 1, 0.1, 10);
  portrait.position.set(0, 1.33, 4.35);
  portrait.lookAt(0, 0.8, 0);
  lights(locker);
  const riders = skiers.map(createSkier);
  const loader = new T.TextureLoader();
  let setup, terrain, sky, fx, light, weather, player;
  function prepare() {
    return (setup ??= Promise.all(
      ["alps", "fir"].map((file) => loader.loadAsync("/" + file + ".png")),
    )
      .then(([map, fir]) => {
        map.colorSpace = fir.colorSpace = T.SRGBColorSpace;
        sky = panorama(scene, map);
        terrain = landscape(scene, fir);
        light = lights(scene);
        const sun = light.sun;
        sun.castShadow = true;
        sun.shadow.mapSize.set(512, 512);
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
      })
      .catch((error) => {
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
    player = riders[index];
    player.root.position.set(0, 0, 0);
    player.root.rotation.set(0, 0, 0);
  }
  function preview(index, t) {
    if (scale !== maxScale) {
      scale = maxScale;
      renderer.setPixelRatio(scale);
    }
    size(portrait);
    select(index);
    locker.add(player.root);
    player.root.rotation.y = Math.PI + Math.sin(t * 0.92) * 0.88;
    player.pose(0, 0, 0, t * 2, 0);
    renderer.render(locker, portrait);
  }
  function start(index, snow) {
    select(index);
    scene.add(player.root);
    if (fx) {
      fx.traverse((o) => {
        o.geometry?.dispose();
        o.material?.map?.dispose();
        o.material?.dispose();
      });
      scene.remove(fx);
    }
    fx = new T.Group();
    scene.add(fx);
    fx.update = effects(fx);
    weather = Number(snow);
  }
  function draw(r, snow, dt, brake) {
    adapt(dt);
    size(camera);
    weather += (Number(snow) - weather) * Math.min(1, dt * 1.65);
    const { x, d, turn, lean, tuck, jump } = r,
      y = height(x, d);
    const { sun, ambient } = light;
    sky.storm.value = weather;
    sky.wide.value = camera.aspect;
    sky.look.value = turn * 0.046;
    scene.fog.near = 94 - 90 * weather;
    scene.fog.far = 350 - 264 * weather;
    scene.fog.color.set(0xbdd6ef).lerp(new T.Color(0xd0dbe7), weather);
    sun.position.set(x - 9, y + 13, 5 - d);
    sun.target.position.set(x, y, -d);
    sun.intensity = 2.06 - weather * 1.75;
    ambient.intensity = 1.64 + 0.96 * weather;
    terrain(d);
    const pitch = Math.atan(height(x + Math.sin(turn), d + Math.cos(turn)) - y);
    player.root.position.set(x, y + 0.017 + jump, -d);
    player.root.rotation.set(pitch, -turn, r.stun ? 1.26 : 0, "YXZ");
    player.pose(
      lean,
      0.19 + 0.81 * tuck,
      clamp(jump * 2, 0, 1),
      r.time * 5,
      Number(brake),
    );
    fx.update(r, weather, dt, brake);
    const back = 4.5 + 0.029 * r.speed;
    camera.position.set(
      x - back * Math.sin(turn * 0.49),
      y + back * 0.29 + 1.76 + jump * 0.55,
      back * Math.cos(turn * 0.49) - d,
    );
    camera.rotation.set(-0.338, -turn * 0.49, -lean * 0.027, "YXZ");
    renderer.render(scene, camera);
  }
  return { prepare, preview, start, draw };
}
