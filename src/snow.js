import { daylight } from "./daylight.js";
import { grid, maxDrift } from "./snowpack.js";
import { alpsShader } from "./sky.js";
import { chalets, towers } from "./resort.js";
import * as T from "three";
import {
  region,
  caves,
  caveLength,
  caveRadius,
  lake,
  park,
  parkEnd,
  shadeLength,
  shadeWidth,
  stationGap,
  lips,
  trees,
  firstTree,
  random,
  clamp,
} from "./mountain.js";

// A tile of wind-scoured snow. Combine periodic noise octaves, then store
// gradients and height so the GPU can filter the fine relief at a distance.
export function snowTile(size = 256) {
  const rand = random(720);
  const field = new Float32Array(size * size);
  const smooth = (t) => t * t * (3 - 2 * t);
  for (let n = 4; n <= size; n *= 2) {
    const grid = Float32Array.from({ length: n * n }, () => rand() - 0.5);
    const at = (x, y) => grid[(y % n) * n + (x % n)];
    const amplitude = (4 / n) ** 0.74;
    for (let i = 0; i < field.length; i++) {
      const u = ((i % size) * n) / size,
        v = (Math.floor(i / size) * n) / size;
      const x = Math.floor(u),
        y = Math.floor(v),
        a = smooth(u - x),
        b = smooth(v - y);
      field[i] +=
        amplitude *
        ((at(x, y) * (1 - a) + at(x + 1, y) * a) * (1 - b) +
          (at(x, y + 1) * (1 - a) + at(x + 1, y + 1) * a) * b);
    }
  }
  const bytes = new Uint8Array(field.length * 4);
  const byte = (v) => clamp(Math.round(v * 127 + 128), 0, 255);
  for (let i = 0; i < field.length; i++) {
    const row = i - (i % size);
    bytes[4 * i] = byte(
      (field[row + ((i + 1) % size)] - field[row + ((i + size - 1) % size)]) *
        9,
    );
    bytes[4 * i + 1] = byte(
      (field[(i + size) % field.length] -
        field[(i + field.length - size) % field.length]) *
        9,
    );
    bytes[4 * i + 2] = byte(field[i]);
    bytes[4 * i + 3] = 255;
  }
  return bytes;
}

// Redraw the local mask only when the rider changes cells or the light
// advances. Quantize both inputs so replay seeks reproduce the shadows.
function castShadows(treeMaps) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const c = canvas.getContext("2d");
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.generateMipmaps = false;
  map.minFilter = T.LinearFilter;
  const center = new T.Vector2();
  const stamps = {};
  for (const [kind, texture] of Object.entries(treeMaps)) {
    const stamp = document.createElement("canvas");
    stamp.width = 96;
    stamp.height = 160;
    const ink = stamp.getContext("2d");
    ink.drawImage(texture.image, 0, 0, stamp.width, stamp.height);
    ink.globalCompositeOperation = "source-in";
    ink.fillStyle = "#111111";
    ink.fillRect(0, 0, stamp.width, stamp.height);
    stamps[kind] = stamp;
  }
  let last;
  function update(r) {
    const cx = Math.round(r.x / 32) * 32;
    const cd = Math.round(r.d / 32) * 32;
    const minute = Math.round(r.minute / 3) * 3;
    if (last === minute && center.x === cx && center.y === cd) return;
    center.set(cx, cd);
    last = minute;
    const { x, y, z, direct } = daylight(minute);
    const angle = Math.atan2(-x, -z) + (y < 0 ? Math.PI : 0);
    const length = Math.min(
      2.8,
      Math.hypot(x, z) / Math.max(0.22, Math.abs(y)),
    );
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = "white";
    c.fillRect(0, 0, 512, 512);
    c.scale(512 / 192, 512 / 192);
    c.translate(96 - cx, 96 - cd);
    c.globalAlpha = direct * 0.77;
    function project(x, d, h, width, stamp) {
      if (Math.abs(d - cd) > 150 || Math.abs(x - cx) > 150) return;
      c.save();
      c.translate(x, d);
      c.rotate(angle);
      if (stamp)
        c.drawImage(stamp, -width / 2, -h * length, width, h * length * 1.04);
      else c.fillRect(-width / 2, -h * length, width, h * length);
      c.restore();
    }
    for (let i = firstTree(cd - 150); i < trees.length; i++) {
      const { x, d, h, kind, width } = trees[i];
      if (d > cd + 150) break;
      project(x, d, h, h * width, stamps[kind]);
    }
    c.fillStyle = "#676767";
    for (const { x, d } of chalets) project(x, d, 6, 8);
    for (const d of towers)
      project(36, d, (d - 18) % stationGap === 0 ? 7 : 16, 0.8);
    c.globalAlpha = 1;
    map.needsUpdate = true;
  }
  return { map, center, update };
}

