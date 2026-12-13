import { timed } from "./profile.js";
import { oceanField } from "./sea.js";

// 3.125 cm cells around the buoy. Outside this patch the distant whitecaps
// subtend only a few pixels and use the mean coverage of the FFT bands.
const size=704;
const grid=/* wgsl */ `
const foamSpan=22.;
const foamStep=foamSpan/${size}.;
const meanDrift=vec2f(.135,.023);
fn foamUV(xz:vec2f) -> vec2f {return xz/foamSpan+.5;}
fn foamExtent(xz:vec2f) -> f32 {
  return 1.-smoothstep(.38,.495,max(abs(xz.x),abs(xz.y))/foamSpan);
}
`;

const advance=grid+/* wgsl */ `
@group(0) @binding(18) var oldFoam:texture_2d<f32>;
@group(0) @binding(19) var newFoam:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8)
fn transport(@builtin(global_invocation_id) id:vec3u) {
  let uv=(vec2f(id.xy)+.5)/${size}.;
  let p=(uv-.5)*foamSpan;
  let coord=spectralUV(p);
  let dt=cam.frame.y;
  let orbital=band(coord,2)+band(coord,3);
  let current=textureSampleLevel(oceanState,repeatMap,p/(H*vec2f(N.xz))+vec2f(.5,0.),0.).yz;
  let drift=meanDrift*cam.weather.z;
  let travel=vec2f(.6*orbital.x+.8*orbital.y,-.8*orbital.x+.6*orbital.y)
    +dt*(drift+current*edge(vec3f(p.x,0.,p.y)));
  let old=textureSampleLevel(oldFoam,field,uv-travel/foamSpan,0.);
  // XY hold thickness in metres and the slower draining wet fraction.
  // ZW retain recent orbital displacement for sub-cell surface detail.
  let reset=dt==0.;
  let offset=select(old.zw*exp(-dt*.44)+travel-dt*meanDrift,vec2f(0.),reset);
  let parcel=p-offset-cam.time*meanDrift;
  let a=band(coord,0);
  let b=band(coord,1);
  let source=smoothstep(.41,.96,coverage(a.y,b.y));
  var fill=0.;
  if(source>0.) {
    // Compressed water entrains air in separated bursts. A short wave
    // running across a swell breaks up the leading edge of each patch.
    let pocket=textureSampleLevel(noiseMap,repeatMap,parcel*vec2f(8.7,4.2)/256.,0.).x;
    let burst=textureSampleLevel(noiseMap,repeatMap,(parcel*vec2f(24.,14.)+34.)/256.,0.).x;
    let air=pocket*.57+burst*.43+clamp(1.15*b.x,-.1,.1);
    fill=source*smoothstep(.5,.8,air+.11*source-.06);
  }
  let dtFill=select(dt,.17,reset);
  let previous=select(old.xy*exp(-dt*vec2f(3.1,1.82)),vec2f(0.),reset);
  let supply=vec2f(.052*fill,source*sqrt(fill));
  let mass=previous+max(vec2f(0.),supply-previous)*(1.-exp(-dtFill*14.));
  textureStore(newFoam,vec2i(id.xy),vec4f(mass,offset));
}
`;

export const foamSurface=grid+/* wgsl */ `
@group(0) @binding(18) var whitecaps:texture_2d<f32>;
fn foamState(xz:vec2f) -> vec4f {
  return textureSampleLevel(whitecaps,field,foamUV(xz),0.);
}
fn foamWeight(xz:vec2f,region:f32) -> f32 {
  let q=xz-cam.eye.xz;
  return foamExtent(xz)*(1.-smoothstep(.0,.16,region))*smoothstep(.04,.25,dot(q,q));
}
fn foamDepth(mass:f32) -> f32 {
  return max(0.,mass-.003);
}
fn foamTop(xz:vec2f) -> f32 {
  return foamDepth(foamState(xz).x);
}
// Add the top of the froth only to incoming rays. The liquid interface
// still determines wet glass, transmitted light and underwater visibility.
fn airBoundary(p:vec3f,sea:SeaSample,liquid:f32) -> f32 {
  if(sea.height>.093 || sea.height<0. || sea.region>=.16){return liquid;}
  let weight=foamWeight(p.xz,sea.region);
  if(weight<=0.){return liquid;}
  return liquid+foamTop(p.xz)*weight/.34;
}
`;

export function createWhitecaps(device,resources,enabled,view) {
  const shape=enabled ? [size,size] : [1,1];
  const texture=label=>device.createTexture({label,size:shape,format:"rgba16float",
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC});
  const fields=[texture("Open foam A")];
  if(!enabled) return {fields};
  fields.push(texture("Open foam B"));
  const views=fields.map(t=>t.createView());
  const module=device.createShaderModule({label:"Open foam transport",code:view+oceanField+advance});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"transport"}});
  const groups=views.map((resource,i)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    ...[0,2,4,5,7,13].map(binding=>({binding,resource:resources[binding]})),
    {binding:18,resource:views[1-i]},{binding:19,resource},
  ]}));
  let previous=-1, index=0;
  return {fields,update(encoder,time){
    if(previous===time) return index;
    previous=time;
    index=1-index;
    const pass=encoder.beginComputePass(timed(encoder,"Open foam"));
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,groups[index]);
    pass.dispatchWorkgroups(size/8,size/8);
    pass.end();
    return index;
  }};
}
