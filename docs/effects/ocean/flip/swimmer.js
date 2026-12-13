import { view } from "./optics.js";
import { oceanField } from "./sea.js";

// Follow the connected water around a swimmer's shoulders. A detached
// sheet can cross the lens without lifting the whole camera to its roof.
const code=view+oceanField+/* wgsl */ `
struct Rider {
  lift:vec3f, time:f32, speed:vec3f, ready:u32,
  offset:vec2f, drift:vec2f,
}
@group(0) @binding(8) var<storage,read_write> rider:Rider;
@group(0) @binding(9) var<storage,read_write> result:Camera;

fn level(xz:vec2f) -> f32 {
  let base=swell(xz).x;
  let local=localXZ(xz);
  let region=packetMask(local);
  if(region<.04){return base;}
  var y=-1.05;
  for(var i=0;i<26;i++){
    let next=y+.14;
    let mass=sampleWater(vec3f(local.x,next,local.y)).x;
    if(mass<iso){
      let last=sampleWater(vec3f(local.x,y,local.y)).x;
      y+=.14*clamp((last-iso)/max(.001,last-mass),0.,1.);
      break;
    }
    y=next;
  }
  return base+region*y;
}
@compute @workgroup_size(1)
fn bob() {
  let dt=cam.time-rider.time;
  let init=rider.ready==0u || dt<0. || dt>.32;
  if(init){rider.offset=vec2f(0.);rider.drift=vec2f(0.);}
  let p=cam.eye.xz+rider.offset;
  let ex=vec2f(.355,0.);
  let a=level(p-ex);
  let b=level(p+ex);
  let c=level(p-ex.yx);
  let d=level(p+ex.yx);
  let slope=vec2f(b-a,d-c)/.71;
  let surface=.17*(a+b+c+d)+.32*level(p);
  let tilt=clamp(slope,vec2f(-.72),vec2f(.72));
  let equilibrium=vec3f(surface,.28*dot(tilt,cam.forward.xz),.36*dot(tilt,cam.right.xz));
  let uv=p/(H*vec2f(N.xz))+vec2f(.5,0.);
  let flow=textureSampleLevel(oceanState,repeatMap,uv,0.).yz*edge(vec3f(p.x,0.,p.y));
  if(init) {
    rider.lift=equilibrium;
    rider.speed=vec3f(0.);
  } else if(dt>0.) {
    let count=i32(ceil(dt*100.));
    let h=dt/f32(count);
    for(var i=0;i<count;i++){
      let spring=vec3f(48.,27.,21.)*(equilibrium-rider.lift);
      let drag=vec3f(8.7,7.1,6.6)*rider.speed;
      rider.speed+=h*clamp(spring-drag,vec3f(-9.81),vec3f(12.));
      rider.lift+=h*rider.speed;
      rider.drift+=h*(3.6*flow-2.7*tilt-1.6*rider.offset-1.95*rider.drift);
      rider.offset+=h*rider.drift;
    }
  }
  rider.time=cam.time;
  rider.ready=1u;
  let pitch=rider.lift.y;
  let roll=rider.lift.z;
  let up=cam.up*cos(pitch)-cam.forward*sin(pitch);
  result=cam;
  result.eye=cam.eye+vec3f(rider.offset.x,rider.lift.x,rider.offset.y);
  result.forward=cam.forward*cos(pitch)+cam.up*sin(pitch);
  result.right=cam.right*cos(roll)+up*sin(roll);
  result.up=up*cos(roll)-cam.right*sin(roll);
}
`;

export function createSwimmer(device,resources) {
  const camera=resources[0].buffer;
  const state=device.createBuffer({size:48,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST});
  const result=device.createBuffer({size:camera.size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const module=device.createShaderModule({label:"Swimmer buoyancy",code});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"bob"}});
  const slots=[...resources];
  slots[8]={buffer:state};
  slots[9]={buffer:result};
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:[0,1,2,5,7,8,9,13].map(binding=>({binding,resource:slots[binding]}))});
  let active=false;
  return (encoder,enabled)=>{
    if(!enabled){
      if(active) encoder.clearBuffer(state);
      active=false;
      return;
    }
    active=true;
    const pass=encoder.beginComputePass({label:"Swimmer inertia"});
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(1);
    pass.end();
    encoder.copyBufferToBuffer(result,0,camera,0,camera.size);
  };
}
