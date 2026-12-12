import { N, NX, createBath, clamp } from "./bath.js";

// Two-cell anchors couple the deterministic contact solver to a resident
// displacement field. Only changed dry cells go into the scatter queue.
export function fieldCodec() {
  const initial = createBath(),
    anchors = [],
    map = new Uint32Array(N * 2),
    previous = new Uint32Array(N);
  const packet = new Uint32Array(N + 1);
  for (const i of initial.water)
    if (!((i % NX) % 2) && !(Math.floor(i / NX) % 2)) {
      anchors.push(i);
      map[i * 2] = anchors.length;
    }
  function dry(b, i) {
    const height = Math.round(clamp((b.surface(i) + 0.25) * 0.66) * 2047);
    return (
      (i |
        (height << 13) |
        (Math.round(clamp(b.T[i] / 1.3) * 127) << 24) |
        (b.molten(i) ? 0x80000000 : 0)) >>>
      0
    );
  }
  for (const i of initial.shore) map[2 * i + 1] = previous[i] = dry(initial, i);
  for (const i of initial.water) map[2 * i + 1] = 1;
  let cursor = 0;
  function encode(b, bytes) {
    let n = 1;
    for (const i of anchors) {
      const h = Math.round(clamp((b.surface(i) + 0.128) * 2) * 255);
      packet[n++] =
        h |
        (Math.round(clamp(b.T[i] / 1.3) * 255) << 8) |
        (Math.round(127 + clamp(b.dx[i] * 205, -126, 126)) << 16) |
        (Math.round(127 + clamp(b.dz[i] * 205, -126, 126)) << 24);
    }
    const start = n;
    for (let k = 0; k < initial.shore.length && n * 4 + 4 <= bytes; k++) {
      const i = initial.shore[cursor];
      cursor = (cursor + 1) % initial.shore.length;
      const next = dry(b, i);
      if (next !== previous[i]) {
        packet[n++] = next;
        previous[i] = next;
      }
    }
    packet[0] = n - start;
    return packet.subarray(0, n);
  }
  return { map, encode, count: anchors.length };
}

export async function makeField(device, buffer, module, group, field) {
  const B = GPUBufferUsage,
    { map, encode, count } = fieldCodec();
  const input = buffer((N + 1) * 4, B.STORAGE),
    cells = buffer(map.byteLength, B.STORAGE, map),
    a = buffer(N * 16, B.STORAGE),
    b = buffer(N * 16, B.STORAGE);
  const source = `
 @group(0) @binding(0) var<storage,read> packet:array<u32>;
 @group(0) @binding(1) var<storage,read_write> cells:array<vec2u>;
 @group(0) @binding(2) var<storage,read> prev:array<vec4f>;
 @group(0) @binding(3) var<storage,read_write> next:array<vec4f>;
 @group(0) @binding(4) var<storage,read_write> surface:array<vec2u>;
 @compute @workgroup_size(64)
 fn scatter(@builtin(global_invocation_id) id:vec3u){
   if(id.x>=packet[0]){return;}
   let bits=packet[id.x+${count + 1}u];
   cells[bits&8191u].y=bits;
 }
 fn anchor(i:u32)->vec4f{
   let j=cells[i].x;
   if(j==0u){return vec4f(0.0);}
   return unpack4x8unorm(packet[j]);
 }
 fn old(i:u32,j:u32)->f32{
   return select(prev[i].x,prev[j].x,cells[j].y==1u);
 }
 @compute @workgroup_size(64)
 fn evolve(@builtin(global_invocation_id) id:vec3u){
   let i=id.x;
   if(i>=${N}u){return;}
   let record=cells[i].y;
   if(record!=1u){
     next[i]=vec4f(f32((record>>13u)&2047u)/1351.02-0.25,0.0,f32((record>>24u)&127u)/127.0,0.0);
     return;
   }
   let x=i%97u;let z=i/97u;
   var avg=vec4f(0.0); var num=0.0;
   let dx=x&1u;let dz=(z&1u)*97u;
   for(var k=0u;k<4u;k++){
     let j=i-dx-dz+2u*dx*(k&1u)+2u*dz*(k>>1u);
     if(cells[j].x>0u){avg+=anchor(j);num+=1.0;}
   }
   if(num<0.5){
     avg=vec4f(.256,.55,.498,.498);num=1.0;
   }
   avg/=num;
   let h=avg.x*.5-.128;
   let p=prev[i];
   let lap=old(i,i-1u)+old(i,i+1u)+old(i,i-97u)+old(i,i+97u)-4.0*p.x;
   let velocity=clamp((p.y+.137*lap+.2*(h-p.x))*(.4+.42*avg.y),-.024,.024);
   let level=mix(p.x+velocity,h,.52);
   next[i]=vec4f(level,velocity,avg.y,f32(pack4x8unorm(vec4f(avg.zw,0.0,0.0))));
 }
 @compute @workgroup_size(64)
 fn pack(@builtin(global_invocation_id) id:vec3u){
   let i=id.x;
   if(i>=${N}u){return;}
   let v=next[i];let bits=cells[i].y;
   let wet=bits==1u;
   let g=vec2f(next[max(1u,i)-1u].x-next[min(i+1u,${N - 1}u)].x,
               next[max(97u,i)-97u].x-next[min(i+97u,${N - 1}u)].x)*10.0;
   let n=(vec2f(127.0)+126.0*normalize(vec3f(g,1.0)).xy)/255.0;
   let h=u32(clamp((v.x+.25)*43253.1,0.0,65535.0));
   let mask=select(0u,255u,wet||(bits>>31u)>0u);
   let flow=select(32639u,u32(v.w),wet);
   surface[i]=vec2u((h>>8u)|((h&255u)<<8u)|(u32(v.z*255.0)<<16u)|(mask<<24u),pack4x8unorm(vec4f(n,0.0,0.0))|(flow<<16u));
 }`;
  const code = module(source);
  const pipeline = (entryPoint) =>
    device.createComputePipelineAsync({ layout: "auto", compute: { module: code, entryPoint } });
  const scatter = await pipeline("scatter"),
    evolve = await pipeline("evolve"),
    pack = await pipeline("pack");
  const resource = (buffer) => ({ buffer });
  const apply = group(scatter, resource(input), resource(cells));
  const pairs = [a, b].map((src, i) => {
    const dst = i ? a : b;
    const update = group(evolve, ...[input, cells, src, dst].map(resource));
    const finish = device.createBindGroup({
      layout: pack.getBindGroupLayout(0),
      entries: [
        { binding: 1, resource: resource(cells) },
        { binding: 3, resource: resource(dst) },
        { binding: 4, resource: resource(field) },
      ],
    });
    return { update, finish };
  });
  let read = 0;
  return function advance(enc, bath, bytes, reset) {
    const data = encode(bath, bytes);
    device.queue.writeBuffer(input, 0, data);
    if (reset) {
      enc.clearBuffer(a);
      enc.clearBuffer(b);
    }
    const pass = enc.beginComputePass();
    function run(p, g, n) {
      pass.setPipeline(p);
      pass.setBindGroup(0, g);
      pass.dispatchWorkgroups(Math.ceil(n / 64));
    }
    const { update, finish } = pairs[read];
    run(scatter, apply, Math.max(1, data[0]));
    run(evolve, update, N);
    run(pack, finish, N);
    pass.end();
    read = 1 - read;
    return data.byteLength;
  };
}
