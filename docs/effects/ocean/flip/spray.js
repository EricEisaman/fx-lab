import { oceanField } from "./sea.js";
import { view } from "./optics.js";
import { dropCount,windDrops } from "./whitecaps.js";

// Tracers reaching the water should not disappear in the next burst of spray.
export const sprayCapacity=81920;
export const bubbleCapacity=65536;
export const capacity=sprayCapacity+bubbleCapacity;
export const whitewater=`
const SPRAY_COUNT=${sprayCapacity}u;
const BUBBLE_COUNT=${bubbleCapacity}u;
struct Spray { pos:vec3f, life:f32, velocity:vec3f, size:f32 }
`;

// Secondary tracers. Recycling oldest emissions bounds memory and draw cost.
// They carry no mass back into the pressure solve.
export const secondary=whitewater+/* wgsl */ `
@group(0) @binding(7) var<storage,read_write> mist:array<Spray>;
@group(0) @binding(8) var<storage,read_write> head:array<atomic<u32>,2>;

fn rng(inSeed:u32) -> f32 {
  var a=inSeed*747796405u+2891336453u;
  a=((a>>((a>>28u)+4u))^a)*277803737u;
  return f32((a>>22u)^a)*2.3283064e-10;
}

fn release(pos:vec3f,v:vec3f,energy:f32,seed:u32,entrain:bool) {
  let rand=vec3f(rng(seed),rng(seed+1u),rng(seed+2u));
  let scale=rng(seed+3u);
  let location=(pos-SEA)*H+(rand-.5)*.117;
  if(entrain) {
    // Capture air along the contact line. Large bubbles return to the
    // surface faster. Small bubbles initially travel with the plunging jet.
    let i=SPRAY_COUNT+atomicAdd(&head[1],1u)%BUBBLE_COUNT;
    let vel=v*.82+(rand-.5)*1.25-vec3f(0.,energy*1.35,0.);
    mist[i]=Spray(location-vec3f(0.,.062,0.),1.04+2.2*rand.z,vel,.001+scale*scale*.008);
  } else {
    let i=atomicAdd(&head[0],1u)%SPRAY_COUNT;
    let speed=.35+energy*(2.27+2.09*scale);
    let kick=(rand-vec3f(.45,.09,.5))*speed;
    let vel=v*(.71+.28*scale)+kick;
    mist[i]=Spray(location,.35+rand.y*.51,vel,.001+scale*scale*.009);
  }
}

// A centred estimate from the adjacent MAC faces. Use the projected
// velocities so entrained air rolls over with the impact vortex.
fn driftAt(pos:vec3f) -> vec4f {
  let q=pos/H+SEA;
  let c=vec3i(floor(q));
  let i=index(c);
  let u=projected[i].xyz;
  let opposite=vec3f(projected[index(c+X)].x,projected[index(c+Y)].y,projected[index(c+Z)].z);
  let water=clamp(grid[i].w*.39,0.,1.);
  return vec4f(mix(u,opposite,fract(q)),water);
}

@compute @workgroup_size(128)
fn airborne(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if(i>=arrayLength(&mist) || mist[i].life<=0.){return;}
  var p=mist[i];
  let u=driftAt(p.pos);
  let c=vec3i(floor(p.pos/H+SEA));
  let submerged=u.w>.34 && grid[index(c+Y)].w>=1.;
  let bubble=i>=SPRAY_COUNT;
  let waterborne=submerged || (bubble && (u.w>.2 || grid[index(c-Y)].w>1.));
  if(waterborne) {
    let rise=.19+68.*p.size;
    let current=select(projected[index(c-Y)].xyz,u.xyz,u.w>.2);
    // Air accumulates at the surface and travels with the foam until it bursts.
    let slip=select(select(-.44,0.,u.w>.2),rise,submerged);
    p.velocity=mix(p.velocity,current+vec3f(0.,slip,0.),.24);
  } else {
    let wind=vec3f(-1.3,0.,.64);
    p.velocity=mix(p.velocity,wind,DT*(.031/p.size));
    p.velocity.y-=9.81*DT;
  }
  p.pos+=DT*p.velocity;
  p.pos.z-=f32(N.z)*H*round(p.pos.z/(H*f32(N.z)));
  p.life-=select(DT,.72*DT,bubble && !submerged && waterborne);
  if(abs(p.pos.x)>SEA.x*H || p.pos.y< -SEA.y*H){p.life=0.;}
  mist[i]=p;
}
`;

