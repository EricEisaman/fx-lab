import { tank } from "./seed.js";

const resolution=4;
const width=tank.nx*resolution, height=tank.nz*resolution;
export const wakeCells=width*height;

// A persistent surface tracer. Free droplets can leave new foam behind,
// but a high flying lip must not paint the water underneath it.
export const wakeCode=/* wgsl */ `
const res=${resolution};
const plane=vec2i(N.x,N.z);
const extent=plane*res;
@group(0) @binding(12) var<storage,read_write> splashes:array<atomic<u32>>;
@group(0) @binding(13) var<storage,read_write> surface:array<vec4f>;
@group(0) @binding(14) var previous:texture_2d<f32>;
@group(0) @binding(15) var flowFilter:sampler;
@group(0) @binding(16) var outputWake:texture_storage_2d<rgba16float,write>;

// Fresh crowns turn into coarser rafts as they drain. The two remaining
// components carry the displacement of the surface pattern in metres.
@group(0) @binding(22) var frothState:texture_2d<f32>;
@group(0) @binding(23) var frothNext:texture_storage_2d<rgba16float,write>;
fn breakingFoam(pos:vec3f,amount:f32) {
  let cell=vec2i(pos.xz*f32(res));
  let i=cell.x+extent.x*cell.y;
  atomicMax(&splashes[i],u32(1024.*amount));
}

fn atColumn(p:vec2i) -> vec4f {
  let z=(p.y+N.z)%N.z;
  return surface[z*N.x+clamp(p.x,0,N.x-1)];
}

// Follow the top of the connected column. A sheet passing over a cavity
// has its own foam on the FLIP particles until it lands.
@compute @workgroup_size(128)
fn readCurrent(@builtin(global_invocation_id) id:vec3u) {
  let i=i32(id.x);
  let p=vec3i(i%N.x,0,i/N.x);
  var y=i32(SEA.y)-7;
  for(var j=y;j<N.y-1;j++){
    let c=p+j*Y;
    if(grid[index(c)].w==0. && grid[index(c+Y)].w==0.){break;}
    if(grid[index(c)].w>0.){y=j;}
  }
  let cell=p+y*Y;
  let v=projected[index(cell)].xyz;
  let w=vec3f(projected[index(cell+X)].x,projected[index(cell+Y)].y,projected[index(cell+Z)].z);
  let avg=.5*(v+w);
  surface[i]=vec4f(avg.xz,avg.y,(f32(y)+.5-SEA.y)*H);
}

@compute @workgroup_size(128)
fn carryFoam(@builtin(global_invocation_id) id:vec3u) {
  let i=i32(id.x);
  let p=vec2i(i%extent.x,i/extent.x);
  let gridPos=(vec2f(p)+.5)/f32(res);
  let cell=vec2i(floor(gridPos-.5));
  let f=fract(gridPos-.5);
  let a=atColumn(cell);
  let b=atColumn(cell+vec2i(1,0));
  let c=atColumn(cell+vec2i(0,1));
  let d=atColumn(cell+1);
  let flow=mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
  let curl=clamp(.5*((b.y+d.y-a.y-c.y)-(c.x+d.x-a.x-b.x)),-1.,1.);
  let uv=gridPos/vec2f(plane);
  let world=(gridPos-SEA.xz)*H;
  let halfZ=f32(N.z)*H*.5;
  let z=world.y-2.*halfZ*round(world.y/(2.*halfZ));
  let arm=vec2f(world.x,z)-hull.pos.xz;
  let slip=flow.xy-hull.vel.xz;
  let speed=length(slip);
  let dir=slip/max(speed,.01);
  let along=dot(arm,dir);
  let across=dot(arm,vec2f(-dir.y,dir.x));
  let eddy=smoothstep(.15,1.3,speed)*smoothstep(-.45,.5,along)
    *(1.-smoothstep(.85,2.4,along))*(1.-smoothstep(.36,1.14,abs(across)));
  let turn=vec2f(-arm.y,arm.x)*clamp(across*2.,-1.,1.);
  // Roll the two shear layers away from the hull. A divergence-free
  // cross flow stretches the streaks without piling up a solid band.
  let t=hull.age;
  let phase=world*vec2f(4.3,5.23599)+vec2f(-2.2*t,1.3*sin(1.7*t));
  let spin=vec2f(sin(phase.x)*cos(phase.y),-.821*cos(phase.x)*sin(phase.y));
  let shear=spin*(.21+.53*abs(curl)+.33*eddy);
  // Opposite vortices shed from the two edges of the float. Vary
  // their phase downstream so the wake widens in alternating lobes.
  let phaseTrail=along*5.2-t*4.3;
  let transverse=vec2f(-dir.y,dir.x);
  let lateral=transverse*(.57*sin(phaseTrail)+.27*cos(2.1*phaseTrail));
  let drift=flow.xy+eddy*(lateral-1.09*turn)+shear;
  let step=DT/(H*vec2f(plane));
  let last=textureSampleLevel(previous,flowFilter,uv,0.);
  let velocity=mix(last.zw,drift,.32);
  let old=textureSampleLevel(previous,flowFilter,uv-step*velocity,0.);
  // Compensate part of the diffusion from bilinear interpolation,
  // always limiting the result to the four upstream samples.
  let back=(uv-step*velocity)*vec2f(extent)-.5;
  let corner=(floor(back)+.5)/vec2f(extent);
  let texel=1./vec2f(extent);
  let lo=textureSampleLevel(previous,flowFilter,corner,0.).x;
  let hi=textureSampleLevel(previous,flowFilter,corner+texel,0.).x;
  let left=textureSampleLevel(previous,flowFilter,corner+texel*vec2f(0.,1.),0.).x;
  let right=textureSampleLevel(previous,flowFilter,corner+texel*vec2f(1.,0.),0.).x;
  let top=max(max(lo,hi),max(left,right));
  let low=min(min(lo,hi),min(left,right));
  let dye=clamp(old.x+.16*(old.x-.25*(lo+hi+left+right)),low,top);
  // The velocity divergence stretches rafts into narrow filaments.
  let divergence=clamp(.5*((b.x+d.x-a.x-c.x)+(c.y+d.y-a.y-b.y))/H,-2.,3.);
  let dilution=max(.05,.49+.47*divergence+.38*abs(curl));
  let retained=dye*exp(-DT*dilution);
  let burst=f32(atomicLoad(&splashes[i]))/1024.;
  let seed=rng(id.x+117u);
  let fleck=smoothstep(-.4,.84,sin(phase.x*2.7+cos(phase.y*1.8))+cos(phase.y*2.));
  let source=smoothstep(.37,.97,burst)*(.08+.92*fleck)
      +eddy*(.04+.76*abs(curl))*smoothstep(.17,.55,abs(across))*(.21+.79*fleck);
  let coverage=clamp(retained+DT*source*(.57+seed)*3.94*(1.-retained),0.,1.);
  let swirl=mix(old.y,curl,.11);
  let foam=textureSampleLevel(frothState,flowFilter,uv-step*velocity,0.);
  let shearRate=length(vec2f(b.x-a.x-c.y+a.y,b.y-a.y+c.x-a.x))/H;
  let tear=min(3.,.36*shearRate+.7*abs(swirl)+max(0.,divergence));
  let transfer=foam.x*(1.-exp(-DT*(1.85+tear*.46)));
  let input=max(0.,coverage-retained);
  let crowns=min(1.,foam.x-transfer+1.4*input);
  let rafts=min(1.,foam.y+transfer)*exp(-DT*(.36+.98*tear));
  let displacement=(foam.zw+velocity*DT)*exp(-DT*.36);
  textureStore(frothNext,p,vec4f(crowns,rafts,displacement));
  textureStore(outputWake,p,vec4f(coverage,swirl,mix(old.zw,drift,.27)));
}
`;

export function createWake(device,enabled) {
  const size=enabled ? [width,height] : [1,1];
  const texture=label=>device.createTexture({label,size,format:"rgba16float",usage:
    GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC});
  const field=texture("Foam and surface circulation");
  const next=texture("Advected foam");
  const foam=texture("Foam drainage"),drained=texture("Stretched bubbles");
  const sampler=device.createSampler({addressModeV:"repeat",minFilter:"linear",magFilter:"linear"});
  const empty=new Uint8Array(size[0]*size[1]*8);
  return {field,view:field.createView(),next:next.createView(),sampler,
    foam,froth:foam.createView(),drained:drained.createView(),
    reset(){for(const texture of [field,foam])device.queue.writeTexture({texture},empty,{bytesPerRow:size[0]*8},size);},
    swap(encoder){
      encoder.copyTextureToTexture({texture:next},{texture:field},size);
      encoder.copyTextureToTexture({texture:drained},{texture:foam},size);
    },
  };
}
