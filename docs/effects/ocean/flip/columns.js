import { timed } from "./profile.js";
import { view } from "./optics.js";
import { oceanField,columnBounds } from "./sea.js";

// Horizontal quantities shared by all coarse steps crossing one water
// column. Keep the final root solve, near glass and normals on the exact
// spectral field. A texel is 4.7 cm across, below the 14 cm fluid grid.
const size=[768,576];
const code=view+oceanField+columnBounds+/* wgsl */ `
@group(0) @binding(17) var cache:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8)
fn columns(@builtin(global_invocation_id) id:vec3u) {
  let world=((vec2f(id.xy)+.5)/vec2f(textureDimensions(cache))-.5)*mapExtent;
  let xz=localXZ(world);
  let base=swell(world).x;
  textureStore(cache,vec2i(id.xy),vec4f(base,xz.x,packetMask(xz),columnScale(base,world)));
}
`;

export function createColumns(device,resources,enabled){
  const texture=device.createTexture({label:"Spectral columns",size:enabled ? size : [1,1],format:"rgba16float",
    usage:GPUTextureUsage.STORAGE_BINDING|GPUTextureUsage.TEXTURE_BINDING});
  const mapView=texture.createView();
  if(!enabled) return {view:mapView};
  const module=device.createShaderModule({label:"Water column cache",code});
  const pipeline=device.createComputePipeline({layout:"auto",compute:{module,entryPoint:"columns"}});
  const group=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:[
    ...[0,5,7,13].map(binding=>({binding,resource:resources[binding]})),{binding:17,resource:mapView},
  ]});
  return {view:mapView,update(encoder){
    const pass=encoder.beginComputePass(timed(encoder,"Spectral columns"));
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.dispatchWorkgroups(size[0]/8,size[1]/8);
    pass.end();
  }};
}
