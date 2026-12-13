import { createAtmosphere } from "./atmosphere.js";
import { createColumns } from "./columns.js";
import { flight } from "./cinema.js";
import { timed } from "./profile.js";
import { createSwimmer } from "./swimmer.js";
import { createMeter } from "./meter.js";
import { weatherAt } from "./weather.js";
import { createLens } from "./lens.js";
import { createBuoy } from "./buoy.js";
import { createSeaTexture, seaElapsed } from "./sea.js";
import { createSpray } from "./spray.js";
import { createVolume } from "./volume.js";
import { createWhitecaps } from "./whitecaps.js";
import { optics, view as viewShader } from "./optics.js";

export const views={
  side:{ yaw:.387, pitch:.068, radius:5.84, level:.98, follow:true },
  front:{ yaw:1.24, pitch:.105, radius:5.8, level:1.04, follow:true },
  under:{ yaw:.39, pitch:-.47, radius:5.27, level:.86 },
  slice:{yaw:0, pitch:0, radius:6.4, level:.64, slice:true},
};

export const oceanViews={
  side:{ yaw:.54, pitch:.098, radius:7.46, level:.84 },
  front:{ yaw:1.35, pitch:.127, radius:7.75, level:.86 },
  under:{ yaw:.56, pitch:-.56, radius:4.7, level:.72 },
  film:{yaw:0,pitch:0,radius:5,level:.453,film:true},
  swim:{ yaw:.79, pitch:-.108, radius:4.15, level:.134, swim:true },
  surface:{ yaw:.728, pitch:-.145, radius:5.72, level:.823, waterline:true },
};

function camera(cam,time,width,height,packet,sea,sky,elapsed) {
  // Frame the returning swash after the plunge. Keep the section aligned
  // with the tank and let manual orbits retain the same tracking point.
  const follow=Math.max(0,Math.min(1,(time-.57)/1.62));
  const settled=follow*follow*(3-2*follow);
  const {yaw,radius}=cam;
  const pitch=cam.pitch+(cam.follow ? .321*settled : 0);
  const level=cam.level-(cam.follow ? .69*settled : 0);
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const a=Math.cos(pitch), b=Math.sin(pitch);
  // Follow the centre of the break, then ease to a stop above the foam.
  const x=packet ? .19 : -2.76+9.16*(1.-Math.exp(-.59*time));
  // The split view rides the long waves. The glass crosses shorter
  // ripples, and changing the pitch still lets the user dive freely.
  const ride=cam.waterline ? sea.level(x+(radius-.14)*s*a,-(radius-.14)*c*a)
    +.035*Math.sin(packet.time*2.71) : 0;
  const film=cam.film && flight(packet.age,yaw,pitch,radius/5);
  const tangent=(film ? film.tangent : .47)*Math.max(1,1.22*height/width);
  const data=new Float32Array([
    cam.swim ? x+radius*.8 : x+radius*s*a,
    cam.swim ? level : level+radius*b+ride,
    cam.swim ? -radius*.6 : -radius*c*a,cam.slice ? -1 : packet?.time ?? time,
    -s*a,-b,c*a,tangent,
    -c,0,-s,width/height,
    -s*b,a,c*b,height,
    packet?.shift??0,packet?.width??1,packet?.height??1,packet ? 1 : 0,
    time,packet?.age??0,packet?.energy??1,packet && packet.index%2 ? -1 : 1,
    packet?.heading??0,packet?.bend??0,packet?.spread??1,0,
    sky.ambient,sky.storm,sky.wind,sky.flash,...sky.sun,sky.day,
    sky.night,elapsed,cam.quality??1,0,
  ]);
  if(film){
    data.set(film.eye,0);
    data.set(film.forward,4);
    data.set(film.right,8);
    data.set(film.up,12);
  }
  return data;
}

