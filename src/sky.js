import * as T from "three";
import { daylight, startMinute } from "./daylight.js";

// The downhill panorama spans 130 degrees. Blend into the wider uphill
// view at the sides, with each texture's seam hidden by the other one.
// Use the same projection on the skyline and in the ice reflection.
export const alpsShader = `
  uniform sampler2D photo, uphill;
  float elevation(vec3 n){
    return .67+mix(1.27,.86,smoothstep(-.55,.18,n.z))*asin(clamp(n.y,-1.,1.));
  }
  vec3 alps(vec3 n){
    float az=atan(n.x,-n.z);
    float back=atan(-n.x,n.z);
    float v=elevation(n);
    vec3 front=texture2D(photo,vec2(.5+.44*az,v)).rgb;
    vec3 rear=texture2D(uphill,vec2(.5+.23*back,v)).rgb;
    return mix(front,rear,smoothstep(1.,1.13,abs(az)));
  }
`;
// The alpine horizon sits on a fixed shell around the resort. The camera
// projects the shell just like terrain, including roll, pitch and optical zoom.
// Only depth is pinned to the far plane so nearby terrain retains precision.
export function alpineSky(scene, map, uphill, clouds, nodes) {
  const storm = { value: 0 };
  const drift = { value: 0 };
  const tint = { value: new T.Color() };
  const solar = { value: new T.Vector3() };
  const dusk = { value: 0 };
  const night = { value: 0 };
  const whiteout = { value: 0 };
  const hazeColor = { value: new T.Color() };
  const atmosphere = { tint, solar, dusk, night, whiteout, hazeColor };
  const material =
    nodes?.sky(map, uphill, clouds, storm, drift, atmosphere) ??
    new T.ShaderMaterial({
      uniforms: {
        photo: { value: map },
        uphill: { value: uphill },
        clouds: { value: clouds },
        storm,
        drift,
        ...atmosphere,
      },
      side: T.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 landmark;
      varying vec3 direction;
      void main(){
        landmark = position;
        direction = (modelMatrix*vec4(position,1.)).xyz-cameraPosition;
        vec4 clip = projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position=clip.xyww;
      }`,
      fragmentShader: `
      ${alpsShader}
      uniform sampler2D clouds;
      uniform float storm;
      uniform float drift;
      uniform vec3 tint,solar;
      uniform float dusk,night;
      uniform float whiteout;
      uniform vec3 hazeColor;
      varying vec3 landmark;
      varying vec3 direction;
      void main(){
        vec3 n=normalize(landmark);
        vec3 ray=normalize(direction);
        vec3 mountains=alps(n);
        float v=elevation(n);
        float horizon=smoothstep(.0,.46,ray.y);
        // Only the repeating cloud layer moves. Keep the peaks fixed.
        vec2 uv=vec2(.905+atan(ray.x,-ray.z)*.15915494-drift,
                     .5+asin(clamp(ray.y,-1.,1.))*.31830989);
        vec3 sky=texture2D(clouds,uv).rgb;
        float lit=smoothstep(.34,.84,sky.r);
        sky=mix(sky*vec3(.40,.85,1.38),sky,lit);
        vec3 clear=mix(mountains,sky,smoothstep(.79,.98,v));
        clear=mix(vec3(.56,.72,.87),clear,smoothstep(-.55,-.18,ray.y));
        vec3 overcast=mix(vec3(.65,.72,.81),vec3(.34,.44,.56),horizon);
        float veil=1.-.26*smoothstep(-.24,.1,ray.y);
        vec3 result=mix(clear,overcast,storm*veil)*tint;
        float facing=dot(ray,solar);
        float band=1.-smoothstep(.0,.44,abs(ray.y-.055));
        float openSky=smoothstep(.64,.8,v);
        result+=vec3(.86,.21,.045)*dusk*band*(.26+.74*max(0.,facing))*
                (.24+.76*openSky)*(1.-storm*.78);
        // Anchor the stars to the view direction, independent of cloud drift.
        vec2 cell=vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)))*95.;
        float seed=fract(52.982*fract(dot(floor(cell),vec2(.06711,.005837))));
        float star=smoothstep(.962,1.,seed)*(1.-smoothstep(.02,.19,length(fract(cell)-.5)));
        float disc=smoothstep(.99965,.99979,abs(facing));
        float halo=pow(abs(facing),160.)*.24+pow(abs(facing),1800.)*.29;
        vec3 body=facing>0.?vec3(1.,.86,.55):vec3(.62,.79,1.);
        result+=(body*(disc+halo)*openSky+star*night*smoothstep(.79,.84,v))*(1.-storm);
        // Fade the distant peaks into the same fog as the foreground.
        result=mix(result,hazeColor,whiteout*(1.-.35*horizon));
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`,
    });
  // Center the sphere along the run to limit magnification near the finish.
  const sky = new T.Mesh(new T.SphereGeometry(14000, 128, 64), material);
  sky.position.set(0, -890, -2400);
  sky.name = "Alpine horizon";
  sky.renderOrder = 100;
  scene.add(sky);
  function update(
    time,
    weather,
    windTravel = 0,
    light = daylight(startMinute),
    blizzard = 0,
  ) {
    // Let gusts speed up the cloud layer without jumping when the wind drops.
    drift.value = (time / 1200 + windTravel / 12000) % 1;
    storm.value = weather;
    whiteout.value = scene.fog ? blizzard : 0;
    if (whiteout.value) hazeColor.value.copy(scene.fog.color);
    solar.value.set(light.x, light.y, light.z);
    dusk.value = light.dusk;
    night.value = light.night;
    tint.value.setRGB(0.012, 0.029, 0.079).lerp(white, light.day);
    tint.value.g *= 1 - 0.34 * light.dusk;
    tint.value.b *= 1 - 0.46 * light.dusk;
  }
  const white = new T.Color();
  return { sky, storm, tint, update };
}
