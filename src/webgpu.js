import {
  MeshBasicNodeMaterial,
  MeshStandardNodeMaterial,
  PhysicalLightingModel,
  PointsNodeMaterial,
  Sprite,
  BackSide,
  DoubleSide,
} from "three/webgpu";
import {
  Fn,
  If,
  vec2,
  vec3,
  vec4,
  color,
  uniform,
  texture,
  uv,
  positionGeometry,
  positionLocal,
  positionWorld,
  positionViewDirection,
  normalView,
  normalGeometry,
  normalMap,
  normalWorldGeometry,
  reflectVector,
  modelViewMatrix,
  cameraPosition,
  cameraProjectionMatrix,
  cameraViewMatrix,
  attribute,
  referenceAttribute,
  instancedDynamicBufferAttribute,
  diffuseColor,
  output,
  screenCoordinate,
  screenSize,
  abs,
  min,
  max,
  mix,
  sin,
  cos,
  atan,
  asin,
  exp,
  clamp,
  smoothstep,
  step,
  fract,
  fwidth,
  sign,
  floor,
  dot,
  reflect,
  normalize,
} from "three/tsl";
import {
  region,
  lake,
  park,
  parkEnd,
  shadeLength,
  shadeWidth,
} from "./mountain.js";
export { WebGPURenderer } from "three/webgpu";

// Feed the same live or replay state to both material systems.
const live = (source) =>
  uniform(source.value).onRenderUpdate(() => source.value);
const elevation = (n) =>
  asin(clamp(n.y, -1, 1))
    .mul(mix(1.27, 0.86, smoothstep(-0.55, 0.18, n.z)))
    .add(0.67);
function alps(map, uphill, n) {
  const az = atan(n.x, n.z.negate());
  const back = atan(n.x.negate(), n.z);
  const v = elevation(n);
  return mix(
    texture(map, vec2(az.mul(0.44).add(0.5), v)).rgb,
    texture(uphill, vec2(back.mul(0.23).add(0.5), v)).rgb,
    smoothstep(1, 1.13, abs(az)),
  );
}

export function sky(map, uphill, clouds, storm, drift, atmosphere) {
  const mat = new MeshBasicNodeMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
  });
  const clip = cameraProjectionMatrix
    .mul(modelViewMatrix)
    .mul(vec4(positionGeometry, 1));
  mat.vertexNode = vec4(clip.xy, clip.w, clip.w);
  const n = normalize(positionGeometry);
  const ray = normalize(positionWorld.sub(cameraPosition));
  const coords = vec2(
    atan(ray.x, ray.z.negate()).mul(0.15915494).add(0.905).sub(live(drift)),
    asin(clamp(ray.y, -1, 1))
      .mul(0.31830989)
      .add(0.5),
  );
  const cloud = texture(clouds, coords).rgb;
  const lit = mix(
    cloud.mul(vec3(0.4, 0.85, 1.38)),
    cloud,
    smoothstep(0.34, 0.84, cloud.r),
  );
  const v = elevation(n);
  const clear = mix(alps(map, uphill, n), lit, smoothstep(0.79, 0.98, v));
  const haze = mix(
    vec3(0.56, 0.72, 0.87),
    clear,
    smoothstep(-0.55, -0.18, ray.y),
  );
  const horizon = smoothstep(0, 0.46, ray.y);
  const grey = mix(
    vec3(0.65, 0.72, 0.81),
    vec3(0.34, 0.44, 0.56),
    horizon,
  );
  const base = mix(
    haze,
    grey,
    live(storm).mul(smoothstep(-0.24, 0.1, ray.y).mul(0.26).oneMinus()),
  ).mul(live(atmosphere.tint));
  const facing = dot(ray, live(atmosphere.solar));
  const band = smoothstep(0, 0.44, abs(ray.y.sub(0.055))).oneMinus();
  const openSky = smoothstep(0.64, 0.8, v);
  const glow = vec3(0.86, 0.21, 0.045)
    .mul(live(atmosphere.dusk))
    .mul(band)
    .mul(max(0, facing).mul(0.74).add(0.26))
    .mul(openSky.mul(0.76).add(0.24))
    .mul(live(storm).mul(0.78).oneMinus());
  const cell = vec2(atan(ray.x, ray.z.negate()), asin(clamp(ray.y, -1, 1))).mul(
    95,
  );
  const star = smoothstep(0.962, 1, noise(floor(cell))).mul(
    smoothstep(0.02, 0.19, fract(cell).sub(0.5).length()).oneMinus(),
  );
  const disc = smoothstep(0.99965, 0.99979, abs(facing));
  const halo = abs(facing)
    .pow(160)
    .mul(0.24)
    .add(abs(facing).pow(1800).mul(0.29));
  const body = facing
    .greaterThan(0)
    .select(vec3(1, 0.86, 0.55), vec3(0.62, 0.79, 1));
  const skyColor = base.add(glow).add(
    body
      .mul(disc.add(halo))
      .mul(openSky)
      .add(star.mul(live(atmosphere.night)).mul(smoothstep(0.79, 0.84, v)))
      .mul(live(storm).oneMinus()),
  );
  mat.colorNode = mix(
    skyColor,
    live(atmosphere.hazeColor),
    live(atmosphere.whiteout).mul(horizon.mul(0.35).oneMinus()),
  );
  return mat;
}

