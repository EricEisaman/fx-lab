import { timed } from "./profile.js";
import { view } from "./optics.js";

// One hemisphere shared by direct rays, reflections and Snell's window.
// Store optical properties, leaving the solar disk at pixel resolution.
const code=view+/* wgsl */ `
@group(0) @binding(6) var skyMap:texture_storage_2d<rgba8unorm,write>;
fn weatherNoise(p:vec3f) -> f32 {
  let k=floor(p);
  let u=fract(p);
  let f=u*u*(3.-2.*u);
  let step=vec2f(37.,17.);
  let uv=k.xz+f.xz+.5+k.y*step;
  let a=textureSampleLevel(noiseMap,repeatMap,uv/256.,0.).x;
  let b=textureSampleLevel(noiseMap,repeatMap,(uv+step)/256.,0.).x;
  return mix(a,b,f.y);
}
fn cover(p:vec3f) -> f32 {
  return .69*weatherNoise(p)+.31*weatherNoise(p*2.53+31.);
}
@compute @workgroup_size(8,8)
fn clouds(@builtin(global_invocation_id) id:vec3u) {
  let uv=(vec2f(id.xy)+.5)/vec2f(textureDimensions(skyMap));
  let az=(uv.x-.5)*6.2831853;
  let y=uv.y*uv.y;
  let ray=vec2f(sin(az),cos(az))*sqrt(1.-y*y)/(.077+y);
  let drift=vec3f(-.031,0.,-.008)*cam.time;
  let sun=cam.solar.xyz;
  let cutoff=.454-.192*cam.weather.y+.049*cam.solar.w;
  var trans=1.;
  var lit=0.;
  let steps=select(10,6,cam.frame.z<.9);
  let delta=1./f32(steps);
  for(var i=0;i<steps;i++){
    let h=(f32(i)+.5)*delta;
    let q=ray*(1.21+h*.31);
    let p=vec3f(q.x,2.4+h*1.54,q.y)+drift;
    let core=cover(p);
    let erosion=.19*(weatherNoise(p*6.9)-.5);
    let rho=smoothstep(cutoff,cutoff+.29,core+erosion-.62*(h-.43)*(h-.43));
    if(rho<.001){continue;}
    let shadow=smoothstep(cutoff,cutoff+.28,cover(p+sun*.52));
    let lost=trans*(1.-exp(-rho*delta*4.3/(.69+y)));
    lit+=lost*exp(-2.51*shadow*(1.-h))*(.45+.55*h);
    trans-=lost;
    if(trans<.005){break;}
  }
  // Sample sunlight reaching successive points below the deck, along
  // the view ray. Gaps in the same cloud field project shafts into mist.
  var beam=0.;
  for(var i=0;i<5;i++){
    let h=.11+.147*f32(i);
    let q=ray*h+sun.xz*(1.29-h)/(.077+sun.y);
    beam+=.2*(1.-smoothstep(cutoff-.05,cutoff+.14,cover(vec3f(q.x,2.91,q.y)+drift)));
  }
  textureStore(skyMap,vec2i(id.xy),vec4f(1.-trans,lit/max(.001,1.-trans),beam,1.));
}
`;

export function createAtmosphere(device,resources) {
  const size=[512,144];
  const map=device.createTexture({label:"Cloud deck",size,format:"rgba8unorm",
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});
  const module=device.createShaderModule({label:"Cloud transport",code});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"clouds"}});
  const sky=map.createView();
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    ...[0,4,5].map(binding=>({binding,resource:resources[binding]})),{binding:6,resource:sky},
  ]});
  return {sky,update(encoder){
    const pass=encoder.beginComputePass(timed(encoder,"Cloud deck"));
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(size[0]/8,size[1]/8);
    pass.end();
  }};
}
