import { createTemporal } from "./temporal.js";
import { timed } from "./profile.js";
import { view } from "./optics.js";
import { oceanField } from "./sea.js";

// Each lens cell holds a bead centroid, mass and residual film thickness.
// Gather moving beads from the previous frame before merging in this cell.
const sites=64*36;
const code=view+oceanField+/* wgsl */ `
@group(0) @binding(8) var<storage,read_write> contact:array<vec4f>;
@group(0) @binding(9) var<storage,read> stamps:array<vec4f>;
@group(0) @binding(10) var scene:texture_2d<f32>;
@group(0) @binding(11) var filmOut:texture_storage_2d<rgba8unorm,write>;
@group(0) @binding(12) var filmMap:texture_2d<f32>;

fn glassRay(uv:vec2f) -> vec3f {
  let pos=(2.*uv-1.)*vec2f(cam.aspect,-1.);
  return cam.forward+cam.tangent*(pos.x*cam.right+pos.y*cam.up);
}
const dims=vec2f(64.,36.);
fn site(cell:vec2i) -> vec4f {
  let c=clamp(cell,vec2i(0),vec2i(63,35));
  return stamps[c.y*64+c.x];
}
@compute @workgroup_size(64)
fn soak(@builtin(global_invocation_id) id:vec3u) {
  let cell=vec2i(i32(id.x%64u),i32(id.x/64u));
  let p=vec2f(cell)+.5;
  let ray=glassRay(p/dims);
  let fluid=fetchSea(cam.eye+ray*glass);
  if(fluid.liquid.x>iso) {
    contact[id.x]=vec4f(p,0.,-1.);
    textureStore(filmOut,cell,vec4f(0.));
    return;
  }
  let dt=min(.09,cam.frame.y);
  let start=stamps[id.x].w;
  let emerge=start<0.;
  let random=p+floor(cam.time*90.)*vec2f(.761,.27);
  let rain=cam.weather.y*.022+min(1.,fluid.liquid.w*fluid.region)*.94;
  var film=select(max(0.,start-dt*(.68+.54*hash(p*9.))),1.,emerge);
  var mass=0.;
  var sum=vec2f(0.);
  if(hash(random*2.7)<select(rain*dt,.074,emerge)){
    let a=hash(random.yx*3.1);
    mass=.041+.82*a*a*a;
    sum=(p+vec2f(hash(random),hash(random+31.))-.5)*mass;
  }
  // Limit travel to less than one cell per step. A larger bead accelerates
  // as it collects smaller ones. Gravity follows the camera orientation.
  for(var y=-1;y<=1;y++){for(var x=-1;x<=1;x++){
    let neighbor=cell+vec2i(x,y);
    if(any(neighbor<vec2i(0)) || any(neighbor>=vec2i(64,36))){continue;}
    let old=site(neighbor);
    let amount=max(0.,old.z-dt*(.023+.117*old.z));
    if(amount==0.){continue;}
    let speed=smoothstep(.15,1.3,old.z);
    let slide=dt*speed*vec2f(.7*sin(2.1*cam.time+old.x)-9.2*cam.right.y,9.2*cam.up.y);
    let pos=old.xy+slide;
    if(all(vec2i(floor(pos))==cell)) {
      mass+=amount;
      sum+=amount*pos;
    } else if(x==0 && y==0) {film=max(film,.24);}
  }}
  contact[id.x]=vec4f(sum/max(.000001,mass),mass,film);
  textureStore(filmOut,cell,vec4f(film));
}

struct Bead {
  @builtin(position) clip:vec4f, @location(0) offset:vec2f, @location(1) amount:f32,
}
@vertex
fn bead(@builtin(vertex_index) vertex:u32,@builtin(instance_index) i:u32) -> Bead {
  let drop=stamps[i];
  if(drop.z<=0.) {return Bead(vec4f(0.,0.,2.,1.),vec2f(0.),0.);}
  let run=smoothstep(.12,1.2,drop.z)*cam.up.y;
  let amount=smoothstep(.0,.13,drop.z);
  let r=.014*sqrt(min(2.15,drop.z));
  let uv=drop.xy/dims;
  let v=vec2f(f32(vertex&1u),f32(vertex>>1u))*2.-1.;
  let screen=uv+v*r*vec2f(1./cam.aspect,1.+min(.74,abs(run)));
  return Bead(vec4f((screen*2.-1.)*vec2f(1.,-1.),0.,1.),v,amount);
}
@fragment
fn refractDrop(v:Bead) -> @location(0) vec4f {
  let p=v.offset;
  let r=dot(p,p);
  let uv=v.clip.xy/vec2f(textureDimensions(scene));
  let bend=p*(1.-r)*vec2f(1./cam.aspect,1.)*.117;
  let a=textureSampleLevel(scene,field,uv-bend,0.).rgb;
  let b=textureSampleLevel(scene,field,uv-bend*.67,0.).rgb;
  let glint=1.-smoothstep(.03,.31,length(p-vec2f(-.22,-.41)));
  let c=mix(a,b,.45)*(.88+.14*p.y)+glint*.28+.105*smoothstep(.46,.79,r);
  return vec4f(c,.79*v.amount*(1.-smoothstep(.39,1.,r)));
}

@vertex
fn quad(@builtin(vertex_index) vertex:u32) -> @builtin(position) vec4f {
  let p=vec2f(f32((vertex<<1u)&2u),f32(vertex&2u));
  return vec4f(2.*p-1.,0.,1.);
}
@fragment
fn background(@builtin(position) pixel:vec4f) -> @location(0) vec4f {
  let size=vec2f(textureDimensions(scene));
  let uv=pixel.xy/size;
  let film=textureSampleLevel(filmMap,field,uv,0.).x;
  if(film<=0.){return vec4f(textureLoad(scene,vec2i(pixel.xy),0).rgb,1.);}
  let phase=cam.time*3.8;
  let smear=sin(uv*vec2f(44.,31.)-phase+cos(uv.yx*15.+phase));
  let texel=vec2f(1./cam.aspect,1.);
  let center=uv+smear*texel*.0047*film*film;
  var color=textureSampleLevel(scene,field,center,0.);
  if(film>.57) {
    // Smooth, centre-weighted disk keeps fine rails single on emergence.
    let radius=.0034*smoothstep(.57,1.,film);
    var sum=color*3.;
    var total=3.;
    var axis=vec2f(1.,0.);
    for(var i=1;i<=12;i++){
      let r=sqrt(f32(i)/12.);
      let w=1.5-r;
      sum+=w*textureSampleLevel(scene,field,center+texel*axis*(r*radius),0.);
      total+=w;
      axis=vec2f(-.73737*axis.x-.67549*axis.y,.67549*axis.x-.73737*axis.y);
    }
    color=sum/total;
  }
  return vec4f(color.rgb*(1.-film*.07)+vec3f(.016,.03,.044)*film,1.);
}
`;

