import { timed,split } from "./profile.js";
import { createAeration, entrainment } from "./aeration.js";
import { refinement } from "./refine.js";
import { createCurrent, residual } from "./current.js";
import { createWake, wakeCode, wakeCells } from "./wake.js";
import { filmCells, runoff } from "./film.js";
import { motion } from "./float.js";
import { packetAt } from "./sea.js";
import { domain } from "./domain.js";
import { capacity, secondary } from "./spray.js";
import { tank, stride, seedWave, refreshSteps, shapePacket } from "./seed.js";

const { nx, ny, nz, dt } = tank;
const cells = nx*ny*nz;
// MAC grid. Each cell owns its low x,y,z faces. Fixed-point atomics keep
// scatter portable. Free slip at the tank floor and ends, periodic along z.
const solve = openOcean=>domain + secondary + motion + runoff + wakeCode + residual + refinement + entrainment + /* wgsl */ `
struct Bucket {
  momentum:array<atomic<i32>,3>, weight:array<atomic<i32>,3>, count:atomic<i32>
}
@group(0) @binding(0) var<storage,read_write> particles:array<Drop>;
@group(0) @binding(1) var<storage,read_write> buckets:array<Bucket>;
@group(0) @binding(2) var<storage,read_write> grid:array<vec4f>;
@group(0) @binding(3) var<storage,read_write> rhs:array<vec2f>;
@group(0) @binding(4) var<storage,read_write> pressure:array<f32>;
@group(0) @binding(5) var<storage,read_write> next:array<f32>;
@group(0) @binding(6) var<storage,read_write> projected:array<vec4f>;

fn offset(axis:i32) -> vec3f {
  var d=vec3f(.5);
  d[axis]=0.;
  return d;
}
fn weight(d:vec3i, f:vec3f) -> f32 {
  let w=select(1.-f,f,d>vec3i(0));
  return w.x*w.y*w.z;
}
fn corner(j:i32) -> vec3i { return vec3i(j&1,(j>>1)&1,j>>2); }

// Split each staggered cell into tetrahedra. Mirror alternate cells to
// avoid a systematic bias along one diagonal. Scatter and gathering use
// exactly the same four nodes and weights, including at the periodic seam.
const tetrahedral=${openOcean};
struct Transfer { w:vec4f, node:vec4u }
fn tapsAt(q:vec3f) -> Transfer {
  let b=vec3i(floor(q));
  let flip=b&vec3i(1);
  let frac=fract(q);
  let f=select(frac,1.-frac,flip>vec3i(0));
  let hi=max(max(f.x,f.y),f.z);
  let lo=min(min(f.x,f.y),f.z);
  let mid=max(min(f.x,f.y),min(max(f.x,f.y),f.z));
  let first=select(vec3i(0),vec3i(1),f>=vec3f(hi));
  let second=select(vec3i(0),vec3i(1),f>=vec3f(mid));
  // One clamped base and three strides for all four taps. A stride
  // vanishes at a wall and reverses at the periodic seam.
  let start=i32(index(b));
  let stride=vec3i(select(0,1,b.x>=0 && b.x<N.x-1),
    select(0,N.x,b.y>=0 && b.y<N.y-1),
    N.x*N.y*select(1,1-N.z,b.z<0 || b.z==N.z-1));
  let k=vec4u(start+vec4i(dot(flip,stride),dot(first^flip,stride),
    dot(second^flip,stride),dot(1-flip,stride)));
  return Transfer(vec4f(1.-hi,hi-mid,mid-lo,lo),k);
}
fn transfer(p:Drop,mass:i32) {
  atomicAdd(&buckets[index(vec3i(p.pos))].count,mass);
  for(var a=0;a<3;a++) {
    let q=p.pos-offset(a);
    if(tetrahedral) {
      let taps=tapsAt(q);
      let weights=vec4i(round(2048.*f32(mass)*taps.w));
      let momenta=vec4i(round(p.vel[a]*vec4f(weights)));
      for(var j=0;j<4;j++) {
        atomicAdd(&buckets[taps.node[j]].momentum[a],momenta[j]);
        atomicAdd(&buckets[taps.node[j]].weight[a],weights[j]);
      }
      continue;
    }
    let b=vec3i(floor(q));
    for(var j=0;j<8;j++) {
      let d=corner(j);
      let w=i32(round(2048.*f32(mass)*weight(d,fract(q))));
      let k=index(b+d);
      atomicAdd(&buckets[k].momentum[a],i32(round(p.vel[a]*f32(w))));
      atomicAdd(&buckets[k].weight[a],w);
    }
  }
}

@compute @workgroup_size(128)
fn scatter(@builtin(global_invocation_id) id:vec3u) {
  let i=scatterIndex(id.x);
  if(i>=arrayLength(&particles)){return;}
  // Keep the main deposit on one path across the whole workgroup.
  // Only split parents need a second visit to the atomic scatter.
  let pair=i%3u==0u && i/3u<arrayLength(&extra) && extra[i/3u].impact>0.;
  transfer(particles[i],select(2,1,pair));
  if(pair){transfer(extra[i/3u],1);}
}

// No atomics are pending after scatter. Rebind the packed 28 bytes per
// cell as ordinary loads for the normalization pass.
struct Totals { momentum:array<i32,3>, weight:array<i32,3>, count:i32 }
@group(0) @binding(21) var<storage,read> sums:array<Totals>;
@compute @workgroup_size(128)
fn normalizeFaces(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if (i>=arrayLength(&grid)) {return;}
  let c=coordinate(i);
  var v=vec3f(0);
  for (var a=0;a<3;a++) {
    let m=sums[i].weight[a];
    v[a]=f32(sums[i].momentum[a])/f32(max(m,1));
  }
  v.y-=9.81*DT;
  if(c.x==0){v.x=0.;}
  if(c.y==0){v.y=0.;}
  var fill=.5*f32(sums[i].count);
  if(hull.enabled>.5 && insideHull(armAt((vec3f(c)+.5-SEA)*H))){fill=-1.;}
  grid[i]=vec4f(v,fill);
}

@compute @workgroup_size(128)
fn divergence(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if(i>=arrayLength(&grid)){return;}
  let c=coordinate(i);
  let u=grid[i];
  // Clear newly vacated cells once, instead of writing air in every
  // iteration. Both Jacobi buffers must have zero air neighbours.
  if(u.w<.5){rhs[i]=vec2f(0);pressure[i]=0.;next[i]=0.;return;}
  let east=select(grid[index(c+X)].x,0.,c.x==N.x-1);
  let top=select(grid[index(c+Y)].y,0.,c.y==N.y-1);
  var div=east-u.x + top-u.y + grid[index(c+Z)].z-u.z;
  var diagonal=6.;
  // A solid neighbour contributes a prescribed normal velocity instead
  // of a free surface at zero pressure. Remove that face from the stencil.
  let arm=armAt((vec3f(c)+.5-SEA)*H);
  if(hull.enabled>.5 && dot(arm,arm)<4.) {
    let high=vec3f(grid[index(c+X)].w,grid[index(c+Y)].w,grid[index(c+Z)].w)<vec3f(0.);
    let low=vec3f(grid[index(c-X)].w,grid[index(c-Y)].w,grid[index(c-Z)].w)<vec3f(0.);
    let velocity=rigidVelocity(arm);
    let hi=vec3f(east,top,grid[index(c+Z)].z);
    div=dot(select(hi,velocity,high)-select(u.xyz,velocity,low),vec3f(1.));
    diagonal-=dot(vec3f(high)+vec3f(low),vec3f(1.));
  }
  // Ease heavily compressed regions apart without attracting isolated spray.
  let correction=.038*clamp(u.w-6.,0.,6.);
  rhs[i]=vec2f(correction-div,1./max(1.,diagonal));
}

// Pressure scaled by dt/(rho*h). Air has zero pressure. Outside solid
// walls, index() mirrors the nearest pressure, i.e. zero normal derivative.
@compute @workgroup_size(128)
fn jacobi(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if(i>=arrayLength(&rhs)){return;}
  let r=rhs[i];
  if(r.y==0.){return;}
  // Fixed strides avoid six general index conversions per iteration.
  let row=u32(N.x);
  let slab=u32(N.x*N.y);
  let wrap=slab*u32(N.z-1);
  let x=i%row;
  let y=(i%slab)/row;
  let sum=pressure[select(i-1u,i,x==0u)]+pressure[select(i+1u,i,x==row-1u)]
    +pressure[select(i-row,i,y==0u)]+pressure[select(i+row,i,y==u32(N.y-1))]
    +pressure[select(i-slab,i+wrap,i<slab)]+pressure[select(i+slab,i-wrap,i>=wrap)];
  next[i]=(sum+r.x)*r.y;
}

@compute @workgroup_size(128)
fn project(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if(i>=arrayLength(&grid)){return;}
  let c=coordinate(i);
  let prev=vec3f(pressure[index(c-X)],pressure[index(c-Y)],pressure[index(c-Z)]);
  var velocity=grid[i].xyz + prev - pressure[i];
  let arm=armAt((vec3f(c)+.5-SEA)*H);
  if(hull.enabled>.5 && dot(arm,arm)<4.) {
    let neighbour=vec3f(grid[index(c-X)].w,grid[index(c-Y)].w,grid[index(c-Z)].w);
    let wall=min(neighbour,vec3f(grid[i].w))<vec3f(0.);
    // A separating parcel must retain its free-flight velocity. Applying
    // the wall delta in air makes the rising buoy lift its own wake.
    let boundary=rigidVelocity(arm);
    let direction=select(vec3f(-1.),vec3f(1.),neighbour<vec3f(0.));
    let closing=(grid[i].xyz-boundary)*direction<vec3f(0.);
    let constrained=select(grid[i].xyz,boundary,closing & (max(neighbour,vec3f(grid[i].w))>vec3f(0.)));
    velocity=select(velocity,constrained,wall);
  }
  projected[i]=vec4f(velocity,0.);
}

@compute @workgroup_size(128)
fn advect(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if(i>=arrayLength(&particles)){return;}
  let p=particles[i];
  var pic=vec3f(0);
  var delta=vec3f(0);
  for(var a=0;a<3;a++) {
    let q=p.pos-offset(a);
    if(tetrahedral) {
      let taps=tapsAt(q);
      for(var j=0;j<4;j++) {
        let k=taps.node[j];
        let u=projected[k][a];
        pic[a]+=u*taps.w[j];
        delta[a]+=(u-grid[k][a])*taps.w[j];
      }
      continue;
    }
    let b=vec3i(floor(q));
    for(var j=0;j<8;j++) {
      let d=corner(j);
      let w=weight(d,fract(q));
      let k=index(b+d);
      let u=projected[k][a];
      pic[a]+=u*w;
      delta[a]+=(u-grid[k][a])*w;
    }
  }
  delta.y-=9.81*DT;
  let flip=p.vel+delta;
  // Less PIC diffusion in the free sheet preserves velocity differences
  // across neighbouring jets. Let the bulk dissipate small-scale noise.
  let fast=smoothstep(2.6,6.8,length(pic));
  var v=mix(flip,pic,mix(.068,.021,fast));
  // Sponge layers absorb outgoing waves before the closed and periodic
  // boundaries can focus them into a second wave in the centre.
  if(hull.enabled>.5 && p.pos.y>SEA.y-7.) {
    let water=historyAt(vec2i(p.pos.xz));
    let coupling=DT*smoothstep(-7.,0.,p.pos.y-SEA.y);
    v+=coupling*vec3f(water.y,.58*water.x,water.z);
  }
  let distance=abs(p.pos-SEA)*H;
  let end=smoothstep(5.1,SEA.x*H,distance.x);
  let lateral=smoothstep(1.95,f32(N.z)*.5*H,min(p.pos.z,f32(N.z)-p.pos.z)*H);
  v*=exp(-DT*(end*5.2+lateral*7.7));
  v*=min(1.,13./max(.01,length(v)));
  var pos=p.pos+mix(v,pic,mix(.4,.13,fast))*(DT/H);
  var strike=0.;
  if(hull.enabled>.5) {
    let hit=hullContact(pos,v,i);
    pos=hit.pos;
    v=hit.velocity;
    strike=hit.impact;
  }
  let hi=vec2f(N.xy)-.04;
  v=vec3f(select(v.xy,vec2f(0),pos.xy!=clamp(pos.xy,vec2f(.04),hi)),v.z);
  pos=vec3f(clamp(pos.xy,vec2f(.04),hi),periodicZ(pos.z));

  // Generate whitewater only where surface particles separate or collide.
  let c=vec3i(p.pos);
  // A solid wall is not exposed air.
  let neighbours=abs(vec3f(grid[index(c+X)].w,grid[index(c+Y)].w,grid[index(c+Z)].w));
  let opposite=abs(vec3f(grid[index(c-X)].w,grid[index(c-Y)].w,grid[index(c-Z)].w));
  let exposed=any(min(neighbours,opposite)<vec3f(.5));
  // A jet surrounded by air loses its coherent surface. Trace the same
  // momentum as individual droplets below the volume resolution.
  let support=dot(min(neighbours,vec3f(2))+min(opposite,vec3f(2)),vec3f(1));
  let loose=(1.-smoothstep(2.,6.,support))*smoothstep(1.05,3.,length(v));
  let shear=length(pic-flip);
  let downward=smoothstep(.35,3.8,-p.vel.y);
  let compression=max(dot(delta,normalize(-p.vel+vec3f(.0001))),0.);
  let splash=smoothstep(.27,1.65,shear)+smoothstep(.35,1.75,compression);
  let jet=smoothstep(4.5,8.,length(v))*(.36+.56*smoothstep(.03,.61,shear));
  let source=max(strike,select(0.,max(max(min(1.,splash),jet),loose),exposed || grid[index(c)].w<=2.));
  // A fast surface parcel decelerating on contact can entrain air even
  // after the neighbouring cells have filled and hidden the free surface.
  let plunge=(.2+.8*downward)*smoothstep(.15,.83,compression+.52*shear)
    *smoothstep(.015,.42,p.foam+p.impact);
  let impact=max(p.impact-DT*3.4,max(source,plunge));
  let decay=select(.97,.36,exposed);
  let foam=clamp(p.foam*(1.-DT*decay)+DT*(source*2.15+impact*.65+plunge*6.9),0.,1.);
  particles[i]=Drop(pos,foam,v,impact);
  if(hull.enabled>.5 && exposed && max(impact,foam)>.07) {
    let waterY=atColumn(vec2i(pos.xz)).w;
    let near=1.-smoothstep(.085,.28,abs((pos.y-SEA.y)*H-waterY));
    if(near>.01){breakingFoam(pos,near*max(impact,.36*foam));}
  }
  let seed=i*233u+bitcast<u32>(pos.y);
  if(plunge>.04 && rng(seed+9u)<plunge*.218) {
    release(pos,v,plunge,seed+10u,true);
  }
  if(loose>.46 && exposed) {
    release(pos,v,loose,seed+20u,false);
  }
  if(exposed && source>.09 && rng(seed+8u)<source*.48) {
    release(pos,v,source,seed,false);
    if(source>.45){release(pos,v,source,seed+4u,false);}
  }
}
`;

