import { secondaryRays } from "./rays.js";
import { airCoords } from "./aeration.js";
import { oceanField,cachedSea } from "./sea.js";
import { foamSurface } from "./whitecaps.js";
import { refreshSteps } from "./seed.js";
import { body } from "./float.js";
import { domain, ridgeCoords } from "./domain.js";

export const view = domain + /* wgsl */ `
struct Camera {
  eye:vec3f, time:f32, forward:vec3f, tangent:f32, right:vec3f, aspect:f32,
  up:vec3f, pixels:f32, packet:vec4f, sim:vec4f, waves:vec4f,
  weather:vec4f, solar:vec4f, frame:vec4f
}
@group(0) @binding(0) var<uniform> cam:Camera;
@group(0) @binding(1) var water:texture_3d<f32>;
@group(0) @binding(2) var field:sampler;
@group(0) @binding(3) var origin:texture_3d<f32>;
@group(0) @binding(4) var noiseMap:texture_2d<f32>;
@group(0) @binding(5) var repeatMap:sampler;
fn uvw(p:vec3f) -> vec3f {let coord=(p/H+SEA)/vec3f(N); return vec3f(coord.xy,clamp(coord.z,-.5,.5));}
fn sampleWater(p:vec3f) -> vec4f {
  return textureSampleLevel(water,field,uvw(p),0.);
}
fn edge(p:vec3f) -> f32 {
  return 1.-smoothstep(.75,1.,max(abs(p.x)/8.91,abs(p.z)/4.27));
}
fn hash(p:vec2f) -> f32 {
  return fract(52.982*.999*fract(dot(p,vec2f(.06711056,.00583715))));
}
`;

