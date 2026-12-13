import { EXTENT } from "./breaker.js";
import { PATCH, CHOP_PATCH, SIZE } from "./spectrum.js";

import { NEAR, RIPPLES, SIMPLE, SWELLS } from "./camera.js";

function swellCalls(bands, simple) {
  return bands.map(([x,z,k,h,phase,amount,extra],i) =>
    (simple && i ? "if(uStage>0) " : "") + "swell(w,p,vec2("+x+","+z+"),"+k+","+
    (simple ? h : h+"+"+extra+"*st")+","+phase+","+(simple ? "chop" : amount)+",time);"
  ).join("\n    ");
}
export const SPRAY_BATCHES = 16;
export const SPRAY_COUNT = 11008;
export const FOAM_COUNT = 16800;
const common = `
precision highp float;
precision highp int;
uniform int uStage;
uniform float uTime, uFlash, uImpact;
uniform vec3 uEye, uCenter, uUp;
uniform mat3 uView; // columns: right, up, forward
uniform vec2 uLens, uSize;
uniform vec3 uPortCenter, uPortBend;
uniform vec2 uPortSlope, uPortShift;
uniform vec4 uRipple;
uniform float uFollow;
const float portDistance = ${NEAR};
uniform highp sampler2D uCurlMap;
uniform vec4 uCrest;
uniform vec2 uFlowOrigin;
uniform highp sampler2D uNoise, uDisplacement, uSurface, uChop, uChopSurface;
const vec2 wind = vec2(0.6, 0.8);
const vec3 sun = vec3(-0.253, 0.130, -0.959);
const float patchSize = ${PATCH}.0;
const float chopSize = ${CHOP_PATCH}.0;
const float texel = 0.5 / ${SIZE}.0;
float sat(float v){return clamp(v,0.,1.);}
float storm(){return uStage == 7 ? 1. : 0.;}
float noise2(vec2 uv) { return texture(uNoise,uv/256.).r; }
float fbm(vec2 p) {
  mat2 r = mat2(1.63,1.21,-1.21,1.63);
  float a = noise2(p)*0.51;
  p = r*p+34.6; a += noise2(p)*0.265;
  p = r*p+27.1; a += noise2(p)*0.135;
  p = r*p+51.5; a += noise2(p)*0.067;
  return a+noise2(r*p)*0.033;
}
float beacon(){ return pow(max(cos(uTime*2.7),0.),12.); }
vec3 air(vec3 ray) {
  float h = sat(ray.y);
  float glare = sat(dot(ray,sun));
  vec3 horizon = mix(vec3(0.72,0.815,0.89),vec3(0.43,0.54,0.62),storm());
  vec3 zenith = mix(vec3(0.18,0.40,0.61),vec3(0.066,0.119,0.195),storm());
  vec3 c = mix(horizon,zenith,1.-exp(-5.3*h));
  c += vec3(0.25,0.104,0.024)*pow(glare,9.);
  c += vec3(0.48,0.26,0.095)*pow(glare,72.);
  return c + vec3(0.50,0.71,0.96)*uFlash*storm();
}
vec3 fog(vec3 col,vec3 ray,float distanceToEye){
  float t = 1.-exp(-max(0.,distanceToEye-8.)*mix(.0036,.009,storm()));
  return mix(col,air(vec3(ray.x,0.,ray.z)),t);
}
// Air/water membership is a property of the ray at the lens, shared by
// the sky, sea, hull and particles. A breaking wave can show either face
// of its mesh without changing the medium touching the camera.
float portHeight(vec2 p) {
  vec2 q=p-uPortCenter.xz;
  vec3 curve=vec3(q*q,q.x*q.y);
  vec2 phase=q*mat2(${RIPPLES.map(r=>r.slice(0,2).join(",")).join(",")});
  float ripple=dot(uRipple.xz,sin(phase))+dot(uRipple.yw,cos(phase)-1.);
  return uPortCenter.y+dot(uPortSlope,q)+dot(uPortBend,curve)/(1.+8.*dot(q,q))+ripple;
}
float clearance(vec2 uv) {
  if(uFollow<=0.) return uEye.y;
  vec3 p=uEye+portDistance*(uView*vec3((uv*2.-1.)*uLens,1.));
  // Fade with the camera's attachment to this parcel. Extrapolating a
  // crest's slope several metres past it can put a deep camera into air.
  return mix(uEye.y,p.y-portHeight(p.xz),uFollow);
}
vec3 deepWater(vec3 ray) {
  float h=sat(.46+ray.y*.57);
  return mix(vec3(.006,.033,.077),vec3(.025,.39,.45),h*h)
     *exp(-.027*max(0.,-uEye.y)) + vec3(.02,.12,.17)*storm()*uFlash;
}
vec3 submerged(vec3 ray,vec3 col,float d) {
  vec3 transmission=exp(-d*vec3(.135,.049,.037));
  return mix(deepWater(ray),col,transmission);
}
vec4 project(vec3 p) {
  vec3 v = (p-uEye)*uView;
  const float farClip=3600.;
  float z=v.z+2.*portDistance*(v.z-farClip)/(farClip-portDistance);
  return vec4(v.xy/uLens,z,v.z);
}
`;

export const SKY_FS = `#version 300 es
${common}
in vec2 vUv;
out vec4 color;
void main(){
  vec3 ray = normalize(uView*vec3((vUv*2.-1.)*uLens,1.));
  if(clearance(gl_FragCoord.xy/uSize)<0.) { color=vec4(deepWater(ray),0.); return; }
  float h = max(0.,ray.y);
  float glare = sat(dot(ray,sun));
  float st = storm();
  vec3 c = air(ray);
  vec2 p = ray.xz/(h+0.07);
  p.y *= 0.62;
  p -= uTime*wind*(0.018+st*0.038);
  float cirrus = fbm(p*vec2(1.5,4.0)+17.);
  float cloud = fbm(p*1.15+cirrus*1.5);
  float direct = smoothstep(0.76,1.,glare);
  float density = cloud+0.18*cirrus + st*0.145 - direct*0.14;
  density -= 0.2*(1.-smoothstep(.085,.24,h));
  float mass = smoothstep(0.45,0.68,density)*smoothstep(.0,.07,h);
  vec3 shadow = mix(vec3(.50,.57,.65),vec3(.076,.124,.19),st);
  float edge = sat(1.0-(density-0.44)*2.65);
  vec3 cloudColor = mix(shadow,vec3(.89,.88,.86),edge*(.57-.29*st)+.17*cirrus);
  cloudColor += vec3(1.,.57,.26)*direct*(.06+0.92*edge*edge);
  cloudColor += uFlash*st*vec3(.55,.75,1.)*(.46+edge);
  c=mix(c,cloudColor,mass);
  c=1.-exp(-c*1.6);
  c=mix(c,c*c,.32+.33*st);
  float disk = length(ray-sun);
  c+=vec3(1.,.62,.26)*(.76*exp(-21.*disk)+1.4*(1.-smoothstep(.022,.024,disk)))*(1.-.83*mass);
  c+=0.08*vec3(.58,.68,.84)*cirrus;
  c=mix(air(vec3(ray.x,0.,ray.z)),c,smoothstep(.0,.055,h));
  color=vec4(c,1.);
}
`;

