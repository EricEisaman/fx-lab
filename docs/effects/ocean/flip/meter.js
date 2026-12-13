import { tank } from "./seed.js";

// Reserve a staging slot only while audio or a capture needs it. Never
// block a frame waiting for a GPU read. Consume the sample after submit.
export function createMeter(device,wave,lens,transform) {
  const buffers=[];
  return function measure(encoder,uniforms,sky,packet) {
    const buffer=buffers.find(b=>b.mapState==="unmapped") ?? (buffers.length<3 && device.createBuffer({
      label:"Hydrophone",size:208,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ,
    }));
    if(!buffer) return;
    if(!buffers.includes(buffer)) buffers.push(buffer);
    encoder.copyBufferToBuffer(wave.hull,0,buffer,0,48);
    encoder.copyBufferToBuffer(wave.measures,0,buffer,48,32);
    encoder.copyBufferToBuffer(lens.film,16*(18*64+32),buffer,80,16);
    encoder.copyBufferToBuffer(transform,0,buffer,96,64);
    encoder.copyBufferToBuffer(uniforms,0,buffer,160,48);
    return async()=>{
      await buffer.mapAsync(GPUMapMode.READ);
      try {
        const data=buffer.getMappedRange();
        const pose=new Float32Array(data,160,12);
        const body=new Float32Array(data,0,12);
        const [extra,near,power,x,z]=new Uint32Array(data,48,5);
        const [,,drop,film]=new Float32Array(data,80,4);
        const source=(a,b,c)=>{
          const dx=a-pose[0],dy=b-pose[1],dz=c-pose[2];
          const distance=Math.hypot(dx,dy,dz);
          return {pan:(dx*pose[8]+dy*pose[9]+dz*pose[10])/Math.max(1,distance),distance};
        };
        // The visible shackle follows both FLIP and the spectral swell.
        const model=new Float32Array(data,96,16);
        const shackle=[0,1,2].map(i=>model[12+i]-.816*model[4+i]);
        const hull=source(...shackle);
        const hit=power ? source((x/power-.5)*tank.nx*tank.h,0,(z/power-.5)*tank.nz*tank.h) : hull;
        const motion=Math.hypot(body[4],body[5],body[6],body[10],body[11]);
        const stretch=Math.hypot(shackle[0]-1.05,shackle[1]+9.6,shackle[2]-.48)-9.09;
        return {eye:pose[1],roll:pose[9],extra,near,hull,hit,motion,stretch,shackle,sky,wet:film<0,film,drop,time:packet.time,
          energy:power/256*packet.height, weight:packet.height};
      } finally {buffer.unmap();}
    };
  };
}
