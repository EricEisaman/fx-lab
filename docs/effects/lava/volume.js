// Density, condensed water and low-frequency incident light. The voxel
// domain covers the table at 10 cm intervals. No CPU-side texture updates.
export async function makeVolume(device, module, group, params, field, sampler) {
  const size = [48, 20, 40],
    usage = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;
  const views = [0, 1].map(() =>
    device.createTexture({ dimension: "3d", size, usage, format: "rgba8unorm" }).createView(),
  );
  const code = `
 @group(0) @binding(0) var<uniform> u:array<vec4f,12>;
 @group(0) @binding(1) var<storage,read> field:array<vec4u>;
 @group(0) @binding(2) var src:texture_3d<f32>;
 @group(0) @binding(3) var dst:texture_storage_3d<rgba8unorm,write>;
 @group(0) @binding(4) var smp:sampler;
 fn deposit(p:vec3f,l:vec4f)->f32{
   let diff=p-l.xyz;return l.w/(.14+dot(diff,diff));
 }
 fn energy(i:u32)->f32{
   let temp=f32(field[i].z&65535u)/13000.;
   return temp*temp*temp;
 }
 @compute @workgroup_size(4,4,4)
 fn main(@builtin(global_invocation_id) id:vec3u){
    let pos=(vec3f(id)+vec3f(.5))*.1-vec3f(2.4,.15,2.);
    let t=u[4].x;
    let dt=abs(u[3].w);
    let at=(vec3f(id)+vec3f(.5))/vec3f(48.,20.,40.);
    let mouse=pos-u[9].xyz;
    let wind=max(0.,-u[9].w)*exp(-dot(mouse,mouse)*2.1);
    let v=vec3f(.22*sin(pos.z*4.2+t*1.38),.53+.093*sin(pos.x*3.1+t*1.7),.12*cos(pos.x*4.7-t))+wind*u[1].xyz;
    let gas=textureSampleLevel(src,smp,at,0.);
    let rise=gas.x*.28+gas.y*.88+gas.z*.12;
    let curl=vec3f(sin(pos.z*13.+t*3.),.4*sin(pos.x*14.+pos.z*8.),-cos(pos.x*11.-t*3.1));
    let uvw=at-(v+vec3f(0.,rise,0.)+curl*(.06+.21*gas.y))*dt/vec3f(4.8,2.,4.);
    var old=textureSampleLevel(src,smp,uvw,0.);
    if(u[3].w<0. || uvw.y<.03){old=vec4f(0.);}
    let i=(id.z*2u+1u)*97u+id.x*2u+1u;
    let hot=energy(i)*.45+(energy(i-1u)+energy(i+1u)+energy(i+97u)+energy(i-97u))*.1375;
    let h=max(bitcast<f32>(field[i].x),f32(field[i].z>>16u)/5000.-.4);
    let above=pos.y-h;
    let emitting=1.-smoothstep(.0,.21,abs(above-.09));
    let boiling=f32(((field[i].w|field[i-1u].w|field[i+1u].w|field[i-97u].w|field[i+97u].w)>>8u)&255u)/255.;
    let pressure=f32(field[i].w>>16u)/1800.;
    let wet=min(2.6,boiling+pressure*.44)*emitting;
    let smoke=clamp(old.x*exp(-dt*1.31)+dt*emitting*hot*(.37+.18*sin(pos.x*9.+t)),0.,1.);
    let steam=clamp(old.y*exp(-dt*1.92)+dt*wet*3.4,0.,1.);
    let torch=deposit(pos,u[6])+deposit(pos,u[7])+deposit(pos,u[8])+deposit(pos,u[10])+deposit(pos,u[11]);
    let local=hot*exp(-max(0.,above)*2.35)+torch;
    let bounce=textureSampleLevel(src,smp,at+vec3f(.017,-.057,.011),0.).z
        +textureSampleLevel(src,smp,at-vec3f(.017,.046,.011),0.).z;
    let glow=select(.46*local+.264*bounce,local,u[3].w<0.);
    textureStore(dst,vec3i(id),vec4f(smoke,steam,glow,step(-.05,above)));
 }`;
  const shader = module(code);
  const diagnostics = await shader.getCompilationInfo();
  const failure = diagnostics.messages.find((m) => m.type === "error");
  if (failure) throw Error("Volume line " + failure.lineNum + " " + failure.message);
  const pipe = await device.createComputePipelineAsync({
    layout: "auto",
    compute: { module: shader, entryPoint: "main" },
  });
  const pairs = views.map((v, i) =>
    group(pipe, { buffer: params }, { buffer: field }, v, views[1 - i], sampler),
  );
  let live = 0;
  return {
    views,
    get live() {
      return live;
    },
    step(enc) {
      const pass = enc.beginComputePass();
      pass.setPipeline(pipe);
      pass.setBindGroup(0, pairs[live]);
      pass.dispatchWorkgroups(12, 5, 10);
      pass.end();
      live = 1 - live;
    },
  };
}
