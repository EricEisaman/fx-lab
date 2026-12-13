// Endpoints coincide with the spring used by floatStep. The intervening
// nodes carry momentum and feel gravity, drag and the persistent current.
// Constraint projection runs entirely on the GPU, after the FFT pose.
export const links=50;
export const chain=/* wgsl */ `
const links=${links};
struct Node { p:vec3f, stamp:f32, velocity:vec3f, ready:f32 }
`;
export const integrate=chain+/* wgsl */ `
@group(0) @binding(11) var<storage,read_write> nodes:array<Node>;
var<workgroup> q:array<vec3f,${links+1}>;
@compute @workgroup_size(1)
fn moor() {
  let top=transform[3].xyz-1.6*scale*transform[1].xyz;
  let span=mooringPoint-top;
  let dist=length(span);
  let length0=max(lineLength,dist)/f32(links);
  let dt=cam.time-nodes[0].stamp;
  if(nodes[0].ready>0. && dt==0.){return;}
  let reset=nodes[0].ready==0. || dt<0. || dt>.12;
  let steps=select(clamp(i32(ceil(dt/DT-.001)),1,11),1,reset);
  let h=select(dt/f32(steps),DT,reset);
  let first=select(nodes[0].p,top,reset);
  let sag=sqrt(.375*dist*max(0.,lineLength-dist));
  for(var i=0;i<=links;i++){
    let f=f32(i)/f32(links);
    let initial=top+f*span+vec3f(.91,0.,.414)*sag*4.*f*(1.-f);
    if(reset){nodes[i]=Node(initial,cam.time,vec3f(0.),1.);}
    q[i]=nodes[i].p;
  }
  for(var step=1;step<=steps;step++){
    q[0]=mix(first,top,f32(step)/f32(steps));
    q[links]=mooringPoint;
    for(var i=1;i<links;i++){
      let p=q[i];
      let uv=p.xz/(H*vec2f(N.xz))+vec2f(.5,0.);
      let flow=textureSampleLevel(oceanState,repeatMap,uv,0.).yz*exp(min(p.y,0.)*.6);
      let water=vec3f(flow.x+.14*cam.weather.z,0.,flow.y+.06);
      let speed=nodes[i].velocity;
      let acc=(water-speed)*1.84-vec3f(0.,7.3,0.);
      q[i]+=h*(speed+h*acc);
    }
    // Sweep in both directions, giving pinned nodes zero inverse mass.
    // Blend towards the direct span as the remaining slack runs out.
    for(var sweep=0;sweep<10;sweep++){
      for(var j=0;j<links;j++){
        let i=select(j,links-1-j,(sweep&1)==0);
        let d=q[i+1]-q[i];
        let fix=d*(1.-length0/max(.0001,length(d)));
        if(i>0){q[i]+=fix*select(.5,1.,i==links-1);}
        if(i+1<links){q[i+1]-=fix*select(.5,1.,i==0);}
      }
    }
    for(var i=1;i<links;i++){
      let f=f32(i)/f32(links);
      let straight=mix(q[0],mooringPoint,f);
      let taut=smoothstep(lineLength-.12,lineLength,dist);
      q[i]=mix(q[i],straight,taut);
      let delta=(q[i]-nodes[i].p)/h;
      let v=delta*min(.985,6./max(.001,length(delta)));
      nodes[i]=Node(q[i],cam.time,v,1.);
    }
  }
  nodes[0]=Node(top,cam.time,vec3f(0.),1.);
  nodes[links]=Node(mooringPoint,cam.time,vec3f(0.),1.);
}
`;