// All three draws sample the same Lagrangian surface, including the buoy's
// waterline. The local parameter may fold back on itself at a breaking lip.
const waves = `
uniform highp sampler2DArray uLaunchFields;
vec4 edgeAt(float alongUV,int batch){
  return textureLod(uLaunchFields,vec3(alongUV,(float(batch)+.5)/${SIZE}.,3*${SPRAY_BATCHES}),0.);
}
struct Wave { vec3 p; vec2 slope; float foam; };
void swell(inout Wave w,vec2 p,vec2 dir,float k,float height,float phase,float chop,float time){
  float a = dot(p,dir)*k - sqrt(9.81*k)*time + phase;
  float c = cos(a), s = sin(a);
  w.p.y+=height*c;
  w.p.xz-=dir*(chop*height*s);
  w.slope-=dir*(k*height*s)/max(.2,1.-chop*k*height*c);
}
Wave surfaceAt(vec2 p,vec4 dis,vec4 shortWaves,float time){
  Wave w = Wave(vec3(p.x,0.,p.y),vec2(0.),0.);
  if(uStage < 0) return w;
  if(uStage < 3){
    float chop = uStage==2 ? 1.48 : 0.;
    ${swellCalls(SIMPLE,true)}
    return w;
  }
  float st = storm();
  float shortGain = uStage<4 ? 0. : (.76+.45*st);
  w.p += dis.xyz*vec3(1.+.09*st,1.+.31*st,1.+.09*st) + shortWaves.xyz*shortGain;
  // Incommensurate long swells cross both FFT tiles.
  ${swellCalls(SWELLS,false)}
  if(uStage>=6){
    // Local overturning only where spectral compression and the shorter
    // waves agree. The outer edges of a crest keep travelling unbroken.
    float steep=dis.w*(.87+shortWaves.y*.96)+shortWaves.w*.51;
    steep+=.32*smoothstep(1.25,2.9,w.p.y)*smoothstep(-.2,.23,shortWaves.y);
    float lip=smoothstep(.22,.96,steep)*smoothstep(-.40,1.1,w.p.y);
    float push=lip*(.28+.18*st);
    vec2 dir=normalize(wind+shortWaves.xz*1.52);
    w.p.xz+=dir*push;
    w.p.y+=push*(.57-.29*lip);
    w.foam=max(lip,steep*.79);
    // Round off rare, nearly coincident maxima before they reach the eye.
    if (w.p.y>2.65) w.p.y=2.65+1.25*(1.-exp(-.8*(w.p.y-2.65)));
    if (w.p.y< -1.85) w.p.y=-1.85-1.6*(1.-exp(.625*(w.p.y+1.85)));
  }
  return w;
}

vec2 crestUV(vec2 p,vec4 frame){
  return .5+(p-frame.xy)*mat2(frame.z,frame.w,frame.w,-frame.z)/${EXTENT}.;
}
void plunge(inout Wave w,vec2 p,vec2 dir,vec4 profile,float chop){
  float m=profile.b;
  w.p.xz=mix(w.p.xz,p+dir*profile.r+.09*(w.p.xz-p),m);
  w.p.y=mix(w.p.y,w.p.y*.16+profile.g*(.82+.18*storm())+.35*chop,m);
  w.foam=mix(w.foam,profile.a,m);
}

Wave waves(vec2 p){
  if(uStage<3) return surfaceAt(p,vec4(0.),vec4(0.),uTime);
  vec4 dis=textureLod(uDisplacement,p/patchSize+texel,0.);
  vec4 chop=textureLod(uChop,p/chopSize+texel,0.);
  Wave w=surfaceAt(p,dis,chop,uTime);
  if(uStage>=6){
    vec2 uv=crestUV(p,uCrest);
    vec4 profile=textureLod(uCurlMap,uv,0.);
    plunge(w,p,uCrest.zw,profile,chop.y);
  }
  return w;
}
`;

export const SEA_VS = `#version 300 es
${common}
${waves}
uniform vec2 uGrid;
out vec3 world;
out vec2 param, slope;
out float lip;
out vec4 barrel;
out float bank;
out vec2 section;
void main(){
  float i = float(gl_VertexID % int(uGrid.x+1.)) / uGrid.x;
  float j = float(gl_VertexID / int(uGrid.x+1.)) / uGrid.y;
  // The mesh follows the view, while the wave field stays in world space.
  float cp = length(uView[2].xz), sp = abs(uView[2].y);
  float back = max(0.,(abs(uEye.y)+7.)*(sp*uLens.y-cp)/(sp+cp*uLens.y));
  // A dense foreground under the camera and a sparse skirt to the horizon.
  float z = -6.-back + (48.+back)*j*j + 1960.*pow(j,24.);
  vec2 forward = cp>.00001 ? uView[2].xz/cp : vec2(0.,-1.);
  vec2 across = vec2(-forward.y,forward.x);
  // Concentrate vertices around the material point touching the lens.
  // Leave the distant grid unchanged when approaching the surface.
  float x=2.*i-1.;
  vec2 origin=uEye.xz;
  if(uFollow>0.) {
    float nearGrid=uFollow*(1.-smoothstep(.0,5.,abs(z)));
    z*=1.-.88*nearGrid;
    x=mix(x,x*(.19+.81*x*x),nearGrid);
    origin-=uFollow*(1.-smoothstep(5.,22.,abs(z)))*uPortShift;
  }
  float halfWidth = 6.+max(0.,(z+5.)*cp+(abs(uEye.y)+7.)*sp)*uLens.x;
  param = origin + z*forward + x*halfWidth*across;
  Wave w = waves(param);
  barrel=vec4(0.);
  bank=0.;
  section=vec2(0.);
  if(uStage>=6) {
    vec2 uv=crestUV(param,uCrest);
    float m=textureLod(uCurlMap,uv,0.).b;
    if(m>0.){
      // Use both tangents of the curled surface. The direction along the
      // crest changes as different sections start to spill and collapse.
      vec2 h=vec2(2.*texel,0.);
      float span=4.*texel*${EXTENT}.;
      vec2 scale=vec2(1.,.82+.18*storm())*m/span;
      vec2 a=(textureLod(uCurlMap,uv+h,0.).rg-textureLod(uCurlMap,uv-h,0.).rg)*scale;
      vec2 b=(textureLod(uCurlMap,uv+h.yx,0.).rg-textureLod(uCurlMap,uv-h.yx,0.).rg)*scale;
      a.x+=1.;
      vec2 normal=normalize(vec2(-a.y,a.x)+.0001);
      bank=clamp(-dot(normal,b),-1.6,1.6);
      barrel=vec4(normal,m,uv.x);
      vec4 edge=edgeAt(uv.y,${SPRAY_BATCHES});
      section=vec2((uv.x-.5)*${EXTENT}.-edge.x,edge.y);
      // Wrinkle the crest and break up the silhouette in the same moving
      // coordinates as the foam. Leave the patch at the camera intact.
      vec2 material=(param-uFlowOrigin)*mat2(uCrest.zw,vec2(uCrest.w,-uCrest.z));
      float skin=.63*m*smoothstep(.04,.77,w.foam)*smoothstep(1.7,3.8,length(w.p-uEye));
      vec2 fold=textureLod(uNoise,material*vec2(.014,.023),0.).ba-.5;
      vec2 chop=textureLod(uNoise,(material+.19*fold)*.038,0.).ba-.5;
      w.p.y+=skin*dot(fold+.62*chop,vec2(.19,.12));
      w.p.xz+=skin*uCrest.zw*(.18*fold.y+.12*chop.x);
    }
  }
  // Displace the water around the rigid float. A folded surface passing
  // through the hull would expose the keel on the front of a breaker.
  float radius = length(param);
  if (radius < 3.8) {
    vec3 contact = uCenter+vec3(param.x,(.08-dot(uUp.xz,param))/uUp.y,param.y);
    float amount = 1.-smoothstep(1.32,3.8,radius);
    barrel.z*=1.-amount;
    w.p = mix(w.p,contact,amount);
    w.slope = mix(w.slope,-uUp.xz/uUp.y,amount);
  }
  // Bring the very nearest mesh onto the same continuous patch as the
  // port. Otherwise a curled lip can cut through the lens a second time.
  if(uFollow>0.) {
    vec2 flatXZ=param+uPortShift;
    // Blend in material space. Two folds of the same crest can be
    // horizontally coincident but several metres apart vertically.
    float offset=length(flatXZ-uPortCenter.xz);
    float flatten=uFollow*(1.-smoothstep(.38,1.68,offset));
    w.p.xz=mix(w.p.xz,flatXZ,flatten);
    float local=uFollow*(1.-smoothstep(.34,1.08,offset));
    if(local>0.) w.p.y=mix(w.p.y,portHeight(w.p.xz),local);
  }
  world = mix(w.p,vec3(param.x,0.,param.y),smoothstep(155.,440.,z));
  slope = w.slope;
  lip = w.foam;
  gl_Position = project(world);
}
`;