export function storage(device, size, label, usage=0) {
  return device.createBuffer({label,size,usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | usage});
}

export function kernel(device, module, entryPoint, entries, count) {
  const pipeline=device.createComputePipeline({ label:entryPoint, layout:"auto", compute:{module,entryPoint} });
  function bind(resources) {
    return device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
      entries:Object.entries(resources).map(([binding, resource])=>({
        binding:+binding, resource:resource instanceof GPUBuffer ? {buffer:resource} : resource,
      }))});
  }
  const group=bind(entries);
  return {
    bind,
    run(pass, resources=group) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,resources);
      pass.dispatchWorkgroups(Math.ceil(count/128));
    },
  };
}

export function createWave(device,openOcean=false) {
  const data=seedWave(openOcean);
  const count=data.length/stride;
  const particles=storage(device,data.byteLength,"Water particles",GPUBufferUsage.COPY_SRC);
  const rest=storage(device,data.byteLength,"Material reference A");
  const alternate=storage(device,data.byteLength,"Material reference B");
  const mist=storage(device,capacity*32,"Spray and bubbles",GPUBufferUsage.COPY_SRC);
  const hull=storage(device,48,"Buoy dynamics",GPUBufferUsage.COPY_SRC);
  const film=storage(device,16*filmCells,"Buoy surface water",GPUBufferUsage.COPY_SRC);
  const drained=storage(device,film.size,"Runoff",GPUBufferUsage.COPY_SRC);
  const tide=createCurrent(device,openOcean);
  const wake=createWake(device,openOcean);
  const hits=storage(device,openOcean ? 4*wakeCells : 4,"Wake sources");
  const surface=storage(device,openOcean ? 16*nx*nz : 16,"Surface current");
  const head=storage(device,8,"Spray and bubble cursors");
  const buckets=storage(device,cells*28,"Face weights and momenta");
  const grid=storage(device,cells*16,"MAC velocities and occupancy");
  const rhs=storage(device,cells*8,"Divergence");
  const pa=storage(device,cells*4,"Pressure A"), pb=storage(device,cells*4,"Pressure B");
  const velocity=storage(device,cells*16,"Projected velocity");
  const module=device.createShaderModule({label:"FLIP", code:solve(openOcean)});
  const setup=(name,entries,n=cells)=>kernel(device,module,name,entries,n);
  const extra=storage(device,openOcean ? Math.ceil(count/3)*32 : 32,"Adaptive half-mass companions",GPUBufferUsage.COPY_SRC);
  const air=createAeration(device,openOcean);
  const measures=storage(device,32+(openOcean ? 4*cells : 0),"Active pairs and impact moments",GPUBufferUsage.COPY_SRC);
  const aerate=openOcean && setup("aerate",{2:grid,6:velocity,20:measures,24:air.view,25:air.out,26:air.sampler},air.count);
  const refine=setup("refine",{0:particles,2:grid,6:velocity,7:mist,8:head,9:hull,19:extra,20:measures},Math.ceil(count/3));
  const scatter=setup("scatter",{0:particles,1:buckets,19:extra},count);
  const faces=setup("normalizeFaces",{21:buckets,2:grid,9:hull});
  const divergence=setup("divergence",{2:grid,3:rhs,4:pa,5:pb,9:hull});
  const jacobi=setup("jacobi",{3:rhs,4:pa,5:pb});
  const reverse=jacobi.bind({3:rhs,4:pb,5:pa});
  const project=setup("project",{2:grid,4:pa,6:velocity,9:hull});
  const airborne=setup("airborne",{2:grid,6:velocity,7:mist},capacity);
  const floatStep=setup("floatStep",{2:grid,6:velocity,9:hull},1);
  const advect=setup("advect",{0:particles,2:grid,6:velocity,7:mist,8:head,9:hull,12:hits,13:surface,17:tide.view},count);
  const current=setup("readCurrent",{2:grid,6:velocity,13:surface},nx*nz);
  const carry=setup("carryFoam",{9:hull,12:hits,13:surface,14:wake.view,15:wake.sampler,16:wake.next,22:wake.froth,23:wake.drained},wakeCells);
  const exchange=setup("exchange",{9:hull,13:surface,17:tide.view,18:tide.out},nx*nz);
  const coast=setup("coast",{17:tide.view,18:tide.out},nx*nz);
  const drain=setup("drain",{2:grid,6:velocity,7:mist,8:head,9:hull,10:film,11:drained},filmCells);
  let steps=0;
  // Spread the next packet's trigonometry and memory traffic over the
  // coast. The same transform finishes synchronously on a direct seek.
  let variant,preparing=-1,ready=0;
  function prepare(packet,limit=6400*stride) {
    variant??=new Float32Array(data.length);
    if(packet.index!==preparing) {
      ready=0;
      preparing=packet.index;
    }
    const end=Math.min(data.length,ready+limit);
    if(ready<end) shapePacket(data,variant,packet,ready,end);
    ready=end;
  }
  function reset(packet) {
    steps=0;
    let input=data;
    if(packet?.index) {
      prepare(packet,data.length);
      input=variant;
    }
    device.queue.writeBuffer(hull,0,new Float32Array([1.05,0,.48,0,0,0,0,+openOcean,0,0,0,0]));
    device.queue.writeBuffer(particles,0,input);
    const encoder=device.createCommandEncoder();
    encoder.copyBufferToBuffer(particles,0,rest,0,data.byteLength);
    encoder.copyBufferToBuffer(particles,0,alternate,0,data.byteLength);
    encoder.clearBuffer(pa);
    encoder.clearBuffer(mist);
    encoder.clearBuffer(head);
    encoder.clearBuffer(film);
    encoder.clearBuffer(extra);
    encoder.clearBuffer(measures);
    wake.reset();
    air.clear();
    device.queue.submit([encoder.finish()]);
  }
  reset();
  return {
    count, particles, rest, alternate, mist, hull, film, wake, reset,
    current:tide,air,extra,measures,prepare,
    get time() { return steps*dt; },
    coast(encoder) {
      const pass=encoder.beginComputePass({label:"Residual current"});
      coast.run(pass);
      pass.end();
      tide.swap(encoder);
    },
    step(encoder) {
      encoder.clearBuffer(buckets);
      if(openOcean) {encoder.clearBuffer(hits);encoder.clearBuffer(measures);}
      let pass=encoder.beginComputePass(timed(encoder,"Transfers"));
      scatter.run(pass);
      faces.run(pass);
      divergence.run(pass);
      pass=split(pass,encoder,"Pressure");
      for(let j=0;j<10;j++) {
        jacobi.run(pass);
        jacobi.run(pass,reverse);
      }
      pass=split(pass,encoder,"Projection & hull");
      project.run(pass);
      if(openOcean) {
        floatStep.run(pass);
        current.run(pass);
      }
      pass=split(pass,encoder,"Advection");
      airborne.run(pass);
      advect.run(pass);
      if(openOcean) {
        pass=split(pass,encoder,"Refinement & wake");
        refine.run(pass);
        drain.run(pass);
        carry.run(pass);
        exchange.run(pass);
        pass=split(pass,encoder,"Air transport");
        aerate.run(pass);
      }
      pass.end();
      if(openOcean) {
        encoder.copyBufferToBuffer(drained,0,film,0,film.size);
        air.swap(encoder);
        wake.swap(encoder);
        tide.swap(encoder);
      }
      steps++;
      // Replace only the currently invisible map. The shader crossfades
      // the two material samples, never the positions of their features.
      if(steps%refreshSteps===0) {
        const map=steps%(2*refreshSteps) ? rest : alternate;
        encoder.copyBufferToBuffer(particles,0,map,0,data.byteLength);
      }
    },
  };
}

