// A bounded pool of companions. A split parent and companion each carry
// half the original mass, including in the pressure solve and ray volume.
// The companion's last channel is lifetime in substeps (zero = inactive).
export const refinement=/* wgsl */ `
@group(0) @binding(19) var<storage,read_write> extra:array<Drop>;
@group(0) @binding(20) var<storage,read_write> measures:array<atomic<u32>>;
fn wrapPoint(p:vec3f) -> vec3f {
  return vec3f(clamp(p.xy,vec2f(.04),vec2f(N.xy)-.04),periodicZ(p.z));
}
@compute @workgroup_size(128)
fn refine(@builtin(global_invocation_id) id:vec3u) {
  let i=id.x*3u;
  if(i>=arrayLength(&particles)){return;}
  var a=particles[i];
  var b=extra[id.x];
  if(a.pos.y<SEA.y-7. && b.impact==0.){return;}
  let arm=armAt((a.pos-SEA)*H);
  let near=dot(arm,arm)<1.86 && a.pos.y>SEA.y-4.;
  let lip=a.pos.y>SEA.y+3. && dot(a.vel,a.vel)>11.;
  let activeZone=near || lip || (a.impact>.44 && a.foam>.08);
  if(b.impact==0.) {
    if(!activeZone){return;}
    let seed=i*17u+u32(hull.age*811.);
    let dir=normalize(vec3f(rng(seed),rng(seed+1u),rng(seed+2u))-.5);
    let offset=dir*select(.17,.085,near);
    let v=driftAt((a.pos+offset-SEA)*H).xyz-driftAt((a.pos-offset-SEA)*H).xyz;
    let shear=clamp(v*.42,vec3f(-.42),vec3f(.42));
    b=Drop(a.pos+offset,a.foam,a.vel+shear,9.+floor(7.*rng(seed+3u)));
    a.pos-=offset;
    a.vel-=shear;
  } else {
    // The finer marker samples its own part of the projected field.
    let flow=driftAt((b.pos-SEA)*H);
    b.vel.y-=9.81*DT;
    b.vel=mix(b.vel,flow.xyz,.24*flow.w);
    b.pos+=b.vel*(DT/H);
    b.foam=mix(b.foam,a.foam,.18);
    b.impact-=1.;
    var delta=b.pos-a.pos;
    delta.z-=round(delta.z/f32(N.z))*f32(N.z);
    if(!activeZone || b.impact<=0. || dot(delta,delta)>.95) {
      a.pos+=delta*.5;
      a.vel=(a.vel+b.vel)*.5;
      a.foam=(a.foam+b.foam)*.5;
      b.impact=0.;
    }
  }
  if(dot(arm,arm)<4.) {
    let first=hullContact(a.pos,a.vel,i);
    a.pos=first.pos;
    a.vel=first.velocity;
    if(b.impact>0.) {
      let second=hullContact(b.pos,b.vel,i+1u);
      b.pos=second.pos;
      b.vel=second.velocity;
    }
  }
  if(b.impact>0.) {
    atomicAdd(&measures[0],1u);
    if(near){atomicAdd(&measures[1],1u);}
  }
  if(a.impact>.14 && a.pos.y>SEA.y-3.) {
    let power=min(1.,a.impact*(.13+.84*a.foam)*min(1.,.22*length(a.vel)));
    let q=a.pos/vec3f(N);
    let energy=u32(power*256.);
    atomicMax(&measures[8u+index(vec3i(wrapPoint(a.pos)))],energy);
    atomicAdd(&measures[2],energy);
    atomicAdd(&measures[3],u32(q.x*f32(energy)));
    atomicAdd(&measures[4],u32(fract(q.z+.5)*f32(energy)));
  }
  a.pos=wrapPoint(a.pos);
  b.pos=wrapPoint(b.pos);
  particles[i]=a;
  extra[id.x]=b;
}
`;
