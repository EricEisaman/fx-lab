// The sparse projection grid exists for one substep. Particles are persistent.
// Use signed fixed-point momenta for portable WGSL scatter atomics.
export const SLOTS = 131072,
  GRAIN = 36,
  WATER = 12288,
  ITERATIONS = 8,
  MAX_SOLIDS = 22;
// The first 32 counter words describe one step, 32..44 survive between
// steps, 45..76 hold emission, phase and contact diagnostics. 77 counts
// fractures. Each rigid body adds a surface sample, impulse and torque.
// The active-node worklist starts past the largest possible readback.
export const HEADER = 80 + 7 * MAX_SOLIDS;
// Fixed controls, then three vec4s per solid, then up to six melt sources.
export const CONTROL_VECTORS = 20,
  MAX_MELT = 6;
export const COMMAND_VECTORS = CONTROL_VECTORS + 3 * MAX_SOLIDS + MAX_MELT;
export const kernel = `
struct Particle {
 p:vec4f, // position and enthalpy
 v:vec4f, // velocity and volume (mL)
 a:vec4f,b:vec4f,c:vec4f, // affine rows, material coordinates and phase
 local:vec4f, // carrier offset OR bank impact (tangent xz, spread), material tag
}
struct Bin {key:atomic<u32>,m:atomic<i32>,x:atomic<i32>,y:atomic<i32>,z:atomic<i32>,heat:atomic<i32>,water:atomic<i32>}
struct Node {
 old:vec4f,vel:vec4f, // old.xyz, temperature, predicted velocity, volume fraction
 near:vec4u,far:vec2u, rhs:f32, water:f32,
 pa:f32,pb:f32,cool:f32,mobility:f32,
}
struct Bed {h:f32,lake:f32,hot:atomic<u32>,wet:atomic<u32>}
@group(0) @binding(0) var<uniform> u:array<vec4f,${COMMAND_VECTORS}>;
@group(0) @binding(1) var<storage,read_write> particles:array<Particle>;
@group(0) @binding(2) var<storage,read_write> bins:array<Bin>;
@group(0) @binding(3) var<storage,read_write> grid:array<Node>;
@group(0) @binding(4) var<storage,read_write> r:array<atomic<u32>>;
@group(0) @binding(5) var<storage,read_write> bed:array<Bed>;
@group(0) @binding(6) var<storage,read_write> surface:array<vec2u>;
struct Neighbour {x:vec3f,next:u32,temp:f32,volume:f32,tag:f32,radius:f32,velocity:vec3f,settled:f32}
@group(0) @binding(7) var<storage,read_write> neighbours:array<Neighbour>;
const dt=1./60.;
const grain=${GRAIN}.;
const mask=${SLOTS - 1}u;
const stepSize=.06603854; // 8 x 36 mL per coarse control volume
const ring=${WATER}u;
const worklist=${HEADER}u;
const solids=${CONTROL_VECTORS}u;
fn sat(a:f32)->f32{return clamp(a,0.,1.);}
// Normalised enthalpy includes fusion energy between solidus and
// liquidus. In this range the same heat flux changes temperature less.
fn temperature(e:f32)->f32{
 if(e<.34){return e;}
 if(e<.54){return .34+(e-.34)*.32;}
 return .404+(e-.54);
}
fn rnd(a:u32)->f32{
 var n=a*747796405u+2891336453u;
 n=((n>>((n>>28u)+4u))^n)*277803737u;
 return f32((n>>22u)^n)/4294967296.;
}
fn tick()->u32{return u32(u[0].x);}
fn number()->u32{return u32(u[0].y);}
fn solidCount()->u32{return u32(u[0].z);}
fn column(pos:vec3f)->u32{
 let i=vec2u(clamp(round(pos.xz*20.)+vec2f(48.,40.),vec2f(0.),vec2f(96.,80.)));
 return i.x+97u*i.y;
}
fn mould(p:vec3f)->f32{
 let a=abs(p.xz-vec2f(1.06,.02));
 return max(max(a.x-.185,a.y-.405),a.x+a.y-.5);
}
fn spacing(fine:bool)->f32{return select(stepSize,.033,fine);}
fn fineAt(p:Particle)->bool{return p.local.w!=0. || p.p.y>.025 || bed[column(p.p.xyz)].lake<.5;}
fn key(q:vec3i,fine:bool)->u32{
 let v=vec3u(q+vec3i(256));
 return v.x|(v.y<<9u)|(v.z<<18u)|select(0u,1u<<27u,fine);
}
fn coords(k:u32)->vec3i{
 return vec3i(vec3u(k,k>>9u,k>>18u)&vec3u(511u))-vec3i(256);
}
fn hash(k:u32)->u32{
 var n=(k^(k>>16u))*0x7feb352du;
 n=(n^(n>>15u))*0x846ca68bu;
 return (n^(n>>16u))&mask;
}
// Slot SLOTS is a zero neighbour (free surface) and never inserted.
fn find(k:u32,insert:bool)->u32{
 var id=hash(k);
 for(var j=0u;j<96u;j++){
   var old=atomicLoad(&bins[id].key);
   if(old==k){return id;}
   if(old==0u){
     if(!insert){break;}
     let result=atomicCompareExchangeWeak(&bins[id].key,0u,k);
     if(result.exchanged){
       let slot=atomicAdd(&r[0],1u);
       atomicStore(&r[worklist+slot],id);
       // One writer per occupied group, including the last partial group.
       if((slot&127u)==0u){atomicMax(&r[16],1u+slot/128u);}
       return id;
     }
     if(result.old_value==k){return id;}
     if(result.old_value==0u){continue;}
   }
   id=(id+1u)&mask;
 }
 if(insert){atomicAdd(&r[1],1u);}
 return mask+1u;
}
fn corner(i:u32)->vec3i{return vec3i(i32(i&1u),i32((i>>1u)&1u),i32(i>>2u));}
fn scatterLevel(p:Particle,fine:bool){
 let h=spacing(fine);
 let g=p.p.xyz/h;
 let base=vec3i(floor(g));
 for(var j=0u;j<8u;j++){
   let c=base+corner(j);
   let d=vec3f(c)-g;
   let w=vec3f(1.)-abs(d);
   let m=i32(round(w.x*w.y*w.z*p.v.w*256.));
   if(m<=0){continue;}
   let id=find(key(c,fine),true);
   if(id>mask){continue;}
   let v=p.v.xyz+h*vec3f(dot(p.a.xyz,d),dot(p.b.xyz,d),dot(p.c.xyz,d));
   let mom=vec3i(round(v*f32(m)*32.*select(2.6,1.,p.local.w==3.)));
   atomicAdd(&bins[id].m,m);
   atomicAdd(&bins[id].x,mom.x);atomicAdd(&bins[id].y,mom.y);atomicAdd(&bins[id].z,mom.z);
   if(p.local.w==3.){atomicAdd(&bins[id].water,m);}
   else{atomicAdd(&bins[id].heat,i32(round(p.p.w*f32(m)*128.)));}
 }
}
@compute @workgroup_size(128)
fn scatter(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=number()+ring){return;}
 var p=particles[id.x];
 if(p.v.w<=0.||(p.local.w==1.&&u[3].z<.5)){return;}
 if(p.local.w==0.||p.local.w==3.){
   for(var j=0u;j<2u;j++){
     let o=u[14u+j];if(o.w<=0.){continue;}
     let d=p.p.xyz-o.xyz;
     if(dot(d,d)>.18){continue;}
     let old=u[16u+j].xyz;
     if(!inside(d,old,o.w)){continue;}
     let delta=u[8u+j].xyz-o.xyz;
     let omega=cross(old,u[12u+j].xyz);
     let drag=cross(omega,d);
     let moved=p.p.xyz+delta+drag*select(.85,.51,p.local.w==3.);
     let kick=limit((delta+drag)/dt,.95);
     p.p=vec4f(moved,p.p.w);
     p.v=vec4f(p.v.xyz*.96-.046*kick,p.v.w);
     particles[id.x]=p;
     break;
   }
 }
 atomicStore(&r[energySlot(id.x)],0u);
 let cell=vec3i(floor(p.p.xyz/.046));
 let bucket=hash(key(cell,false));
 let link=atomicExchange(&r[headSlot(bucket)],id.x+1u);
 let radius=select(.0186,clamp(.00625*pow(p.v.w,.33333),.002,.018),p.local.w==3.);
 neighbours[id.x]=Neighbour(p.p.xyz,link,p.p.w,p.v.w,p.local.w,radius,p.v.xyz,p.c.w);
 scatterLevel(p,false);
 if(fineAt(p)){scatterLevel(p,true);}
}
@compute @workgroup_size(128)
fn predict(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=atomicLoad(&r[0])){return;}
 let i=atomicLoad(&r[worklist+id.x]);
 let k=atomicLoad(&bins[i].key);
 let f=(k>>27u)!=0u;
 let h=spacing(f);
 let c=coords(k);
 let pos=vec3f(c)*h;
 let m=max(1.,f32(atomicLoad(&bins[i].m)));
 let water=f32(atomicLoad(&bins[i].water));
 let lava=m-water;
 let T=temperature(f32(atomicLoad(&bins[i].heat))/(max(1.,lava)*128.));
 let old=vec3f(f32(atomicLoad(&bins[i].x)),f32(atomicLoad(&bins[i].y)),f32(atomicLoad(&bins[i].z)))/(32.*(lava*2.6+water));
 var v=old+vec3f(0.,-9.81*dt,0.);
 let wall=bed[column(pos)].h;
 if(pos.y<wall+.3*h){v.y=max(0.,v.y);}
 let w=water/m;
 let mass=m/(256.*1e6*h*h*h);
 grid[i].old=vec4f(old,T);
 grid[i].vel=vec4f(v,mass);
 grid[i].water=w;
 grid[i].cool=0.;
 grid[i].mobility=2.6/mix(2.6,1.,w);
 grid[i].near=vec4u(find(k-1u,false),find(k+1u,false),find(k-512u,false),find(k+512u,false));
 grid[i].far=vec2u(find(k-262144u,false),find(k+262144u,false));
}
fn neighbour(i:u32,k:u32)->u32{
 if(k<4u){return grid[i].near[k];}
 return grid[i].far[k-4u];
}
@compute @workgroup_size(128)
fn divergence(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=atomicLoad(&r[0])){return;}
 let i=atomicLoad(&r[worklist+id.x]);
 let v=grid[i].vel;
 var div=0.;var diagonal=0.;
 for(var j=0u;j<6u;j++){
   let n=neighbour(i,j);
   let other=grid[n].vel;
   diagonal+=faceMobility(i,n);
   div+=select(-.5,.5,(j&1u)>0u)*(other[j/2u]-v[j/2u])*sat(other.w*5.);
 }
 // Volume error term stops pressure drift in the free boundary cells.
 let fine=(atomicLoad(&bins[i].key)>>27u)>0u;
 let correction=spacing(fine)/dt*clamp(v.w-.91,0.,1.8)*select(1.96,.72,fine);
 grid[i].rhs=correction-div;
 // The first Jacobi iteration starts from zero pressure everywhere.
 // Its neighbour sum vanishes. Reuse the divergence stencil and diagonal.
 grid[i].pb=clamp((correction-div)/diagonal,0.,4.);
 atomicAdd(&r[22],u32(abs(div)*1000.));
}
// Harmonic mean of the inverse densities shares one pressure flux
// across each liquid interface. Outside the free boundary pressure is zero.
fn faceMobility(i:u32,n:u32)->f32{
 if(u[19].x==0.){return 1.;}
 let a=grid[i].mobility;
 let b=grid[n].mobility;
 return select(a,2.*a*b/(a+b),b>0.);
}
fn relax(j:u32,odd:bool){
 if(j>=atomicLoad(&r[0])){return;}
 let i=atomicLoad(&r[worklist+j]);
 var sum=0.;var diagonal=0.;
 for(var k=0u;k<6u;k++){
   let n=neighbour(i,k);
   let w=faceMobility(i,n);
   diagonal+=w;
   if(odd){sum+=w*grid[n].pb;}else{sum+=w*grid[n].pa;}
 }
 let value=clamp((sum+grid[i].rhs)/diagonal,0.,4.);
 if(odd){grid[i].pa=value;}else{grid[i].pb=value;}
}
@compute @workgroup_size(128) fn evenPass(@builtin(global_invocation_id) id:vec3u){relax(id.x,false);}
@compute @workgroup_size(128) fn oddPass(@builtin(global_invocation_id) id:vec3u){relax(id.x,true);}
@compute @workgroup_size(128)
fn project(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=atomicLoad(&r[0])){return;}
 let i=atomicLoad(&r[worklist+id.x]);
 var grad=vec3f(0.);
 let old=grid[i].old;
 var viscosity=vec3f(0.);
 var cohesion=vec3f(0.);
 var heat=0.;
 for(var k=0u;k<6u;k++){
   let n=neighbour(i,k);
   let q=grid[n].old;
   grad[k/2u]+=select(-.5,.5,(k&1u)>0u)*faceMobility(i,n)*(grid[n].pa-grid[i].pa);
   let w=sat(grid[n].vel.w*2.);
   viscosity+=(q.xyz-old.xyz)*w;
   heat+=(q.w-old.w)*w*(1.-grid[n].water);
   cohesion[k/2u]+=select(-1.,1.,(k&1u)>0u)*w;
 }
 let water=grid[i].water;
 let mu=mix(mix(.143,.036,smoothstep(.35,1.,old.w)),.002,water);
 let tension=mix(.013,.009,water)*(1.-smoothstep(.3,.87,grid[i].vel.w));
 let velocity=grid[i].vel.xyz-grad+viscosity*mu+cohesion*tension;
 grid[i].vel.x=velocity.x;grid[i].vel.y=velocity.y;grid[i].vel.z=velocity.z;
 grid[i].cool-=heat*select(.011,.001,bed[column(vec3f(coords(atomicLoad(&bins[i].key)))*spacing((atomicLoad(&bins[i].key)>>27u)>0u))].lake>.5);
}
struct Sample {pic:vec3f,flip:vec3f,affine:mat3x3f,cool:f32,melt:f32,temp:f32,density:f32}
fn gatherLevel(p:Particle,fine:bool)->Sample{
 let h=spacing(fine);
 let g=p.p.xyz/h;let base=vec3i(floor(g));
 var s:Sample;
 for(var j=0u;j<8u;j++){
   let c=base+corner(j);
   let d=vec3f(c)-g;
   let f=vec3f(1.)-abs(d);
   let weight=f.x*f.y*f.z;
   let i=find(key(c,fine),false);
   if(i>mask){continue;}
   let v=grid[i].vel;
   let old=grid[i].old;
   s.pic+=v.xyz*weight;
   s.flip+=(v.xyz-old.xyz)*weight;
   s.affine+=mat3x3f(v.xyz*d.x,v.xyz*d.y,v.xyz*d.z)*weight;
   s.cool+=grid[i].cool*weight;
   s.melt+=v.w*weight*(1.-grid[i].water);
   s.temp+=(old.w-temperature(p.p.w))*weight*(1.-grid[i].water);
   s.density+=v.w*weight;
 }
 let q=fract(g);
 let inv=vec3f(1.)/(max(q*(vec3f(1.)-q),vec3f(.09))*h);
 s.affine=mat3x3f(s.affine[0]*inv.x,s.affine[1]*inv.y,s.affine[2]*inv.z);
 return s;
}
`;