export const SEA_FS = `#version 300 es
${common}
in vec3 world;
in vec2 param, slope;
in float lip;
in vec4 barrel;
in float bank;
in vec2 section;
uniform highp sampler2D uAbove;
uniform vec2 uBounds;
out vec4 color;
vec2 slopes(vec4 tex){return (tex.rg*255.-128.)/104.;}
// Sample each flow in its own coordinates. Blending UVs at the sides of
// the breaker would stretch and reverse the pattern as the mask moves.
struct Froth { float veins, flecks, grain, wisps, bubbly; };
Froth foamDetail(vec2 p,vec2 drift,vec2 axis,float scroll) {
  vec2 uv=p+.30*drift;
  vec2 streak=vec2(dot(uv,axis)*.65-scroll,dot(uv,vec2(-axis.y,axis.x))*3.7);
  return Froth(texture(uNoise,(uv+drift*.55)*.155).g,texture(uNoise,uv*.72).g,
               noise2(uv*22.),fbm(streak),fbm(uv*2.7+.26*drift));
}
float underFoam(vec2 p,vec2 ripple){
  vec2 cells=p+.24*ripple+.51*(texture(uNoise,p*.011).ba-.5);
  return .56*texture(uNoise,cells*.39).g+.74*fbm(cells*3.1);
}
void main(){
  vec3 ray = normalize(world-uEye);
  float d = length(world-uEye);
  vec2 grad = slope;
  // The undeformed mesh parameter runs continuously from the back over
  // the nose and into the hollow, even where world XZ is multi-valued.
  mat2 basis=mat2(uCrest.zw,vec2(uCrest.w,-uCrest.z));
  vec2 stream=(param-uFlowOrigin)*basis;
  float flow=smoothstep(.02,.53,barrel.z);
  vec2 driftLip=vec2(0.), ripple=vec2(0.);
  vec4 field = texture(uSurface,param/patchSize+texel);
  vec4 chop = texture(uChopSurface,param/chopSize+texel);
  if(uStage>=3) grad += slopes(field)*(1.+.31*storm())*smoothstep(.88,3.8,length(param));
  vec2 small = vec2(0.);
  if(uStage>=4){
    vec2 p = param/chopSize;
    vec2 dr = wind*uTime/chopSize;
    mat2 rot = mat2(.8,.6,-.6,.8);
    small = slopes(chop)*(.76+.45*storm());
    small += slopes(texture(uChopSurface,rot*(p*4.85-dr*3.1)))*rot*.42;
    small += slopes(texture(uChopSurface,p*18.2-dr*11.))*.28;
    small += slopes(texture(uChopSurface,p*47.-dr*16.))*.15;
    if(flow>0.){
      // Long streaks advect over the lip. Short cross ripples move at a
      // different rate so the pattern stretches and tears as it falls.
      vec2 shear=stream+vec2(.41,-.14)*uTime;
      driftLip=texture(uNoise,shear*.009).ba-.5;
      vec2 q=stream+.37*driftLip;
      ripple=.27*(texture(uNoise,q*vec2(.009,.021)).ba-.5)
            +.26*(texture(uNoise,(q+.11*driftLip)*vec2(.028,.073)).ba-.5)
            +.21*(texture(uNoise,(shear+.10*driftLip)*vec2(.109,.21)).ba-.5)
            +.13*(texture(uNoise,q*.42).ba-.5);
      small=mix(small,basis*ripple,flow);
      grad*=1.-flow;
    }
    grad += small;
  }
  vec3 n = normalize(vec3(-grad.x,1.,-grad.y));
  float curl=smoothstep(.04,.94,barrel.z);
  vec2 slopeXZ=basis*vec2(barrel.x,.51*bank)-.83*small;
  vec3 folded=normalize(vec3(slopeXZ.x,barrel.y,slopeXZ.y)+.0001);
  n=normalize(mix(n,folded,curl));
  float hollow=smoothstep(.586,.642,barrel.w)*(1.-smoothstep(.72,.82,barrel.w))
    *smoothstep(.58,.93,barrel.z)*(1.-smoothstep(.26,.86,barrel.y));
  float closing=smoothstep(-.30,.24,section.y);
  if(clearance(gl_FragCoord.xy/uSize)<0.){
    float cosI=sat(dot(n,ray));
    float critical=1.-1.333*1.333*(1.-cosI*cosI);
    float window=smoothstep(-.032,.13,critical);
    vec3 outRay=refract(ray,-n,1.333);
    vec3 incoming=air(outRay);
    float disk=length(outRay-sun);
    incoming+=vec3(1.,.84,.50)*exp(-9.*disk)*1.3;
    vec3 mirror=deepWater(reflect(ray,n))*.62+vec3(.006,.108,.13);
    mirror+=vec3(.02,.13,.14)*sat(length(small)*2.);
    vec3 underside=mix(mirror,incoming*vec3(.72,1.03,1.10),window);
    // Refract the visible part of the actual tower and lamp. The solid
    // submerged keel is drawn separately with the ocean depth buffer.
    vec2 uv=gl_FragCoord.xy/uSize;
    vec2 bend=vec2(dot(n,uView[0]),dot(n,uView[1]));
    vec2 offset=(bend*.031+small*.016)*smoothstep(.2,4.,d);
    vec2 sampleUV=uv+offset;
    sampleUV.x=clamp(sampleUV.x,uBounds.x,uBounds.y);
    vec4 tower=texture(uAbove,sampleUV);
    underside=mix(underside,tower.rgb,tower.a*window);
    float froth=uStage<5 ? 0. : max(lip,max(field.b,chop.b*.5)*(1.-flow));
    float flake=underFoam(param,small);
    if(flow>0.) flake=mix(flake,underFoam(stream,ripple),flow);
    underside=mix(underside,vec3(.67,.89,.92),smoothstep(.11,.92,froth-.47*flake)*.66);
    color=vec4(submerged(ray,underside,d),0.);
    return;
  }
  float facing = sat(dot(n,-ray));
  vec3 reflected = reflect(ray,n);
  float light = sat(dot(n,sun));
  float high = sat(.46+world.y*.21);
  float fresnel = .021+.979*pow(1.-facing,5.);
  float gleam = sat(dot(reflected,sun));
  vec3 c;
  if(uStage<4){
    c=mix(vec3(.024,.135,.275),vec3(.048,.64,.76),.2*high+.80*light);
    c+=vec3(.25,.36,.38)*pow(1.-facing,3.);
    c+=vec3(1.,.77,.5)*pow(gleam,196.);
  }else{
    vec3 deep = mix(vec3(.005,.075,.133),vec3(.018,.30,.34),light);
    float transmit = high*high*(.24+.76*sat(dot(ray,sun)*.7+.3));
    vec3 body = deep*(.59+.59*high) + vec3(.015,.38,.32)*transmit;
    body*=1.-.17*storm();
    vec3 sky = air(reflected);
    sky *= .68+.32*smoothstep(-.1,.27,reflected.y);
    float occlusion = sat(.85+world.y*.16);
    c = mix(body,sky,sqrt(fresnel)*occlusion);
    c += vec3(1.,.73,.42)*(pow(gleam,48.)*.18+pow(gleam,920.)*1.65)*occlusion;
    c += vec3(.45,.63,.79)*storm()*uFlash*(.3+fresnel);
    // Approximate the red hull reflection and the contact shadow at the mooring.
    vec2 delta = param;
    vec2 dir = normalize(ray.xz+.0001);
    float across = dot(delta,vec2(dir.y,-dir.x)) + small.x*3.;
    float trail = sat(-dot(delta,dir)*.9)*(1.-smoothstep(1.,6.,-dot(delta,dir)));
    c=mix(c,vec3(.50,.068,.025),trail*(1.-smoothstep(.14,1.05,abs(across)))*(.3+.32*beacon()));
    c*=.53+.47*smoothstep(.75,2.6,length(delta));
    // Backlit detail remains visible on the shaded, steep faces.
    c+=vec3(.055,.175,.157)*high*sat(length(small)*2.)*(1.-light);
    // Light transmitted through the thinned lip, then scattered back
    // out of the aerated face. Reflections remain sharp in clear lanes.
    float flank=smoothstep(.39,.54,barrel.w)*(1.-smoothstep(.60,.71,barrel.w));
    float sheet=curl*flank*smoothstep(.11,.76,lip);
    float fingers=0., eddies=0.;
    if(flow>0.){
      vec2 streak=stream+.37*driftLip+.049*ripple;
      eddies=fbm(streak*vec2(1.63,3.54)+vec2(.14*uTime,0.));
      fingers=fbm(streak*vec2(1.37,16.)+2.7*eddies);
      float depth=smoothstep(.04,1.,high)*(.43+.83*eddies);
      float sunward=sat(dot(ray,sun));
      vec3 scattered=mix(vec3(.002,.043,.073),vec3(.007,.31,.29),sat(depth*sunward));
      scattered+=vec3(.025,.31,.26)*flank*high*(.21+fingers*.92);
      float rough=smoothstep(.03,.24,length(small));
      c=mix(c,scattered,curl*(.49-.21*rough)*(1.-.56*fresnel));
      c+=vec3(.024,.112,.10)*curl*rough*high*high;
      float facets=noise2(streak*vec2(31.,63.));
      float silver=smoothstep(.66,.93,facets+.21*(fingers-.5));
      c+=vec3(.91,.97,.99)*silver*flow*(.064+.36*pow(gleam,12.))*(.21+fresnel);
      vec3 inner=vec3(.004,.064,.089)+vec3(.011,.195,.21)*depth*(.35+.82*fingers);
      c=mix(c,c*vec3(.37,.45,.47)+inner,hollow);
    }
    if(uStage>=5){
      // New white water forms in compressed patches. Older patches lose
      // their opaque core first and stretch into thin filaments downwind.
      vec2 drift=texture(uNoise,(param-.24*wind*uTime)*.012).ba-.5;
      Froth f=foamDetail(param+.17*small+.10*grad,drift,wind,.38*uTime);
      if(flow>0.){
        Froth g=foamDetail(stream+.15*ripple,driftLip,vec2(1.,0.),0.);
        f.veins=mix(f.veins,g.veins,flow);
        f.flecks=mix(f.flecks,g.flecks,flow);
        f.grain=mix(f.grain,g.grain,flow);
        f.wisps=mix(f.wisps,g.wisps,flow);
        f.bubbly=mix(f.bubbly,g.bubbly,flow);
      }
      float grain=f.grain, wisps=f.wisps, bubbly=f.bubbly;
      float fresh=max(lip,field.a*.86*(1.-flow));
      float wash=max(field.b,.91*chop.b)*(1.-flow);
      float lace=smoothstep(.35,.8,wisps+.32*bubbly);
      float foam=max(fresh*1.14, wash*(.63+1.12*wisps));
      foam+=.26*lace*smoothstep(.05,.4,wash)+.19*high*high*lace;
      float wake=length(delta-wind*.31)+.17*(wisps-.5);
      foam=max(foam,(.75+.48*bubbly)*(1.-smoothstep(1.17,2.1,wake)));
      foam+=.25*smoothstep(.15,.83,lace)*smoothstep(.13,.74,high)*wash;
      float breakup=.31*f.veins+.24*f.flecks+.39*(.48-bubbly)+.19*(.5-grain);
      float coverage=smoothstep(.04,.77,min(foam,1.04)*(.54+1.04*bubbly)-breakup);
      coverage=max(coverage, smoothstep(.23,.96,foam)*.57);
      coverage*=smoothstep(.0,.21,foam);
      vec3 white=mix(vec3(.45,.67,.73),vec3(1.,.99,.96),sat(.23+.53*high+.44*light));
      if(flow>0.){
        // Air is concentrated at the edge, with stretched translucent
        // streaks below it and finer, granular foam in the rolling bore.
        float laceEdge=smoothstep(.29,.75,fingers+.24*(grain-.5));
        float strands=smoothstep(.46,.79,fingers+.28*eddies+.24*(grain-.5));
        float beads=smoothstep(.24,.81,noise2((stream+.2*driftLip)*vec2(41.,71.))+.25*f.flecks);
        float porosity=clamp(.24+1.32*eddies-.63*f.veins+.24*bubbly,0.,1.);
        float skin=smoothstep(.12,.86,lip+.28*(fingers-.5));
        float broken=skin*porosity*(.65+.27*beads+.21*laceEdge);
        broken+=.25*strands*strands*high*flank+.09*strands*bubbly;
        // Trails skim the trough, pulled up the face ahead of the break.
        float run=smoothstep(3.,4.5,section.x)*(1.-smoothstep(6.6,8.1,section.x));
        broken+=run*smoothstep(.46,.79,eddies+.34*beads+.26*fingers-.57*f.veins)
          *(.061+.17*closing+.23*strands)*smoothstep(-1.51,-.47,section.y);
        float shadow=1.-.55*hollow*(1.-sat(lip));
        coverage=mix(coverage,sat(broken*.80+.29*coverage)*shadow,flow);
        vec3 froth=mix(vec3(.33,.56,.63),vec3(1.,.995,.95),
          sat(.10+.61*high+.18*light+.20*beads-.19*hollow+.18*eddies));
        white=mix(white,froth,flow);
        white*=1.-flow*(.059+.16*(1.-beads));
        c+=vec3(.02,.12,.10)*sheet*(1.-laceEdge);
      }
      c=mix(c,white*(.75+.31*grain+.18*bubbly),coverage);
    }
  }
  color=vec4(fog(c,ray,d),1.);
}
`;