// The shallow-water field runs on every tick, including the intervals
// without a visible 3D solve. Only the local particle patch is recycled.
export function createOpenWave(device) {
  const local=createWave(device,true);
  let tick=0,packet=packetAt(0);
  function restart(at) {
    tick=at;
    packet=packetAt(tick);
    local.current.clear();
    local.reset(packet);
  }
  function advance(encoder,at) {
    const next=packetAt(at);
    if(next.index!==packet.index) local.reset(next);
    if(next.steps>packet.steps) local.step(encoder);
    else {
      local.coast(encoder);
      if(next.age>=4.5){
        const upcoming=packetAt(at+100);
        if(upcoming.index!==next.index) local.prepare(upcoming);
      }
    }
    tick=at;
    packet=next;
  }
  return Object.assign(Object.create(local),{
    getPacket:()=>packet,
    seek(encoder,goal) {
      // Bound the warm-up on jumps to distant links. Include a complete
      // preceding breaker so its currents can affect the requested shot.
      if(goal<tick || goal-tick>1800) {
        const first=packetAt(goal).index;
        let start=goal;
        while(start>0 && packetAt(start-1).index>=first-1) start--;
        restart(start);
      }
      while(goal-tick>12) {
        const batch=device.createCommandEncoder();
        for(let i=0;i<12;i++) advance(batch,tick+1);
        device.queue.submit([batch.finish()]);
      }
      while(tick<goal) advance(encoder,tick+1);
    },
  });
}