// Same local projections and deposition curve as the WebGL outerwear.
export function outerwear(grain, layer) {
  const mat = new MeshStandardNodeMaterial();
  const pos = positionGeometry;
  const p = pos.xy.add(pos.z.mul(vec2(0.73, -0.52)));
  const fleck = texture(grain, p.mul(5));
  const patch = texture(grain, pos.zy.sub(pos.x.mul(0.37)).mul(1.8));
  const tooth = fleck.r.add(patch.g).sub(1);
  const amount = live(layer);
  const settled = amount
    .mul(normalGeometry.y.mul(0.56).add(0.53))
    .add(fleck.b.add(patch.b).sub(1).mul(0.67))
    .add(tooth.mul(0.32));
  const dust = amount.mul(smoothstep(0.56, 0.81, settled).mul(0.9).add(0.04));
  mat.colorNode = mix(
    attribute("color", "vec3").mul(tooth.mul(0.32).add(1)),
    vec3(0.76, 0.86, 0.97).mul(fleck.r.mul(0.21).add(0.88)),
    dust,
  );
  return mat;
}

export function tracks(tint) {
  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    forceSinglePass: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
  });
  const x = uv().x;
  const wall = smoothstep(0.04, 0.44, x.negate()).mul(
    smoothstep(0.42, 0.64, x.negate()).oneMinus(),
  );
  const blue = mix(vec3(0.3, 0.48, 0.68), vec3(0.09, 0.2, 0.39), wall);
  mat.colorNode = mix(blue, vec3(1), smoothstep(0.4, 0.68, abs(x))).mul(
    uniform(tint),
  );
  mat.opacityNode = smoothstep(0.73, 1, abs(x))
    .oneMinus()
    .mul(attribute("imprint", "float"))
    .mul(uv().y.mul(0.38).add(0.33).add(wall.mul(0.26)));
  return mat;
}

export function shadow() {
  const mat = new MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    color: 0x051229,
  });
  const p = uv().sub(0.5);
  mat.opacityNode = exp(dot(p, p).mul(-22)).mul(0.51);
  return mat;
}

export function lens(tint) {
  const mat = new MeshBasicNodeMaterial();
  const tone = color(tint);
  const ray = reflect(positionViewDirection.negate(), normalView);
  const a = atan(ray.x, ray.z);
  const peaks = sin(a.mul(7))
    .mul(0.09)
    .add(cos(a.mul(15)).mul(0.05))
    .add(sin(a.mul(28)).mul(0.03))
    .add(sin(a.mul(70)).mul(0.017));
  const h = ray.y.add(0.04).sub(peaks);
  const blue = mix(
    tone.mul(2).add(0.13),
    tone.mul(0.19),
    smoothstep(0, 0.65, h),
  );
  const valley = mix(
    tone.mul(0.09),
    tone.mul(0.94).add(0.04),
    smoothstep(0, 0.39, h.negate()),
  );
  const glint = max(0, dot(ray, normalize(vec3(-0.6, 0.38, 0.9))))
    .pow(70)
    .mul(0.47);
  const rim = min(uv(), uv().oneMinus());
  mat.colorNode = mix(
    vec3(0.012),
    mix(valley, blue, smoothstep(-0.012, 0.025, h)).add(glint),
    smoothstep(0.03, 0.065, min(rim.x, rim.y)),
  );
  return mat;
}

const noise = (p) => fract(fract(dot(p, vec2(0.06711, 0.005837))).mul(52.982));