export const BUOY_VS = `#version 300 es
${common}
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in float kind;
out vec3 local, world, norm;
flat out int material;
void main(){
  vec3 center=uCenter,up=uUp;
  vec3 right=normalize(cross(up,vec3(0.,0.,1.)));
  mat3 basis=mat3(right,up,cross(right,up));
  world=center+basis*position;
  if (kind>4.5) {
    // The top ring follows the keel. Lower links hang toward the mooring
    // instead of swinging rigidly with the tilt of the tower.
    float fall=max(0.,-1.6-position.y);
    float slack=1.-exp(-.30*fall);
    vec3 end=center-up*1.6;
    world=end+vec3(position.x,-fall,position.z);
    world.xz+=slack*(vec2(.42*sin(fall*.31-uTime*.9),.21*cos(fall*.45-uTime*.72))-end.xz*.52);
  }
  local=position;
  material=int(kind);
  norm=basis*normal;
  gl_Position=project(world);
}
`;
export const BUOY_FS = `#version 300 es
${common}
in vec3 local,world,norm;
flat in int material;
uniform bool uAirPass;
out vec4 color;
void main(){
  vec3 n=normalize(norm);
  vec3 ray=normalize(world-uEye);
  float weather=fbm(local.xy*24.+local.zy*8.);
  float key=sat(dot(n,sun));
  float rim=pow(sat(1.-abs(dot(n,ray))),3.);
  vec3 paint = vec3(.97,.133,.036);
  if(material==1) paint=vec3(.97,.94,.84);
  if(material==2) paint=vec3(.034,.048,.057);
  if(material==3) paint=vec3(.145,.186,.211);
  vec3 c=paint*(.64+.53*key+.14*n.y)*(.63+.65*weather);
  c+=vec3(.18,.22,.26)*rim+vec3(1.,.75,.48)*pow(sat(dot(reflect(ray,n),sun)),47.);
  c+=vec3(.76,.14,.025)*beacon()*sat(1.-length(local-vec3(0.,3.04,0.)));
  if(material==4) c=vec3(1.,.31,.04)+vec3(1.,.73,.54)*beacon();
  c+=storm()*uFlash*vec3(.28,.39,.61);
  float d=length(world-uEye);
  if(uAirPass && local.y<.08) discard;
  if(!uAirPass && clearance(gl_FragCoord.xy/uSize)<0.){
    vec2 uv=world.xz*.19+world.y*vec2(.058,-.08);
    vec2 shift=texture(uNoise,uv*.11).ba*.095;
    float cell=texture(uNoise,uv+shift+uTime*vec2(.036,-.018)).g;
    float caustic=1.-smoothstep(.0,.14,cell);
    float edgeLight=pow(1.-sat(abs(dot(n,ray))),2.);
    float skyLight=sat(.56+.44*dot(n,normalize(vec3(-.2,.82,-.5))));
    if (material==5) paint=vec3(.19,.26,.29);
    vec3 lit=paint*(.34+.42*skyLight+caustic*.62)*(.62+.62*weather);
    lit+=vec3(.11,.37,.45)*(edgeLight*.84+caustic*.20);
    if(material==5) lit+=vec3(.54,.91,.96)*pow(sat(dot(n,normalize(vec3(-.4,.4,.82)))),9.)*.60;
    color=vec4(submerged(ray,lit,d),0.);
    return;
  }
  color=vec4(fog(c,ray,length(world-uEye)),1.);
}
`;

