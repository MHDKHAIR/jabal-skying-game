import * as T from "three";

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
  const material =
    nodes?.sky(map, clouds, storm, drift) ??
    new T.ShaderMaterial({
      uniforms: {
        photo: { value: map },
        clouds: { value: clouds },
        storm,
        drift,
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
        gl_FragColor=vec4(mix(clear,overcast,storm*veil),1.);
        #include <colorspace_fragment>
      }`,
    });
  const sky = new T.Mesh(new T.SphereGeometry(6200, 128, 64), material);
  sky.position.set(0, -290, -1200);
  sky.name = "Alpine horizon";
  sky.renderOrder = 100;
  scene.add(sky);
  function update(time, weather, windTravel = 0) {
    // Let gusts speed up the cloud layer without jumping when the wind drops.
    drift.value = (time / 1200 + windTravel / 12000) % 1;
    storm.value = weather;
  }
  return { sky, storm, update };
}
