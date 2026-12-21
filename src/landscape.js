import * as T from "three";
import { finish, line, height, trees, gates, random } from "./mountain.js";

function texture(w, h, paint) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  paint(canvas.getContext("2d"));
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

function snowSurface() {
  const rand = random(1234);
  const detail = texture(512, 512, (c) => {
    const pixels = c.createImageData(512, 512);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const shade = 225 + rand() * 30;
      pixels.data.set([shade, shade, shade, 255], i);
    }
    c.putImageData(pixels, 0, 0);
    for (let i = 0; i < 1500; i++) {
      c.fillStyle = "rgba(137,175,209,.11)";
      c.fillRect(rand() * 512, rand() * 512, rand() * 2, rand() * 32);
    }
  });
  detail.wrapS = detail.wrapT = T.RepeatWrapping;
  detail.repeat.set(64, 320);
  // Bake tree shadows and groomed trails once in world coordinates.
  const albedo = texture(1024, 5120, (c) => {
    c.fillStyle = "#e3eeff";
    c.fillRect(0, 0, 1024, 5120);
    c.translate(512, 128);
    c.scale(2, 2);
    for (let d = -64; d < 2496; d++) {
      for (let lane = -1; lane <= 1; lane++) {
        c.fillStyle = lane === 0 ? "#f8fcff" : "#eff6ff";
        c.fillRect(line(d, lane) - 10, d, 20, 1.1);
      }
    }
    for (const t of trees) {
      c.save();
      c.translate(t.x, t.d);
      c.rotate(0.49);
      c.scale(t.h * 1.35, t.h * 0.26);
      const grad = c.createRadialGradient(0.41, 0, 0, 0.41, 0, 0.6);
      grad.addColorStop(0, "rgba(49,92,155,.54)");
      grad.addColorStop(0.7, "rgba(49,92,155,.38)");
      grad.addColorStop(1, "rgba(49,92,155,0)");
      c.fillStyle = grad;
      c.fillRect(-0.2, -0.6, 1.22, 1.2);
      c.restore();
    }
  });
  albedo.flipY = false;

  const mat = new T.MeshLambertMaterial({ map: detail });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.albedo = { value: albedo };
    shader.fragmentShader =
      "uniform sampler2D albedo;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        "#include <map_fragment>\n diffuseColor *= texture2D(albedo, vMapUv / vec2(64.,320.));",
      );
  };
  return mat;
}

export function landscape(scene, fir) {
  const ground = snowSurface();
  const pine = new T.MeshBasicMaterial({
    map: fir,
    alphaTest: 0.47,
    side: T.DoubleSide,
  });
  const plane = new T.PlaneGeometry(1, 1);
  const marker = new T.BoxGeometry();
  const ob = new T.Object3D();
  const chunks = [];
  for (let start = -64; start < finish + 64; start += 128) {
    const chunk = new T.Group();
    scene.add(chunk);
    chunks.push({ start, chunk });
    const grid = new T.PlaneGeometry(512, 128, 192, 48);
    const { position, uv } = grid.attributes;
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        d = start + 64 + position.getY(i);
      position.setXYZ(i, x, height(x, d), -d);
      uv.setXY(i, (x + 256) / 512, (d + 64) / 2560);
    }
    grid.computeVertexNormals();
    const snow = new T.Mesh(grid, ground);
    snow.receiveShadow = true;
    chunk.add(snow);
    const local = trees.filter((t) => t.d >= start && t.d < start + 128);
    const forest = new T.InstancedMesh(plane, pine, local.length * 2);
    local.forEach(({ x, d, h }, i) => {
      ob.position.set(x, height(x, d) + h * 0.46, -d);
      ob.scale.set(0.39 * h, h, 1);
      for (let a = 0; a < 2; a++) {
        ob.rotation.y = 0.6 * Math.sin(x * 11) + (a * Math.PI) / 2;
        ob.updateMatrix();
        forest.setMatrixAt(i * 2 + a, ob.matrix);
        forest.setColorAt(
          i * 2 + a,
          new T.Color().setScalar(0.8 + 0.19 * Math.sin(x)),
        );
      }
    });
    chunk.add(forest);
    const posts = [];
    const post = (x, d, y, w, h, depth, c) =>
      posts.push({ x, d, y: height(x, d) + y, w, h, depth, c });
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
        for (const lane of [-1, 0, 1]) {
          const x = line(d, lane) + s * 10;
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
  return (d) => {
    for (const { start, chunk } of chunks)
      chunk.visible = start + 128 > d - 12 && start < d + 340;
  };
}