const hash = `
float hash(float n){ return fract(sin(n*36.345+2.123)*4375.5); }
`;
export const SPRAY_VS = `#version 300 es
${common}
${waves}
uniform float uHeight;
uniform vec4 uLaunchFrame[${SPRAY_BATCHES}];
uniform float uLaunch[${SPRAY_BATCHES}];
out float opacity;
flat out int beaconPoint;
flat out vec3 plume;
flat out vec2 dir;
float rand(uint v) {
  v=(v^(v>>16u))*0x7feb352du;
  v=(v^(v>>15u))*0x846ca68bu;
  return float(v^(v>>16u))/4294967296.;
}
// Attached white water. These fragments stay on the moving, deformed
// surface until they dissolve. Airborne spray uses the launch history.
void whiteWater(uint id){
  vec2 side=vec2(uCrest.w,-uCrest.z);
  float along=(rand(id+4567u)-.5)*15.;
  vec4 edge=edgeAt(.5+along/${EXTENT}.,${SPRAY_BATCHES});
  float pulse=rand(id+4319u);
  float age=fract(pulse+uTime*(1.29+.48*rand(id+721u)));
  float splash=smoothstep(-.25,.12,edge.y);
  bool strand=id%6u==1u;
  bool nose=id%3u==0u || strand;
  float station=nose ? 1.67+.78*age
    : mix(-1.15+1.9*rand(id+81u),-.7+6.6*rand(id+81u),splash)+.98*age;
  // The underside trails the fastest part of the jet, shedding ropes
  // of water into the hollow as the lip thins.
  if(strand) station=2.06+.47*age;
  vec2 p=uCrest.xy+uCrest.zw*(station+edge.x)+side*along;
  vec4 profile=textureLod(uCurlMap,crestUV(p,uCrest),0.);
  if(profile.b<.12 || length(p)<1.76) return;
  float density=profile.a;
  if(!nose) density=max(density,.17*(1.-smoothstep(.3,1.4,abs(station))));
  float activity=smoothstep(.12,.77,profile.b)*smoothstep(-1.68,-.91,edge.y)*(1.-smoothstep(.64,1.76,edge.y));
  activity*=smoothstep(.08,.50,density);
  if(activity<.01) return;
  Wave w=waves(p);
  float roll=4.*age*(1.-age);
  float lift=rand(id+7u);
  float breadth=rand(id+59u)-.5;
  float ejection=roll*lift*lift;
  w.p.y+=nose ? -.82*ejection : ejection*(.174+.34*splash);
  if(strand){
    float drain=.50+.5*sin(along*29.+uTime*4.2);
    w.p.y-=.073+age*(.06+.47*drain);
    w.p.xz-=uCrest.zw*(.056+.38*age);
    activity*=.39*smoothstep(-1.17,-.72,edge.y)*(1.-splash);
  }
  w.p.xz+=uCrest.zw*(nose ? .43*ejection : .25*ejection*breadth);
  gl_Position=project(w.p);
  float z=gl_Position.w;
  float size=(.059+.17*rand(id+816u))*(1.+splash*.33);
  if(strand) size=.09+.31*lift;
  gl_PointSize=clamp(size*uHeight/max(1.,z),1.,48.);
  vec3 axis=vec3(uCrest.z,nose ? -1.5 : .6-1.25*age,uCrest.w);
  if(strand) axis.y=-1.24-2.7*rand(id+42u);
  dir=normalize(vec2(dot(axis,uView[0]),-dot(axis,uView[1]))+vec2(.0001));
  plume=vec3(rand(id+37u)*63.,rand(id+21u)*22.,strand?4.:3.);
  opacity=roll*activity*smoothstep(.76,3.8,z)*(1.-smoothstep(23.,38.,z))*(nose?.42:.57);
}
void main(){
  plume=vec3(0.);
  dir=vec2(0.,1.);
  beaconPoint = gl_VertexID==0 ? 1 : 0;
  if(beaconPoint==1){
    vec3 lamp=uCenter+uUp*3.05;
    gl_Position=project(lamp-uView[2]*.32);
    gl_PointSize=clamp(2.6*uHeight/gl_Position.w,1.,192.);
    opacity=.19+.78*beacon();
    return;
  }
  // Sample the surface at emission only. A droplet keeps its launch point
  // as the crest below it changes direction, flattens or breaks up.
  int batch=(gl_VertexID-1) % ${SPRAY_BATCHES};
  float birth=uLaunch[batch];
  float age=uTime-birth;
  gl_Position=vec4(2.,2.,2.,1.);
  gl_PointSize=1.;
  opacity=0.;
  const int airborne=${SPRAY_BATCHES}*${SPRAY_COUNT};
  if(gl_VertexID>airborne){
    whiteWater(uint(gl_VertexID-airborne));
    return;
  }
  if(age<0. || age>.88) return;
  // Fan each little jet into a coherent billow, with a denser cloud at
  // its source and bright drops carried farther out in the wind.
  uint index=uint((gl_VertexID-1) / ${SPRAY_BATCHES});
  uint seed=(index/8u)+uint(int(floor(birth*85.)))*8192u;
  uint r=seed*8u+(index%8u);
  float nearJet=step(.24,rand(seed+2277u));
  bool breakerJet=index>=5888u;
  bool impactJet=index>=9856u;
  bool spindrift=index>=8400u && !impactJet;
  vec4 source=vec4(0.);
  vec4 frame=uLaunchFrame[batch];
  vec2 p=(vec2(rand(seed+933u),rand(seed+1891u))-.5)*mix(66.,29.,nearJet);
  p+=(vec2(rand(r+223u),rand(r+797u))-.5)*.37;
  vec2 side=vec2(frame.w,-frame.z);
  if(breakerJet){
    // Each batch retains the position, breaking time and velocity of
    // the local lip. The same row drives the falling jet and its splash.
    float along=(rand(seed+201u)-.5)*15.+.10*(rand(r+797u)-.5);
    source=edgeAt(.5+along/${EXTENT}.,batch);
    float station=spindrift ? -.45+1.52*rand(seed+133u) : 1.86+.32*rand(seed+133u);
    // The displaced trough under the falling sheet throws a separate
    // sheet of spray back up. Keep it anchored after the crest passes.
    if(impactJet) station=6.17+.77*rand(seed+133u);
    p=frame.xy+frame.zw*(source.x+station+.10*(rand(r+223u)-.5))+side*along;
  }
  vec4 dis=textureLod(uLaunchFields,vec3(p/patchSize+texel,3*batch),0.);
  vec4 profile=textureLod(uLaunchFields,vec3(clamp(crestUV(p,frame),vec2(texel),vec2(1.-texel)),3*batch+2),0.);
  if(!impactJet && dis.w<.04 && dis.y<.52 && profile.b*profile.a<.05) return;
  vec4 chop=textureLod(uLaunchFields,vec3(p/chopSize+texel,3*batch+1),0.);
  Wave w=surfaceAt(p,dis,chop,birth);
  plunge(w,p,frame.zw,profile,chop.y);
  float foam=profile.b*profile.a;
  float power=smoothstep(.06,.68,w.foam)*max(smoothstep(-.4,1.24,w.p.y),sat(foam));
  if(breakerJet){
    float onset=smoothstep(-1.51,-.82,source.y);
    power=onset*(1.-smoothstep(.26,.9,source.y))*smoothstep(.13,.74,profile.b);
    if(impactJet){
      power=smoothstep(.66,.93,profile.b)*smoothstep(-.30,-.045,source.y)*(1.-smoothstep(.07,.51,source.y));
    }else power*=spindrift ? smoothstep(.07,.38,profile.a) : smoothstep(.28,.92,profile.a);
  } else power*=1.-profile.b;
  if(power<.015 || dot(p,p)<2.05) return;
  uint part=index%8u;
  bool mist=part<2u;
  bool froth=breakerJet && part>=2u && part<5u;
  float t=age+.028*rand(r+91u);
  float speed=1.48+rand(seed+601u)*1.98+1.54*power+(rand(r+199u)-.5)*2.33;
  vec2 gust=wind*(1.71+3.53*rand(seed+978u)+1.2*storm()+rand(r+117u))
    +vec2(-.8,.6)*((rand(seed+963u)-.5)*2.+(rand(r+138u)-.5)*3.3);
  float crash=impactJet?1.:smoothstep(-.03,.115,source.y);
  if(breakerJet) {
    float jet=rand(seed+138u), spread=rand(r+19u)-.5;
    if(impactJet){
      speed=1.3+5.9*jet+(rand(r+13u)-.5)*1.8;
      gust=frame.zw*(1.9+5.7*rand(seed+61u))+side*(4.4*(rand(seed+113u)-.5)+3.6*spread);
      w.p.y+=.19;
    }else if(spindrift){
      // Turbulence strips little fans of foam from the windward rim.
      speed=.24+jet*jet*2.7+rand(r+37u)*1.31;
      gust=frame.zw*(source.z*.66+rand(r+221u)) + wind*(.65+1.8*jet)+side*spread*1.94;
      w.p.y+=.10;
    }else{
      speed=mix(source.w-1.06+(jet-.5)*3.1,1.3+jet*5.4,crash)+(rand(r+39u)-.5)*1.6;
      float surge=mix(source.z,2.2+rand(seed+221u)*3.9,crash);
      gust=frame.zw*(surge+(jet-.4)*1.95+rand(r+103u)*1.38)
        +side*spread*(1.63+crash*4.4);
      // Shatter the plunging jet into a shallow fan across the trough.
      gust+=crash*(frame.zw*(2.45*jet)+side*(rand(seed+621u)-.5)*5.3);
      w.p.xz+=frame.zw*(.04+rand(r+130u)*.09);
    }
  }
  vec3 velocity=vec3(gust.x,speed,gust.y);
  vec3 drop=w.p+velocity*t;
  drop.y+=.08-4.905*t*t;
  gl_Position=project(drop);
  float z=gl_Position.w;
  float size=mist ? (.21+1.58*t)*(.66+.76*rand(r)) : .021+.072*rand(r);
  if(froth) size=(.17+.28*rand(r))*(1.+.69*crash);
  if(spindrift) size*=froth?.45:mist?1.18:.95;
  if(froth) size*=1.-smoothstep(.065,.48,t)*.62;
  gl_PointSize=clamp(size*uHeight/max(1.,z),1.,mist ? 144. : froth ? 74. : 12.);
  vec3 v=velocity;
  v.y-=9.81*t;
  dir=normalize(vec2(dot(v,uView[0]),-dot(v,uView[1]))+vec2(.0001));
  plume=vec3(rand(r)*37.,rand(r+302u)*27.,mist?1.:froth?2.:0.);
  float life=froth ? .26+.16*rand(r)+.16*crash : .68+.16*rand(r);
  opacity=power*smoothstep(.0,.053,t)*(1.-smoothstep(.24,1.,t/life));
  opacity*=smoothstep(.72,2.8,z)*(1.-smoothstep(26.,55.,z));
  opacity*=mist ? .13 : froth ? .65 : .92;
  if(froth) opacity*=spindrift?.37:.89;
  if(froth || mist) opacity*=1.-.38*crash;
  if(impactJet) opacity*=.84;
}
`;
export const SPRAY_FS = `#version 300 es
${common}
in float opacity;
flat in int beaconPoint;
flat in vec3 plume;
flat in vec2 dir;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  float a=opacity;
  if(beaconPoint==1) {
    color=vec4(vec3(1.,.42,.09)*opacity*exp(-4.6*r),0.);
    return;
  }
  vec3 tint=vec3(.94,.97,.99);
  if(plume.z>3.5){
    vec2 q=vec2(dot(p,dir),dot(p,vec2(dir.y,-dir.x)));
    float streak=fbm(plume.xy+q*vec2(2.4,32.));
    float flow=1.-smoothstep(.0,.44,abs(q.y+.074*q.x*q.x));
    a*=flow*smoothstep(.32,.71,streak)*(1.-smoothstep(.24,1.,r));
    tint=mix(vec3(.48,.64,.69),vec3(.99,1.,1.),streak);
  }else if(plume.z>1.5){
    vec2 q=vec2(dot(p,dir),dot(p,vec2(dir.y,-dir.x))*(plume.z>2.5?1.19:1.58));
    float billow=fbm(plume.xy+q*vec2(2.5,4.1));
    float speck=noise2(plume.xy+q*16.);
    float cloud=billow+.31*speck-.57*length(q);
    a*=smoothstep(.12,.59,cloud)*(1.-smoothstep(.55,1.,r));
    tint=mix(vec3(.29,.50,.56),vec3(1.,.99,.97),sat(.02+billow*.88+speck*.49-.23*p.y));
    if(plume.z>2.5) tint*=.86+.17*speck;
  } else if(plume.z>.5){
    vec2 q=vec2(dot(p,dir),dot(p,vec2(dir.y,-dir.x)));
    float mist=fbm(plume.xy+q*vec2(3.2,5.1));
    a*=smoothstep(.29,.76,mist)*(1.-smoothstep(.04,1.,r));
  } else {
    float x=dot(p,vec2(dir.y,-dir.x));
    float blur=3.1;
    a*=1.-smoothstep(.0,1.,length(vec2(dot(p,dir),x*blur)));
  }
  color=vec4(tint*a,a);
}
`;
export const RAIN_VS = `#version 300 es
${common}
${hash}
out float opacity;
void main(){
  float id=float(gl_VertexID/2);
  float tip=float(gl_VertexID%2);
  vec3 speed=vec3(7.,-17.,5.);
  vec3 pos=vec3(hash(id),hash(id+21.),hash(id+81.))*54.;
  pos=mod(pos+uTime*speed-uEye+27.,54.)-27.;
  gl_Position=project(pos+uEye+speed*.016*tip);
  opacity=(.02+.13*tip)*smoothstep(1.,5.,gl_Position.w);
}
`;
export const RAIN_FS = `#version 300 es
precision highp float;
in float opacity;
out vec4 color;
void main(){color=vec4(vec3(.77,.85,.98)*opacity*.58,0.);}
`;