export function createLens(device,format,resources) {
  const usage=GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC;
  const film=device.createBuffer({size:16*sites,usage});
  const previous=device.createBuffer({size:film.size,usage});
  const module=device.createShaderModule({label:"Wet lens",code});
  const compute=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"soak"}});
  const base=device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"quad"},
    fragment:{module,entryPoint:"background",targets:[{format}]}});
  const drops=device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"bead"},
    primitive:{topology:"triangle-strip"},
    fragment:{module,entryPoint:"refractDrop",targets:[{format,blend:{
      color:{srcFactor:"src-alpha",dstFactor:"one-minus-src-alpha"},
      alpha:{srcFactor:"zero",dstFactor:"one"},
    }}]}});
  const temporal=createTemporal(device,resources);
  const surface=device.createTexture({size:[64,36],format:"rgba8unorm",
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});
  const slots=[...resources.slice(0,8),{buffer:film},{buffer:film}];
  slots[11]=slots[12]=surface.createView();
  slots[13]=resources[13];
  const bind=(pipeline,keys)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
    entries:keys.map(binding=>({binding,resource:slots[binding]}))});
  slots[9]={buffer:previous};
  const sample=bind(compute,[0,1,2,5,7,8,9,11,13]);
  slots[9]={buffer:film};
  let scene,raw,views,display,level,last=-1;
  return {
    film,
    prepare(encoder,target,cam,time,depth) {
      const {width,height}=target;
      if(!scene || width!==scene.width || height!==scene.height) {
        scene?.destroy();
        scene=device.createTexture({size:[width,height],format,
          usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
        raw=scene.createView();
        views=temporal.resize([width,height],raw,depth);
        display=views.map(view=>{
          slots[10]=view;
          return {background:bind(base,[0,2,10,12]),beads:bind(drops,[0,2,9,10])};
        });
      }
      if(cam.level!==level || time<last || time-last>.4) encoder.clearBuffer(previous);
      else encoder.copyBufferToBuffer(film,0,previous,0,film.size);
      level=cam.level;
      last=time;
      const pass=encoder.beginComputePass(timed(encoder,"Glass contact"));
      pass.setPipeline(compute);
      pass.setBindGroup(0,sample);
      pass.dispatchWorkgroups(sites/64);
      pass.end();
      return raw;
    },
    finish(encoder,target) {
      const {background,beads}=display[temporal.resolve(encoder,views)];
      const pass=encoder.beginRenderPass(timed(encoder,"Lens",{colorAttachments:[
        {view:target.createView(),loadOp:"clear",storeOp:"store",clearValue:[0,0,0,1]},
      ]}));
      pass.setPipeline(base);
      pass.setBindGroup(0,background);
      pass.draw(3);
      pass.setPipeline(drops);
      pass.setBindGroup(0,beads);
      pass.draw(4,sites);
      pass.end();
    },
  };
}
