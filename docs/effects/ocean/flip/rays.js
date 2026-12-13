// Secondary intersections are in metres, not screen coordinates. Sample
// the detailed mesh pass where visible, fall back to the moving collision
// profile for the hidden side or a ray that leaves the viewport.
export const secondaryRays=/* wgsl */ `
fn throughBuoy(o:vec3f,ray:vec3f,limit:f32) -> vec4f {
  let miss=vec4f(0.);
  if(cam.packet.w<.5 || limit<.002){return miss;}
  let basis=mat3x3f(buoyPose[0].xyz,buoyPose[1].xyz,buoyPose[2].xyz);
  let start=transpose(basis)*(o-buoyPose[3].xyz);
  let dir=transpose(basis)*ray;
  let axis=clamp(-dot(start.xz,dir.xz)/max(.00001,dot(dir.xz,dir.xz)),0.,limit);
  let near=start.xz+axis*dir.xz;
  if(dot(near,near)>.49){return miss;}
  let delta=start-vec3f(0.,.5,0.);
  let b=dot(delta,dir);
  let det=b*b+1.96-dot(delta,delta);
  if(det<0. || b>1.4 || b+limit< -1.4){return miss;}
  let reach=sqrt(det);
  var t=max(.005,-b-reach);
  let end=min(limit,-b+reach);
  for(var i=0;i<18 && t<=end;i++){
    let p=start+dir*t;
    let r=length(p.xz);
    let s=sectionAt(r,p.y);
    if(s.z>-.005){
      let lamp=p.y>1.395 && p.y<1.702;
      let steel=abs(p.y-1.278)<.041 || abs(p.y-.39)<.032 || p.y< -.68;
      let stripe=(p.y>.714 && p.y<.974) || (p.y>-.29 && p.y<-.245);
      var albedo=select(vec3f(.67,.054,.009),vec3f(.81,.8,.69),stripe);
      if(steel){albedo=vec3f(.092,.116,.13);}
      if(p.y>.153 && p.y<.23){albedo=vec3f(.015,.021,.023);}
      let normal=basis*vec3f(p.x*s.x/max(.001,r),s.y,p.z*s.x/max(.001,r));
      let lit=vec3f(.19,.235,.278)+light*max(.0,dot(normal,sun));
      var c=albedo*lit*cam.weather.x;
      if(lamp){c+=vec3f(1.,.28,.021)*(.62+3.1*pow(max(0.,cos(cam.time*2.71)),18.));}
      if(dot(ray,cam.forward)>.025 && dot(normal,cam.eye-(o+t*ray))>0.){
        let mesh=meshThrough(o,ray,limit);
        if(mesh.w>.0 && abs(mesh.w-t)<.14){return mesh;}
      }
      return vec4f(c,t);
    }
    t+=max(.006,-s.z*.96);
  }
  return miss;
}

// Trace against both the overturn and the spectral sea. Stop at the
// nearest object to keep an intervening wave in front of its reflection.
// Alpha is coverage. A glancing hit on a ripple only covers part of
// the reflected footprint, otherwise isolated pixels cut into the sky.
fn nextWave(o:vec3f,d:vec3f,limit:f32) -> vec4f {
  var t=.104;
  var coverage=0.;
  var hit=vec3f(0.);
  let stride=select(1,2,cam.frame.z<.9);
  for(var k=0;k<11 && t<limit;k+=stride){
    let p=o+t*d;
    if(p.y>4.8 && d.y>0.){break;}
    let v=marchSea(p);
    let opaque=smoothstep(iso-.035,iso+.31,v.liquid.x)
      *smoothstep(.10,.36,t)*smoothstep(.0,.32,limit-t);
    if(opaque>coverage){
      coverage=opaque;
      hit=p;
      if(coverage>.98){break;}
    }
    t+=max(f32(stride)*(.119+.073*f32(k)),min(.9,.38*(v.height-v.region*3.)));
  }
  if(coverage==0.){return vec4f(0.);}
  let v=fetchSea(hit);
  let volume=v.region*aeration(v.point).x;
  let white=max(swell(hit.xz).y,v.region*v.liquid.y+.67*volume);
  let c=mix(vec3f(.008,.066,.097),vec3f(.027,.142,.159),smoothstep(.0,2.,hit.y));
  let cap=vec3f(.32,.43,.49)+light*.21;
  return vec4f(mix(c,cap,smoothstep(.12,.86,white)),coverage);
}
`;
