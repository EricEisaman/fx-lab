// The volume grid cannot resolve water running down the paint. Unroll
// the float, its shoulder and the tower onto a periodic strip. One cell
// stores coverage, lingering wetness and two tangential speeds in m/s.
export const filmGrid={width:64,height:64,bottom:-.25,span:2,deck:.225};
const {width,height}=filmGrid;
export const filmCells=width*height;

export const surfaceFilm=/* wgsl */ `
const columns=${width};
const rows=${height};
const stepAngle=6.28318530718/f32(columns);
const stepHeight=${filmGrid.span}./f32(rows);
const deckWidth=${filmGrid.deck};
const bottomS=${filmGrid.bottom};
@group(0) @binding(10) var<storage,read> film:array<vec4f>;
fn filmTap(p:vec2i) -> vec4f {
  if(p.y<0 || p.y>=rows){return vec4f(0.);}
  return film[p.y*columns+((p.x+columns)%columns)];
}
fn filmAt(uv:vec2f) -> vec4f {
  let corner=vec2i(floor(uv));
  let f=fract(uv);
  return mix(mix(filmTap(corner),filmTap(corner+vec2i(1,0)),f.x),
    mix(filmTap(corner+vec2i(0,1)),filmTap(corner+vec2i(1,1)),f.x),f.y);
}
`;

export const runoff=surfaceFilm+/* wgsl */ `
@group(0) @binding(11) var<storage,read_write> drained:array<vec4f>;

// Sample just outside the rigid body. Weight velocity by liquid occupancy
// so an empty cell cannot feed the film or dilute a fast tangential jet.
fn inflow(q:vec3f) -> vec4f {
  let base=vec3i(floor(q-.5));
  var sum=vec4f(0.);
  for(var j=0;j<8;j++){
    let d=corner(j);
    let cell=base+d;
    let k=index(cell);
    let mass=weight(d,fract(q-.5))*clamp(.25*grid[k].w,0.,1.);
    let high=vec3f(projected[index(cell+X)].x,projected[index(cell+Y)].y,projected[index(cell+Z)].z);
    sum+=mass*vec4f(.5*(high+projected[k].xyz),1.);
  }
  return vec4f(sum.xyz/max(.001,sum.w),sum.w);
}

@compute @workgroup_size(128)
fn drain(@builtin(global_invocation_id) id:vec3u) {
  if(id.x>=arrayLength(&film)){return;}
  let i=i32(id.x);
  let uv=vec2f(f32(i%columns),f32(i/columns));
  let angle=uv.x*stepAngle;
  let s=bottomS+(uv.y+.5)*stepHeight;
  let across=clamp(s-.36,0.,deckWidth);
  let y=s-across;
  let axis=upAxis(hull.tilt);
  let x=normalize(cross(axis,vec3f(0.,0.,1.)));
  let dir=x*cos(angle)+cross(x,axis)*sin(angle);
  let around=cross(dir,axis);
  let shoulder=smoothstep(.285,.39,s)*(1.-smoothstep(.555,.638,s));
  let meridian=normalize(mix(axis,-dir,shoulder));
  let outward=cross(meridian,around);
  let radius=select(min(.656,.576+.72*(.36-y)) - across,
    max(.153,.405-.157*y),s>.36+deckWidth);
  let arm=dir*radius+axis*y;
  let velocity=rigidVelocity(arm);
  let water=inflow((hull.pos+arm+.084*outward)/H+SEA);
  let current=water.xyz-velocity;
  // Oblique, fast sheets coat the side even at partial cell fill.
  let strike=smoothstep(.2,2.4,-dot(current,outward)+.43*abs(dot(current,meridian)));
  let feed=smoothstep(.15,.55,water.w+.24*strike*max(0.,water.w-.15));
  let flow=vec2f(dot(around,current),dot(meridian,current));
  // Trace backwards through the previous strip, across the shoulder
  // and around the far side. A slight camber drains the flat deck.
  let gravity=-9.81*vec2f(around.y,meridian.y+.21*shoulder);
  let spacing=vec2f(radius*stepAngle,stepHeight);
  let old=filmAt(uv-DT*(film[i].zw+.5*DT*gravity)/spacing);
  // Drainage concentrates into channels. A thin layer clings to the paint
  // longer in a groove, then coalesces with the next wave. Discard dry
  // interpolation tails below the minimum transportable film thickness.
  let grooves=.5+.5*cos(angle*17.+1.51*sin(9.*angle+2.7*y)+1.2*sin(31.*angle));
  let sheet=max(feed,old.x*exp(-DT*(2.44-1.08*grooves)));
  let amount=select(0.,sheet,sheet>.001);
  let wet=max(smoothstep(.012,.29,amount),film[i].y*(1.-DT*.82));
  let slope=filmTap(vec2i(uv)+vec2i(1,0)).x-filmTap(vec2i(uv)-vec2i(1,0)).x;
  let slide=(old.zw+(gravity+vec2f(2.4*slope,0.))*DT)*exp(-DT*(4.4-1.6*grooves));
  let drift=mix(slide,clamp(flow,vec2f(-5.),vec2f(5.)),.66*feed);
  drained[i]=vec4f(amount,wet,drift*smoothstep(.002,.06,amount));

  // Detach drops on the outer edge only while a sheet is spilling
  // into air. The normal spray pass takes over gravity and drag.
  if(abs(s-.36)<.5*stepHeight && amount>.08 && feed<.35 && drift.y<-.18) {
    let seed=id.x+u32(round(hull.age/DT))*167u;
    let downhill=smoothstep(-.13,.3,-dir.y);
    let channel=smoothstep(.22,.96,grooves);
    if(rng(seed)<amount*(.19+1.18*channel)*(.22+.88*downhill)) {
      let speed=.31+.76*abs(drift.y);
      let lateral=drift.x+(rng(seed+2u)-.5)*.24;
      let start=hull.pos+axis*.348+dir*.622;
      let v=velocity+speed*dir+lateral*around-.32*axis;
      let radius=.011+.005*amount;
      // Substep the emission along the falling arc so neighbouring
      // parcels form a short stream, then separate as they accelerate.
      for(var sub=0u;sub<3u;sub++){
        let time=f32(sub)*DT/3.;
        let j=atomicAdd(&head[0],1u)%SPRAY_COUNT;
        mist[j]=Spray(start+v*time,.57,v-vec3f(0.,9.81*time,0.),radius);
      }
    }
  }
}
`;