// Contact kernels use metres, seconds, millilitres and signed distances.
// The cup carries a subset of the particles. There is no "refill" emitter.
export const contact = `
fn stepTag()->u32{return u32(u[0].w);}
fn tool()->u32{return u32(u[4].w);}
fn axis()->vec3f{return vec3f(-u[3].x*sin(u[1].w),cos(u[1].w),-u[3].y*sin(u[1].w));}
fn horizontal()->vec3f{return vec3f(u[3].x,0.,u[3].y);}
fn norm(v:vec3f)->vec3f{return v*inverseSqrt(max(1.e-10,dot(v,v)));}
fn limit(v:vec3f,k:f32)->vec3f{return v*min(1.,k*inverseSqrt(max(1.e-10,dot(v,v))));}
fn point(i:u32)->vec3f{return vec3f(f32(i%97u)-48.,0.,f32(i/97u)-40.)*.05;}
@compute @workgroup_size(128)
fn prepare(@builtin(global_invocation_id) id:vec3u){
 let i=id.x;
 if(i<7857u){
   let x=point(i);
   atomicStore(&bed[i].hot,0u);
   let previous=atomicLoad(&bed[i].wet);
   let added=atomicExchange(&r[steamSlot(i)],0u);
   let pressureNow=min(9500u,(previous>>16u)*74u/100u+added);
   atomicMax(&r[66],pressureNow);
   let wet=max(1u,previous&255u)-1u;
   atomicStore(&bed[i].wet,(pressureNow<<16u)|wet);
   if(tool()==3u||tool()==4u){
     let strength=sat(1.-distance(x.xz,u[4].xz)/.17);
     if(mould(x)>.09){
       let lo=select(.01,-.264,bed[i].lake>.5);
       bed[i].h=clamp(bed[i].h+strength*select(-.011,.016,tool()==3u),lo,.35);
     }
   }
 }
 // A finite free list. Slots are never recycled while holding liquid.
 if(i>=ring){return;}
 let count=u32(u[7].w);
 let ice=u32(u[19].w);
 if(count+ice==0u){return;}
 let slot=number()+(i+tick()*131u)%ring;
 if(particles[slot].v.w>0.){return;}
 let k=atomicAdd(&r[29],1u);
 if(k>=count+ice){return;}
 let melt=k>=count;
 var j=k;
 var n=max(1u,count);
 var inlet=u[6];
 if(melt){
   j-=count;
   for(var a=0u;a<${MAX_MELT}u;a++){
      inlet=u[solids+solidCount()*3u+a];
      n=max(1u,u32(ceil(inlet.w/6000.)));
      if(j<n){break;}
      j-=n;
   }
 }
 let amount=u32(inlet.w)/n+select(0u,1u,j<u32(inlet.w)%n);
 if(amount==0u){return;}

 let a=2.399963*f32(j)+.38*f32(tick()%10u);
 let phi=(f32(j)+.5)/f32(n);
 let rad=select(.024,.062,melt)*sqrt(phi);
 var p:Particle;
 let v=select(u[7].xyz,vec3f(0.,-.19,0.),melt);
 let span=select(vec3f(1.,0.,0.),normalize(vec3f(v.z,0.,-v.x)),abs(v.x)+abs(v.z)>.0001);
 let rise=normalize(cross(span,normalize(v)));
 p.p=vec4f(inlet.xyz+(span*cos(a)+rise*sin(a))*rad+v*dt*(phi-.5),.032);
 p.v=vec4f(v,f32(amount)*.001);p.local.w=3.;
 particles[slot]=p;
 atomicAdd(&r[33],amount);
 if(melt){atomicAdd(&r[42],amount);}
}
fn cylinder(d:vec3f,radius:f32,halfHeight:f32)->f32{
 let c=vec2f(length(d.xz)-radius,abs(d.y)-halfHeight);
 return length(max(c,vec2f(0.)))+min(0.,max(c.x,c.y));
}
fn box(d:vec3f,b:vec3f)->f32{
 let c=abs(d)-b;
 return length(max(c,vec3f(0.)))+min(0.,max(c.x,max(c.y,c.z)));
}
fn spin(q:vec4f,v:vec3f)->vec3f{
 return v+2.*cross(q.xyz,cross(q.xyz,v)+v*q.w);
}
fn solid(d:vec3f,radius:f32,kind:f32)->f32{
 if(kind==1.){return box(d,vec3f(.061,.059,.19));}
 if(kind==2.){return box(d,vec3f(radius));}
 if(kind==3.){return box(d,vec3f(.181,.044,.39));}
 if(kind==4.){return cylinder(d,radius,.35*radius);}
 return length(d)-radius;
}
fn inside(d:vec3f,ax:vec3f,r:f32)->bool{
 let h=dot(d,ax);
 if(h>.008){return false;}
 if(r<.18){return h>-.329&&dot(d,d)-h*h<r*r;}
 return dot(d,d)<r*r;
}
fn wall(j:u32,x:vec3f)->f32{
 let o=u[8u+j];
 let d=x-o.xyz;
 let h=dot(d,u[12u+j].xyz);
 let t=vec3f(sqrt(max(0.,dot(d,d)-h*h)),h,0.);
 if(o.w<.18){
   return max(cylinder(t+vec3f(0.,.17,0.),o.w,.17),-cylinder(t+vec3f(0.,.13,0.),o.w-.012,.191));
 }
 return max(abs(length(t)-o.w+.009)-.011,t.y);
}
fn floorY(pos:vec3f)->f32{
 let i=column(pos);
 let d=mould(pos);
 if(d<0.){return .042;}
 if(d<.066){return .224;}
 return bed[i].h;
}
fn bedSlope(x:vec3f)->vec2f{
 let e=vec2f(.05,0.);
 let slope=vec2f(floorY(x-e.xyy)-floorY(x+e.xyy),floorY(x-e.yyx)-floorY(x+e.yyx))*10.;
 return normalize(vec3f(slope.x,1.,slope.y)).xz;
}
// Jacobi pair constraint removes subcell clumping that pressure on a grid
// cannot see. Read a frozen snapshot, never another thread's updated pose.
fn separate(idx:u32)->vec4f{
 let center=neighbours[idx];
 let cell=vec3i(floor(center.x/.046));
 var correction=vec3f(0.);var conduction=0.;
 for(var j=0;j<27;j++){
   let c=cell+vec3i(j%3,(j/3)%3,j/9)-vec3i(1);
   var p=atomicLoad(&r[headSlot(hash(key(c,false)))]);
   for(var k=0;k<64&&p!=0u;k++){
     let id=p-1u;
     let other=neighbours[id];
     p=other.next;
     if(id==idx||(center.tag==1.)!=(other.tag==1.)){continue;}
     let d=center.x-other.x;let d2=dot(d,d);
     if(d2>.002116){continue;}
     let pressure=other.radius+center.radius;
     let dist=sqrt(d2+.00000001);
     let normal=select(d/dist,vec3f(select(-1.,1.,idx>id),0.,0.),d2<.00000001);
     let overlap=pressure-dist;
     let drag=select(.022,.071,center.tag==3.);
     let bond=select(0.,max(0.,1.-abs(overlap)/.011)*drag*pressure,(center.tag==3.)==(other.tag==3.));
     let inv=other.volume/max(.001,center.volume+other.volume)*select(1.,.21,center.tag!=3.&&other.tag==3.);
     correction+=normal*(max(0.,overlap)*.97-bond)*inv;
     if(center.tag!=3.&&other.tag!=3.){conduction+=(temperature(other.temp)-temperature(center.temp))*.019*sat((.046-dist)/.012);}
   }
 }
 return vec4f(limit(correction,.014),conduction);
}
// Swept contact with the denser phase. Inspect nearby grains in 3D,
// including overhangs, rather than coupling water to a single height field.
fn interfaceY(x:vec3f,v:vec3f,radius:f32)->vec4f{
 var n=vec3f(0.,1.,0.);
 let end=x+v*dt;
 let cell=vec3i(floor(end/.046));
 var top=-1.;
 for(var j=0;j<27;j++){
   let c=cell+vec3i(j%3,(j/3)%3,j/9)-vec3i(1);
   var p=atomicLoad(&r[headSlot(hash(key(c,false)))]);
   for(var k=0;k<64&&p!=0u;k++){
     let o=neighbours[p-1u];p=o.next;
     if(o.tag==3.||o.tag==1.||o.x.y>x.y+.01){continue;}
     let d=end.xz-o.x.xz;
     let reach=.019+radius;
     let h=reach*reach-dot(d,d);
     if(h>0.&&o.x.y+sqrt(h)>top){
       top=o.x.y+sqrt(h);n=norm(vec3f(d.x,sqrt(h)+.024,d.y));
     }
   }
 }
 return vec4f(n,top);
}
fn vesselAt(x:vec3f)->u32{
 for(var j=0u;j<2u;j++){
   let o=u[8u+j];
   let d=x-o.xyz;
   if(o.w>.01&&inside(d,u[12u+j].xyz,o.w)){return j;}
 }
 return 2u;
}

// Thermal conductance is local to moving particle pairs. The water-side
// and lava-side budgets use the same fixed-point latent energy unit.
fn energySlot(i:u32)->u32{return worklist+mask+1u+i;}
fn steamSlot(i:u32)->u32{return energySlot(number()+ring+i);}
// The contact hash and the projection grid have different occupancy.
fn waterSlot(i:u32)->u32{return steamSlot(7857u)+i;}
fn headSlot(i:u32)->u32{return waterSlot(ring)+i;}
fn pressure(i:u32)->f32{return f32(atomicLoad(&bed[i].wet)>>16u)/1800.;}
fn steamPush(pos:vec3f)->vec3f{
 let i=column(pos);
 if(i<98u||i>=7759u){return vec3f(0.);}
 let p=pressure(i);
 return limit(vec3f(pressure(i-1u)-pressure(i+1u),p*.54,pressure(i-97u)-pressure(i+97u)),1.);
}
@compute @workgroup_size(128)
fn exchange(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=ring){return;}
 let i=number()+id.x;
 if(particles[i].v.w<=0.){return;}
 let a=neighbours[i];
 let cell=vec3i(floor(a.x/.046));
 let vapour=pressure(column(a.x));
 let maxHeat=u32(a.volume*520.);
 var used=0u;
 let receiver=vesselAt(a.x);
 for(var j=0;j<27;j++){
   let c=cell+vec3i(j%3,(j/3)%3,j/9)-vec3i(1);
   var p=atomicLoad(&r[headSlot(hash(key(c,false)))]);
   for(var k=0;k<64&&p!=0u;k++){
     let b=p-1u;
     let other=neighbours[b];
     p=other.next;
     if(b>=number()||other.tag==1.||other.temp<=.105){continue;}
     let dist=distance(other.x,a.x);
     let touch=sat((a.radius+other.radius+.021-dist)/.021);
     if(touch<=0.||vesselAt(other.x)!=receiver){continue;}
     let conductivity=touch/(1.+vapour*.37);
     let potential=u32(max(0.,temperature(other.temp)-.10)*other.volume*1000./4.3);
     let flux=u32(f32(potential)*.34*conductivity);
     let cell=energySlot(b);
     for(var retry=0;retry<8;retry++){
       let old=atomicLoad(&r[cell]);
       if(old>=potential){break;}
       let q=min(min(flux,maxHeat-used),potential-old);
       if(q==0u){break;}
       if(atomicCompareExchangeWeak(&r[cell],old,old+q).exchanged){
         used+=q;atomicAdd(&r[67],1u);break;
       }
     }
     if(used>=maxHeat){break;}
   }
   if(used>=maxHeat){break;}
 }
 atomicStore(&r[energySlot(i)],used);
}

fn impactAt(x:vec3f,speed:f32){
 if(speed<=.55){return;}
 let impulse=round(speed*1000.);
 let q=vec3u((x+vec3f(3.))*impulse);
 atomicAdd(&r[73],u32(impulse));
 atomicAdd(&r[74],q.x);atomicAdd(&r[75],q.y);atomicAdd(&r[76],q.z);
}
fn flipParticle(idx:u32,src:Particle)->Particle{
 var p=src;
 var x=p.p.xyz;
 var v=p.v.xyz;
 var T=p.p.w;
 var tag=p.local.w;
 let water=tag==3.;
 let radius=select(.0162,clamp(.0062*pow(max(p.v.w,.01),1./3.),.002,.017),water);
 let seed=idx*41u+tick()*5u;
 let pair=separate(idx);
 let coarse=gatherLevel(p,false);
 var a=coarse;
 if(fineAt(p)){
   let f=gatherLevel(p,true);
   let blend=select(.66,.93,water||tag==1.||x.y>.22);
   a.pic=mix(a.pic,f.pic,blend);a.flip=mix(a.flip,f.flip,blend);
   a.affine=a.affine*(1.-blend)+f.affine*blend;
   a.density=mix(a.density,f.density,blend);
 }
 let alpha=select(mix(.08,.58,smoothstep(.35,1.,T)),.84,water);
 v=mix(a.pic,v+a.flip,alpha);
 let aff=transpose(a.affine);
 p.a=vec4f(limit(aff[0],14.)*.74,p.a.w);
 p.b=vec4f(limit(aff[1],14.)*.74,p.b.w);
 p.c=vec4f(limit(aff[2],14.)*.74,p.c.w);
 let bedIndex=column(x);
 let lake=bed[bedIndex].lake>.5;
 let cursor=u[4].xyz;
 let hand=u[1].xyz;
 let ax=axis();
 let right=horizontal();
 let gesture=stepTag();
 let dist=distance(x.xz,cursor.xz);
 let inCast=mould(x)<0.&&x.y<.235;
 let submerged=lake&&x.y<.048;
 let before=x;
 let freeJet=(water&&p.c.w<.5)||tag==4.||(tag==2.&&p.c.w>.5);
 let inAir=freeJet&&x.y>max(.025,floorY(x))+.044&&(coarse.temp<.002||!water);
 if(inAir){
   // Avoid spurious cross-jet pressure when the outlet is narrower
   // than one cell. Retain the FLIP impulse and attenuate PIC diffusion.
   let ballistic=src.v.xyz-vec3f(0.,dt*9.81,0.);
   v=mix(ballistic,v,select(.095,.037,water));
 }else if(water){p.c.w=1.;}
 // Estimate displaced melt on the shared grid. The fine grid near
 // the surface can consist entirely of water and report zero support.
 let fraction=smoothstep(.04,.64,coarse.melt);
 let bulk=lake&&x.y<.07;
 if(water){
   // A thin deposit and a deep bath displace different volumes.
   let buoyancy=select(select(0.,.21,a.density>.47&&coarse.temp>.05),9.81*dt*2.6*fraction,bulk);
   v.y+=buoyancy;
 }
 if(x.y<.34&&x.y>-.11&&tag!=1.){
    v+=steamPush(x)*select(.026,.109,water);
 }
 if(!water){
   let transferred=atomicLoad(&r[energySlot(idx)]);
   atomicAdd(&r[64],transferred);
   let actualLoss=f32(transferred)*.0043/p.v.w;
   let conductivity=select(1.,.112,submerged);
   T+=(coarse.temp*.087+pair.w-coarse.cool)*conductivity-actualLoss;
   atomicAdd(&r[48],u32(max(0.,actualLoss)*p.v.w*1000.));
   if(submerged&&tag==0.){
     // The hot reservoir is maintained at depth. A cold skin insulates it.
     let t=f32(tick())*dt;
     let heat=.83+.11*sin(4.3*x.x+sin(6.*x.z))+.07*cos(9.*x.z+t*.23);
     T+=(heat-T)*(.0016+.021*smoothstep(.02,.19,-x.y));
     v+=vec3f(sin(x.z*5.+t),.23*cos(3.*x.x+t),-cos(x.x*5.-t))*.006;
     // A submerged intake recirculates existing grains to the open sluice.
     if(x.y<-.148&&T>.52&&distance(x.xz,vec2f(-.55,-.68))<.39&&u[18].x>0.){
       let rank=atomicAdd(&r[30],1u);
       if(rank<u32(round(u[18].x*6.))){
         let jitter=rnd(seed);
         let pos=vec3f(-.55+(f32(rank)-2.5)*.032,.418+.028*jitter,-1.24+.022*rnd(seed+5u));
         p.p=vec4f(pos,T);p.v=vec4f(u[18].w*1.6+(jitter-.5)*.14,-.24,.82,p.v.w);
         p.local=vec4f(0.,0.,0.,4.);p.c.w=1.;
         atomicAdd(&r[32],1u);return p;
       }
     }
   }else{
     T-=select(.00064,.00088,tag==1.)*T;
     if(tag==1.&&u[5].w>0.){T+=(1.04-T)*.1;}
   }
   // Brittle skin stores tension from differential cooling. A fissure
   // frees the local grain instead of artificially heating it on impact.
   let struck=((tool()==1u&&dist<.085)||(tool()==5u&&dist<.16))&&abs(x.y-cursor.y)<.22;
   if(struck){v+=limit(u[5].xyz*.21,.65)+vec3f(0.,.11,0.);}
   if(tag==0.||tag>=10.){
     let brittle=1.-smoothstep(.40,.66,T);
     let shock=actualLoss*2.15+abs(pair.w)*.29+abs(T-src.p.w)*.34;
     let load=select(0.,select(.32,1.52,tool()==5u),struck);
     let strength=.8+.36*rnd(idx+21u);
     let tension=p.c.w*.983+(shock+load)*brittle/strength;
     p.c.w=clamp(tension,0.,1.4);
     if(T>.56){p.c.w*=.67;}
     if(tension>1.&&T<.49){
       let loc=vec3u((x+vec3f(3.))*10000.);
       atomicAdd(&r[68],1u);atomicAdd(&r[77],1u);
       atomicAdd(&r[69],loc.x);atomicAdd(&r[70],loc.y);atomicAdd(&r[71],loc.z);
       if(tag>=10.){p.local=vec4f(0.);}
       tag=5.;p.c.w=1.;
       v+=norm(vec3f(x.x-cursor.x,.15,x.z-cursor.z))*(.13+.39*sat(load));
     }
   }else if(tag==5.){
     p.c.w*=.986;
     if(p.c.w<.46||T>.57){tag=0.;p.c.w=.12;}
   }
   T=clamp(T,.065,1.22);
   // Smooth latent interval. A solid keeps its material position, but
   // remains in the thermal stencil and can melt again.
   let liquid=smoothstep(.34,.54,T);
   if(tag!=1.&&tag!=5.){v*=mix(.0,.997,liquid);}
   if(tag==5.&&bulk){v.y+=9.81*dt*1.27*fraction;v*=1.-.23*fraction;}
   if(tool()==6u&&inCast&&T>.42){
     let d=x.xz-vec2f(1.06,.02);
     let ringDist=abs(length(d)-.10);
     if(ringDist<.027&&x.y>u[4].y-.03){
       v+=vec3f(d.x,-.32,d.y)*(.7-ringDist*18.);
     }
   }
   if(tag<10. && tag!=1. && ((gesture==1u&&inCast)||(gesture==2u&&distance(x.xz,u[10].xz)<.146&&abs(x.y-u[10].y)<.137&&T<.55))){
     tag=u[10].w;
     p.local=vec4f(x-u[10].xyz,tag);
   }
   if(tag>=10.){
     var bound=false;
     for(var j=0u;j<solidCount();j++){
       let o=u[solids+j*3u];
       if(u[solids+j*3u+1u].w==tag&&T<.61){
         x=o.xyz+spin(u[solids+j*3u+2u],p.local.xyz);v=vec3f(0.);bound=true;
         if(lake&&x.y<.13){T+=.007;}
         atomicOr(&r[50],1u<<j);
         atomicAdd(&r[24],1u);break;
       }
     }
     if(bound){p.p=vec4f(x,T);p.v=vec4f(v,p.v.w);return p;}
     tag=select(0.,5.,T<.49);p.c.w=select(0.,1.,tag==5.);v.y=.45*rnd(seed);v+=norm(p.local.xyz)*.32;
     p.local=vec4f(0.,0.,0.,tag);
   }
 }
 if(tag==1.){
   // Non-inertial frame of the ladle. Constrain normal velocity at the
   // curved wall only. A free surface can roll over the tilted opening.
   let shift=u[2].xyz*dt;
   var d=x-hand+shift;
   v-=limit((u[2].xyz-u[11].xyz)*.25,.84);
   d+=dt*v;
   let h=dot(d,ax);
   let mouth=dot(d,right)*cos(u[1].w)+d.y*sin(u[1].w);
   let spill=u[3].w>0.&&h>-.025&&mouth<-.049 && T>.25;
   var rank=999u;
   if(spill){rank=atomicAdd(&r[27],1u);}
   if(u[18].y>.5&&u[3].w>0.&&h>0.&&T>.25){
       tag=2.;p.c.w=1.;
       x=hand+d;
       v+=limit(u[2].xyz,.8)+ax*.08;
   }else if(u[18].y<.5&&rank<min(u32(u[3].w),max(atomicLoad(&r[37]),u32(u[11].w))-u32(u[11].w))){
      tag=2.;p.c.w=1.;
      let side=vec3f(-right.z,0.,right.x);
      let tangent=right*cos(u[1].w)+vec3f(0.,sin(u[1].w),0.);
      let phi=(f32(rank)+.5)/max(1.,u[3].w);
      let theta=2.4*f32(rank)+f32(tick()%10u)*.45;
      let rad=sqrt(phi)*.057;
      let lip=side*cos(theta)*rad-tangent*.225;
      v=.12*u[2].xyz+vec3f(0.,-1.09,0.)-right*.114+side*cos(theta)*rad*.24;
      x=hand+lip+ax*(.026+.65*rad*sin(theta))+v*dt*phi;
   }else{
     if(h>-.009){d-=ax*(h+.009);v-=ax*max(0.,dot(v,ax));}
     if(length(d)>.204){let n=norm(d);d=n*.204;v-=n*max(0.,dot(n,v));}
     x=hand+d;
   }
 }else{
   var caught=false;
   let hd=x-hand;
   let receiver=vesselAt(x);
   let drawFrom=select(receiver==2u,receiver==u32(u[5].w)-2u,u[5].w>=2.);
   let dipping=drawFrom&&u[5].w>0.&&tag==0.&&T>.27;
   if(dipping&&length(hd.xz)<.31&&hd.y<.09&&hd.y>-.26){
     v-=vec3f(hd.x,0.,hd.z)*.64;
   }
   if(dipping&&length(hd.xz)<.218&&hd.y<.048&&hd.y>-.24){
     let old=atomicLoad(&r[37]);
     if(old<620u&&atomicAdd(&r[28],1u)<min(620u-old,52u)){
       tag=1.;x=hand+limit(hd,.20);v*=.35;caught=true;p.local=vec4f(0.,0.,0.,tag);
     }
   }
   if(!caught){
     // Keep the outside of the moving bowl impenetrable.
     if(u[3].z>.5&&!dipping&&tag!=2.&&receiver==2u&&length(hd)<.224+radius&&dot(hd,ax)<.012){
       let n=norm(hd);
       x=hand+n*(.224+radius);
       v+=limit(n*max(0.,dot(u[2].xyz-v,n)),1.6);
       atomicAdd(&r[26],1u);
     }
     if(tool()==1u&&dist<.046+radius&&x.y>cursor.y-.135&&x.y<cursor.y+.24){
       let n=norm(vec3f(x.x-cursor.x,0.,x.z-cursor.z));
       x+=n*(.046+radius-dist);v+=limit(n*max(0.,dot(u[5].xyz-v,n)),1.5);
     }
     if(tool()==2u&&dist<.47&&x.y>-.012){v+=right*(.47-dist)*.34;}
     for(var j=0u;j<solidCount();j++){
       let o=u[solids+j*3u];let motion=u[solids+j*3u+1u];
       let q=u[solids+j*3u+2u];
       let d=spin(vec4f(-q.xyz,q.w),x-o.xyz);
       if(dot(d,d)>.27){continue;}
       let kind=select(motion.w,select(4.,3.,o.w<0.),motion.w>=10.);
       let rad=abs(o.w);
       let gap=solid(d,rad,kind)-radius;
       if(gap<0.){
         let e=vec2f(.001,0.);
         let n=spin(q,norm(vec3f(solid(d+e.xyy,rad,kind),solid(d+e.yxy,rad,kind),solid(d+e.yyx,rad,kind))-vec3f(gap+radius)));
         x-=n*gap;
         let dv=n*clamp(dot(motion.xyz-v,n),0.,2.);
         if(water){impactAt(x,length(dv));}
         v+=dv;
         // Equal and opposite reaction, accumulated in 0.01 g m/s.
         let impulse=vec3i(round(-dv*p.v.w*select(260.,100.,water)));
         let base=81u+7u*j;
         atomicAdd(&r[base],bitcast<u32>(impulse.x));
         atomicAdd(&r[base+1u],bitcast<u32>(impulse.y));
         atomicAdd(&r[base+2u],bitcast<u32>(impulse.z));
         let torque=vec3i(round(cross(x-o.xyz,vec3f(impulse))));
         atomicAdd(&r[base+3u],bitcast<u32>(torque.x));
         atomicAdd(&r[base+4u],bitcast<u32>(torque.y));
         atomicAdd(&r[base+5u],bitcast<u32>(torque.z));
         if(water&&kind==1.){atomicOr(&r[18],1u<<j);}
         if(!water&&kind==2.){T=max(.09,T-.014);}
         if(!water&&motion.y<-.85){p.c.w+=.7*sat(-motion.y*.46);v+=n*.42;}
       }
     }
     let mobility=select(smoothstep(.22,.45,T),1.,water)*select(1.,select(.105,.022,water),inAir);
     v=limit(v+pair.xyz*(.81/dt)*mobility,5.);
     if(water){
       // Tangential gravity on the stepped rock bed. A bead can pin to
       // a dry ledge until enough liquid arrives to overcome adhesion.
       if(!lake&&receiver==2u&&x.y-floorY(x)<radius+.022&&!inCast){
         let downhill=bedSlope(x);
         v+=vec3f(downhill.x,0.,downhill.y)*.13;
         let dry=1.-f32(atomicLoad(&bed[bedIndex].wet)&255u)/255.;
         let pin=dry*(1.-smoothstep(1.,4.,p.v.w))*(1.-smoothstep(.025,.19,length(v.xz)));
         v.x*=.976-.49*pin;v.z*=.976-.49*pin;
       }
       // Penetrating droplets entrain the denser fluid and lose their
       // normal speed. Use the shared stencil for this drag as well.
       if(bulk&&receiver==2u){
         let immersion=smoothstep(.018,.42,coarse.melt);
         let impulse=max(-v.y,0.)*immersion;
         if(impulse>.55){impactAt(x,impulse);}
         v.y+=impulse;
         v.x*=1.-.049*immersion;v.z*=1.-.049*immersion;
       }
       let hit=interfaceY(x,v,radius);
       if(x.y+v.y*dt<hit.w){
          let normalSpeed=max(0.,-dot(v,hit.xyz));
          x.y=max(hit.w,x.y);
          v+=normalSpeed*hit.xyz*1.14;
          v.y=max(0.,v.y);
          v*=.83;
          impactAt(x,normalSpeed);
          p.c.w=1.;
       }
     }
     let incident=v;
     // Swept substeps also catch the thin walls of a glass and the mould.
     for(var m=0;m<3;m++){
       let old=x;
       x+=v*(dt/3.);
       for(var j=0u;j<2u;j++){
         let o=u[8u+j];if(o.w<.01){continue;}
         let d=x-o.xyz;if(length(d)>.48){continue;}

         let gap=wall(j,x)-radius;
         let wetting=water&&o.w<.18&&receiver==j&&gap<radius;
         if(gap<0.||wetting){
           let e=vec2f(.0005,0.);
           let n=norm(vec3f(wall(j,x+e.xyy),wall(j,x+e.yxy),wall(j,x+e.yyx))-vec3f(gap+radius));
           if(gap<0.){
             if(water){impactAt(x,-dot(n,v));}
             x-=n*gap;v-=n*min(0.,dot(n,v))*1.12;
           }else if(wetting){v-=n*.014*(1.-gap/radius);}
         }

       }
       let h=floorY(x)+radius;
       if(x.y<h){
         if(old.y+.003<h && floorY(old)<h-radius-.01){
           x.x=old.x;x.z=old.z;v.x*=-.23;v.z*=-.23;
         }else{
           if(water){impactAt(x,-v.y);}
           x.y=h;v.y=max(0.,-v.y*select(.052,.23,water));v.x*=.95;v.z*=.95;
         }
       }
     }
     let vessel=vesselAt(x);
     if(tag==4.&&x.y<=max(.012,floorY(x)+.043)){tag=0.;p.c.w=0.;}
     if(tag==2.&&(vessel<2u||x.y<=floorY(x)+.045||submerged||(a.density>.66&&v.y>-.59&&x.y<.29))){
       tag=0.;p.c.w=0.;atomicAdd(&r[36],1u);
     }
     // Free melt on a ledge spreads along the impact tangent. Keep the
     // footprint with the grain as it creeps, freezes, or leaves the edge.
     if(tag==0.||tag==5.){
       let edge=mould(x);
       let shore=(bed[column(x)].lake<.5||edge<.066)&&edge>=0.&&vessel==2u;
       let gap=x.y-floorY(x)-radius;
       // The next layer can rest on melt without touching the bed. Share
       // the pooled surface, but keep substrate drag and cooling at contact.
       let contact=gap>=-.003&&gap<.009;
       let supported=gap>=.009&&gap<.052&&coarse.melt>.062&&abs(incident.y)<.38;
       if(shore&&(contact||supported)){
         let downhill=bedSlope(x);
         if(p.local.z<=0.){
           let a=6.283185*rnd(idx+95u);
           let dir=incident.xz+.24*downhill+.095*vec2f(cos(a),sin(a));
           let force=sat(.49*length(dir)+.12*max(0.,-incident.y));
           let tangent=dir/max(.0001,length(dir));
           p.local=vec4f(tangent*(.43+.75*force),0.,tag);
         }
         // The first unit encodes spreading, the next measures the amount
         // of adjoining melt. Isolated grains stay below the pooling threshold.
         let pooled=smoothstep(.062,.226,coarse.melt);
         p.local.z=select(min(1.,p.local.z+.16),mix(p.local.z,1.+pooled,.21),p.local.z>=1.);
         // A lone drop has much more exposed area per unit of volume
         // than a deep puddle. Heat loss here is to the cold substrate.
         if(contact){
           let exposure=1.-smoothstep(.045,.31,coarse.melt);
           let transfer=mix(.00092,.0048,exposure)*(.75+.46*rnd(idx+11u));
           T=max(.065,T-(T-.065)*transfer*min(1.,p.local.z));
           let liquid=smoothstep(.32,.68,T);
           let drift=v.xz+downhill*(.086*liquid);
           let adhesion=mix(.28,.976,liquid);
           v=vec3f(drift.x*adhesion,v.y,drift.y*adhesion);
         }
       }else{
         p.local.z=max(0.,min(1.,p.local.z)-.25);
       }
     }
     if(water){
       let amount=u32(round(p.v.w*1000.));
       // Heat cold water to the boiling point before removing any volume.
       // .145 is the sensible-to-latent energy ratio for a cold inlet.
       let received=atomicLoad(&r[energySlot(idx)]);
       atomicAdd(&r[65],received);
       let absorbed=sat(f32(received)/f32(amount));
       let sensible=min(absorbed,.145*(1.-T));
       T=clamp(T+sensible/.145-select(.00055,0.,absorbed>0.),.032,1.);
       let vap=min(amount,u32(round(f32(amount)*(absorbed-sensible))));

       if(vap>0u){
         atomicAdd(&r[15],vap);
         let q=vec3u((x+vec3f(3.))*10000.);
         atomicAdd(&r[45],q.x);atomicAdd(&r[46],q.y);atomicAdd(&r[47],q.z);
         atomicAdd(&r[49],1u);
         atomicAdd(&r[34],vap);
         atomicOr(&bed[bedIndex].wet,65535u);atomicAdd(&r[steamSlot(bedIndex)],vap);
       }
       var remaining=amount-vap;
       if(abs(x.x)>2.38||abs(x.z)>1.98){
         atomicAdd(&r[35],remaining);remaining=0u;
       }
       if(remaining<20u){atomicAdd(&r[43],remaining);p.v.w=0.;return p;}
       p.v.w=f32(remaining)*.001;
       // Reuse the exact inventory counter as the indirect instance count.
       // Only survivors of evaporation, merging and drainage enter the list.
       let live=atomicAdd(&r[12],1u);
       atomicStore(&r[waterSlot(live)],idx);
       atomicAdd(&r[13],remaining);
       if(vessel<2u){atomicAdd(&r[10u+vessel],remaining);}
       else if(x.y>max(.04,floorY(x))+.06&&v.y<-.29){atomicAdd(&r[14],remaining);}
       if(x.y<=max(.04,floorY(x))+.024){atomicOr(&bed[column(x)].wet,255u);}
     }else if(vessel<2u){
       atomicAdd(&r[8u+vessel],1u);
       if(lake){T+=(.96-T)*.01;}
     }
   }
 }
 x=clamp(x,vec3f(-2.39,-.32,-1.99),vec3f(2.39,1.48,1.99));
 if(!all(abs(x)<vec3f(4.))||!all(abs(v)<vec3f(50.))||!(abs(T)<2.)){atomicAdd(&r[1],1u);return src;}
 if(!water){
   if(tag==1.){atomicAdd(&r[2],1u);atomicAdd(&r[25],u32(T*1000.));}
   else{
     if(mould(x)<0.&&x.y<.224){
       atomicAdd(&r[3],1u);
       if(T<.46){atomicAdd(&r[4],1u);}
       atomicMax(&r[5],u32(T*1000.));atomicAdd(&r[6],u32(T*1000.));
     }
     if(x.y<-.12){atomicAdd(&r[21],1u);}
     if(T<.46){atomicAdd(&r[17],1u);}
     if(tag==2.){atomicAdd(&r[7],1u);}
     if((tag==2.||bed[bedIndex].lake<.5)&&T>.32){
       let light=select(select(55u,59u,x.z<0.),51u,tag==2.);
       let weight=u32(T*T*T*T*128.);
       let q=vec3u((x+vec3f(3.))*f32(weight)*32.);
       atomicAdd(&r[light],q.x);atomicAdd(&r[light+1u],q.y);atomicAdd(&r[light+2u],q.z);atomicAdd(&r[light+3u],weight);
     }
     if(tag==0.&&x.y<.32){
       let h=u32((x.y+.4)*5000.);
       atomicMax(&bed[column(x)].hot,(h<<16u)|u32(T*10000.));
     }
   }
   if(dist<.092&&abs(x.y-cursor.y)<.15){
     atomicMax(&r[19],u32((x.y+.5)*10000.));
     atomicAdd(&r[20],u32(T*1000.));atomicAdd(&r[23],1u);
   }
 }
 p.a.w=clamp(p.a.w*.994-(x.x-before.x),-.56,.56);
 p.b.w=clamp(p.b.w*.994-(x.z-before.z),-.56,.56);
 p.p=vec4f(x,T);p.v=vec4f(v,p.v.w);p.local.w=tag;
 return p;
}
// Coarsen resting puddles without draining them. Both members traverse
// the same immutable bucket, so only one consumes the other. The merged
// particle inherits the pair's volume, centre of mass, momentum and heat.
fn eligible(o:Neighbour)->bool{
  return o.tag==3.&&o.settled>.5&&o.volume<12.&&dot(o.velocity,o.velocity)<2.25;
}
fn mergeDrops(idx:u32,src:Particle)->Particle{
  var p=src;
  let a=neighbours[idx];
  if(!eligible(a)||atomicLoad(&r[energySlot(idx)])>0u){return p;}
  let cell=vec3i(floor(a.x/.046));
  var link=atomicLoad(&r[headSlot(hash(key(cell,false)))]);
  var first=0u;
  for(var k=0;k<64&&link!=0u;k++){
    let id=link-1u;
    let o=neighbours[id];
    link=o.next;
    if(!eligible(o)||atomicLoad(&r[energySlot(id)])>0u||any(vec3i(floor(o.x/.046))!=cell)){continue;}
    if(first==0u){first=id+1u;continue;}
    if(idx!=id&&idx+1u!=first){break;}
    let other=neighbours[select(id,first-1u,id==idx)];
    if(distance(other.x,a.x)>.034||vesselAt(a.x)!=vesselAt(other.x)){break;}
    if(id==idx){p.v.w=0.;return p;}
    let ml=(round(a.volume*1000.)+round(other.volume*1000.))*.001;
    let f=other.volume/ml;
    p.p=mix(p.p,vec4f(other.x,other.temp),f);
    p.v=vec4f(mix(a.velocity,other.velocity,f),ml);
    atomicAdd(&r[41],1u);
    break;
  }
  return p;
}
@compute @workgroup_size(128)
fn gather(@builtin(global_invocation_id) id:vec3u){
 if(id.x>=number()+ring){return;}
 let p=particles[id.x];
 if(p.v.w<=0.){return;}
 if(p.local.w!=3.){atomicAdd(&r[31],u32(round(p.v.w*1000.)));}
 // A stowed ladle travels with the tool rack, thermally isolated from
 // the world. It cannot cool, divert or boil a jet from a different tool.
 if(p.local.w==1.&&u[3].z<.5){
   particles[id.x].p=vec4f(p.p.xyz+u[2].xyz*dt,p.p.w*.99912);
   particles[id.x].v=vec4f(0.,0.,0.,p.v.w);
   atomicAdd(&r[2],1u);atomicAdd(&r[25],u32(p.p.w*999.12));return;
 }
 if(p.local.w==3.){
   let drop=mergeDrops(id.x,p);
   if(drop.v.w<=0.){particles[id.x]=drop;return;}
   particles[id.x]=flipParticle(id.x,drop);
 }else{particles[id.x]=flipParticle(id.x,p);}
}
@compute @workgroup_size(128)
fn finish(@builtin(global_invocation_id) id:vec3u,@builtin(num_workgroups) groups:vec3u){
 let i=id.x;
 // Gather is finished. Each unique insertion has one worklist entry.
 // Retire only these bins, including the tail of a crowded projection.
 let used=atomicLoad(&r[0]);
 for(var j=i;j<used;j+=groups.x*128u){
   let b=atomicLoad(&r[worklist+j]);
   atomicStore(&bins[b].key,0u);
   atomicStore(&bins[b].m,0);
   atomicStore(&bins[b].x,0);
   atomicStore(&bins[b].y,0);
   atomicStore(&bins[b].z,0);
   atomicStore(&bins[b].heat,0);
   atomicStore(&bins[b].water,0);
 }
 if(i==0u){
   atomicStore(&r[37],atomicLoad(&r[2]));
   atomicMax(&r[39],atomicLoad(&r[0]));
   atomicStore(&r[40],tick());atomicAdd(&r[44],atomicLoad(&r[1]));
   let requested=u32(u[7].w)+u32(u[19].w);
   let available=atomicLoad(&r[29]);
   if(requested>available){atomicAdd(&r[38],requested-available);}
 }
 if(i<solidCount()){
    // Probe the local free surface outside the displaced footprint. Keep
    // isolated spray and carried grains out of the buoyancy measurement.
    let o=u[solids+3u*i];
    var height=0.;var heat=0.;var weight=0.;
    for(var k=0u;k<12u;k++){
      let angle=f32(k)*.5235988;
      let q=o.xyz+vec3f(cos(angle),0.,sin(angle))*(abs(o.w)+.046);
      let h=atomicLoad(&bed[column(q)].hot);
      let y=f32(h>>16u)/5000.-.4;
      if(h!=0u&&y<.08&&bed[column(q)].lake>.5){
        height+=y;heat+=f32(h&65535u);weight+=1.;
      }
    }
    if(weight>=3.){
      atomicStore(&r[80u+7u*i],(u32((height/weight+.42)*10000.)<<16u)|u32(heat/weight));
    }
 }
 if(i>=7857u){return;}
 let x=point(i);
 let h=bed[i].h;
 let n=(vec2f(127.)+126.*bedSlope(x))/255.;
 let height=u32(clamp((h+.25)*43253.1,0.,65535.));
 let wet=atomicLoad(&bed[i].wet);
 let moisture=min(15u,(wet&255u)/16u);
 // Reuse the two unused terrain channels for heat and contact shadow.
 var glow=0.;var contact=0.;
 if(bed[i].lake<.5){
   let a=atomicLoad(&bed[i].hot);
   let level=f32(a>>16u)/5000.-.4;
   if(a>0u&&abs(level-h)<.06){
     contact=1.;
     glow=smoothstep(.24,1.05,f32(a&65535u)*.0001);
   }
 }
 surface[i]=vec2u((height>>8u)|((height&255u)<<8u)|(moisture<<24u),pack4x8unorm(vec4f(n,glow,contact)));
}`;