export const BUBBLE_VS = `#version 300 es
${common}
${hash}
uniform float uHeight;
out float opacity;
flat out float bubble;
void main(){
  float i=float(gl_VertexID);
  if(i>=6200.){
    // Entrained air sweeps across the port in the impact current.
    vec3 q=vec3(hash(i),hash(i+26.),hash(2.07*i))*2.3;
    q.xz+=uCrest.zw*uTime*1.8;
    q.y+=uTime*(.59+hash(i+827.));
    vec3 drop=mod(q-uEye+1.15,2.3)-1.15;
    gl_Position=project(drop+uEye);
    float d=gl_Position.w;
    bubble=step(.51,hash(i*.92));
    gl_PointSize=clamp((.002+.015*hash(i+5.))*uHeight/max(.15,d),1.,37.);
    opacity=sqrt(uImpact)*smoothstep(.12,.28,d)*(1.-smoothstep(.62,1.13,d))*(.32+.34*hash(i*2.7));
    return;
  }
  if(i>=4400.){
    // Air dragged down beside the heaving hull, in small rising clusters.
    float id=floor((i-4400.)/18.);
    float phase=fract(uTime*(.38+.21*hash(id+74.))+hash(id));
    float angle=6.283*hash(id+105.)+.08*(hash(i)-.5);
    float spread=.06+.35*phase;
    vec2 side=vec2(cos(angle),sin(angle))*(1.29+.48*hash(id+80.)+.24*phase);
    side+=spread*(vec2(hash(i+1.),hash(i+3.))-.5);
    float depth=(1.-phase)*(.16+1.57*pow(hash(id+29.),2.))+.07+spread*hash(i+21.);
    vec3 drop=uCenter+vec3(side.x,-depth-dot(uUp.xz,side)/uUp.y,side.y);
    gl_Position=project(drop);
    float z=gl_Position.w;
    gl_PointSize=clamp((.006+.033*hash(i*1.72))*uHeight/max(.2,z),1.,22.);
    bubble=step(.62,hash(i*.92));
    opacity=(.15+.37*hash(i*2.7))*smoothstep(0.,.26,phase)*(1.-smoothstep(.72,1.,phase));
    opacity*=smoothstep(.6,2.,z)*(1.-smoothstep(9.,19.,z));
    return;
  }
  bubble=step(.73,hash(i*.92));
  float rise=.09+bubble*(.65+hash(i+412.)*.81);
  vec3 p=vec3(hash(i),hash(i*1.95),hash(i+21.))*26.;
  p.y+=uTime*rise;
  p.xz+=vec2(.13*sin(uTime*1.83+i),.13*cos(p.y+i));
  p=mod(p-uEye+13.,26.)-13.;
  gl_Position=project(p+uEye);
  float d=gl_Position.w;
  float size=mix(.007+.011*hash(i+9.),.016+.048*hash(i+5.),bubble);
  gl_PointSize=clamp(size*uHeight/max(.2,d),1.,36.);
  opacity=smoothstep(.35,2.1,d)*(1.-smoothstep(6.,13.,d))*(.21+.46*hash(i*2.71));
}
`;
export const BUBBLE_FS = `#version 300 es
${common}
in float opacity;
flat in float bubble;
out vec4 color;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  if(uImpact>0. && clearance(gl_FragCoord.xy/uSize)>=0.) discard;
  float shine=exp(-19.*dot(p+vec2(.25,.42),p+vec2(.25,.42)));
  float pearl=(1.-smoothstep(.0,.32,abs(r-.67)))*.48+shine;
  float v=mix(.73*(1.-smoothstep(.0,1.,r)),pearl,bubble);
  color=vec4(vec3(.57,.94,1.)*v*opacity,0.);
}
`;

