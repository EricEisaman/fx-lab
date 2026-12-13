import { links,chain,integrate } from "./chain.js";
import { timed } from "./profile.js";
import { buoyMesh } from "../geometry.js";
import { surfaceFilm } from "./film.js";
import { body } from "./float.js";
import { oceanField } from "./sea.js";
import { view } from "./optics.js";

// One pose per ocean frame, shared by every vertex and the water pass.
const poseCode=view+body+oceanField+integrate+/* wgsl */ `
@group(0) @binding(8) var<storage,read> buoy:FloatState;
@group(0) @binding(9) var<storage,read_write> transform:mat4x4f;
@compute @workgroup_size(1)
fn pose() {
  let activity=cam.packet.z;
  let p=mix(anchor,buoy.pos,activity);
  let u=vec2f(.5,0.);
  let east=swell(p.xz+u).x;
  let west=swell(p.xz-u).x;
  let north=swell(p.xz+u.yx).x;
  let south=swell(p.xz-u.yx).x;
  let y=.52*swell(p.xz).x+.12*(east+west+north+south);
  let tilt=buoy.tilt*activity+.53*vec2f(west-east,south-north);
  let up=upAxis(tilt);
  let x=normalize(cross(up,vec3f(0.,0.,1.)));
  let z=cross(x,up);
  transform=mat4x4f(vec4f(x,0.),vec4f(up,0.),vec4f(z,0.),vec4f(p+vec3f(0.,y,0.),1.));
}
`;

