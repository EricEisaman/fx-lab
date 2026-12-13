// Local coordinates, relative to the moving spectral surface. The same
// state drives the hull collider, the visible buoy, and its reflection.
export const body=/* wgsl */ `
const anchor=vec3f(1.05,0.,.48);
const scale=.51;
// A compliant line hangs from the shackle to a fixed point at depth.
// Pull starts only as the slack is taken up.
const mooringPoint=vec3f(anchor.x,-9.6,anchor.z);
const lineLength=9.09;
fn lineForce(shackle:vec3f,v:vec3f) -> vec3f {
  let link=mooringPoint-shackle;
  let axis=normalize(link);
  let stretch=length(link)-lineLength;
  let pull=max(0.,2.8*stretch-.69*dot(v,axis))*smoothstep(-.06,.12,stretch);
  return axis*pull;
}
struct FloatState {
  pos:vec3f, age:f32,
  vel:vec3f, enabled:f32,
  tilt:vec2f, angular:vec2f,
}
// Meridional section in metres, matching buoyMesh at scale .51.
// Return the outward (radial, axial) normal and inward distance.
fn sectionAt(r:f32,y:f32) -> vec3f {
  let bottom=vec3f(.8,-.6,(.647-r)*.8+.6*(y+.128));
  let bevel=vec3f(.8,.6,(.662-r)*.8-.6*(y-.23));
  var base=vec3f(1.,0.,.66-r);
  if(bottom.z<base.z){base=bottom;}
  if(bevel.z<base.z){base=bevel;}
  if(y+.76<base.z){base=vec3f(0.,-1.,y+.76);}
  if(.36-y<base.z){base=vec3f(0.,1.,.36-y);}
  // Shaft extends into the float. Its upper end meets the gallery
  // and a narrow lantern. No collision with the open railings.
  let shaft=vec3f(.988,.155,.988*(.405-r)-.155*y);
  let tower=select(shaft,vec3f(1.,0.,.153-r),y>1.31);
  var top=vec3f(tower.xy,min(tower.z,y-.11));
  if(1.785-y<top.z){top=vec3f(0.,1.,1.785-y);}
  let lip=.047-abs(y-1.278);
  let deck=select(vec3f(1.,0.,.378-r),vec3f(0.,select(-1.,1.,y>=1.278),lip),lip<.378-r);
  if(deck.z>top.z){top=deck;}
  return select(base,top,top.z>base.z);
}
fn upAxis(tilt:vec2f) -> vec3f {
  return normalize(vec3f(tilt.x,1.,tilt.y));
}
`;

