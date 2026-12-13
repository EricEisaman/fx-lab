import { tank } from "./seed.js";

// Keep the long gravity waves and surface drift alive between local
// overturns. Each texel stores elevation, two velocities and entrained air.
// Staggered gradients and divergence are a symplectic shallow-water step.
export const residual=/* wgsl */ `
@group(0) @binding(17) var oceanState:texture_2d<f32>;
@group(0) @binding(18) var advanced:texture_storage_2d<rgba16float,write>;
fn historyAt(c:vec2i) -> vec4f {
  let z=(c.y+N.z)%N.z;
  return textureLoad(oceanState,vec2i(clamp(c.x,0,N.x-1),z),0);
}
fn evolve(i:i32,source:vec4f) {
  let p=vec2i(i%N.x,i/N.x);
  let u=historyAt(p);
  let right=historyAt(p+X.xz);
  let left=historyAt(p-X.xz);
  let up=historyAt(p+Z.xz);
  let down=historyAt(p-Z.xz);
  let slope=vec2f(u.x-left.x,u.x-down.x);
  let ratio=DT/H;
  let v=u.yz-9.81*ratio*slope;
  let div=(right.y+up.z-u.y-u.z)-9.81*ratio*(right.x+left.x+up.x+down.x-4.*u.x);
  let height=u.x-.74*ratio*div;
  let absorption=smoothstep(.67,1.,abs(f32(p.x)/SEA.x-1.));
  let drag=1.-DT*(.135+2.6*absorption);
  let impulse=clamp(source.xy,vec2f(-2.),vec2f(2.));
  let nextV=drag*v+DT*.26*impulse;
  let level=drag*height+DT*.099*clamp(source.w,-.7,1.);
  let air=max(u.w*(1.-DT*.53),min(1.,abs(source.z)*.36));
  textureStore(advanced,p,vec4f(clamp(level,-.23,.23),clamp(nextV,vec2f(-.81),vec2f(.81)),air));
}
@compute @workgroup_size(128)
fn exchange(@builtin(global_invocation_id) id:vec3u) {
  let t=hull.age;
  let scale=smoothstep(.45,1.42,t)*(1.-smoothstep(3.,4.5,t));
  evolve(i32(id.x),surface[id.x]*scale);
}
@compute @workgroup_size(128)
fn coast(@builtin(global_invocation_id) id:vec3u) {
  evolve(i32(id.x),vec4f(0.));
}
`;

export function createCurrent(device,open) {
  const size=open ? [tank.nx,tank.nz] : [1,1];
  const texture=label=>device.createTexture({label,size,format:"rgba16float",usage:
    GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.COPY_SRC});
  const field=texture("Persistent ocean current"),next=texture("Gravity wave propagation");
  return {field,view:field.createView(),out:next.createView(),
    clear(){device.queue.writeTexture({texture:field},new Uint8Array(size[0]*size[1]*8),{bytesPerRow:size[0]*8},size);},
    swap(encoder){encoder.copyTextureToTexture({texture:next},{texture:field},size);},
  };
}