export const LENS_FS = `#version 300 es
${common}
uniform highp sampler2D uScene, uSpray, uFilm, uBeads;
uniform vec2 uBounds;
in vec2 vUv;
out vec4 color;
vec2 bound(vec2 p){return vec2(clamp(p.x,uBounds.x,uBounds.y),p.y);}
vec3 behindGlass(vec2 uv) {
  vec2 p=bound(uv);
  vec4 water=texture(uScene,p), spray=texture(uSpray,p);
  return water.rgb*(1.-spray.a*water.a)+spray.rgb*water.a;
}
// A moving sheet drains off first. Curved beads focus a different view
// of the same scene and retain tiny highlights after the wash clears.
vec3 onGlass(vec2 uv,vec3 c) {
  vec2 px=1./vec2(textureSize(uBeads,0));
  float bead=texture(uBeads,uv).r;
  float film=texture(uFilm,uv).r;
  if(film<.005 && bead<.001) return c;
  vec2 aspect=vec2(uSize.y/uSize.x,1.);
  vec2 normal=vec2(texture(uBeads,uv+vec2(px.x,0.)).r-texture(uBeads,uv-vec2(px.x,0.)).r,
                   texture(uBeads,uv+vec2(0.,px.y)).r-texture(uBeads,uv-vec2(0.,px.y)).r);
  normal*=vec2(3.2*aspect.x,1.8);
  normal/=max(1.,length(normal));
  vec2 flow=vec2(0.);
  float veil=0.;
  if(film>.005) {
    vec2 p=uv/aspect;
    float t=uTime*uView[1].y;
    float stream=noise2(vec2(p.x*24.,p.y*2.+t*1.33));
    vec2 run=vec2(p.x*33.+1.4*stream,p.y*6.8+5.*t);
    vec2 swirl=texture(uNoise,run/256.).ba-.5;
    veil=smoothstep(.06,.98,film)*(.34+.66*stream);
    flow=veil*(vec2(.079,.045)*swirl+vec2(0.,-.016));
  }
  float lens=smoothstep(.0,.14,bead);
  vec2 p=uv+aspect*(flow+normal*.068*lens);
  vec2 blur=aspect*(.001+.005*veil+.002*lens);
  vec3 bent=(behindGlass(p)*2.+behindGlass(p+blur)+behindGlass(p-blur)
    +behindGlass(p+vec2(blur.x,-blur.y))+behindGlass(p+vec2(-blur.x,blur.y)))/6.;
  float shine=pow(sat(dot(normal,vec2(.46,-.89))),7.);
  float edge=smoothstep(.015,.16,bead)*(1.-smoothstep(.20,.59,bead));
  bent*=1.-edge*.23;
  bent+=vec3(.69,.85,.98)*(.64*shine*edge+.092*edge+.045*veil);
  return mix(c,bent,sat(.93*lens+veil*1.4));
}
void main(){
  vec2 uv=vUv;
  vec3 ray=normalize(uView*vec3((uv*2.-1.)*uLens,1.));
  vec4 scene=texture(uScene,uv);
  vec3 c=scene.rgb;
  if(scene.a>.5){
    vec4 spray=texture(uSpray,uv);
    c=onGlass(uv,c*(1.-spray.a)+spray.rgb);
  } else {
    // Sample light through the same patch of rough water at three
    // distances along the sightline. Parallel beams soften in the haze.
    vec3 shaft=normalize(vec3(-.19,.73,-.71));
    vec2 dir=ray.xz-ray.y*shaft.xz/shaft.y;
    vec2 entry=uEye.xz-uEye.y*shaft.xz/shaft.y-wind*uTime*.4;
    float scatter=0.;
    for(int i=1;i<=3;i++){
      vec2 p=entry+dir*(float(i)*2.65);
      scatter+=texture(uNoise,p*.0071).r+.36*texture(uNoise,p*.0205).b;
    }
    float light=sat(dot(ray,shaft));
    float glow=pow(light,7.);
    c+=vec3(.086,.29,.34)*(.09+glow*.85)*smoothstep(1.48,3.54,scatter);
    c+=vec3(.26,.39,.32)*pow(light,39.)*.34;
    c*=1.-.24*dot(uv-.5,uv-.5);
    if(uImpact>0.){
      // Turbulent, aerated water briefly scatters the view at impact.
      vec2 p=uv*vec2(uSize.x/uSize.y,1.);
      float flow=fbm(p*2.7+uTime*vec2(-2.2,-2.8));
      vec2 turbulence=vec2(p.x*11.+2.8*flow,p.y*8.)+uTime*vec2(4.,-7.);
      float air=fbm(turbulence);
      float froth=smoothstep(.39,.90,air*.55+flow*.47+uv.y*.19);
      vec3 wash=mix(vec3(.006,.16,.22),vec3(.49,.85,.85),froth);
      vec2 wobble=texture(uNoise,turbulence/256.).ba-.5;
      vec2 pos=uv+wobble*.081*uImpact;
      vec2 delta=vec2(.013,.023)*uImpact;
      vec3 through=texture(uScene,bound(pos)).rgb*.36;
      through+=.16*(texture(uScene,bound(pos+delta)).rgb+texture(uScene,bound(pos-delta)).rgb
                   +texture(uScene,bound(pos+vec2(delta.x,-delta.y))).rgb
                   +texture(uScene,bound(pos-vec2(delta.x,-delta.y))).rgb);
      float transmission=.67-.46*smoothstep(.49,1.,uImpact);
      c=mix(c,through*transmission+wash*(.33+.67*uv.y),uImpact);
    }
  }
  // Signed distance to the local contour in screen pixels. Distant
  // silhouettes and the comparison divider can never generate a rim.
  if(uFollow>0.) {
    float level=clearance(uv);
    vec2 g=vec2(dFdx(level),dFdy(level));
    float size=clamp(uSize.y*.013,6.,19.);
    float scale=max(length(g),1e-7);
    float dist=level/(scale*size);
    if(abs(dist)<1.){
      vec2 stride=size*(g/scale)/uSize;
      vec3 airSide=texture(uScene,bound(uv+stride*(2.3-dist))).rgb;
      vec3 wetSide=texture(uScene,bound(uv-stride*(2.3+dist))).rgb;
      vec3 lens=mix(wetSide,airSide,smoothstep(-.28,.36,dist));
      float glint=exp(-34.*(dist-.22)*(dist-.22));
      float light=.25+dot(airSide,vec3(.3,.72,.28));
      lens+=light*vec3(.25,.33,.32)*glint+vec3(.016,.10,.12)*exp(-11.*dist*dist);
      c=mix(c,lens,1.-smoothstep(.20,1.,abs(dist)));
    }
  }
  color=vec4(c,1.);
}
`;