export function createRenderer(device,format,wave) {
  const volume=createVolume(device,wave);
  const sea=createSeaTexture(device,!!wave.getPacket);
  const uniforms=device.createBuffer({size:160,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_SRC|GPUBufferUsage.COPY_DST});
  const tex=device.createTexture({size:[256,256],format:"r8unorm",
    usage:GPUTextureUsage.COPY_DST|GPUTextureUsage.TEXTURE_BINDING});
  let seed=7623;
  const values=Uint8Array.from({length:65536},()=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed>>>24;
  });
  device.queue.writeTexture({texture:tex},values,{bytesPerRow:256},[256,256]);
  const pose=device.createBuffer({size:64,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const linear={minFilter:"linear",magFilter:"linear"};
  const resources=[{buffer:uniforms},volume.density,device.createSampler({...linear,addressModeW:"repeat"}),
    volume.material,tex.createView(),device.createSampler({...linear,addressModeU:"repeat",addressModeV:"repeat"}),volume.second,sea.view,{buffer:pose},volume.ridge,wave.wake.view,wave.wake.sampler,null,wave.current.view,wave.wake.froth,wave.air.view];
  const atmosphere=createAtmosphere(device,resources);
  const columns=createColumns(device,resources,!!wave.getPacket);
  const foam=createWhitecaps(device,resources,!!wave.getPacket,viewShader);
  resources.push(atmosphere.sky,columns.view);
  const module=device.createShaderModule({label:"Wave optics",code:optics});
  const pipeline=device.createRenderPipeline({
    layout:"auto", vertex:{module,entryPoint:"quad"},
    fragment:{module,entryPoint:"pixel",targets:[{format}]},
    depthStencil:{format:"depth24plus",depthWriteEnabled:true,depthCompare:"always"},
  });
  const buoy=wave.getPacket ? createBuoy(device,wave,resources) : null;
  let scene,meshView,groups;
  const drawSpray=createSpray(device,format,wave,resources,foam.drops);
  const lens=wave.getPacket ? createLens(device,format,resources) : null;
  const swimmer=lens && createSwimmer(device,resources);
  const measure=lens && createMeter(device,wave,lens,pose);
  let depth,last=-1,index,previous=-1,compact=false,lastView,phase=0;
  function render(encoder,target,cam) {
    const {width,height}=target;
    if(!depth || width!==depth.width || height!==depth.height) {
      lastView=null;
      depth?.destroy();
      scene?.destroy();
      scene=device.createTexture({label:"Buoy radiance and depth",size:buoy ? [width,height] : [1,1],
        format:"rgba16float",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
      meshView=scene.createView();
      groups=foam.fields.map((surface,i)=>device.createBindGroup({layout:pipeline.getBindGroupLayout(0),
        entries:[...resources,surface.createView(),foam.jets[i].createView()].map((r,binding)=>({binding,resource:r??meshView}))}));
      depth=device.createTexture({size:[width,height],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING});
    }
    const packet=wave.getPacket?.();
    if(packet) sea.update(packet.time);
    const time=packet?.time??wave.time;
    const sky=weatherAt(time,packet ? cam.climate : "sunset");
    const elapsed=seaElapsed(previous,time);
    const key=[cam.level,cam.climate,cam.swim,cam.film,cam.waterline].join("/");
    const stable=packet && key===lastView && time>previous && time-previous<.08;
    lastView=key;
    phase=stable ? phase%4+1 : 0;
    previous=time;
    const adaptive=!!packet && cam.quality<.93;
    const cacheColumns=adaptive && cam.cacheColumns!==false;
    const poseData=camera(cam,wave.time,width,height,packet,sea,sky,elapsed);
    poseData[27]=+cacheColumns;
    poseData[39]=phase;
    device.queue.writeBuffer(uniforms,0,poseData);
    const preview=adaptive && wave.time>0;
    if(last!==wave.time || index!==packet?.index || compact!==preview) {
      compact=preview;
      index=packet?.index;
      volume.update(encoder,compact);
      last=wave.time;
    }
    atmosphere.update(encoder);
    const surface=packet ? foam.update(encoder,time,elapsed) : 0;
    render.whitecaps=foam.fields[surface];
    render.spill=foam.jets[surface];
    if(cacheColumns) columns.update(encoder);
    if(buoy) {
      swimmer(encoder,cam.swim);
      buoy.prepare(encoder);
      const objects=encoder.beginRenderPass(timed(encoder,"Buoy",{
        colorAttachments:[{view:meshView,loadOp:"clear",storeOp:"store",clearValue:[0,0,0,0]}],
        depthStencilAttachment:{view:depth.createView(),depthLoadOp:"clear",depthClearValue:1,depthStoreOp:"discard"},
      }));
      buoy.draw(objects);
      objects.end();
    }
    const view=lens ? lens.prepare(encoder,target,cam,packet.time,depth) : target.createView();
    const pass=encoder.beginRenderPass(timed(encoder,"Optics & spray",{
      colorAttachments:[{view,loadOp:"clear",storeOp:"store",clearValue:[0,0,0,1]}],
      depthStencilAttachment:{view:depth.createView(),depthLoadOp:"clear",depthClearValue:1,depthStoreOp:lens ? "store" : "discard"},
    }));
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,groups[surface]);
    pass.draw(3);
    if(!cam.slice) drawSpray(pass,sky.storm);
    pass.end();
    lens?.finish(encoder,target);
    if(cam.meter && measure) return measure(encoder,uniforms,sky,packet);
  }
  render.cable=buoy?.cable;
  return render;
}
