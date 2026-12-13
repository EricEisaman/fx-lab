import { timed,split } from "./profile.js";
import { tank } from "./seed.js";
import { capacity, whitewater } from "./spray.js";
import { domain, ridgeCoords, ridgeSize } from "./domain.js";
import { kernel, storage } from "./solve.js";

// Deposit density, entrained foam and material coordinates. Fine detail uses
// two advected reference maps which stay local even after a collision.
const code=domain + ridgeCoords + whitewater + /* wgsl */ `
struct Sample {
  mass:atomic<i32>, froth:atomic<i32>, bubbles:atomic<i32>, mist:atomic<i32>,
  dx:atomic<i32>, dy:atomic<i32>, dz:atomic<i32>,
  ax:atomic<i32>, ay:atomic<i32>, az:atomic<i32>
}
@group(0) @binding(0) var<storage,read> particles:array<Drop>;
@group(0) @binding(1) var<storage,read> initial:array<Drop>;
@group(0) @binding(2) var<storage,read_write> voxels:array<Sample>;
@group(0) @binding(3) var density:texture_storage_3d<rgba16float,write>;
@group(0) @binding(4) var material:texture_storage_3d<rgba16float,write>;

@group(0) @binding(5) var<storage,read> alternate:array<Drop>;
@group(0) @binding(6) var second:texture_storage_3d<rgba16float,write>;

// Reconstruct the overturning sheet at 7 cm spacing only inside a small
// box around the upper front. Splat the same moving FLIP particles, with
// a narrower kernel so thin intersecting jets can separate in silhouette.
fn fineIndex(c:vec3i) -> u32 {
  return u32(c.x+fineSize.x*(c.y+fineSize.y*c.z));
}
@group(0) @binding(9) var<storage,read_write> splats:array<atomic<u32>>;
@group(0) @binding(10) var<storage,read> taps:array<u32>;
@group(0) @binding(11) var ridge:texture_storage_3d<rgba16float,write>;

@group(0) @binding(12) var<storage,read> extra:array<Drop>;
fn splatRidge(p:vec3f,mass:f32) {
  let q=2.*(p-SEA);
  let wrap=q.z-2.*f32(N.z)*round(q.z/(2.*f32(N.z)));
  let b=vec3f(q.xy,wrap)+fineOffset-.5;
  let c=vec3i(floor(b));
  if(any(c<vec3i(0)) || any(c>=fineSize-1)){return;}
  for(var j=0;j<8;j++){
    let d=vec3i(j&1,(j>>1)&1,j>>2);
    let w=select(1.-fract(b),fract(b),d>vec3i(0));
    atomicAdd(&splats[fineIndex(c+d)],u32(round(4096.*mass*w.x*w.y*w.z)));
  }
}

@compute @workgroup_size(128)
fn resolveRidge(@builtin(global_invocation_id) id:vec3u) {
  let i=i32(id.x);
  let c=vec3i(i%fineSize.x,i/fineSize.x%fineSize.y,i/(fineSize.x*fineSize.y));
  if(any(c<vec3i(1)) || any(c>=fineSize-1)){return;}
  var sum=0.;
  for(var j=0;j<27;j++){
    let d=vec3i(j%3,j/3%3,j/9)-1;
    let k=select(vec3f(.245),vec3f(.51),d==vec3i(0));
    sum+=k.x*k.y*k.z*f32(taps[fineIndex(c+d)]);
  }
  textureStore(ridge,c,vec4f(sum/2048.,0.,0.,0.));
}

// During playback partition the unit cell along its main diagonal.
// Four barycentric taps preserve the marker's weight and first moment.
// The 7 cm ridge and the paused optical volume stay trilinear.
fn splat(i:u32,p:Drop,mass:f32,compact:bool) {
  if(arrayLength(&splats)>1u && p.pos.y>SEA.y+3.){splatRidge(p.pos,mass);}
  let b=p.pos-.5;
  let f=fract(b);
  var shift=initial[i].pos-p.pos;
  var other=alternate[i].pos-p.pos;
  other.z-=round(other.z/f32(N.z))*f32(N.z);
  shift.z-=round(shift.z/f32(N.z))*f32(N.z);
  let lo=min(min(f.x,f.y),f.z);
  let hi=max(max(f.x,f.y),f.z);
  let mid=max(min(f.x,f.y),min(max(f.x,f.y),f.z));
  let weights=vec4f(1.-hi,hi-mid,mid-lo,lo);
  for(var j=0;j<select(8,4,compact);j++){
    var d=vec3i(j&1,(j>>1)&1,j>>2);
    var w=0.;
    if(compact){
      let threshold=vec4f(2.,hi,mid,lo)[j];
      d=select(vec3i(0),vec3i(1),f>=vec3f(threshold));
      w=round(4096.*mass*max(weights[j],0.));
    } else {
      let v=select(1.-f,f,d>vec3i(0));
      w=round(4096.*mass*v.x*v.y*v.z);
    }
    let k=index(vec3i(floor(b))+d);
    let a=vec3i(round(shift*w));
    atomicAdd(&voxels[k].mass,i32(w));
    atomicAdd(&voxels[k].froth,i32(round(w*p.foam)));
    // Only the interface uses transported detail. Omit the six extra
    // atomic additions far below any wave trough.
    if(p.pos.y<SEA.y-10.){continue;}
    atomicAdd(&voxels[k].dx,a.x);
    atomicAdd(&voxels[k].dy,a.y);
    atomicAdd(&voxels[k].dz,a.z);
    let b2=vec3i(round(other*w));
    atomicAdd(&voxels[k].ax,b2.x);
    atomicAdd(&voxels[k].ay,b2.y);
    atomicAdd(&voxels[k].az,b2.z);
  }
}

fn gatherMarker(id:u32,compact:bool) {
  let i=scatterIndex(id);
  if(i>=arrayLength(&particles)){return;}
  let pair=i%3u==0u && i/3u<arrayLength(&extra) && extra[i/3u].impact>0.;
  splat(i,particles[i],select(1.,.5,pair),compact);
  if(pair){splat(i,extra[i/3u],.5,compact);}
}

@compute @workgroup_size(128)
fn deposit(@builtin(global_invocation_id) id:vec3u) {gatherMarker(id.x,false);}
@compute @workgroup_size(128)
fn preview(@builtin(global_invocation_id) id:vec3u) {gatherMarker(id.x,true);}

@group(0) @binding(7) var<storage,read> tracers:array<Spray>;

// Independent number densities let the renderer integrate the column of
// suspended bubbles under water and the mist above the impact separately.
@compute @workgroup_size(128)
fn whiteWater(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x;
  if (i>=arrayLength(&tracers)){return;}
  let p=tracers[i];
  if(p.life<=0.){return;}
  let q=p.pos/H+SEA-.5;
  let amount=1024.*smoothstep(0.,.32,p.life);
  let f=fract(q);
  for(var j=0;j<8;j++){
    let d=vec3i(j&1,(j>>1)&1,j>>2);
    let k=index(vec3i(floor(q))+d);
    let v=select(1.-f,f,d>vec3i(0));
    let w=i32(round(amount*v.x*v.y*v.z));
    if(i<SPRAY_COUNT){ atomicAdd(&voxels[k].mist,w); }
    else { atomicAdd(&voxels[k].bubbles,w); }
  }
}

// All atomic writes have completed before reconstruction. Bind the same
// bytes read-only so the 27 taps use ordinary vector loads.
struct PackedCell {
  // Two vec2s keep an 8-byte alignment and the same 40-byte array
  // stride as Sample. A vec4 here would pad each record to 48 bytes.
  d:vec2i, air:vec2i, dx:i32, dy:i32, dz:i32, ax:i32, ay:i32, az:i32,
}
@group(0) @binding(8) var<storage,read> sums:array<PackedCell>;

@compute @workgroup_size(128)
fn reconstruct(@builtin(global_invocation_id) id:vec3u) {
  if(id.x>=arrayLength(&sums)){return;}
  let c=coordinate(id.x);
  var mass=vec4f(0);
  var transported=vec3f(0);
  var other=vec3f(0);
  for(var j=0;j<27;j++){
    let d=vec3i(j%3,(j/3)%3,j/9)-1;
    let k=select(vec3f(.21),vec3f(.58),d==vec3i(0));
    let w=k.x*k.y*k.z;
    let a=sums[index(c+d)];
    mass+=w*vec4f(vec4i(a.d,a.air));
    transported+=w*vec3f(vec3i(a.dx,a.dy,a.dz));
    other+=w*vec3f(vec3i(a.ax,a.ay,a.az));
  }
  let raw=sums[id.x];
  let inv=1./max(1.,mass.x);
  // Retain more local structure where a fast, porous sheet is thinning.
  let foam=mass.y*inv;
  let aeration=smoothstep(.04,.67,foam);
  let occupancy=mix(mass.x,f32(raw.d.x),.055+.29*aeration)/16384.;
  let water=occupancy*(1.-.19*aeration);
  textureStore(density,c,vec4f(water,foam,mass.zw/1024.));
  textureStore(material,c,vec4f(transported*inv*H,1.));
  textureStore(second,c,vec4f(other*inv*H,1.));
}
`;