const meshCode=view+body+oceanField+surfaceFilm+chain+/* wgsl */ `
@group(0) @binding(8) var<storage,read> model:mat4x4f;
@group(0) @binding(11) var<storage,read> nodes:array<Node>;
struct Vertex {
  @builtin(position) clip:vec4f,
  @location(0) world:vec3f, @location(1) n:vec3f,
  @location(2) @interpolate(flat) paint:u32,
  @location(3) local:vec3f,
}
@vertex
fn vertex(@location(0) position:vec3f,@location(1) normal:vec3f,@location(2) paint:f32) -> Vertex {
  let rotation=mat3x3f(model[0].xyz,model[1].xyz,model[2].xyz);
  var p=model[3].xyz+scale*(rotation*position);
  var n=rotation*normal;
  if(paint>4.5){
    let arc=-scale*(position.y+1.6)*f32(links)/lineLength;
    let k=clamp(i32(arc),0,links-1);
    let mid=mix(nodes[k].p,nodes[k+1].p,arc-f32(k));
    let tangent=normalize(nodes[min(links,k+2)].p-nodes[max(0,k-1)].p);
    let across=normalize(cross(vec3f(0.,0.,1.),tangent));
    let basis=mat3x3f(across,-tangent,cross(across,-tangent));
    p=mid+scale*basis*vec3f(position.x,0.,position.z);
    n=basis*normal;
  }
  let rel=p-cam.eye;
  let clip=vec2f(dot(rel,cam.right)/cam.aspect,dot(rel,cam.up))/cam.tangent;
  let v=vec4f(clip,.024,dot(rel,cam.forward));
  return Vertex(v,p,n,u32(paint),position);
}

// Match the simulation's angular coordinate and unfold the horizontal
// shoulder between the fender and the base of the painted tower.
fn wash(v:Vertex,n:vec3f,eye:vec3f,paint:vec3f) -> vec3f {
  let p=v.local*scale;
  let angle=atan2(p.z,p.x+.00001);
  let s=p.y+clamp(.576-length(p.xz),0.,deckWidth)*smoothstep(.21,.35,p.y);
  let uv=vec2f(angle/stepAngle,(s-bottomS)/stepHeight-.5);
  let state=filmAt(uv)*cam.packet.z;
  let water=fetchSea(v.world+n*.067).liquid;
  let contact=smoothstep(.04,.5,water.x);
  let wet=max(state.y,contact);
  // Break the draining sheet into narrow, uneven rivulets. Use the
  // simulation clock so a paused view or orbit never moves the water.
  let t=cam.sim.x;
  let strip=vec2f(angle/6.2831853,s);
  let warp=textureSampleLevel(noiseMap,repeatMap,vec2f(.042*p.x+.033*p.z,.024*(s+t*1.12)),0.).x;
  let u=strip.x+.008*(warp-.5);
  let large=textureSampleLevel(noiseMap,repeatMap,vec2f(u,.066*(s+t*1.32)),0.).x;
  let fine=textureSampleLevel(noiseMap,repeatMap,vec2f(u*2.,(s+t*1.41)*.32),0.).x;
  let streams=.51*large+.31*warp+.18*fine;
  let coverage=max(.87*contact,state.x);
  let groove=.5+.5*cos(angle*17.+1.51*sin(9.*angle+2.7*p.y)+1.2*sin(31.*angle));
  let streak=smoothstep(.61,.94,groove+.17*(streams-.5));
  let sheet=smoothstep(.04,.77,coverage*(.11+1.19*streams+.89*streak));
  let rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
  let glint=smoothstep(.68,.96,fine+.48*(streams-.5));
  let sky=vec3f(.15,.239,.31)*(.41+.59*max(0.,reflect(-eye,n).y));
  let radiance=vec3f(cam.weather.x)+cam.weather.w*vec3f(.44,.62,.92);
  let sheen=wet*(.025+1.23*rim+.19*streams)+sheet*(.49+.44*glint+.24*streak);
  var c=paint*(1.-.56*wet-.23*sheet)+sheen*sky*radiance;
  let lace=smoothstep(.46,1.05,coverage+(streams-.5)*1.6+.38*(fine-.5));
  let air=max(smoothstep(.06,.68,water.y)*contact,cam.packet.z*smoothstep(.13,.74,state.x));
  let froth=vec3f(.268,.415,.47)*(.55+fine*.59+.37*n.y);
  c=mix(c,froth*radiance,.78*lace*air);
  return c+vec3f(.41,.44,.47)*radiance*glint*(.18*wet+sheet*.68);
}

struct Result { @location(0) color:vec4f, @builtin(frag_depth) depth:f32 }
@fragment
fn pixel(v:Vertex) -> Result {
  let distance=length(v.world-cam.eye);
  let light=cam.solar.xyz;
  let eye=normalize(cam.eye-v.world);
  let n=normalize(v.n);
  let wear=textureSampleLevel(noiseMap,repeatMap,(v.local.xy+v.local.z*.59)*.33,0.).x;
  let colors=array<vec3f,6>(vec3f(.83,.069,.015),vec3f(.93,.88,.76),vec3f(.012,.016,.018),
    vec3f(.126,.15,.166),vec3f(1.,.181,.012),vec3f(.079,.067,.058));
  let sun=max(0.,dot(n,light));
  let halfDir=normalize(light+eye);
  let gloss=pow(max(0.,dot(n,halfDir)),select(58.,155.,v.paint==3u));
  let rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
  let diffuse=vec3f(.255,.32,.38)*(.94+.47*n.y)+vec3f(1.36,.926,.65)*sun;
  var c=colors[v.paint]*diffuse*(.84+.32*wear);
  c+=gloss*vec3f(1.25,1.08,.82)+rim*vec3f(.09,.138,.17);
  // Salt runs down from the gallery, oxidation collects at fittings
  // and a scuffed tide mark follows the float's own local waterline.
  let chart=vec2f(atan2(v.local.z,v.local.x+.00001)/6.2831853,v.local.y);
  let salt=textureSampleLevel(noiseMap,repeatMap,chart*vec2f(1.,.026),0.).x;
  let fleck=textureSampleLevel(noiseMap,repeatMap,chart*vec2f(3.,.42),0.).x;
  let band=abs(v.local.y+.072+.048*(salt-.5));
  let tide=(1.-smoothstep(.04,.21,band))*(.52+.48*fleck);
  let socket=exp(-6.*abs(v.local.y-.84))+exp(-5.*abs(v.local.y-2.45));
  let stud=pow(max(0.,cos(chart.x*50.2655)),12.);
  let oxide=vec3f(.14,.041,.013);
  if(v.paint<=1u){
    let chip=smoothstep(.71,.95,.48*wear+.52*fleck);
    let scuff=chip*(tide+.62*socket);
    c=mix(c,vec3f(.125,.131,.112)*diffuse,scuff);
    c*=1.-.39*tide-.27*socket-.13*salt;
    c=mix(c,oxide*diffuse,min(.78,stud*socket*(.56+.51*salt)));
  } else if(v.paint!=4u) {
    c=mix(c,oxide*diffuse,.66*smoothstep(.56,.91,.67*salt+.33*fleck));
    c*=.81+.34*fleck;
  }
  let height=v.local.y;
  let pits=textureSampleLevel(noiseMap,repeatMap,chart*vec2f(2.,.18)+.27,0.).x;
  let lines=textureSampleLevel(noiseMap,repeatMap,chart*vec2f(1.,.017)+.34,0.).x;
  let rough=clamp(.39*wear+.33*fleck+.28*pits,0.,1.);
  if(v.paint<2u || v.paint==3u) {
    let drip=exp(-2.2*abs(height-2.44))+exp(-3.2*abs(height-.79));
    let rusty=drip*(.32+.68*stud)*smoothstep(.41,.84,lines+.28*rough);
    let seam=exp(-74.*min(abs(height-1.91),abs(height-1.4)));
    let flake=smoothstep(.71,.84,rough+.17*socket+.14*seam+.22*rusty);
    let corrosion=mix(vec3f(.048,.011,.005),vec3f(.52,.144,.029),pits);
    c=mix(c,corrosion*diffuse,min(.96,.75*rusty+flake));
    let scratch=smoothstep(.86,.985,wear*.52+fleck*.48);
    c+=scratch*vec3f(.16,.18,.17)*(.22+sun);
    if(v.paint==3u){c+=vec3f(.68,.75,.81)*(.21*rim+.87*gloss)*(1.-flake);}
  }
  if(height<.19 && v.paint!=5u) {
    let colony=1.-smoothstep(-.45,.21,height-.25*(salt-.5)-.31*(lines-.5));
    let green=mix(vec3f(.014,.028,.012),vec3f(.19,.177,.068),rough);
    c=mix(c,green*diffuse,colony*(.24+.64*smoothstep(.31,.67,pits)));
    let tiled=chart*vec2f(103.,16.);
    let shell=length(fract(tiled)-.5);
    let cluster=smoothstep(.61,.82,salt*.42+.58*lines)*colony;
    let ring=smoothstep(.08,.15,shell)*(1.-smoothstep(.21,.32,shell));
    c+=cluster*ring*vec3f(.34,.32,.24)*(.62+wear);
  }
  c*=cam.weather.x+vec3f(.44,.62,.92)*cam.weather.w;
  let led=pow(max(0.,cos(cam.time*2.71)),18.);
  if(v.paint==4u){
    let groove=.5+.5*cos(159.*v.local.y);
    let core=pow(max(0.,dot(n,eye)),5.);
    c+=vec3f(1.,.264,.012)*(.28+.56*core+4.6*led)*(.48+.68*groove);
  }
  c+=vec3f(1.,.26,.04)*led*.36*exp(-2.77*length(v.local-vec3f(0.,3.05,0.)));
  if(wetGlass(v.world-cam.eye)) {
    let bounce=vec3f(.022,.052,.054)*(.89+.41*n.y);
    let fill=.13+.87*cam.weather.x;
    let rim=pow(1.-clamp(dot(n,eye),0.,1.),2.);
    c=(bounce+vec3f(.012,.065,.09)*rim)*fill+c*vec3f(.67,.84,.96);
  } else {
    if(v.paint!=4u && v.local.y<2.58 && v.local.y> -1.46) {c=wash(v,n,eye,c);}
    c=mix(c,vec3f(.45,.538,.6)*cam.weather.x,.024*max(0.,distance-6.));
  }
  // Store linear radiance and eye distance before resolving the water.
  return Result(vec4f(c,distance),min(distance/120.,1.));
}
`;