const drops=view+oceanField+whitewater+windDrops+/* wgsl */ `
@group(0) @binding(6) var<storage,read> mist:array<Spray>;
@group(0) @binding(8) var<storage,read> spindrift:array<Spindrift>;
struct Out {
  @builtin(position) clip:vec4f,
  @location(0) v:vec2f, @location(1) tint:vec4f,
}
@vertex
fn billboard(@builtin(vertex_index) vertex:u32,@builtin(instance_index) i:u32) -> Out {
  if(i>=SPRAY_COUNT+BUBBLE_COUNT && i<SPRAY_COUNT+BUBBLE_COUNT+${dropCount}u) {
    let drop=spindrift[i-SPRAY_COUNT-BUBBLE_COUNT];
    let age=cam.time-drop.born;
    if(drop.radius==0. || age>.42){return Out(vec4f(0.,0.,2.,1.),vec2f(0.),vec4f(0.));}
    let acceleration=vec3f(cam.weather.z,-9.81,0.);
    let world=drop.start+age*(drop.speed+.5*age*acceleration);
    let rel=world-cam.eye;
    let z=dot(rel,cam.forward);
    if(z<.23 || world.y<swell(world.xz).x || wetGlass(rel)){
      return Out(vec4f(0.,0.,2.,1.),vec2f(0.),vec4f(0.));
    }
    let v=vec2f(f32(vertex&1u),f32(vertex>>1u))*2.-1.;
    let radius=max(drop.radius,1.35*z*cam.tangent/cam.pixels);
    let speed=drop.speed+age*acceleration;
    let xy=vec2f(dot(rel,cam.right),dot(rel,cam.up));
    let motion=vec2f(dot(speed,cam.right),dot(speed,cam.up))-xy*dot(speed,cam.forward)/z;
    let dir=normalize(motion+vec2f(.001));
    let offset=dir*v.y*(radius+.003*length(motion))+vec2f(dir.y,-dir.x)*v.x*radius;
    let clip=(xy+offset)/(z*cam.tangent*vec2f(cam.aspect,1.));
    let alpha=.57*drop.radius/radius*(1.-smoothstep(.08,.42,age))*smoothstep(.23,.8,z);
    return Out(vec4f(clip,length(rel)/120.,1.),v,vec4f(vec3f(.84,.9,.95)*sqrt(cam.weather.x),alpha));
  }
  if(i>=SPRAY_COUNT+BUBBLE_COUNT) {
    // Stratified rain in world space. Keep the fall trajectory continuous
    // when the gust changes or the viewer turns around.
    let seed=vec2f(f32(i%173u),f32(i/173u));
    let offset=vec3f(hash(seed),hash(seed.yx+79.),hash(seed*4.181+2.));
    let velocity=vec3f(-3.2-.84*sin(cam.time),-11.,1.4);
    let extent=vec3f(19.,11.,19.);
    let trail=offset*extent+vec3f(-3.2,-11.,1.4)*cam.time+vec3f(.84*cos(cam.time),0.,0.);
    let rel=(fract((trail-cam.eye)/extent+.5)-.5)*extent;
    let z=dot(rel,cam.forward);
    if(z<.37 || wetGlass(rel)){return Out(vec4f(0.,0.,2.,1.),vec2f(0.),vec4f(0.));}
    let v=vec2f(f32(vertex&1u),f32(vertex>>1u))*2.-1.;
    let axis=vec2f(dot(velocity,cam.right),dot(velocity,cam.up));
    let perp=normalize(vec2f(axis.y,-axis.x)+.001);
    let plane=vec2f(dot(rel,cam.right),dot(rel,cam.up));
    let streak=v.y*axis*.007+v.x*perp*(.0011+.0013*z);
    let clip=(plane+streak)/(z*cam.tangent*vec2f(cam.aspect,1.));
    let alpha=(.23-.016*z)*smoothstep(.42,1.8,z)*cam.weather.y;
    return Out(vec4f(clip,length(rel)/120.,1.),v,vec4f(vec3f(.61,.74,.85)+.32*cam.weather.w,alpha));
  }
  let p=mist[i];
  var world=p.pos;
  if(cam.packet.w>.5 && p.life>0.){world=worldPos(p.pos);}
  let rel=world-cam.eye;
  let z=dot(rel,cam.forward);
  if(p.life<=0. || z<.08){return Out(vec4f(0.,0.,2.,1.),vec2f(0.),vec4f(0.));}
  let plane=vec2f(dot(rel,cam.right),dot(rel,cam.up));
  let motion=vec2f(dot(p.velocity,cam.right),dot(p.velocity,cam.up))-plane*dot(p.velocity,cam.forward)/z;
  let dir=normalize(motion+vec2f(.001));
  let bubble=i>=SPRAY_COUNT;
  let stream=p.size>.0105;
  let r=max(p.size,1.4*z*cam.tangent/cam.pixels);
  let v=vec2f(f32(vertex&1u),f32(vertex>>1u))*2.-1.;
  let offset=dir*v.y*(r+select(.0016,.006,stream)*length(motion))+vec2f(dir.y,-dir.x)*v.x*r;
  let clip=(plane+offset)/(z*cam.tangent*vec2f(cam.aspect,1.));
  let depth=length(rel)/120.;
  var wet=sampleWater(cam.eye).x>.39;
  if(cam.packet.w>.5){wet=wetGlass(rel);}
  let surf=sampleWater(p.pos).x;
  let bright=vec3f(.96,.979,1.)*mix(.72,1.,smoothstep(-.26,1.2,p.pos.y));
  let tint=select(select(bright,vec3f(.61,.77,.82),stream),vec3f(.62,.95,1.)*exp(-.138*z),wet);
  let visibility=select(1.-smoothstep(.36,.65,surf),smoothstep(.24,.47,surf),wet);
  let alpha=select(select(.49,.285,stream),.43,bubble)*smoothstep(0.,.19,p.life)*smoothstep(.13,.74,z)
    *min(1.,p.size/r)*visibility;
  return Out(vec4f(clip,depth,1.),v,vec4f(tint*sqrt(cam.weather.x+.6*cam.weather.w),alpha*edge(p.pos)*cam.packet.z));
}

@fragment
fn speck(in:Out) -> @location(0) vec4f {
  let a=1.-smoothstep(.02,1.,dot(in.v,in.v));
  return vec4f(in.tint.rgb,in.tint.a*a);
}
`;

export function createSpray(device,format,wave,resources,spindrift) {
  const module=device.createShaderModule({label:"Spray",code:drops});
  const blend={color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha"},
    alpha:{srcFactor:"zero",dstFactor:"one"}};
  const pipeline=device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"billboard"},
    fragment:{module,entryPoint:"speck",targets:[{format,blend}]},
    primitive:{topology:"triangle-strip"},
    depthStencil:{format:"depth24plus",depthWriteEnabled:false,depthCompare:"less"}});
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    ...resources.slice(0,3).map((resource,binding)=>({binding,resource})),
    {binding:6,resource:{buffer:wave.mist}},
    {binding:8,resource:{buffer:spindrift}},
    {binding:5,resource:resources[5]}, {binding:7,resource:resources[7]}, {binding:13,resource:resources[13]},
  ]});
  return (pass,storm)=>{
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.draw(4,capacity+(wave.getPacket ? dropCount+Math.floor(storm*16800) : 0));
  };
}
