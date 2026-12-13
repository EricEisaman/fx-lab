import { timed } from "./profile.js";
import { oceanField } from "./sea.js";

// 3.125 cm columns. Each can hold connected water, an air gap and a
// second water interval for a thin sheet spilling down the leading face.
const size=704;
const spillGrid=/* wgsl */ `
const foamSpan=22.;
const foamStep=foamSpan/${size}.;
const meanDrift=vec2f(.135,.023);
// Characteristic velocities in m/s in the wind-aligned patch. Gusts
// change the chop but cannot reverse the wave phase on long runs.
const crestVelocity=vec2f(3.88,0.);
const lipVelocity=crestVelocity+vec2f(.91,.08);
fn foamUV(xz:vec2f) -> vec2f {return xz/foamSpan+.5;}
fn foamExtent(xz:vec2f) -> f32 {
  return 1.-smoothstep(.38,.495,max(abs(xz.x),abs(xz.y))/foamSpan);
}
`;

export const dropCount=24576;
export const windDrops=/* wgsl */ `
struct Spindrift { start:vec3f, born:f32, speed:vec3f, radius:f32 }
`;

const advance=spillGrid+windDrops+/* wgsl */ `
@group(0) @binding(18) var oldFoam:texture_2d<f32>;
@group(0) @binding(19) var newFoam:texture_storage_2d<rgba16float,write>;
@group(0) @binding(20) var oldJet:texture_2d<f32>;
@group(0) @binding(21) var newJet:texture_storage_2d<rgba16float,write>;
@group(0) @binding(22) var<storage,read_write> drops:array<Spindrift>;
@group(0) @binding(23) var<storage,read_write> cursor:atomic<u32>;

fn splash(p:vec3f,energy:f32) {
  let seed=floor(p.xz/foamStep)+floor(cam.time*90.)*vec2f(.831,.456);
  if(hash(seed)>min(1.,27.*cam.frame.y*energy)){return;}
  let a=vec3f(hash(seed.yx*2.7),hash(seed*4.62),hash(seed.yx*1.17));
  let speed=vec3f(.96+2.46*a.x,.68+1.42*a.y,2.1*a.z-1.05)*sqrt(energy);
  let slot=atomicAdd(&cursor,1u)%${dropCount}u;
  drops[slot]=Spindrift(p,cam.time,speed,.001+.004*hash(seed*3.51));
}

// Track a narrow crest of the actual wind sea. High compression on a
// broad flat swell alone cannot release a sheet or produce bubbles.
fn release(p:vec2f,h:f32,cap:f32) -> f32 {
  if(cap<.47){return 0.;}
  let back=swell(p-vec2f(.87,0.)).x;
  let front=swell(p+vec2f(.96,0.)).x;
  let top=.5*h+.25*(swell(p-vec2f(.22,0.)).x+swell(p+vec2f(.22,0.)).x);
  let drop=top-front;
  let ridge=top-mix(back,front,.87/1.83);
  let steep=smoothstep(.061,.201,drop)*smoothstep(.024,.12,ridge);
  return steep*smoothstep(.47,.92,cap)*smoothstep(-.114,.042,top-back);
}

@compute @workgroup_size(8,8)
fn transport(@builtin(global_invocation_id) id:vec3u) {
  let uv=(vec2f(id.xy)+.5)/${size}.;
  let p=(uv-.5)*foamSpan;
  let coord=spectralUV(p);
  let dt=cam.frame.y;
  let reset=dt==0.;
  let a=band(coord,0);
  let b=band(coord,1);
  let h=surfaceY(p,a.x,b.x);
  let open=foamExtent(p)*(1.-smoothstep(.0,.13,packetMask(localXZ(p))));
  let source=open*release(p,h,coverage(a.y,b.y));
  // The foot travels at wave speed. Faster surface water overtakes
  // it, then travels under gravity until it hits the moving face.
  // Short, wind-aligned disturbances travel along the crest. Vary the
  // release impulse, so adjacent strips turn over at different moments.
  let q=p-crestVelocity*cam.time;
  let ripple=textureSampleLevel(noiseMap,repeatMap,q*vec2f(3.2,6.8)/256.,0.).x-.5;
  let chop=textureSampleLevel(noiseMap,repeatMap,q*vec2f(6.7,17.4)/256.,0.).x-.5;
  let gust=.69*ripple+.31*chop;
  let crest=textureSampleLevel(oldJet,field,uv-crestVelocity*dt/foamSpan,0.);
  let foot=select(crest.x,0.,reset);
  let targetLift=source*(.107+.059*gust);
  let root=mix(foot,targetLift,1.-exp(-dt*select(7.7,16.,targetLift>foot)));
  let launch=smoothstep(.021,.087,root)*smoothstep(.015,.54,source);
  // Jet channels are foot lift, absolute sheet centre, half thickness
  // (all metres) and vertical speed in m/s.
  let travel=lipVelocity*dt;
  let jet=textureSampleLevel(oldJet,field,uv-travel/foamSpan,0.);
  var r=select(jet.z*exp(-dt*1.52),0.,reset);
  var v=jet.w-9.81*dt;
  var y=jet.y+(jet.w+v)*.5*dt;
  var impact=0.;
  if(r>.001 && y-r<=h+root && v<0.) {
    // Let the lower face enter before the upper one disappears. The
    // contact band emits spray and leaves aerated water in its wake.
    impact=smoothstep(.001,.022,r)*smoothstep(.08,1.09,-v)*open;
    if(impact>.05){splash(vec3f(p.x,h+root+.012,p.y),impact);}
    if(y+r<=h+root){r=0.;}
  }
  // Keep feeding the heel of the sheet instead of restarting a
  // ballistic trajectory whenever two neighbouring columns exchange mass.
  let feed=(.034+.015*gust)*launch;
  let fraction=feed/max(.0001,feed+r);
  let fill=select(1.-exp(-dt*48.*fraction),1.,r<.001 && feed>.001);
  r=mix(r,feed,fill);
  y=mix(y,h+root-.21*r,fill);
  v=mix(v,.41+.42*launch+.51*gust,fill);
  if(reset || r<=.001 || open<=.001) {r=0.;v=0.;y=h;}
  textureStore(newJet,vec2i(id.xy),vec4f(root,y,r,v));

  // Advect entrained air at the much lower orbital velocity of the
  // water, in the local current. Wind only adds a small surface drift.
  let orbital=band(coord,2)+band(coord,3);
  let current=textureSampleLevel(oceanState,repeatMap,p/(H*vec2f(N.xz))+vec2f(.5,0.),0.).yz;
  let drift=meanDrift*cam.weather.z;
  let flow=vec2f(.6*orbital.x+.8*orbital.y,-.8*orbital.x+.6*orbital.y)
    +dt*(drift+current*edge(vec3f(p.x,0.,p.y)));
  let old=textureSampleLevel(oldFoam,field,uv-flow/foamSpan,0.);
  let offset=select(old.zw*exp(-dt*.44)+flow-dt*meanDrift,vec2f(0.),reset);
  let previous=select(old.xy*exp(-dt*vec2f(2.15,10.)),vec2f(0.),reset);
  // The aerated trail outlives the short impact flash. Compression
  // without a downward crossing cannot seed either channel.
  let next=max(previous,vec2f(impact));
  textureStore(newFoam,vec2i(id.xy),vec4f(next,offset));
}
`;