export function tree(options, rider, time, wind, storm, tint) {
  const mat = new MeshBasicNodeMaterial(options);
  // Both planes must move as one tree. Sample the gust at the trunk and
  // displace the already-instanced vertices by a fraction of tree height.
  const matrix = referenceAttribute("instanceMatrix", "mat4");
  const centre = matrix.element(3).xz;
  const height = matrix.element(1).y;
  const t = live(time);
  const gust = sin(t.mul(1.45).sub(dot(centre, vec2(0.17, -0.05))));
  const sway = sin(
    t
      .mul(3.1)
      .add(height.mul(0.83))
      .sub(dot(centre, vec2(0.36, 0.09))),
  );
  const flex = attribute("bend", "float")
    .mul(height)
    .mul(mix(0.009, 0.064, live(wind)));
  const move = vec3(
    gust.mul(0.42).add(0.43).add(sway.mul(0.15)),
    0,
    gust.mul(-0.1).sub(0.12).add(sway.mul(0.13)),
  );
  mat.positionNode = positionLocal.add(move.mul(flex));
  const origin = uniform(rider.value);
  const ray = normalize(cameraPosition.sub(origin));
  const offset = positionWorld.sub(origin);
  const along = dot(ray, offset);
  const gap = offset.sub(ray.mul(along)).length();
  const hide = min(
    smoothstep(0.72, 1.9, gap),
    smoothstep(1.6, 3, cameraPosition.sub(positionWorld).length()),
  ).oneMinus();
  const dice = noise(
    vec2(screenCoordinate.x, screenSize.y.sub(screenCoordinate.y)),
  );
  mat.maskNode = dice.greaterThanEqual(hide.mul(smoothstep(0, 0.8, along)));
  const warmth = smoothstep(0.03, 0.94, uv().y.sub(uv().x.sub(0.5).mul(0.29)));
  const texel = texture(options.map);
  const branches = texel.rgb.mul(
    mix(vec3(0.58, 0.71, 0.88), vec3(1.14, 1.11, 1.04), warmth),
  );
  mat.colorNode = vec4(branches, texel.a);
  // Apply storm haze after Three has tinted each tree by its instance color.
  const haze = live(storm).mul(0.24);
  mat.setupVariants = () => {
    diffuseColor.rgb.assign(
      mix(diffuseColor.rgb, vec3(0.48, 0.58, 0.67), haze).mul(live(tint)),
    );
  };
  return mat;
}

export function stone({ rockColor, rockNormal }, detail, storm, fog) {
  const mat = new MeshStandardNodeMaterial({
    roughness: 0.86,
    side: DoubleSide,
    transparent: true,
    fog: false,
  });
  const rock = texture(rockColor).rgb;
  const frost = smoothstep(
    0.52,
    0.79,
    abs(normalWorldGeometry.y).add(rock.g.sub(0.27).mul(0.74)),
  );
  const strength = live(detail)
    .greaterThan(0.5)
    .select(mix(0.91, 0.15, frost), 0);
  mat.normalNode = normalMap(texture(rockNormal), vec2(strength));
  mat.colorNode = mix(
    rock.mul(vec3(0.85, 0.94, 1.13)),
    vec3(0.85, 0.925, 1),
    frost,
  );
  const distance = cameraPosition.sub(positionWorld).length();
  const haze = mix(
    smoothstep(52, 580, distance).mul(0.57),
    smoothstep(12, 165, distance),
    live(storm),
  );
  mat.outputNode = vec4(
    mix(output.rgb, uniform(fog.color), haze),
    smoothstep(480, 660, distance).oneMinus(),
  );
  return mat;
}

// Match the centre lines used for terrain grooming and the park approach.
function trail(p) {
  const span = cos(p.y.div(50)).mul(11).add(88);
  const centre = p.x
    .sub(sin(p.y.div(68)).mul(region.bend))
    .sub(sin(p.y.div(39)).mul(region.wave));
  const inner = centre.sub(
    span.mul(clamp(floor(centre.div(span).add(0.5)), -1, 1)),
  );
  const outer = p.x.sub(
    sign(p.x).mul(
      sin(p.y.div(73))
        .mul(9)
        .add(sin(p.y.div(39)).mul(5))
        .add(154),
    ),
  );
  const u = abs(outer).lessThan(abs(inner)).select(outer, inner);
  const lane = p.x.sub(park.x);
  const inPark = p.y
    .greaterThanEqual(park.d)
    .and(p.y.lessThanEqual(parkEnd))
    .and(abs(lane).lessThanEqual(18))
    .and(abs(lane).lessThan(abs(u)));
  return { lateral: inPark.select(lane, u), width: inPark.select(13, 10) };
}

