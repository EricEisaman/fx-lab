import { timed } from "./profile.js";
import { view } from "./optics.js";

// Reproject before the lens pass. A signed path length in history alpha
// distinguishes the two sides of the meniscus even at identical depth.
const code=view+/* wgsl */ `
@group(0) @binding(6) var<uniform> last:Camera;
@group(0) @binding(7) var current:texture_2d<f32>;
@group(0) @binding(8) var depth:texture_depth_2d;
@group(0) @binding(9) var history:texture_2d<f32>;
@vertex
fn quad(@builtin(vertex_index) vertex:u32) -> @builtin(position) vec4f {
  let p=vec2f(f32((vertex<<1u)&2u),f32(vertex&2u));
  return vec4f(2.*p-1.,0.,1.);
}
@fragment
fn resolve(@builtin(position) pixel:vec4f) -> @location(0) vec4f {
  let size=vec2i(textureDimensions(current));
  let i=vec2i(pixel.xy);
  let sample=textureLoad(current,i,0);
  let distance=textureLoad(depth,i,0)*120.;
  let side=select(-1.,1.,sample.w>.5);
  let fresh=vec4f(sample.rgb,side*distance);
  if(cam.frame.w<.5){return fresh;}
  let xy=(pixel.xy*2./vec2f(size)-1.)*vec2f(cam.aspect,-1.);
  let dir=normalize(cam.forward+cam.tangent*(cam.right*xy.x+cam.up*xy.y));
  let ray=dir*distance+select(cam.eye-last.eye,vec3f(0.),distance>=119.);
  let z=dot(ray,last.forward);
  if(z<=.025){return fresh;}
  let uv=.5+.5*vec2f(dot(ray,last.right)/last.aspect,-dot(ray,last.up))/(z*last.tangent);
  if(any(uv<=vec2f(0.)) || any(uv>=vec2f(1.))){return fresh;}
  let old=textureSampleLevel(history,field,uv,0.);
  let error=abs(old.w*side-length(ray));
  let range=.023+.023*distance;
  if(error>=range){return fresh;}
  let a=textureLoad(current,max(vec2i(0),i-vec2i(1,0)),0).rgb;
  let b=textureLoad(current,max(vec2i(0),i-vec2i(0,1)),0).rgb;
  let c=textureLoad(current,min(size-1,i+vec2i(1,0)),0).rgb;
  let d=textureLoad(current,min(size-1,i+vec2i(0,1)),0).rgb;
  let lo=min(sample.rgb,min(min(a,b),min(c,d)));
  let hi=max(sample.rgb,max(max(a,b),max(c,d)));
  let valid=clamp(old.rgb,lo,hi);
  let rejection=smoothstep(.04,.44,length(sample.rgb-old.rgb));
  let amount=mix(.66,.09,rejection)*(1.-smoothstep(.0,range,error));
  return vec4f(mix(sample.rgb,valid,amount),fresh.w);
}
`;

export function createTemporal(device,resources) {
  const prior=device.createBuffer({size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});
  const module=device.createShaderModule({label:"Temporal reconstruction",code});
  const pipeline=device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"quad"},
    fragment:{module,entryPoint:"resolve",targets:[{format:"rgba16float"}]}});
  let frames=[],groups=[],slot=0;
  return {
    resize(size,current,depth) {
      for(const f of frames) f.destroy();
      frames=[0,1].map(()=>device.createTexture({size,format:"rgba16float",
        usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING}));
      const views=frames.map(f=>f.createView());
      groups=views.map((_,i)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
        {binding:0,resource:resources[0]},{binding:2,resource:resources[2]},
        {binding:6,resource:{buffer:prior}},{binding:7,resource:current},
        {binding:8,resource:depth.createView()},{binding:9,resource:views[1-i]},
      ]}));
      return views;
    },
    resolve(encoder,views) {
      slot=1-slot;
      const pass=encoder.beginRenderPass(timed(encoder,"Temporal reconstruction",{colorAttachments:[
        {view:views[slot],loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]},
      ]}));
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,groups[slot]);
      pass.draw(3);
      pass.end();
      encoder.copyBufferToBuffer(resources[0].buffer,0,prior,0,160);
      return slot;
    },
  };
}
