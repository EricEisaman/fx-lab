// Timestamp writes are opt-in. The interactive player needs no extra
// device features, readbacks, or pass breaks for profiling.
const recording=new WeakMap();
export function timed(encoder,label,options={}) {
  const meter=recording.get(encoder);
  if(!meter) return {label,...options};
  const {querySet,names}=meter;
  const start=2*names.length;
  if(start+2>querySet.count) throw Error("Too many profiled passes");
  names.push(label);
  return {...options,label,timestampWrites:{querySet,beginningOfPassWriteIndex:start,endOfPassWriteIndex:start+1}};
}
export function split(pass,encoder,label) {
  if(!recording.has(encoder)) return pass;
  pass.end();
  return encoder.beginComputePass(timed(encoder,label));
}
export function profiler(device) {
  if(!device.features.has("timestamp-query")) throw Error("GPU timestamps unavailable");
  const count=256;
  const querySet=device.createQuerySet({type:"timestamp",count});
  const resolve=device.createBuffer({size:count*8,usage:GPUBufferUsage.QUERY_RESOLVE|GPUBufferUsage.COPY_SRC});
  const read=device.createBuffer({size:resolve.size,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.MAP_READ});
  return {
    begin(encoder){recording.set(encoder,{names:[],querySet});},
    async submit(encoder){
      const {names}=recording.get(encoder);
      recording.delete(encoder);
      encoder.resolveQuerySet(querySet,0,names.length*2,resolve,0);
      encoder.copyBufferToBuffer(resolve,0,read,0,names.length*16);
      device.queue.submit([encoder.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const totals={};
      try {
        const times=new BigUint64Array(read.getMappedRange());
        // Render pass timestamps can overlap on tile GPUs. Report the
        // actual span too, since adding the rows can double count work.
        totals["GPU span"]=Number(times[names.length*2-1]-times[0])/1e6;
        names.forEach((name,i)=>{
          const ms=Number(times[2*i+1]-times[2*i])/1e6;
          totals[name]=(totals[name]||0)+ms;
        });
      } finally {read.unmap();}
      return totals;
    },
  };
}
