import { fluidMaterial } from "./shaders.js";
// Depth impostors are rasterised from the solver's actual particles.
// Filtering the front intersection preserves holes, overhangs and detached drops.
const splat = `
struct Particle {p:vec4f,v:vec4f,a:vec4f,b:vec4f,c:vec4f,local:vec4f}
@group(0) @binding(0) var<uniform> u:array<vec4f,12>;
@group(0) @binding(1) var<storage,read> particles:array<Particle>;
struct V {
 @builtin(position) clip:vec4f,
 @location(0) disc:vec2f,@location(1) z:vec2f,@location(2) state:vec3f,
 @location(3) @interpolate(flat) center:vec3f,
 @location(4) @interpolate(flat) mark:vec4f
}
fn salt(i:u32)->f32{
 var n=i*747796405u+2891336453u;
 n=(n^(n>>16u))*2246822519u;
 return f32(n>>8u)/16777216.;
}
fn impactFrame(along:vec2f)->mat3x3f{
 return mat3x3f(vec3f(along.x,0.,-along.y),vec3f(0.,1.,0.),vec3f(along.y,0.,along.x));
}
fn pointVertex(n:u32,index:u32)->V{
 let p=particles[index];
 let q=p.p.xyz-u[0].xyz;
 let z=dot(q,u[3].xyz);
 let co=vec2f(dot(q,u[1].xyz),dot(q,u[2].xyz));
 let v=vec2f(dot(p.v.xyz,u[1].xyz),dot(p.v.xyz,u[2].xyz));
 let t=vec2f(u[1].w,u[2].w);
 let side=array<vec2f,4>(vec2f(1.,-1.),vec2f(1.,1.),vec2f(-1.,-1.),vec2f(-1.,1.))[n];
 let water=p.local.w==3.;
 let small=u[4].y-step((co.x*t.x/z+1.)*.5,u[4].z)<.5;
 let r=select(.027,.0091*pow(max(p.v.w,.01),.33333),water)*select(1.,.33,small);
 let axis=normalize(v+vec2f(.00001,.00001));
 let stretch=clamp(length(v)*.005,0.,.019)*select(1.,0.,small);
 var delta=axis*side.x*(r+stretch)+vec2f(-axis.y,axis.x)*side.y*r;
 var mark=vec4f(0.);
 var shape=vec3f(r,p.a.w,select(p.b.w,2.+p.c.w,(p.local.w==0.||p.local.w==5.||p.local.w>=10.)&&p.c.w>.19));
 if(!small&&(p.local.w==0.||p.local.w==5.)&&p.local.z>0.){
   let seed=salt(index);
   let along=normalize(p.local.xy+vec2f(.00001,0.));
   mark=vec4f(along,p.local.z,seed);
   let f=min(1.,p.local.z);
   let pooled=max(0.,p.local.z-1.);
   let a=.026+.019*length(p.local.xy)+.012*seed;
   let b=.015+.014*fract(seed*17.73)+.01*pooled;
   let height=clamp(.000009/(a*b),.007,.016)+.004*pooled;
   // A footprint needs scale instead of the usual radius and material UV.
   shape=mix(vec3f(.024),vec3f(a,height,b),f);
   // Bound the lobed ellipsoid in projection. The rim function below
   // satisfies |p| <= 1 + .248 + .13*|p|, so 1.44 covers every lobe.
   let basis=impactFrame(along);
   let extent=1.44*shape;
   let depth=z-.012*f*u[3].y;
   let center=(co-.012*f*vec2f(u[1].y,u[2].y))/max(.001,depth);
   let dz=extent*(basis*u[3].xyz);
   let rx=extent*(basis*u[1].xyz)-center.x*dz;
   let ry=extent*(basis*u[2].xyz)-center.y*dz;
   let halfBox=vec2f(length(rx),length(ry))/max(.001,depth-length(dz));
   delta=(center+side*halfBox)*z-co;
 }
 var clip=vec4f((co+delta)*t,z*1.003-.033,z);
 // View the actual hot interior by clipping the front half of the fluid.
 let cut=u[5].z>.5&&p.p.z>.02&&p.local.w!=1.;
 if(p.v.w<=0.||z<=.05||cut||(p.local.w==1.&&u[6].w==0.)){clip=vec4f(-2.,-2.,-1.,1.);}
 return V(clip,side,vec2f(z,shape.x),vec3f(select(p.p.w,-1.-p.p.w,water),shape.yz),q,mark);
}
@vertex fn vertex(@builtin(vertex_index) n:u32,@builtin(instance_index) index:u32)->V{
 return pointVertex(n,index);
}
@vertex fn drop(@builtin(vertex_index) n:u32,@location(0) index:u32)->V{
 return pointVertex(n,index);
}
@group(0) @binding(2) var opaqueZ:texture_depth_2d;
@fragment fn integrate(v:V)->@location(0) f32{
 let d=dot(v.disc,v.disc);
 if(d>=1.){discard;}
 let h=sqrt(1.-d)*v.z.y;
 let far=.033/(1.003-textureLoad(opaqueZ,vec2i(v.clip.xy),0));
 // The visible splat radius is larger than the equal-volume sphere.
 return max(0.,min(2.*h,far-v.z.x+h))*.32;
}
struct Output {@builtin(frag_depth) depth:f32,@location(0) value:vec4f}
// Intersect the view ray with an oblate drop in its impact frame.
// The lower half sinks into the substrate. The footprint is fixed in
// world space, including its asymmetric lobes, when the camera orbits.
fn deposit(v:V)->Output{
 let f=min(1.,v.mark.z);
 let pooled=max(0.,v.mark.z-1.);
 let seed=v.mark.w;
 let basis=impactFrame(v.mark.xy);
 let scale=vec3f(v.z.y,v.state.yz);
 let uv=(v.clip.xy/u[5].xy*2.-1.)/vec2f(u[1].w,-u[2].w);
 let ray=u[3].xyz+u[1].xyz*uv.x+u[2].xyz*uv.y;
 let origin=basis*(ray*v.z.x-v.center+vec3f(0.,.012*f,0.))/scale;
 let axis=basis*ray/scale;
 let inv=1./dot(axis,axis);
 let closest=-dot(axis,origin)*inv;
 let p=origin+axis*closest;
 if(dot(p,p)>1.44*1.44){discard;}
 let phase=seed*6.283185;
 let rim=1.+f*(.107*sin(4.4*p.x+phase)*cos(3.*p.z-phase)
        +.086*sin(5.1*p.z+2.7*p.x+phase)+.055*cos(10.*p.x-6.*p.z-phase)
        -.13*p.x);
 let d=rim*rim-dot(p,p);
 if(d<=0.){discard;}
 let reach=sqrt(d*inv);
 let z=v.z.x+closest-reach;
 let local=p-axis*reach;
 // Negative marker keeps the bank's thin profile out of the lake blur.
 let top=clamp(local.y,0.,1.);
 return Output(1.003-.033/z,vec4f(z,v.state.x,-2.-top,pooled));
}
@fragment fn fragment(v:V)->Output{
 if(v.mark.z>0.){return deposit(v);}
 let d=dot(v.disc,v.disc);
 if(d>=1.){discard;}
 let z=v.z.x-sqrt(1.-d)*v.z.y;
 return Output(1.003-.033/z,vec4f(z,v.state));
}
`;
const bilateral = `
@group(0) @binding(0) var src:texture_2d<f32>;
@group(0) @binding(1) var dst:texture_storage_2d<rgba16float,write>;
@group(0) @binding(2) var<uniform> u:array<vec4f,12>;
fn filterDepth(pos:vec2u,axis:vec2i){
 let bounds=textureDimensions(src);
 if(any(pos>=bounds)){return;}
 let ij=vec2i(pos);
 let center=textureLoad(src,ij,0);
 if(center.x==0.||u[4].y<.5){textureStore(dst,ij,center);return;}
 // Let adjacent rivulets share a surface without smoothing their outlines
 // against empty space, the lake or particles on a different ledge.
 if(center.z< -1.){
   let reach=clamp(f32(bounds.y)*u[2].w*.016/center.x,2.,18.);
   var sum=center;var weight=1.;
   for(var k=-4;k<=4;k++){
     if(k==0){continue;}
     let t=f32(k)*.25;
     let adj=textureLoad(src,clamp(ij+axis*i32(round(t*reach)),vec2i(0),vec2i(bounds)-1),0);
     if(adj.z< -1.){
       let dz=(center.x-adj.x)*28.;
       let w=exp(-dz*dz-t*t*1.6);
       sum+=adj*w;weight+=w;
     }
   }
   textureStore(dst,ij,mix(center,sum/weight,.22+.74*center.w));
   return;
 }
 let water=center.y<0.;
 let radius=clamp(f32(bounds.y)*u[2].w*select(.025,.021,water)/center.x,2.,23.);
 let inv=select(21.,32.,water);
 var sum=vec4f(0.);var norm=0.;
 for(var j=-6;j<=6;j++){
   let f=f32(j)/6.;
   let s=textureLoad(src,clamp(ij+axis*i32(round(radius*f)),vec2i(0),vec2i(bounds)-1),0);
   let dist=(center.x-s.x)*inv;
   if(s.x>.001&&s.z>= -1.&&(s.y<0.)==water&&abs(dist)<2.){
     let w=exp(-dist*dist*.65-2.*f*f);
     sum+=s*w;norm+=w;
   }
 }
 textureStore(dst,ij,sum/max(.0001,norm));
}
@compute @workgroup_size(8,8) fn smoothX(@builtin(global_invocation_id) id:vec3u){filterDepth(id.xy,vec2i(1,0));}
@compute @workgroup_size(8,8) fn smoothY(@builtin(global_invocation_id) id:vec3u){filterDepth(id.xy,vec2i(0,1));}
`;
export async function makeLiquidRender(
  device,
  module,
  group,
  params,
  particles,
  count,
  { args, report, waterOffset },
) {
  const code = module(splat);
  const depthStencil = { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" };
  const primitive = { topology: "triangle-strip" };
  const dropVertex = {
    module: code,
    entryPoint: "drop",
    buffers: [
      {
        arrayStride: 4,
        stepMode: "instance",
        attributes: [{ shaderLocation: 0, offset: 0, format: "uint32" }],
      },
    ],
  };
  const surface = (vertex) =>
    device.createRenderPipelineAsync({
      layout: "auto",
      primitive,
      vertex,
      fragment: { module: code, entryPoint: "fragment", targets: [{ format: "rgba16float" }] },
      depthStencil,
    });
  const spheres = await surface({ module: code, entryPoint: "vertex" });
  const drops = await surface(dropVertex);
  const g = group(spheres, { buffer: params }, { buffer: particles });
  const dropsGroup = group(drops, { buffer: params }, { buffer: particles });
  const blur = module(bilateral);
  const smooth = (entryPoint) =>
    device.createComputePipelineAsync({ layout: "auto", compute: { module: blur, entryPoint } });
  const x = await smooth("smoothX"),
    y = await smooth("smoothY");
  const additive = { srcFactor: "one", dstFactor: "one" };
  const integrate = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: dropVertex,
    primitive,
    fragment: {
      module: code,
      entryPoint: "integrate",
      targets: [{ format: "r16float", blend: { color: additive, alpha: additive } }],
    },
  });
  const material = (water) => {
    const final = module(fluidMaterial(water));
    return device.createRenderPipelineAsync({
      layout: "auto",
      vertex: { module: final, entryPoint: "full" },
      fragment: { module: final, entryPoint: "fluid", targets: [{ format: "rgba8unorm" }] },
      depthStencil: water ? { ...depthStencil, depthCompare: "always" } : depthStencil,
    });
  };
  const draw = await material(false),
    overlay = await material(true);
  function drawDrops(pass) {
    pass.setVertexBuffer(0, report, waterOffset);
    pass.drawIndirect(args, 12);
  }
  let integrateGroup, thicknessPass, surfaceView;
  let attachments = [],
    targets,
    xGroup,
    yGroup,
    shade,
    glaze,
    width,
    height;
  return {
    resize(w, h) {
      width = w;
      height = h;
      for (const a of attachments) a.destroy();
      const U = GPUTextureUsage;
      const make = (format, usage) => device.createTexture({ size: [w, h], format, usage });
      const rw = U.TEXTURE_BINDING | U.STORAGE_BINDING | U.RENDER_ATTACHMENT;
      attachments = [
        make("rgba16float", rw),
        make("rgba16float", rw),
        make("depth24plus", U.RENDER_ATTACHMENT),
      ];
      const [a, b, d] = attachments.map((t) => t.createView());
      surfaceView = a;
      this.background = this.opaqueDepth = integrateGroup = thicknessPass = glaze = null;
      targets = {
        colorAttachments: [{ view: a, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
        depthStencilAttachment: {
          view: d,
          depthLoadOp: "clear",
          depthClearValue: 1,
          depthStoreOp: "discard",
        },
      };
      xGroup = group(x, a, b, { buffer: params });
      yGroup = group(y, b, a, { buffer: params });
      shade = group(draw, { buffer: params }, a);
    },
    // The dry bath has no use for a second scene, depth or optical path.
    // Allocate these once on the first wet frame and keep them until resize.
    prepareWater() {
      if (glaze) return;
      const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
      const [thickness, background, opaqueDepth] = ["r16float", "rgba8unorm", "depth24plus"].map((format) => {
        const t = device.createTexture({ size: [width, height], format, usage });
        attachments.push(t);
        return t.createView();
      });
      this.background = background;
      this.opaqueDepth = opaqueDepth;
      integrateGroup = group(integrate, { buffer: params }, { buffer: particles }, opaqueDepth);
      thicknessPass = {
        colorAttachments: [{ view: thickness, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
      };
      glaze = group(overlay, { buffer: params }, surfaceView, background, opaqueDepth, thickness);
    },
    reconstruct(enc, water = false, filter = true) {
      const raster = enc.beginRenderPass(targets);
      raster.setPipeline(water ? drops : spheres);
      raster.setBindGroup(0, water ? dropsGroup : g);
      if (water) drawDrops(raster);
      else raster.draw(4, count);
      raster.end();
      if (water) {
        const thickness = enc.beginRenderPass(thicknessPass);
        thickness.setPipeline(integrate);
        thickness.setBindGroup(0, integrateGroup);
        drawDrops(thickness);
        thickness.end();
      }
      if (!filter) return;
      const pass = enc.beginComputePass();
      for (const [pipe, bg] of [
        [x, xGroup],
        [y, yGroup],
      ]) {
        pass.setPipeline(pipe);
        pass.setBindGroup(0, bg);
        pass.dispatchWorkgroups(Math.ceil(width / 8), Math.ceil(height / 8));
      }
      pass.end();
    },
    draw(pass, water = false) {
      pass.setPipeline(water ? overlay : draw);
      pass.setBindGroup(0, water ? glaze : shade);
      pass.draw(3);
    },
  };
}