// Keep the extra normal sample exclusive to High, including after a
// mid-run upgrade from the one-pixel Performance placeholders.
function snowRelief(quality, snowNormal, coords, p) {
  return Fn(() => {
    const scan = vec2(0).toVar();
    If(quality.greaterThan(0.5), () => {
      scan.assign(texture(snowNormal, coords).xy.mul(2).sub(1));
      If(quality.greaterThan(1.5), () => {
        scan.addAssign(
          texture(snowNormal, p.mul(0.57)).xy.mul(2).sub(1).mul(0.39),
        );
      });
    });
    return scan;
  })();
}

export function snow(
  map,
  tile,
  { snowColor, snowNormal, snowArm, rockColor, photo, uphill, tint },
  detail,
  shadows,
  freshMap,
  freshUV,
) {
  const mat = new MeshStandardNodeMaterial();
  mat.userData.storm = { value: 0 };
  const storm = live(mat.userData.storm);
  const quality = live(detail);
  const p = uv().mul(vec2(shadeWidth, shadeLength)).sub(vec2(256, 64));
  const { lateral, width } = trail(p);
  const mask = texture(map).rgb;
  const contact = max(max(mask.r, mask.g), mask.b);
  const paint = mask.div(max(0.02, contact));
  const localUV = p.sub(uniform(shadows.center)).div(192);
  const cast = texture(shadows.map, localUV.add(0.5)).r;
  const light = min(
    contact,
    mix(cast, 1, smoothstep(0.31, 0.49, localUV.length())),
  );
  const drift = texture(tile, p.mul(vec2(0.042, 0.073))).rgb.sub(0.5);
  const grain = texture(tile, p.mul(0.82)).rgb.sub(0.5);
  const rough = texture(tile, p.mul(vec2(0.19, 0.29))).rgb.sub(0.5);
  const coords = p.mul(0.16).add(drift.xy.mul(0.017));
  const scan = quality.greaterThan(0.5);
  const arm = scan.select(texture(snowArm, coords).rg, vec2(1, 0.86));
  const texel = scan.select(texture(snowColor, coords).rgb, vec3(0.8));
  const edge = abs(lateral).sub(width).add(rough.z.mul(0.65)).add(drift.z);
  const loose = smoothstep(-0.65, 0.85, edge);
  const berm = smoothstep(0, 1.2, abs(edge.sub(0.38))).oneMinus();
  const grooves = lateral.mul(13.4).add(rough.z.mul(0.14));
  const transform = uniform(freshUV);
  const fresh = texture(freshMap, p.mul(transform.xy).add(transform.zw)).r;
  const packed = smoothstep(0, 0.54, fresh).oneMinus();
  const fade = smoothstep(0.12, 0.52, fwidth(grooves)).oneMinus();
  const ribs = sin(grooves.mul(6.283185))
    .mul(fade)
    .mul(loose.oneMinus())
    .mul(packed);
  const seam = smoothstep(
    0,
    fwidth(lateral).mul(0.06).add(0.034),
    abs(fract(lateral.add(2).mul(0.25)).sub(0.5)),
  ).oneMinus();
  const pass = seam
    .mul(packed)
    .mul(loose.oneMinus())
    .mul(smoothstep(0.09, 0.46, fwidth(lateral)).oneMinus());
  const blue = min(
    0.9,
    loose
      .mul(0.26)
      .add(0.08)
      .add(berm.mul(0.28))
      .add(light.oneMinus().mul(0.73))
      .add(storm.mul(0.22))
      .add(fresh.mul(loose.mul(-0.32).add(0.2))),
  );
  const base = mix(vec3(0.985, 0.989, 1), vec3(0.43, 0.64, 0.95), blue);
  const relief = grain.z
    .mul(0.19)
    .add(rough.z.mul(0.11))
    .add(drift.z.mul(fresh.mul(0.22).add(0.17)))
    .add(ribs.mul(0.076))
    .sub(pass.mul(0.075))
    .add(1);
  const coat = mix(vec3(1), texel.mul(1.21), loose.mul(0.39).add(0.32));
  const snow = base
    .mul(paint)
    .mul(paint)
    .mul(relief)
    .mul(coat)
    .mul(mix(1, arm.x, 0.47));
  const shore = p
    .sub(vec2(lake.x, lake.d))
    .div(vec2(lake.rx, lake.rd))
    .length();
  const ice = smoothstep(
    0.92,
    1.04,
    shore.add(drift.z.mul(0.043)).add(rough.z.mul(0.038)),
  ).oneMinus();
  const glass = mix(
    vec3(0.018, 0.14, 0.23),
    vec3(0.14, 0.44, 0.55),
    drift.z.add(0.52),
  );
  const vein = abs(drift.z.add(rough.z.mul(0.177)).add(grain.z.mul(0.05)));
  const fissure = smoothstep(0.001, fwidth(vein).add(0.007), vein).oneMinus();
  const frost = clamp(
    rough.z
      .mul(0.25)
      .add(grain.z.mul(0.17))
      .add(0.08)
      .add(fissure.mul(0.37))
      .add(storm.mul(0.27)),
    0,
    1,
  );
  const surface = mix(glass, vec3(0.84, 0.95, 1), frost);
  const crystal = noise(floor(p.mul(96).add(rough.xy.mul(13))));
  const sparkle = step(0.996, crystal)
    .mul(0.45)
    .mul(fade)
    .mul(ice.oneMinus())
    .mul(storm.oneMinus())
    .mul(light);
  const exposed = smoothstep(
    0.48,
    0.73,
    normalWorldGeometry.y.add(drift.z.mul(0.14)).add(rough.z.mul(0.09)),
  )
    .oneMinus()
    .mul(smoothstep(27, 32, p.y).oneMinus());
  const faceUV = vec2(
    p.x.add(p.y.mul(0.73)),
    positionWorld.y.add(p.x.mul(0.18)),
  ).mul(0.103);
  const rock = texture(rockColor, faceUV).rgb.mul(vec3(0.76, 0.87, 1));
  mat.colorNode = mix(mix(snow, rock, exposed), surface, ice).add(sparkle);
  mat.roughnessNode = mix(
    clamp(arm.y.mul(0.96), 0.56, 0.95),
    storm.mul(0.21).add(0.18),
    ice,
  );
  const scanXY = snowRelief(quality, snowNormal, coords, p);
  const bank = sign(lateral)
    .mul(sign(edge.sub(0.38)))
    .mul(berm)
    .mul(0.26);
  const bump = grain.xy
    .mul(0.16)
    .add(rough.xy.mul(0.13))
    .add(drift.xy.mul(loose.mul(0.38).add(0.08)))
    .mul(storm.mul(-0.42).add(1.15))
    .add(vec2(ribs.mul(0.12).add(bank), 0))
    .add(scanXY.mul(loose.mul(0.42).add(0.19)));
  const gradient = mix(bump, drift.xy.mul(0.026), ice);
  const delta = cameraViewMatrix.mul(
    vec4(gradient.x.negate(), 0, gradient.y, 0),
  ).xyz;
  mat.normalNode = normalize(normalView.add(delta));

  // Apply the skyline as reflected light, after the snow and ice normals
  // have been evaluated. Cast shadows block sunlight but leave most skylight.
  class SnowLighting extends PhysicalLightingModel {
    indirect(builder) {
      super.indirect(builder);
      const { directDiffuse, indirectDiffuse, indirectSpecular } =
        builder.context.reflectedLight;
      If(ice.greaterThan(0), () => {
        const fresnel = abs(dot(normalView, positionViewDirection))
          .oneMinus()
          .pow(3);
        const sheen = ice
          .mul(fresnel.mul(0.58).add(0.1))
          .mul(storm.mul(0.8).oneMinus());
        directDiffuse.mulAssign(sheen.oneMinus());
        indirectDiffuse.mulAssign(sheen.oneMinus());
        indirectSpecular.addAssign(
          alps(photo, uphill, reflectVector).mul(live(tint)).mul(sheen),
        );
      });
      directDiffuse.mulAssign(light);
      indirectDiffuse.mulAssign(mix(0.94, 1, light));
    }
  }
  mat.setupLightingModel = () => new SnowLighting();
  return mat;
}

// WebGPU point primitives are one pixel wide. Use camera-facing instances
// to preserve the apparent size and soft edges of flakes and powder.
export function particles(options, position) {
  const material = new PointsNodeMaterial(options);
  material.positionNode = instancedDynamicBufferAttribute(position);
  const cloud = new Sprite(material);
  cloud.count = position.count;
  return cloud;
}