// Contact darkening, cave shade and paint stay attached to the terrain.
function shadeMap() {
  const canvas = document.createElement("canvas");
  canvas.width = shadeWidth * 2;
  canvas.height = 4096;
  const c = canvas.getContext("2d");
  c.fillStyle = "white";
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.scale(2, canvas.height / shadeLength);
  c.translate(256, 64);
  const base = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  base.addColorStop(0, "rgba(0,0,0,.8)");
  base.addColorStop(1, "rgba(0,0,0,0)");
  for (const { x, d, h } of trees) {
    c.save();
    c.translate(x, d);
    c.scale(0.27 * h, 0.29 * h);
    c.fillStyle = base;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  {
    c.fillStyle = "#454545";
    for (const { x, d } of chalets) c.fillRect(x - 4.25, d - 3.75, 8.5, 7.5);
    for (const { x, d } of caves) {
      const shadow = c.createLinearGradient(
        x,
        d - caveLength / 2 - 3,
        x,
        d + caveLength / 2 + 3,
      );
      for (const [offset, color] of [
        [0, "transparent"],
        [0.18, "#252525"],
        [0.82, "#252525"],
        [1, "transparent"],
      ])
        shadow.addColorStop(offset, color);
      c.fillStyle = shadow;
      c.fillRect(
        x - caveRadius - 2,
        d - caveLength / 2 - 3,
        2 * caveRadius + 4,
        caveLength + 6,
      );
    }
  }
  {
    c.translate(park.x, 0);
    for (const lip of lips) {
      for (const side of [-1, 1]) {
        c.fillStyle = "#6598c5";
        c.fillRect(5 * side - 0.18, lip - 14, 0.36, 14);
        c.fillStyle = "#ed492c";
        c.fillRect(5 * side - 0.18, lip - 2, 0.36, 2);
      }
      c.fillStyle = "#2a669c";
      c.fillRect(-5, lip - 0.6, 10, 0.6);
      c.strokeStyle = "#5489b6";
      c.lineWidth = 0.65;
      for (let i = 0; i < 3; i++) {
        const d = lip - 10 + i * 2.7;
        c.beginPath();
        c.moveTo(-2, d);
        c.lineTo(0, d + 1.4);
        c.lineTo(2, d);
        c.stroke();
      }
    }
  }
  const map = new T.CanvasTexture(canvas);
  map.flipY = false;
  map.anisotropy = 4;
  return map;
}

export function snowSurface(
  treeMaps,
  { snowColor, snowNormal, snowArm, rockColor, photo, uphill, tint },
  detailLevel,
  nodes,
) {
  const tile = new T.DataTexture(snowTile(), 256, 256);
  tile.wrapS = tile.wrapT = T.RepeatWrapping;
  tile.magFilter = T.LinearFilter;
  tile.minFilter = T.LinearMipmapLinearFilter;
  tile.generateMipmaps = true;
  tile.anisotropy = 4;
  tile.needsUpdate = true;
  const map = shadeMap();
  const shadows = castShadows(treeMaps);
  // Snapshots share the layer between updates. Reuse one texture across
  // sessions and replay seeks, sampling the centres of the simulation cells.
  const { cols, rows, dx, dd, x, d } = grid;
  const pixels = new Uint8Array(cols * rows);
  const freshMap = new T.DataTexture(pixels, cols, rows, T.RedFormat);
  freshMap.magFilter = freshMap.minFilter = T.LinearFilter;
  freshMap.needsUpdate = true;
  const freshUV = new T.Vector4(
    1 / (dx * cols),
    1 / (dd * rows),
    (0.5 - x / dx) / cols,
    (0.5 - d / dd) / rows,
  );
  let layer;
  function updateSnow(pack) {
    if (pack === layer) return;
    layer = pack;
    if (!pack) pixels.fill(0);
    else
      for (let i = 0; i < pixels.length; i++)
        pixels[i] = Math.round((255 * pack.depth[i]) / maxDrift);
    freshMap.needsUpdate = true;
  }
  if (nodes) {
    const mat = nodes.snow(
      map,
      tile,
      { snowColor, snowNormal, snowArm, rockColor, photo, uphill, tint },
      detailLevel,
      shadows,
      freshMap,
      freshUV,
    );
    mat.userData.updateSnow = updateSnow;
    mat.userData.updateShadows = shadows.update;
    return mat;
  }
  const mat = new T.MeshStandardMaterial({
    map,
    roughness: 0.83,
  });
  const basin = new T.Vector4(lake.x, lake.d, lake.rx, lake.rd);
  mat.userData.updateShadows = shadows.update;
  mat.userData.updateSnow = updateSnow;
  mat.userData.storm = { value: 0 };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      freshMap: { value: freshMap },
      freshUV: { value: freshUV },
      photo: { value: photo },
      uphill: { value: uphill },
      skyTint: tint,
      castMap: { value: shadows.map },
      castCenter: { value: shadows.center },
      snowColor: { value: snowColor },
      snowNormal: { value: snowNormal },
      snowArm: { value: snowArm },
      cliffRock: { value: rockColor },
      quality: detailLevel,
      basin: { value: basin },
    });
    shader.uniforms.storm = mat.userData.storm;
    shader.uniforms.relief = { value: tile };
    shader.fragmentShader =
      alpsShader +
      "uniform sampler2D freshMap; uniform vec4 freshUV;\n" +
      "uniform vec3 skyTint; uniform sampler2D castMap; uniform vec2 castCenter;\n" +
      "uniform vec4 basin; uniform sampler2D snowColor,snowNormal,snowArm,cliffRock; uniform float quality; uniform sampler2D relief;\nuniform float storm;\n\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
        vec2 p=vMapUv*vec2(${shadeWidth}.,${shadeLength}.)-vec2(256.,64.);
        vec3 mask=texture2D(map,vMapUv).rgb;
        float shade=1.-max(max(mask.r,mask.g),mask.b);
        vec3 paint=mask/max(.02,1.-shade);
        vec2 localUV=(p-castCenter)/192.;
        float shadowMask=1.-texture2D(castMap,localUV+.5).r;
        shade=max(shade,shadowMask*(1.-smoothstep(.31,.49,length(localUV))));
        // Keep the piste stripes tangent to the curving centre of each trail.
        float span=88.+11.*cos(p.y/50.);
        float u=p.x-(${region.bend}.*sin(p.y/68.)+${region.wave}.*sin(p.y/39.));
        u=u-span*clamp(floor(u/span+.5),-1.,1.);
        float outerLane=p.x-sign(p.x)*(154.+9.*sin(p.y/73.)+5.*sin(p.y/39.));
        if(abs(outerLane)<abs(u))u=outerLane;
        float lane=p.x-(${park.x}.);
        bool park=p.y>=${park.d}. && p.y<=${parkEnd}. && abs(lane)<=18. && abs(lane)<abs(u);
        if(park)u=lane;
        vec3 drift=texture2D(relief,p*vec2(.042,.073)).xyz-.5;
        vec3 detail=texture2D(relief,p*vec2(.19,.29)).xyz-.5;
        vec3 grain=texture2D(relief,p*.82).xyz-.5;
        vec2 snowUV=vec2(p.x*.16,p.y*.16)+drift.xy*.017;
        vec3 texel=vec3(.8);
        vec3 scan=vec3(0.);
        vec2 arm=vec2(1.,.86);
        if(quality>.5){
          texel=texture2D(snowColor,snowUV).rgb;
          scan=texture2D(snowNormal,snowUV).rgb*2.-1.;
          arm=texture2D(snowArm,snowUV).rg;
          if(quality>1.5){
            scan.xy+=.39*(texture2D(snowNormal,p*.57).xy*2.-1.);
          }
        }
        float edge=abs(u)-(park?13.:10.)+.65*detail.z+drift.z;
        float loose=smoothstep(-.65,.85,edge);
        float berm=1.-smoothstep(.0,1.2,abs(edge-.38));
        float grooves=u*13.4+detail.z*.14;
        float fade=1.-smoothstep(.12,.52,fwidth(grooves));
        float fresh=texture2D(freshMap,p*freshUV.xy+freshUV.zw).r;
        float groomed=1.-smoothstep(.0,.54,fresh);
        float ribs=sin(grooves*6.283185)*fade*(1.-loose)*groomed;
        float seam=1.-smoothstep(.0,.034+fwidth(u)*.06,abs(fract((u+2.)*.25)-.5));
        float seamFade=1.-smoothstep(.09,.46,fwidth(u));
        float pass=seam*(1.-loose)*seamFade*groomed;
        float blue=.08+loose*.26+berm*.28+.73*shade+storm*.22+fresh*(.20-.32*loose);
        vec3 base=mix(vec3(.985,.989,1.),vec3(.43,.64,.95),min(.9,blue));
        float reliefLight=.19*grain.z+.11*detail.z+(.17+.22*fresh)*drift.z+.076*ribs-.075*pass;
        vec3 coat=mix(vec3(1.),texel*1.21,.32+loose*.39);
        float occlusion=mix(1.,arm.x,.47);
        diffuseColor.rgb=base*paint*paint*(1.+reliefLight)*coat*occlusion;
        // Expose fractured rock on steep summit faces. Project vertically
        // so the strata do not stretch into stripes down a near-vertical wall.
        vec3 summitNormal=transformDirectionByInverseViewMatrix(normalize(vNormal),viewMatrix);
        float rock=(1.-smoothstep(.48,.73,summitNormal.y+.14*drift.z+.09*detail.z))*(1.-smoothstep(27.,32.,p.y));
        vec3 groundPos=cameraPosition-mat3(transpose(viewMatrix))*vViewPosition;
        vec2 faceUV=vec2(p.x+.73*p.y,groundPos.y+.18*p.x)*.103;
        diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(cliffRock,faceUV).rgb*vec3(.76,.87,1.),rock);
        float shore=length((p-basin.xy)/basin.zw);
        float ice=1.-smoothstep(.92,1.04,shore+.043*drift.z+.038*detail.z);
        if(ice>0.){
          // Frost feathers in from the shore. Thin stress lines follow the drift field.
          float vein=abs(drift.z+.177*detail.z+.05*grain.z);
          float fissure=1.-smoothstep(.001,.007+fwidth(vein),vein);
          vec3 glass=mix(vec3(.018,.14,.23),vec3(.14,.44,.55),.52+drift.z);
          float frost=clamp(.08+detail.z*.25+grain.z*.17+fissure*.37+.27*storm,0.,1.);
          diffuseColor.rgb=mix(diffuseColor.rgb,mix(glass,vec3(.84,.95,1.),frost),ice);
        }
        vec2 grainId=floor(p*96.+detail.xy*13.);
        float crystal=fract(52.982*fract(dot(grainId,vec2(.06711,.005837))));
        diffuseColor.rgb+=step(.996,crystal)*.45*fade*(1.-ice)*(1.-storm)*(1.-shade);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          "float roughnessFactor=mix(clamp(arm.y*.96,.56,.95),.18+storm*.21,ice);",
        )
        .replace(
          "#include <normal_fragment_maps>",
          `
        vec2 gradient=(.16*grain.xy+.13*detail.xy+drift.xy*(.08+loose*.38))*(1.15-.42*storm);
        gradient.x+=.12*ribs+.26*sign(u)*sign(edge-.38)*berm;
        gradient+=scan.xy*(.19+.42*loose);
        gradient=mix(gradient,drift.xy*.026,ice);
        normal=normalize(normal+mat3(viewMatrix)*vec3(-gradient.x,0.,gradient.y));
      `,
        )
        .replace(
          "#include <lights_fragment_end>",
          `
        #include <lights_fragment_end>
        float fresnel=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
        if(ice>0.){
          vec3 viewRay=reflect(-normalize(vViewPosition),normal);
          vec3 reflected=transformDirectionByInverseViewMatrix(viewRay,viewMatrix);
          vec3 mirror=alps(reflected)*skyTint;
          float sheen=ice*(.10+.58*fresnel)*(1.-storm*.8);
          reflectedLight.directDiffuse*=1.-sheen;
          reflectedLight.indirectDiffuse*=1.-sheen;
          reflectedLight.indirectSpecular+=mirror*sheen;
        }
        reflectedLight.directDiffuse*=1.-shade;
        reflectedLight.indirectDiffuse*=1.-shade*.06;
      `,
        );
  };
  return mat;
}