export const motion=body+/* wgsl */ `
@group(0) @binding(9) var<storage,read_write> hull:FloatState;

// Eight vertical strips sample immersed volume just beyond the fender.
// Momentum drag, hydrostatic restoring force and a compliant mooring act
// on the float. The two tilt coordinates represent pitch and roll.
@compute @workgroup_size(1)
fn floatStep() {
  let p=hull.pos;
  var immersion=0.;
  var torque=vec2f(0.);
  var flow=vec3f(0.);
  var pressureLoad=vec3f(0.);
  var pressureTorque=vec2f(0.);
  for(var i=0;i<8;i++){
    let a=f32(i)*.7853981634;
    let r=vec2f(cos(a),sin(a));
    let waterline=p+vec3f(r.x,-dot(hull.tilt,r),r.y)*.77;
    var strip=0.;
    for(var j=-4;j<=3;j++){
      let q=waterline/H+SEA+vec3f(0.,f32(j)+.5,0.);
      let cell=vec3i(floor(q));
      let k=index(cell);
      let wet=smoothstep(.15,2.7,grid[k].w);
      strip+=wet;
      let v=projected[k].xyz;
      let w=vec3f(projected[index(cell+X)].x,projected[index(cell+Y)].y,projected[index(cell+Z)].z);
      let current=.5*(v+w);
      flow+=wet*current;
      let arm=waterline-p+vec3f(0.,(f32(j)+.5)*H,0.);
      let slip=current-rigidVelocity(arm);
      // Integrate incoming momentum on the exposed side of the float.
      // Moving with the surrounding water cancels the normal load.
      let closing=clamp(-dot(slip.xz,r),0.,5.5);
      let force=-r*closing*closing*wet;
      let lift=wet*closing*clamp(slip.y,-2.,3.);
      pressureLoad+=vec3f(force.x,lift,force.y);
      pressureTorque+=arm.y*force-arm.xz*lift;
    }
    immersion+=strip;
    torque-=r*(strip-4.)/8.;
  }
  flow/=max(immersion,1.);
  let delta=p-anchor;
  let lever=-1.6*scale*upAxis(hull.tilt);
  let omega=vec3f(hull.angular.y,0.,-hull.angular.x);
  let tension=lineForce(p+lever,hull.vel+cross(omega,lever));
  let twist=cross(lever,tension);
  let mooring=(1.68+1.32*dot(delta.xz,delta.xz))*delta.xz;
  let addedMass=1.+.26*clamp(immersion/54.,0.,1.);
  let horizontal=(flow.xz-hull.vel.xz)*2.12-mooring;
  let heave=9.81*(immersion/30.5-1.)+2.35*(.71*flow.y-hull.vel.y);
  let slam=pressureLoad*vec3f(.014,.019,.014);
  var v=hull.vel+DT*(vec3f(horizontal.x,heave,horizontal.y)+tension+slam)/addedMass;
  v*=min(1.,4.7/max(length(v),.001));
  let gust=clamp(flow.xz-hull.vel.xz,vec2f(-3.),vec2f(3.));
  let moment=7.6*torque+3.1*gust+.028*pressureTorque-14.*hull.tilt-3.7*hull.angular;
  // Added rotational inertia of the submerged ballast delays the
  // reversal after the crest passes. Include the shackle moment.
  let inertia=1.29+.32*min(1.,immersion/64.);
  hull.angular+=DT*(moment+vec2f(-twist.z,twist.x))/inertia;
  hull.tilt=clamp(hull.tilt+hull.angular*DT,vec2f(-.94),vec2f(.94));
  hull.vel=v;
  hull.pos+=DT*v;
  hull.age+=DT;
}

// z is periodic. The real buoy straddles the seam even at rest.
fn armAt(p:vec3f) -> vec3f {
  let d=p-hull.pos;
  let period=H*f32(N.z);
  return vec3f(d.xy,d.z-period*round(d.z/period));
}
fn rigidVelocity(arm:vec3f) -> vec3f {
  return hull.vel+cross(vec3f(hull.angular.y,0.,-hull.angular.x),arm);
}
fn insideHull(arm:vec3f) -> bool {
  if(dot(arm,arm)>3.4){return false;}
  let axis=upAxis(hull.tilt);
  let y=dot(arm,axis);
  let shape=sectionAt(length(arm-y*axis),y);
  return shape.z>.081+.68*(1.-smoothstep(0.,.24,hull.age));
}

struct Contact { pos:vec3f, velocity:vec3f, impact:f32 }
fn hullContact(q:vec3f,v:vec3f,particle:u32) -> Contact {
  let arm=armAt((q-SEA)*H);
  if(dot(arm,arm)>3.4){return Contact(q,v,0.);}
  let axis=upAxis(hull.tilt);
  let y=dot(arm,axis);
  let radial=arm-y*axis;
  let r=length(radial);
  let wall=sectionAt(r,y);
  let depth=wall.z-.68*(1.-smoothstep(0.,.24,hull.age));
  if(depth<=0.){return Contact(q,v,0.);}
  let dir=select(radial/max(.0001,r),normalize(cross(axis,vec3f(0.,0.,1.))),r<.0001);
  let normal=dir*wall.x+axis*wall.y;
  let relativeV=v-rigidVelocity(arm);
  let approach=max(0.,-dot(relativeV,normal));
  let tangent=relativeV+approach*normal;
  // Pressure handles bulk displacement. Resolve remaining sub-cell hits
  // against the smooth profile, sending part of the impulse up the face.
  let runup=(axis-normal*wall.y)*smoothstep(-.2,.26,y);
  // Spread shallow pools towards the edge of the cambered steel decks.
  let shoulder=select(0.,max(0.,.78-dot(tangent,dir)),wall.y>.9 && y<1.38);
  let response=approach*(normal+.58*runup)-.012*tangent+dir*(5.6*DT*shoulder);
  let strike=smoothstep(.35,2.4,approach)*smoothstep(-.36,.1,y);
  // Split a hard impact into two fans running around the tower.
  // Work in the moving frame so spray inherits the buoy's momentum.
  if(strike>.48 && y>.13 && wall.x>.6) {
    let seed=particle*79u+bitcast<u32>(q.x);
    let sideways=cross(dir,axis);
    let lift=axis*min(2.9,.53*approach);
    let splash=rigidVelocity(arm)+tangent*.65+lift+normal*(.39*approach);
    let hitPos=(hull.pos+arm+normal*(depth+.044))/H+SEA;
    for(var j=0u;j<6u;j++){
      let k=seed+6u*j;
      let speed=approach*(.34+.51*rng(k))*select(-1.,1.,(j&1u)==1u);
      release(hitPos,splash+speed*sideways,.61*strike,k+1u,false);
    }
  }
  return Contact(q+normal*(depth/H),v+response,strike);
}
`;