export const foamSurface=spillGrid+/* wgsl */ `
@group(0) @binding(18) var whitecaps:texture_2d<f32>;
@group(0) @binding(19) var spill:texture_2d<f32>;
fn foamState(xz:vec2f) -> vec4f {
  return textureSampleLevel(whitecaps,field,foamUV(xz),0.);
}
fn foamWeight(xz:vec2f,region:f32) -> f32 {
  let q=xz-cam.eye.xz;
  return foamExtent(xz)*(1.-smoothstep(.0,.16,region))*smoothstep(.04,.25,dot(q,q));
}
fn spillState(xz:vec2f) -> vec4f {
  return textureSampleLevel(spill,field,foamUV(xz),0.);
}
// Signed distance to the union of the sloped foot and the airborne lip.
// Both the upper and lower surfaces are liquid, including on exit rays.
fn spillDistance(p:vec3f,height:f32,s:vec4f,w:f32) -> f32 {
  let foot=s.x*w-height;
  let r=s.z*w;
  let skin=mix(s.x*w,s.y-p.y+height,smoothstep(.003,.019,r));
  let sheet=r-abs(height-skin);
  return max(foot,sheet);
}
fn spillDensity(p:vec3f,sea:SeaSample,liquid:f32) -> f32 {
  if(sea.height>.62 || sea.height<0. || sea.region>=.16){return liquid;}
  let weight=foamWeight(p.xz,sea.region);
  if(weight<=0.){return liquid;}
  let jet=spillState(p.xz);
  if(jet.x+jet.z<.0005){return liquid;}
  if(jet.z<.002 && sea.height>jet.x+.065){return liquid;}
  return iso+spillDistance(p,sea.height,jet,weight)/.34;
}
`;

export function createWhitecaps(device,resources,enabled,view) {
  const shape=enabled ? [size,size] : [1,1];
  const texture=label=>device.createTexture({label,size:shape,format:"rgba16float",
    usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC});
  const fields=[texture("Open foam A")],jets=[texture("Spilling water A")];
  const drops=device.createBuffer({label:"Wind sea droplets",size:32*(enabled ? dropCount : 1),
    usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
  if(!enabled) return {fields,jets,drops};
  const cursor=device.createBuffer({size:4,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
  fields.push(texture("Open foam B"));
  jets.push(texture("Spilling water B"));
  const views=fields.map(t=>t.createView()),sheets=jets.map(t=>t.createView());
  const module=device.createShaderModule({label:"Small breakers and entrained air",code:view+oceanField+advance});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"transport"}});
  const groups=views.map((resource,i)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    ...[0,2,4,5,7,13].map(binding=>({binding,resource:resources[binding]})),
    {binding:18,resource:views[1-i]},{binding:19,resource},
    {binding:20,resource:sheets[1-i]},{binding:21,resource:sheets[i]},
    {binding:22,resource:{buffer:drops}},{binding:23,resource:{buffer:cursor}},
  ]}));
  let previous=-1, index=0;
  return {fields,jets,drops,update(encoder,time,elapsed){
    if(previous===time) return index;
    if(!elapsed){
      encoder.clearBuffer(drops);
      encoder.clearBuffer(cursor);
    }
    previous=time;
    index=1-index;
    const pass=encoder.beginComputePass(timed(encoder,"Spilling crests"));
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,groups[index]);
    pass.dispatchWorkgroups(size/8,size/8);
    pass.end();
    return index;
  }};
}
