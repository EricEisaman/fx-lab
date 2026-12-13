import { tank } from "./seed.js";

const { nx, ny, nz, h, dt, depth } = tank;
export const domain = /* wgsl */ `
const N = vec3i(${nx},${ny},${nz});
const H = ${h};
const DT = ${dt};
const SEA = vec3f(${nx/2},${depth},0);
const X = vec3i(1,0,0);
const Y = vec3i(0,1,0);
const Z = vec3i(0,0,1);
struct Drop { pos:vec3f, foam:f32, vel:vec3f, impact:f32 }
// A tiny negative z can round back up to exactly N.z in f32.
fn periodicZ(z:f32) -> f32 {
  let n=f32(N.z);
  let wrapped=z-floor(z/n)*n;
  return select(max(0.,wrapped),0.,wrapped>=n);
}
// Transpose each 128-marker tile. Adjacent lanes then target different
// cells instead of contending for the same fixed-point atomics. The
// permutation covers the last partial tile before the bounds check.
fn scatterIndex(id:u32) -> u32 {
  return (id/128u)*128u+(id%16u)*8u+(id%128u)/16u;
}
fn index(p:vec3i) -> u32 {
  let a = clamp(p.xy, vec2i(0), N.xy-1);
  return u32(a.x + N.x*(a.y + N.y*((p.z+N.z)%N.z)));
}
fn coordinate(i:u32) -> vec3i {
  let j=i32(i);
  return vec3i(j%N.x,(j/N.x)%N.y,j/(N.x*N.y));
}
`;

// The optical reconstruction refines only the volume above the trough.
export const ridgeSize=[144,48,88];
export const ridgeCoords=/* wgsl */ `
const fineSize=vec3i(${ridgeSize.join(",")});
const fineOffset=vec3f(88.,-6.,44.);
`;
