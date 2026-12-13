import { tank } from "./seed.js";

// Same horizontal lattice as the pressure solve, only around the free
// surface. RGBA = air fraction, fresh turbulent fraction, lift, liquid.
const bottom=6, rows=34;
const size=[tank.nx,rows,tank.nz];
export const airCoords=/* wgsl */ `
const airSize=vec3i(${size.join(",")});
const airFloor=vec3i(0,${bottom},0);
`;

export const entrainment=airCoords+/* wgsl */ `
@group(0) @binding(24) var bubbles:texture_3d<f32>;
@group(0) @binding(25) var churnOut:texture_storage_3d<rgba8unorm,write>;
@group(0) @binding(26) var airSampler:sampler;
@compute @workgroup_size(128)
fn aerate(@builtin(global_invocation_id) id:vec3u) {
  let j=i32(id.x);
  let p=vec3i(j%airSize.x,(j/airSize.x)%airSize.y,j/(airSize.x*airSize.y));
  if(p.z>=airSize.z){return;}
  let c=p+airFloor;
  let i=index(c);
  let fill=grid[i].w;
  if(fill<0. || p.y==0 || p.y==airSize.y-1){
    textureStore(churnOut,p,vec4f(0.));
    return;
  }
  let hit=f32(atomicLoad(&measures[8u+i]))/256.;
  let old=textureLoad(bubbles,p,0);
  let u=projected[i].xyz;
  // Rising bubbles follow the liquid. A crest torn off into the air
  // carries upward impulse for a short time and then falls back.
  let wet=smoothstep(.0,2.7,fill);
  let current=mix(projected[index(c-Y)].xyz,u,.48+.52*wet);
  let rise=mix(old.z*3.1-.94,.29+.57*old.y,wet);
  let q=vec3f(p)+.5-(current+vec3f(0.,rise,0.))*(DT/H);
  let prev=textureSampleLevel(bubbles,airSampler,q/vec3f(airSize),0.);
  let shear=length(u-projected[index(c-Y)].xyz);
  let injected=hit*(.36+.64*smoothstep(.21,2.8,shear));
  let fresh=max(prev.y*.952,injected);
  let lift=max(prev.z*.939,hit*clamp(.65+.16*u.y,.1,1.));
  let decay=mix(.935,.989,wet);
  let air=prev.x*decay+(1.-prev.x)*(.32*injected+.069*fresh);
  textureStore(churnOut,p,vec4f(air,fresh,lift,wet));
}
`;

export function createAeration(device,enabled) {
  const shape=enabled ? size : [1,1,1];
  const base={dimension:"3d",size:shape,format:"rgba8unorm"};
  const field=device.createTexture({...base,label:"Advected air",
    usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_SRC});
  const out=device.createTexture({...base,label:"Entrained air",
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_SRC});
  const sampler=device.createSampler({addressModeW:"repeat",minFilter:"linear",magFilter:"linear"});
  const zero=enabled && new Uint8Array(4*size[0]*size[1]*size[2]);
  return {field,view:field.createView(),out:out.createView(),sampler,count:size[0]*size[1]*size[2],
    clear() {
      if(enabled) device.queue.writeTexture({texture:field},zero,{bytesPerRow:4*size[0],rowsPerImage:rows},size);
    },
    swap(encoder){encoder.copyTextureToTexture({texture:out},{texture:field},size);},
  };
}
