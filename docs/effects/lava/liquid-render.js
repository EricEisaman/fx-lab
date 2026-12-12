import { WATER } from "./flip.js";
import { fluidMaterial } from "./shaders.js";
// Depth impostors are rasterised from the solver's actual particles.
// Filtering the front intersection preserves holes, overhangs and detached drops.
const splat = `
struct Particle {p:vec4f,v:vec4f,a:vec4f,b:vec4f,c:vec4f,local:vec4f}
@group(0) @binding(0) var<uniform> u:array<vec4f,12>;
@group(0) @binding(1) var<storage,read> particles:array<Particle>;
struct V {@builtin(position) clip:vec4f,@location(0) disc:vec2f,@location(1) z:vec2f,@location(2) state:vec3f}
@vertex fn vertex(@builtin(vertex_index) n:u32,@builtin(instance_index) index:u32)->V{
 let p=particles[index];
 let q=p.p.xyz-u[0].xyz;
 let z=dot(q,u[3].xyz);
 let co=vec2f(dot(q,u[1].xyz),dot(q,u[2].xyz));
 let v=vec2f(dot(p.v.xyz,u[1].xyz),dot(p.v.xyz,u[2].xyz));
 let t=vec2f(u[1].w,u[2].w);
 let side=array<vec2f,6>(vec2f(-1.,-1.),vec2f(1.,-1.),vec2f(1.,1.),vec2f(-1.,-1.),vec2f(1.,1.),vec2f(-1.,1.))[n];
 let water=p.local.w==3.;
 let small=u[4].y-step((co.x*t.x/z+1.)*.5,u[4].z)<.5;
 let r=select(.027,.0091*pow(max(p.v.w,.01),.33333),water)*select(1.,.33,small);
 let axis=normalize(v+vec2f(.00001,.00001));
 let stretch=clamp(length(v)*.005,0.,.019)*select(1.,0.,small);
 let delta=axis*side.x*(r+stretch)+vec2f(-axis.y,axis.x)*side.y*r;
 var clip=vec4f((co+delta)*t,z*1.003-.033,z);
 // View the actual hot interior by clipping the front half of the fluid.
 let cut=u[5].z>.5&&p.p.z>.02&&p.local.w!=1.;
 if(p.v.w<=0.||z<=.05||cut||(p.local.w==1.&&u[6].w==0.)){clip=vec4f(-2.,-2.,-1.,1.);}
 return V(clip,side,vec2f(z,r),vec3f(select(p.p.w,-1.-p.p.w,water),p.a.w,select(p.b.w,2.+p.c.w,(p.local.w==0.||p.local.w==5.||p.local.w>=10.)&&p.c.w>.19)));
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
@fragment fn fragment(v:V)->Output{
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
 let water=center.y<0.;
 let radius=clamp(f32(bounds.y)*u[2].w*select(.025,.021,water)/center.x,2.,23.);
 let inv=select(21.,32.,water);
 var sum=vec4f(0.);var norm=0.;
 for(var j=-6;j<=6;j++){
   let f=f32(j)/6.;
   let s=textureLoad(src,clamp(ij+axis*i32(round(radius*f)),vec2i(0),vec2i(bounds)-1),0);
   let dist=(center.x-s.x)*inv;
   if(s.x>.001&&(s.y<0.)==water&&abs(dist)<2.){
     let w=exp(-dist*dist*.65-2.*f*f);
     sum+=s*w;norm+=w;
   }
 }
 textureStore(dst,ij,sum/max(.0001,norm));
}
@compute @workgroup_size(8,8) fn smoothX(@builtin(global_invocation_id) id:vec3u){filterDepth(id.xy,vec2i(1,0));}
@compute @workgroup_size(8,8) fn smoothY(@builtin(global_invocation_id) id:vec3u){filterDepth(id.xy,vec2i(0,1));}
`;
export async function makeLiquidRender(device, module, group, params, particles, size) {
  const code = module(splat);
  const depthStencil = { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" };
  const spheres = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module: code, entryPoint: "vertex" },
    fragment: { module: code, entryPoint: "fragment", targets: [{ format: "rgba16float" }] },
    depthStencil,
  });
  const g = group(spheres, { buffer: params }, { buffer: particles });
  const blur = module(bilateral);
  const smooth = (entryPoint) =>
    device.createComputePipelineAsync({ layout: "auto", compute: { module: blur, entryPoint } });
  const x = await smooth("smoothX"),
    y = await smooth("smoothY");
  const additive = { srcFactor: "one", dstFactor: "one" };
  const integrate = await device.createRenderPipelineAsync({
    layout: "auto",
    vertex: { module: code, entryPoint: "vertex" },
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
  let integrateGroup, thicknessPass;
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
        make("r16float", U.RENDER_ATTACHMENT | U.TEXTURE_BINDING),
        make("rgba8unorm", U.RENDER_ATTACHMENT | U.TEXTURE_BINDING),
        make("depth24plus", U.RENDER_ATTACHMENT | U.TEXTURE_BINDING),
      ];
      const [a, b, d, thickness, background, opaqueDepth] = attachments.map((t) => t.createView());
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
      this.background = background;
      this.opaqueDepth = opaqueDepth;
      integrateGroup = group(integrate, { buffer: params }, { buffer: particles }, opaqueDepth);
      thicknessPass = {
        colorAttachments: [{ view: thickness, loadOp: "clear", storeOp: "store", clearValue: [0, 0, 0, 0] }],
      };
      glaze = group(overlay, { buffer: params }, a, background, opaqueDepth, thickness);
    },
    reconstruct(enc, water = false) {
      const raster = enc.beginRenderPass(targets);
      raster.setPipeline(spheres);
      raster.setBindGroup(0, g);
      raster.draw(6, water ? WATER : size - WATER, 0, water ? size - WATER : 0);
      raster.end();
      if (water) {
        const thickness = enc.beginRenderPass(thicknessPass);
        thickness.setPipeline(integrate);
        thickness.setBindGroup(0, integrateGroup);
        thickness.draw(6, WATER, 0, size - WATER);
        thickness.end();
      }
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