export const optics=view+body+ridgeCoords+airCoords+oceanField+cachedSea+foamSurface+secondaryRays + /* wgsl */ `
var<private> sun:vec3f;
var<private> light:vec3f;
const deep=vec3f(.002,.038,.061);

@group(0) @binding(8) var<storage,read> buoyPose:mat4x4f;
@group(0) @binding(6) var second:texture_3d<f32>;

fn noise(q:vec2f) -> f32 {
  let i=floor(q);
  let f=fract(q);
  return textureSampleLevel(noiseMap,repeatMap,(i+f*f*(3.-2.*f)+.5)/256.,0.).x;
}
fn rotate(p:vec2f) -> vec2f { return vec2f(.8*p.x+.6*p.y,.8*p.y-.6*p.x); }
fn fbm(p:vec2f) -> f32 {
  var q=p;
  var a=0.;
  var w=.52;
  for(var i=0;i<select(5,3,cam.frame.z<.9);i++){
    a+=w*noise(q);
    q=rotate(q)*2.12+23.5;
    w*=.5;
  }
  return a;
}
@group(0) @binding(16) var deck:texture_2d<f32>;
fn sky(d:vec3f) -> vec3f {
  let v=max(0.,d.y);
  let l=clamp(dot(d,sun),0.,1.);
  let rain=cam.weather.y;
  let day=cam.solar.w;
  let night=cam.frame.x;
  let cloudy=mix(vec3f(.081,.138,.22),vec3f(.022,.048,.095),v);
  let horizon=mix(vec3f(.33,.384,.486),vec3f(.46,.606,.72),day)
    +vec3f(.77,.274,.087)*pow(l,8.)*(1.-day);
  let zenith=mix(vec3f(.051,.092,.17),vec3f(.068,.206,.41),day);
  var c=mix(zenith,horizon,exp(-5.3*v));
  let uv=vec2f(.5+atan2(d.x,d.z+.000001)/6.2831853,clamp(sqrt(v),.004,.996));
  let skyData=textureSampleLevel(deck,repeatMap,uv,0.).xyz;
  // Fine wisps above the lower deck retain definition at close zoom.
  let coord=d.xz/(v+.098)-vec2f(.021,.005)*cam.time;
  var wisps=.5;
  if(cam.frame.z>=.9 || v>.03){
    wisps=.64*noise(coord*12.7)+.36*noise(rotate(coord)*31.5);
  }
  let detail=(wisps-.5)*smoothstep(.016,.117,v);
  let cover=clamp(skyData.x*(1.+.39*detail)+.26*max(0.,detail),0.,1.)*smoothstep(.002,.106,v);
  let n=.79-.55*skyData.y+.136*detail;
  let cloud=mix(vec3f(.09,.112,.156),vec3f(.41,.47,.56),skyData.y)
    +pow(l,4.)*light*(1.02-n)+vec3f(.17,.18,.2)*day;
  c=mix(c,cloud*(1.+detail*.27),cover);
  c=mix(c,cloudy*(.23+1.6*max(0.,.77-n)),rain*.96);
  c+=light*.27*skyData.z*pow(l,7.)*(1.-cover*.59)*exp(-2.3*v)*(1.-night);
  let star=hash(floor(d.xz*680./(.74+v)));
  let stars=smoothstep(.9988,1.,star)*smoothstep(.09,.4,v)*(1.-cover);
  let moon=vec3f(.54,.77,1.)*(.041*pow(l,13.)+.34*pow(l,340.)+4.*smoothstep(.99986,.99996,l));
  c=mix(c,vec3f(.003,.009,.023)+c*.045+moon*(1.-.84*cover)+stars*.49,night);
  let disk=.23*pow(l,9.)+.77*pow(l,55.)+3.36*pow(l,444.)+31.*smoothstep(.99976,.99996,l);
  c+=mix(vec3f(1.,.432,.158),vec3f(1.,.96,.79),day)*disk*(1.-.76*cover)*(1.-night)*(1.-rain);
  let lightning=pow(max(0.,dot(d,normalize(vec3f(-.66,.35,.8)))),13.);
  c+=vec3f(.37,.55,.91)*cam.weather.w*(.14+lightning*(2.45-1.6*n));
  return mix(vec3f(.025,.081,.11)*cam.weather.x,c,smoothstep(-.045,.012,d.y));
}

fn focusedLight(p:vec3f) -> f32 {
  // Project wind waves onto the submerged point along the solar ray.
  let q=p.xz+max(0.,-p.y)*sun.xz/(.84+sun.y);
  let projected=vec2f(dot(q,vec2f(.6,-.8)),dot(q,vec2f(.8,.6)));
  let elevation=textureSampleLevel(oceanMap,repeatMap,projected/23.,1,0.).x;
  let drift=q*3.1+vec2f(-1.28,.27)*cam.time+elevation*vec2f(3.6,2.1);
  let bend=vec2f(noise(drift),noise(drift.yx+37.));
  let a=noise(drift*2.7+2.6*bend);
  let b=noise(rotate(drift)*3.2-2.1*bend);
  let ridge=min(abs(a-.49),abs(b-.54));
  let focus=1.-smoothstep(.01,.13,ridge);
  return focus*focus*(.32+.68*noise(drift*.47));
}

// Accumulate bubbles already deposited by the FLIP tracers. Blue light
// penetrates farther. Local air plumes reduce contrast under impacts.
@group(0) @binding(15) var airField:texture_3d<f32>;
fn aeration(local:vec3f) -> vec4f {
  let uv=(local/H+SEA-vec3f(airFloor))/vec3f(airSize);
  return textureSampleLevel(airField,field,uv,0.);
}
fn underwater(o:vec3f,d:vec3f,t:f32,color:vec3f) -> vec3f {
  let dist=min(t,13.);
  let samples=select(8,5,cam.frame.z<.9);
  let ds=dist/f32(samples);
  var throughput=vec3f(1.);
  var haze=vec3f(0.);
  let beam=pow(max(0.,dot(d,sun)),5.);
  for(var i=0;i<samples;i++) {
    let q=o+d*(ds*(f32(i)+.5));
    let sea=fetchSea(q);
    let uv=q.xz/(H*vec2f(N.xz))+vec2f(.5,0.);
    let trail=textureSampleLevel(oceanState,repeatMap,uv,0.).w*edge(q);
    let cloud=(sea.liquid.z+9.*aeration(sea.point).x)*sea.region+trail*exp(.92*min(0.,q.y));
    let air=1.-exp(-cloud*.29);
    let loss=exp(-ds*(vec3f(.35,.149,.096)+.71*air+.06*cam.weather.y));
    let ray=focusedLight(q)*(.18+.82*beam);
    let lightDepth=exp(.41*min(0.,q.y));
    let glow=vec3f(.005,.13,.17)*(.32+1.26*ray)+air*vec3f(.11,.38,.395);
    haze+=throughput*(1.-loss)*glow*lightDepth;
    throughput*=loss;
  }
  return color*throughput+haze*sqrt(cam.weather.x+.3*cam.weather.w);
}


// Outside the simulated patch, continue into low swells at the horizon.
fn ocean(p:vec2f) -> f32 {
  let q=p-vec2f(1.7,.45)*cam.time;
  let swell=sin(dot(p,vec2f(1.27,.39))-3.61*cam.time)*.094
      +sin(dot(p,vec2f(1.96,-1.23))-4.76*cam.time+.8)*.047;
  return swell+(noise(q*.94)-.5)*.208 + (noise(rotate(q)*3.1)-.5)*.058;
}
@group(0) @binding(14) var frothState:texture_2d<f32>;
@group(0) @binding(10) var wake:texture_2d<f32>;
@group(0) @binding(11) var wakeFilter:sampler;
@group(0) @binding(9) var ridge:texture_3d<f32>;
fn crestDensity(s:SeaSample) -> f32 {
  let uv=(s.point*(2./H)+fineOffset)/vec3f(fineSize);
  let clearance=min(uv,1.-uv);
  let m=min(clearance.x,min(clearance.y,clearance.z));
  if(m<=.03 || s.region<.45 || cam.sim.y<=0. || cam.sim.y>=2.5){return s.liquid.x;}
  // Resolve sub-cell features as the jet separates. During approach
  // the undeformed seed would pin the leading edge to its ripples.
  let gain=(1.-smoothstep(2.,2.5,cam.sim.y))*smoothstep(.03,.13,m)*smoothstep(.45,.94,s.region)*smoothstep(.0,.24,cam.sim.y);
  let fine=textureSampleLevel(ridge,field,uv,0.).x;
  let aeration=smoothstep(.04,.65,s.liquid.y);
  return mix(s.liquid.x,min(1.45,fine)*(1.-.26*aeration),gain*(.37+.39*aeration));
}
fn tankDensity(p:vec3f) -> f32 {
  let blend=edge(p);
  if(blend>=1.){return sampleWater(p).x;}
  let outer=ocean(p.xz);
  // Blend elevation, not two disconnected density surfaces. Letting both
  // isosurfaces coexist at the border can leave floating slivers of water.
  let base=clamp(iso+(outer-p.y)/.35,0.,1.);
  if(blend<=.001){return base;}
  let inside=sampleWater(vec3f(p.x,(p.y-outer*(1.-blend))/max(.18,blend),p.z)).x;
  return mix(base,inside,smoothstep(0.,.26,blend));
}
fn density(p:vec3f) -> f32 {
  if(cam.packet.w>.5){return crestDensity(fetchSea(p));}
  return tankDensity(p);
}
fn relative(p:vec3f, sign:f32) -> f32 {
  if(cam.packet.w>.5) {
    let sea=fetchSea(p);
    return (spillDensity(p,sea,crestDensity(sea))-iso)*sign;
  }
  return (tankDensity(p)-iso)*sign;
}

// Both air-to-water and water-to-air crossings use the same volume.
// Compound surfaces such as the roof of a tube can have several roots.
fn trace(o:vec3f,d:vec3f,sign:f32) -> vec3f {
  var bulk=0.;
  var column=0.;
  var t=.004;
  var prev=0.;
  for(var i=0;i<168;i++) {
    let p=o+t*d;
    if((p.y>5.5 && d.y>=0.) || (p.y< -2.6 && d.y<=0.) || t>120.){break;}
    var sample=vec4f(0.);
    var boundary=0.;
    var amount=0.;
    var nearSheet=false;
    var skip=0.;
    var plume=0.;
    if(cam.packet.w>.5) {
      let sea=marchSea(p);
      sample=sea.liquid;
      boundary=sea.region;
      let liquid=crestDensity(sea);
      amount=spillDensity(p,sea,liquid);
      nearSheet=amount!=liquid;
      // Refine nearby sheets at cell scale. In open water take larger
      // steps in proportion to clearance from the evolving FFT surface.
      let local=sea.point;
      if(sign>0. && sea.region>.08 && cam.sim.y>0. && local.y<3.36 && local.y> -1.4) {
        let air=aeration(local);
        if(air.x>.024) {
          let shade=aeration(local+sun*.21);
          let scatter=air.x*(1.-.53*shade.x);
          plume=scatter*(2.5+3.1*air.y)*(.63+.37*air.w);
        }
      }
      let limit=sea.region*vec2f(2.1,4.2)+.18;
      let vertical=max(-sea.height-limit.x,sea.height-limit.y);
      let distance=max(max(abs(local.x)-9.,abs(local.z)-4.3),vertical*.34);
      let stride=clamp(abs(sea.height)*.53,.075,1.3);
      skip=select(stride,min(stride,max(distance,0.)),cam.packet.z>.001);
      if(t>18.){skip=max(skip,min(1.3,.014*t));}
    } else {
      let outside=max(abs(p.x)-8.91,abs(p.z)-4.27);
      if(outside>.05 && dot(p.xz,d.xz)>0. && t>7.){
        if(p.y*d.y<0.){return vec3f(max(t,-o.y/d.y),column,bulk);}
        break;
      }
      sample=sampleWater(p);
      boundary=edge(p);
      amount=sample.x;
      if(boundary<1.){amount=tankDensity(p);}
      skip=outside-.02;
    }
    let a=(amount-iso)*sign;
    if(a>=0.) {
      for(var j=0;j<6;j++){
        let mid=(prev+t)*.5;
        if(relative(o+mid*d,sign)>0.){t=mid;}else{prev=mid;}
      }
      return vec3f((prev+t)*.5,column,bulk);
    }
    prev=t;
    let upper=cam.packet.w>.5 && cam.sim.y>.0 && boundary>.6 && p.y>.45 && sign>0. && amount>.027;
    // At grazing incidence a ray can run along the face for metres.
    // Reserve fine steps for the nearby lip and keep enough range to
    // find the next wave beyond it within the fixed march budget.
    let refine=max(.017+.003*min(t,10.),-a*.164);
    let step=select(max(skip,clamp(-a*.363,.041,select(.14,.071,upper))),
       refine,nearSheet && i<108);
    // A sub-grid sheet contains both liquid and air. Accumulate its
    // scattering even along rays where it falls below the opaque isosurface.
    let fringe=smoothstep(.072,.39,sample.x)*smoothstep(.075,.6,sample.y);
    let impactCloud=smoothstep(.25,3.8,sample.z)*smoothstep(.1,2.4,sample.w);
    let content=select(sample.w*.009+fringe*.26+.89*impactCloud,sample.z*.096,sign<0.);
    bulk+=min(.14,step)*boundary*plume;
    column+=min(step,.14)*boundary*content;
    t+=step;
  }
  if(cam.packet.w>.5 && d.y*sign<0. && t>14.){
    return vec3f(min(119.,max(t,-o.y/d.y)),column,bulk);
  }
  return vec3f(1000.,column,bulk);
}

fn normalAt(p:vec3f) -> vec3f {
  let x=vec3f(.108,0,0);
  let g=vec3f(
    density(p-x)-density(p+x),
    density(p-x.yxz)-density(p+x.yxz),
    density(p-x.zyx)-density(p+x.zyx));
  return normalize(g+vec3f(0.,.0001,0.));
}
fn sheetNormal(p:vec3f,w:f32,level:f32,n:vec3f,s:vec4f) -> vec3f {
  // Use the swell's tangent plane across one cell. Differencing the FFT
  // again at this scale amplifies half-float steps in the sun reflection.
  let dx=vec3f(foamStep,0.,0.);
  let dz=dx.zyx;
  let slope=foamStep*n.xz/max(.33,n.y);
  let x=spillDistance(p-dx,level-slope.x,spillState(p.xz-dx.xz),w)
       -spillDistance(p+dx,level+slope.x,spillState(p.xz+dx.xz),w);
  let z=spillDistance(p-dz,level-slope.y,spillState(p.xz-dz.xz),w)
       -spillDistance(p+dz,level+slope.y,spillState(p.xz+dz.xz),w);
  let y=spillDistance(p-dx.yxz,level-foamStep,s,w)-spillDistance(p+dx.yxz,level+foamStep,s,w);
  return normalize(vec3f(x,y+.0001,z));
}
fn detail(q:vec3f) -> vec2f {
  var uv=q.xz+q.y*vec2f(.73,-.37);
  var r=vec2f(0.);
  var a=1.;
  for(var i=0;i<select(4,3,cam.frame.z<.9);i++){
    let p=uv*7.9;
    let v=vec2f(noise(p),noise(p+90.2))-.5;
    r+=a*v;
    uv=rotate(uv)*2.17 + .031*v;
    a*=.61;
  }
  return r;
}

// Irregular, hollow foam cells with a bright edge. Fade their contrast
// before the radius falls below the pixel footprint at distance.
fn airCells(uv:vec2f,footprint:f32) -> vec2f {
  let pos=uv*24.;
  let id=floor(pos);
  let center=.21+.58*vec2f(hash(id*2.7),hash(id.yx*4.44+87.));
  let p=fract(pos)-center;
  let radius=.082+.143*hash(id*1.16+9.);
  let d=length(p);
  let aa=clamp(footprint*12.,.018,.21);
  let hole=1.-smoothstep(radius-aa,radius+aa,d);
  let ring=(1.-smoothstep(.0,.043+aa,abs(d-radius)))*(.6-2.*p.y);
  return vec2f(hole,ring)*(1.-smoothstep(.005,.017,footprint));
}
fn froth(q:vec3f) -> f32 {
  return .58*fbm(21.*(q.xz+q.y*vec2f(-.56,1.22)))+.42*fbm(53.*(q.xy+q.z*vec2f(.77,.21)));
}
@group(0) @binding(12) var objects:texture_2d<f32>;

// Reproject a bent ray into the linear buoy pass. Start at its closest
// approach to the tower, then solve for the actual front depth twice.
// Alpha is path length from the water interface, zero means a miss.
fn meshThrough(o:vec3f,ray:vec3f,limit:f32) -> vec4f {
  let miss=vec4f(0.);
  if(cam.packet.w<.5 || dot(ray,cam.forward)<.025){return miss;}
  let delta=buoyPose[3].xyz-o;
  let up=buoyPose[1].xyz;
  let planar=ray-up*dot(ray,up);
  let t=clamp(dot(delta,planar)/max(.001,dot(planar,planar)),.0,limit);
  let near=t*ray-delta;
  let axial=dot(near,up);
  if(length(near-up*axial)>.96 || axial>2.65 || axial< -1.84){return miss;}
  let start=o-cam.eye;
  let b=dot(start,ray);
  let lateral=dot(start,start)-b*b;
  let size=vec2f(textureDimensions(objects));
  var distance=t;
  var color=vec3f(0.);
  for(var i=0;i<3;i++){
    let q=start+ray*distance;
    let clip=vec2f(dot(q,cam.right)/cam.aspect,-dot(q,cam.up));
    let uv=.5+.5*clip/(max(.001,dot(q,cam.forward))*cam.tangent);
    if(any(uv<vec2f(0.)) || any(uv>=vec2f(1.))){return miss;}
    let v=textureLoad(objects,vec2i(uv*size),0);
    if(v.w<=0.){return miss;}
    let next=sqrt(max(.0,v.w*v.w-lateral))-b;
    if(next<.002 || next>limit+.085 || (i==2 && abs(next-distance)>.16)){return miss;}
    distance=next;
    color=v.rgb;
  }
  return vec4f(color,distance);
}

fn shade(o:vec3f,d:vec3f,t:f32,side:f32) -> vec3f {
  let wet=side<0.;
  if(t>120.){
    if(wet){return underwater(o,d,t,deep);}
    return sky(d);
  }
  let p=o+t*d;
  var blend=edge(p);
  var samplePos=p;
  var caps=0.;
  var level=0.;
  if(cam.packet.w>.5){
    let oceanSample=swell(p.xz);
    let sea=atSeaLevel(p,oceanSample.x);
    blend=sea.region;
    samplePos=sea.point;
    caps=oceanSample.y;
    level=sea.height;
  } else {
    samplePos.y=(p.y-(1.-blend)*ocean(p.xz))/max(.18,blend);
  }
  let data=sampleWater(samplePos);
  // Sample the wind ripples and the overturning sheet independently.
  // Interpolating their coordinates sweeps the texture backwards at the
  // patch boundary as the next crest enters, especially on long runs.
  let wind=p-vec3f(.48,0.,.05)*cam.time;
  let anchor=select(mix(p,samplePos,blend),samplePos,cam.packet.w>.5);
  let local=anchor+textureSampleLevel(origin,field,uvw(samplePos),0.).xyz*blend;
  let other=anchor+textureSampleLevel(second,field,uvw(samplePos),0.).xyz*blend;
  let phase=.5-.5*cos(3.14159265*cam.sim.x/(DT*${refreshSteps}.));
  let open=(1.-blend)*cam.packet.w;
  var w=vec2f(0.);
  var large=vec2f(0.);
  if(open<1.) {
    w=mix(detail(local),detail(other),phase);
    large=mix(detail(local*.44),detail(other*.44),phase);
  }
  let turbulent=smoothstep(.025,.62,data.y)*blend;
  let weight=foamWeight(p.xz,blend)*cam.packet.w;
  var jet=vec4f(0.);
  var lip=0.;
  if(weight>0.) {jet=spillState(p.xz);}
  let activeSheet=jet.x+jet.z>.004;
  var n=normalAt(p-vec3f(0.,select(0.,level,activeSheet),0.));
  if(activeSheet) {
    let influence=smoothstep(.004,.046,jet.x+jet.z*3.);
    n=normalize(mix(n,sheetNormal(p,weight,level,n,jet),influence));
    lip=smoothstep(.008,.088,level)*weight;
  }
  let offset=vec3f(.12,.18,.13);
  var ripple=vec2f(0.);
  if(open<1.){ripple=mix(detail(local*2.7+offset),detail(other*2.7+offset),phase);}
  if(open>0.) {
    w=mix(w,detail(wind),open);
    ripple=mix(ripple,detail(wind*2.7+offset),open);
  }
  // Capillary highlights follow the sheet over the slower water below.
  let moving=p.xz-lipVelocity*cam.time;
  if(lip>0.) {
    let parcel=vec3f(moving.x,level,moving.y);
    w=mix(w,detail(parcel),lip);
    ripple=mix(ripple,detail(parcel*2.7+offset),lip);
  }
  let fine=vec3f(w.x,.57*w.x+.59*w.y,w.y)+.61*vec3f(ripple.y,ripple.x,-ripple.x);
  let slope=1.-abs(n.y);
  let folded=vec3f(large.y,large.x,-.7*large.y);
  n=normalize(n+fine*(.8+.2*cam.weather.z)*(.106-.036*cam.packet.w+.112*blend+.16*turbulent+.14*lip)
    +folded*(.046+.228*slope)*blend);
  n*=side;
  n=normalize(n-d*max(0.,dot(d,n)+.012));
  let cosine=clamp(dot(n,-d),0.,1.);
  let reflected=reflect(d,n);
  let transmitted=refract(d,n,select(.7502,1.333,wet));
  let tir=dot(transmitted,transmitted)<.01;
  let f=select(.0204+.9796*pow(1.-select(cosine,max(0.,dot(-n,transmitted)),wet),5.),1.,tir);
  var grain=.5;
  if(open<1.){grain=mix(froth(local),froth(other),phase);}
  let bubbles=data.z+.63*sampleWater(samplePos-side*n*.137).z;
  let churn=1.-exp(-(.131*bubbles+.011*data.w));
  let frothy=max(data.y*.96,churn);
  // Broad streaks and small openings in the foam share the same two
  // reference fields as the capillary normals, including after impact.
  var streak=.5;
  if(open<1.) {
    let a=fbm(4.5*(local.xz+local.y*vec2f(.75,-.53)));
    let b=fbm(4.5*(other.xz+other.y*vec2f(.75,-.53)));
    streak=mix(a,b,phase);
  }
  let footprint=2.*cam.tangent*t/(cam.pixels*max(.17,cosine));
  let islands=(grain-.5)*.74+(streak-.49)*.66;
  let farCap=.09*smoothstep(.64,1.,caps)*(1.-foamExtent(p.xz))*open;
  var foam=max(smoothstep(.148,.84,frothy*(1.01+islands*1.74)+islands*.45)*blend,farCap);
  var cellUV=mix(local.xz+.66*local.y,other.xz+.66*other.y,phase);
  var whitewater=vec4f(0.);
  var cover=0.;
  var speckle=0.;
  if(weight>0.) {
    whitewater=foamState(p.xz);
    let folding=smoothstep(.006,.026,jet.z)*smoothstep(-.06,.87,-jet.w);
    if(whitewater.x>.004 || folding>.002) {
      let parcel=p.xz-whitewater.zw-meanDrift*cam.time;
      let cells=(noise(rotate(parcel)*vec2f(37.,22.))-.5)*(1.-smoothstep(.016,.047,footprint));
      let bubbles=noise(parcel*101.+cells*1.2)-.5;
      let fine=noise(rotate(parcel)*238.+bubbles*.76)-.5;
      speckle=bubbles*(1.-smoothstep(.006,.025,footprint))+
        fine*(1.-smoothstep(.002,.009,footprint));
      let wetFilm=smoothstep(.035,.68,whitewater.x*(1.+cells*1.1+speckle*.86));
      let tearing=noise(moving*vec2f(12.,38.));
      let breaking=folding*(.12+.27*whitewater.x+.16*lip)*(.38+1.24*tearing);
      cover=weight*clamp((1.-.56*lip)*(.22*wetFilm+.2*whitewater.y)+breaking,0.,.78);
      foam=max(foam,cover);
    }
  }
  var rafts=0.;
  var fresh=0.;
  // Old foam drifts on the connected surface while the next cap
  // overturns above it. Ease the final tracer out after the solver stops.
  if(cam.packet.w>.5 && cam.sim.y>.0 && cam.sim.y<5.45) {
    let tail=max(0.,cam.sim.y-4.5);
    let extent=vec2f(N.xz)*H;
    let uv=p.xz/extent+vec2f(.5,0.);
    let drift=textureSampleLevel(wake,wakeFilter,uv,0.).zw;
    let residue=textureSampleLevel(wake,wakeFilter,uv-tail*.62*drift/extent,0.);
    let mask=edge(p)*(1.-smoothstep(3.76,5.45,cam.sim.y));
    let age=smoothstep(.32,1.53,cam.sim.y);
    let layers=textureSampleLevel(frothState,wakeFilter,uv-tail*.62*drift/extent,0.);
    let displaced=p.xz-layers.zw-tail*.62*drift;
    let turbulentUV=displaced*vec2f(2.9,3.8);
    fresh=layers.x*mask;
    rafts=layers.y*mask;
    cellUV=mix(cellUV,displaced,smoothstep(.02,.29,rafts+fresh));
    let shear=fbm(turbulentUV+1.4*vec2f(residue.y,streak));
    let filament=residue.x*(.74+.68*abs(residue.y))*(.72+1.88*islands);
    let broken=smoothstep(.017,.22,filament+min(.21,residue.x)*(shear-.5)*2.87);
    let patches=broken*mask*(.2+.67*age)*(.78+.36*grain);
    let lace=smoothstep(.35,.68,shear+.2*grain+.31*abs(residue.y));
    let drained=smoothstep(.019,.22,rafts)*(.21+.65*lace);
    foam=max(foam,max(patches*(.37+.69*shear),drained+.49*smoothstep(.045,.27,fresh)));
    foam=clamp(foam,0.,1.);
  }
  if(blend>.04 && cam.sim.y>0.) {
    let air=aeration(samplePos);
    foam=max(foam,blend*smoothstep(.065,.65,air.x*(.52+1.63*grain)));
  }
  let glare=clamp(dot(reflected,sun),0.,1.);
  var c=vec3f(0);
  if(wet) {
    let shaft=fbm((d.xz+sun.xz*d.y)*11.+cam.time*.15);
    var far=deep+vec3f(.009,.17,.19)*(max(reflected.y+.18,0.)+pow(shaft,3.)*1.13);
    var up=sky(transmitted)*vec3f(.54,.91,1.);
    if(!tir) {
      let object=throughBuoy(p,transmitted,7.);
      let wave=nextWave(p+n*(-.045),transmitted,select(5.,object.w,object.w>0.));
      if(object.w>0.){up=object.rgb;}
      up=mix(up,wave.rgb,wave.w);
    }
    if(f>.07){
      let mirror=throughBuoy(p,reflected,5.);
      if(mirror.w>0.){
        far=mix(far,mirror.rgb,exp(-vec3f(.82,.37,.31)*mirror.w));
      }
    }
    c=mix(up,far,f);
    let filmLight=vec3f(.186,.5,.534)*(.15+grain+streak*.62);
    c=mix(c,filmLight,foam);
    c=underwater(o,d,t,c);
    c+=vec3f(.015,.13,.115)*pow(shaft,3.)*smoothstep(.08,1.2,d.y);
  } else {
    // Optical path towards the light, including the self-shadow of the lip.
    var thickness=0.;
    var occlusion=0.;
    let stride=select(1,2,cam.frame.z<.9);
    for(var i=0;i<10;i+=stride){
      let step=f32(stride);
      let r=.09+.028*f32(i*i);
      let h=(.056*f32(i)+.028*step)*step;
      let s=sampleWater(samplePos+r*sun).x;
      thickness+=h*s;
      occlusion+=.1*step*sampleWater(samplePos+vec3f(0,r,0)).x;
    }
    let illumination=exp(-thickness*1.45*blend);
    let ambient=exp(-occlusion*3.1*blend);
    let extinction=vec3f(2.57,.685,.666)+vec3f(.4,.55,.37)*churn;
    let transmission=exp(-thickness*extinction);
    let scatterAngle=clamp(dot(transmitted,sun),0.,1.);
    let scatterGain=mix(.57,1.12,smoothstep(.22,.78,streak+.18*w.x));
    let shallow=vec3f(.035,.136,.112)*transmission*scatterGain*(.068+1.86*pow(scatterAngle,7.));
    var scatter=deep*.32+ambient*vec3f(.002,.021,.032)
        +blend*shallow*(.22+smoothstep(-.22,1.8,p.y)*1.6);
    // Follow the bent ray inside the crest. A second interface can
    // admit sky or reflect internally before absorption hides the view.
    var optical=0.;
    var inside=iso+.035;
    // Outside the overturn, a bent ray enters the deep spectral sea.
    // Avoid tracing a nonexistent back surface, retaining hull refraction.
    let budget=select(15,0,cam.packet.w>.5 && blend<=.001);
    if(budget==0){optical=3.69;}
    for(var k=1;k<=budget;k+=select(1,2,cam.frame.z<.9 && k>4)){
      let r=.066*f32(k)+.012*f32(k*k);
      let q=samplePos+r*transmitted;
      var a=sampleWater(q).x;
      // Include the spectral elevation in the return crossing, even
      // when a thin sheet sits above an air pocket.
      if(cam.packet.w>.5 && k<=8 && blend>.001){a=density(p+r*transmitted);}
      if(a<iso){
        optical=mix(optical,r,clamp((inside-iso)/max(.001,inside-a),0.,1.));
        break;
      }
      inside=a;
      optical=r;
    }
    var back=-n;
    if(blend>.001 && optical<3.6){back=normalAt(p+optical*transmitted);}
    let emerge=refract(transmitted,-back,1.333);
    let lobe=pow(max(0.,dot(emerge,sun)),24.);
    // Extinction on both legs of a lit sheet. The green window is
    // strongest near a thin backlit crest and closes with optical depth.
    let path=exp(-max(.08,optical)*extinction)*smoothstep(.65,1.,blend);
    let facing=pow(clamp(dot(d,sun),0.,1.),4.);
    let high=smoothstep(.04,1.64,p.y)*blend;
    let gate=high*(.21+.79*facing)*(1.-.86*cam.weather.y)*(1.-.65*foam);
    let bodyLight=exp(-extinction*(.71*thickness+.29*optical));
    let diffuseSky=vec3f(.019,.121,.092)*(.62+.89*scatterGain)*gate;
    scatter+=diffuseSky*bodyLight*(1.-.83*churn);
    scatter*=1.-.32*smoothstep(1.7,3.54,optical)*smoothstep(.62,2.4,thickness)*blend;
    let emergeWeight=smoothstep(-.05,.26,emerge.y)*smoothstep(.61,.91,dot(back,transmitted))
      *(1.-smoothstep(2.2,3.55,optical));
    var backlight=path*vec3f(.007,.044,.061);
    if(emergeWeight>0. && blend>.65) {
      backlight=mix(backlight,path*(sky(emerge)*vec3f(.37,.69,.66)+lobe*light*.4),emergeWeight);
    }
    var paintTransmission=0.;
    if(cam.packet.w>.5 && foam<.997) {
      // The object can be immersed, or behind a second water/air
      // crossing. Only liquid path length contributes to extinction.
      var obj=throughBuoy(p,transmitted,min(2.4,optical));
      var lengthInWater=obj.w;
      if(obj.w==0. && optical<1.53 && dot(emerge,emerge)>.5) {
        obj=throughBuoy(p+optical*transmitted,emerge,6.);
        lengthInWater=optical;
      }
      if(obj.w>0.) {
        let absorption=exp(-lengthInWater*(vec3f(1.11,.39,.33)+churn*.54));
        let clarity=exp(-lengthInWater*(.43+1.86*churn))*(1.-.48*foam);
        paintTransmission=clarity;
        backlight=mix(backlight,obj.rgb*absorption,clarity);
      }
    }
    // Near the horizon a footprint covers both distant waves and sky.
    // Filter that transition before weighting it by the Fresnel term.
    var env=sky(reflected);
    if(cam.packet.w>.5) {
      let horizon=vec3f(.157,.217,.279)+light*(.32*pow(glare,9.)+.52*pow(glare,69.));
      env=mix(mix(deep,horizon,smoothstep(-.38,.043,reflected.y)),env,
        smoothstep(.015,.23,reflected.y));
    }
    var reflection=env;
    var contact=0.;
    if(cam.packet.w>.5) {
      let foot=buoyPose[3].xyz;
      let up=buoyPose[1].xyz;
      let q=p-foot;
      // Use the same tapered profile as the solver. Shade the narrow
      // contact zone and collect broken air pockets in agitated water.
      let h=dot(q,up);
      let gap=-sectionAt(length(q-h*up),h).z;
      contact=1.-smoothstep(.0,.21,gap);
      let agitation=clamp(.24+1.25*frothy*blend+.35*slope,0.,1.);
      let edgeFoam=smoothstep(.06,.85,contact*agitation+islands*1.17);
      foam=max(foam,contact*edgeFoam);
      // Use the same radiance and depth as transmission, while
      // suppressing rays blocked by a second stretch of water.
      let image=throughBuoy(p,reflected,7.);
      if(image.w>0.) {
        let visibility=smoothstep(.015,.18,image.w)*(1.-.49*foam);
        let tint=mix(image.rgb,vec3f(.013,.047,.061),.18+.15*turbulent);
        reflection=mix(reflection,tint,.93*visibility);
      }
      let relevant=cam.frame.z>=.9 || f>.105 || image.w>0. || slope>.41;
      if(relevant && t<18. && foam<.95 && (reflected.y<.49 || blend>.06 || image.w>0.)){
        let other=nextWave(p+.06*n,reflected,select(5.,image.w,image.w>0.));
        if(other.w>0.){
          let visibility=mix(.37,.83,blend)*(1.-smoothstep(10.,18.,t));
          reflection=mix(reflection,other.rgb,visibility*other.w);
        }
      }
    }
    let refractedSun=light*path*pow(max(0.,dot(transmitted,sun)),54.);
    c=mix((scatter+refractedSun*.48)*(1.-.84*paintTransmission)+backlight,reflection,f);
    c+=vec3f(.002,.03,.021)*pow(max(0.,dot(-n,sun)),3.)*illumination;
    // A rough sun path on wind facets, strongest on a grazing face.
    c+=light*(pow(glare,410.)*1.1+pow(glare,94.)*.23)*illumination;
    let rim=pow(1.-cosine,2.)*(.04+.12*slope);
    c+=reflection*rim*(.25+.75*illumination);
    let white=vec3f(.29,.335,.37)*ambient+vec3f(.043,.079,.094)
      +light*(.12+.68*max(0.,dot(sun,n)))*illumination;
    let diffuse=vec3f(.04,.188,.161)*(.14+.86*illumination)*churn*blend;
    let subsurfaceFoam=sampleWater(samplePos-n*.18).y;
    let backscatter=vec3f(.094,.19,.198)*max(0.,subsurfaceFoam)*blend;
    var cap=white*(.13+1.57*grain+.26*fresh);
    if(lip>0.) {
      let thin=1.-smoothstep(.005,.035,jet.z);
      let lit=lip*(.17+.54*facing)*(.47+.53*thin)*(1.-f);
      c+=vec3f(.004,.044,.043)*lit;
    }
    if(cover>0.) {
      cap=mix(cap,white*(.72+.57*speckle+.22*whitewater.y),smoothstep(0.,.1,cover));
      c+=weight*whitewater.x*vec3f(.008,.051,.056)*(1.-f);
    }
    if(foam>.035 && cam.packet.w>.5 && foam>cover) {
      let cells=airCells(cellUV,footprint);
      let porous=.51+.35*smoothstep(.01,.21,rafts);
      foam*=1.-cells.x*porous;
      cap+=cells.y*(.18+.31*illumination)*vec3f(.85,.96,1.);
    }
    c=mix(c+diffuse+backscatter,cap,foam);
    c*=1.-contact*(.38-.24*foam);
    let farColor=mix(vec3f(.033,.077,.106),vec3f(.3,.348,.395),smoothstep(-.044,.016,d.y))
      +.62*light*pow(max(0.,dot(d,sun)),15.);
    let haze=exp(-.77*max(0.,p.y))*(.55+noise(p.xz*.163-vec2f(.127,.03)*cam.time));
    let distanceFog=mix(.12*max(0.,t-6.),(.017+.009*haze*cam.weather.z)*max(0.,t-5.),cam.packet.w);
    c=mix(c,farColor,1.-exp(-distanceFog));
  }
  return c;
}

@vertex
fn quad(@builtin(vertex_index) vertex:u32) -> @builtin(position) vec4f {
  let p=vec2f(f32((vertex<<1u)&2u),f32(vertex&2u));
  return vec4f(2.*p-1.,0.,1.);
}
struct Fragment { @location(0) color:vec4f, @builtin(frag_depth) depth:f32 }
@fragment
fn pixel(@builtin(position) pixel:vec4f) -> Fragment {
  sun=cam.solar.xyz;
  light=mix(vec3f(1.,.651,.348),vec3f(1.,.94,.83),cam.solar.w);
  light=mix(light,vec3f(.43,.64,1.),cam.frame.x)*(1.-.91*cam.weather.y);
  let offsets=array<vec2f,5>(vec2f(0.),vec2f(-.125,-.375),vec2f(.375,-.125),
    vec2f(.125,.375),vec2f(-.375,.125));
  let sampleAt=pixel.xy+offsets[i32(cam.frame.w)]*.84;
  let uv=vec2f(sampleAt.x*2./cam.pixels-cam.aspect,1.-sampleAt.y*2./cam.pixels);
  let d=normalize(cam.forward+cam.tangent*(cam.right*uv.x+cam.up*uv.y));
  if(cam.time<0.){
    let q=cam.eye.xy+vec2f(-uv.x,uv.y)*cam.tangent*abs(cam.eye.z);
    let cell=sampleWater(vec3f(q,.17));
    let waterInk=mix(vec3f(.021,.19,.31),vec3f(.09,.79,.78),smoothstep(-2.,2.85,q.y));
    let foamInk=mix(waterInk,vec3f(.93,1.,.98),smoothstep(.06,.68,cell.y+.14*cell.z));
    let line=1.-smoothstep(.005,.012,min(abs(fract(q.x+.5)-.5),abs(fract(q.y+.5)-.5)));
    let bg=vec3f(.031,.075,.121)+.044*line;
    let c=mix(bg,foamInk,smoothstep(.12,.59,cell.x));
    let rim=1.-smoothstep(.006,.026,abs(cell.x-iso));
    return Fragment(vec4f(mix(c,vec3f(.65,.97,.99),rim),1.),.5);
  }
  // Each ray enters the scene at its own point on the front glass. A
  // single medium test at the pinhole would flip the whole image at once.
  let near=cam.packet.w*glass/dot(d,cam.forward);
  let start=cam.eye+near*d;
  let film=density(start)-iso;
  let side=select(1.,-1.,film>0.);
  let hit=trace(start,d,side);
  let t=hit.x+near;
  if(cam.packet.w>.5) {
    let v=textureLoad(objects,vec2i(pixel.xy),0);
    if(v.w>0. && v.w<t) {
      var obj=v.rgb;
      if(side<0.) {
        let q=cam.eye+d*v.w;
        let focus=focusedLight(q)*exp(min(0.,q.y)*.45)*(1.-cam.weather.y);
        let exposure=1.+1.47*cam.weather.y+.71*cam.frame.x;
        obj=underwater(start,d,v.w-near,obj*(.82+2.35*focus))*exposure;
      }
      let color=clamp((obj*(2.51*obj+.03))/(obj*(2.43*obj+.59)+.14),vec3f(0.),vec3f(1.));
      return Fragment(vec4f(pow(color,vec3f(.4545)),max(side,0.)),v.w/120.);
    }
  }
  var c=shade(start,d,hit.x,side);
  let cloud=vec3f(.35,.47,.54)+light*(.12+.32*pow(max(0.,dot(d,sun)),5.));
  c=mix(c,cloud,1.-exp(-hit.z));
  let meniscus=(1.-smoothstep(.0,.011,abs(film)))*cam.packet.w;
  if(meniscus>0.){c=mix(c,vec3f(.021,.071,.074)+sky(d)*.18,meniscus*.86);}
  let haze=select(vec3f(.386,.486,.554)+light*.39*pow(max(0.,dot(d,sun)),6.),
    vec3f(.095,.324,.359)*(.34+.68*max(0.,d.y)),side<0.);
  c=mix(c,haze,1.-exp(-hit.y));
  if(hit.x<=120. || side<0.){
    let dusk=mix(vec3f(1.),vec3f(.49,.81,1.24),cam.frame.x);
    let illumination=select(cam.weather.x,sqrt(cam.weather.x)+cam.weather.y*.19,side<0.);
    c*=dusk*illumination+vec3f(.39,.55,.81)*cam.weather.w;
    let mist=1.-exp(-cam.weather.y*t*.027);
    if(side>0.){c=mix(c,vec3f(.055,.078,.099)*(.86+cam.weather.w),mist);}
  }
  c*=.95/(1.+.065*dot(uv,uv));
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),vec3f(0.),vec3f(1.));
  c=pow(c,vec3f(.4545))+(hash(pixel.xy)-.5)/255.;
  return Fragment(vec4f(c,select(1.,0.,cam.packet.w>.5 && side<0.)),min(t/120.,1.));
}
`;