export function createVolume(device,wave) {
  const size=[tank.nx,tank.ny,tank.nz];
  const cells=size.reduce((a,b)=>a*b);
  const voxels=storage(device,cells*40,"Volume accumulation");
  function texture(label) {
    return device.createTexture({label, size, dimension:"3d", format:"rgba16float",
      usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING}).createView();
  }
  const density=texture("Water density and whitewater");
  const material=texture("Material displacement A");
  const second=texture("Material displacement B");
  const dimensions=wave.getPacket ? ridgeSize : [1,1,1];
  const ridgeCells=dimensions.reduce((a,b)=>a*b);
  const splats=storage(device,4*ridgeCells,"Lip splats");
  const ridge=device.createTexture({label:"Overturning lip",size:dimensions,dimension:"3d",format:"rgba16float",
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING}).createView();
  const module=device.createShaderModule({label:"Surface reconstruction",code});
  const markers={0:wave.particles,1:wave.rest,2:voxels,5:wave.alternate,9:splats,12:wave.extra};
  const deposit=kernel(device,module,"deposit",markers,wave.count);
  const preview=wave.getPacket && kernel(device,module,"preview",markers,wave.count);
  const resolve=kernel(device,module,"resolveRidge",{10:splats,11:ridge},ridgeCells);
  const accumulate=kernel(device,module,"whiteWater",{2:voxels,7:wave.mist},capacity);
  const reconstruct=kernel(device,module,"reconstruct",{8:voxels,3:density,4:material,6:second},cells);
  return { density,material,second,ridge,
    update(encoder,compact=false) {
      encoder.clearBuffer(voxels);
      encoder.clearBuffer(splats);
      let pass=encoder.beginComputePass(timed(encoder,"Deposit"));
      (compact && preview ? preview : deposit).run(pass);
      accumulate.run(pass);
      pass=split(pass,encoder,"Reconstruction");
      reconstruct.run(pass);
      if(wave.getPacket && wave.time>0 && wave.time<2.5) resolve.run(pass);
      pass.end();
    },
  };
}