export function createBuoy(device,wave,resources) {
  const mesh=buoyMesh(links,true); // 9.09 m between the shackle and the mooring
  const vertices=device.createBuffer({size:mesh.byteLength,usage:GPUBufferUsage.COPY_DST|GPUBufferUsage.VERTEX});
  device.queue.writeBuffer(vertices,0,mesh);
  const poseModule=device.createShaderModule({label:"Buoy on FFT swell",code:poseCode});
  const update=device.createComputePipeline({layout:"auto",compute:{module:poseModule,entryPoint:"pose"}});
  const module=device.createShaderModule({label:"Navigation buoy",code:meshCode});
  const pipeline=device.createRenderPipeline({layout:"auto",vertex:{module,entryPoint:"vertex",buffers:[
    {arrayStride:28,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},
      {shaderLocation:1,offset:12,format:"float32x3"},{shaderLocation:2,offset:24,format:"float32"}]},
  ]},fragment:{module,entryPoint:"pixel",targets:[{format:"rgba16float"}]},
    depthStencil:{format:"depth24plus",depthWriteEnabled:true,depthCompare:"less"}});
  const group=(p,indices,extra=[])=>device.createBindGroup({layout:p.getBindGroupLayout(0),
    entries:[...indices.map(binding=>({binding,resource:resources[binding]})),...extra]});
  const solve=group(update,[0,5,7,13],[{binding:8,resource:{buffer:wave.hull}},{binding:9,resource:resources[8]}]);
  const cable=device.createBuffer({label:"Chain nodes",size:32*(links+1),usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_SRC});
  const nodes={binding:11,resource:{buffer:cable}};
  const moor=device.createComputePipeline({layout:"auto",compute:{module:poseModule,entryPoint:"moor"}});
  const attach=group(moor,[0,5,13],[{binding:9,resource:resources[8]},nodes]);
  const draw=group(pipeline,[0,1,2,4,5,7,8,13],[{binding:10,resource:{buffer:wave.film}},nodes]);
  return {
    cable,
    prepare(encoder) {
      const pass=encoder.beginComputePass(timed(encoder,"Mooring & pose"));
      pass.setPipeline(update);
      pass.setBindGroup(0,solve);
      pass.dispatchWorkgroups(1);
      pass.setPipeline(moor);
      pass.setBindGroup(0,attach);
      pass.dispatchWorkgroups(1);
      pass.end();
    },
    draw(pass) {
      pass.setPipeline(pipeline);
      pass.setBindGroup(0,draw);
      pass.setVertexBuffer(0,vertices);
      pass.draw(mesh.length/7);
    },
  };
}
