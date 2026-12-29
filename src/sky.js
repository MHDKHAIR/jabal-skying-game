import * as T from "three";
import { daylight, startMinute } from "./daylight.js";

// Shared by the distant skyline and the reflected view on the ice.
export const alpsShader = `
  uniform sampler2D photo;
  vec3 alps(vec3 n){
        float az=atan(n.x,-n.z);
        // Give the downhill view more of the panorama's resolution. Overlap
        // the opposite meridian on the uphill side, away from the main peaks.
        float u=.5+.144*az+.068*sin(az)+.045*sin(2.*az);
        float v=.676+.96*asin(clamp(n.y,-1.,1.));
        vec3 mountains=texture2D(photo,vec2(u,clamp(v,0.,1.))).rgb;
        float overlap=1.-smoothstep(0.,.048,min(u,1.-u)-.04761);
        if(overlap>0.){
          vec3 other=texture2D(photo,vec2(u-sign(az)*.9047787,clamp(v,0.,1.))).rgb;
          mountains=mix(mountains,other,.5*overlap);
        }
    return mountains;
  }
`;
// The alpine horizon sits on a fixed shell around the resort. The camera
// projects the shell just like terrain, including roll, pitch and optical zoom.
// Only depth is pinned to the far plane so nearby terrain retains precision.
export function alpineSky(scene, map, clouds, nodes) {
  const storm = { value: 0 };
  const drift = { value: 0 };
  const tint = { value: new T.Color() };
  const solar = { value: new T.Vector3() };
  const dusk = { value: 0 };
  const night = { value: 0 };
  const atmosphere = { tint, solar, dusk, night };
  const material =
    nodes?.sky(map, clouds, storm, drift, atmosphere) ??
    new T.ShaderMaterial({
      uniforms: {
        photo: { value: map },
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
      varying vec3 landmark;
      varying vec3 direction;
      void main(){
        vec3 n=normalize(landmark);
        vec3 ray=normalize(direction);
        vec3 mountains=alps(n);
        float v=.676+.96*asin(clamp(n.y,-1.,1.));
        float horizon=smoothstep(.0,.46,ray.y);
        // Only the repeating cloud layer moves. Keep the peaks fixed.
        vec2 uv=vec2(.905+atan(ray.x,-ray.z)*.15915494-drift,
                     .5+asin(clamp(ray.y,-1.,1.))*.31830989);
        vec3 sky=texture2D(clouds,uv).rgb;
        float lit=smoothstep(.34,.84,sky.r);
        sky=mix(sky*vec3(.40,.85,1.38),sky,lit);
        vec3 clear=mix(mountains,sky,smoothstep(.708,.793,v));
        clear=mix(vec3(.56,.72,.87),clear,smoothstep(-.55,-.18,ray.y));
        vec3 overcast=mix(vec3(.65,.72,.81),vec3(.34,.44,.56),horizon);
        float veil=1.-.26*smoothstep(-.24,.1,ray.y);
        vec3 result=mix(clear,overcast,storm*veil)*tint;
        float facing=dot(ray,solar);
        float band=1.-smoothstep(.0,.44,abs(ray.y-.055));
        float openSky=smoothstep(.58,.73,v);
        result+=vec3(.86,.21,.045)*dusk*band*(.26+.74*max(0.,facing))*
                (.24+.76*openSky)*(1.-storm*.78);
        // Anchor the stars to the view direction, independent of cloud drift.
        vec2 cell=vec2(atan(ray.x,-ray.z),asin(clamp(ray.y,-1.,1.)))*95.;
        float seed=fract(52.982*fract(dot(floor(cell),vec2(.06711,.005837))));
        float star=smoothstep(.962,1.,seed)*(1.-smoothstep(.02,.19,length(fract(cell)-.5)));
        float disc=smoothstep(.99965,.99979,abs(facing));
        float halo=pow(abs(facing),160.)*.24+pow(abs(facing),1800.)*.29;
        vec3 body=facing>0.?vec3(1.,.86,.55):vec3(.62,.79,1.);
        result+=(body*(disc+halo)+star*night)*openSky*(1.-storm);
        gl_FragColor=vec4(result,1.);
        #include <colorspace_fragment>
      }`,
    });
  const sky = new T.Mesh(new T.SphereGeometry(6200, 128, 64), material);
  sky.position.set(0, -290, -1200);
  sky.name = "Alpine horizon";
  sky.renderOrder = 100;
  scene.add(sky);
  function update(
    time,
    weather,
    windTravel = 0,
    light = daylight(startMinute),
  ) {
    // Let gusts speed up the cloud layer without jumping when the wind drops.
    drift.value = (time / 1200 + windTravel / 12000) % 1;
    storm.value = weather;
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
