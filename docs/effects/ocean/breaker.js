import { clamp, lerp, smoothstep } from "../../src/gl-utils.js";
import { SIZE } from "./spectrum.js";

// A finite patch swept along a travelling crest. The cross section is
// parametric so several different heights can occupy the same horizontal
// position. Store the forward displacement, height, blend and aeration.
export const EXTENT = 22;
export const PERIOD = 5.9;
export const FIRST_IMPACT = 1.65;
const cubic = (a,b,c,d,t) => {
  const u = 1-t;
  return u*u*u*a + 3*u*t*(u*b+t*c) + t*t*t*d;
};

export function breakerEvent(t, origin, forced) {
  const n = Math.round((t-origin)/PERIOD);
  const age = t-origin-n*PERIOD;
  const hero = forced && n===0;
  const side = n%3===1 ? -1 : 1;
  const angle = side*(1.09+.33*Math.sin(n*2.7));
  const dx = Math.sin(angle), dz = Math.cos(angle);
  const speed = hero ? 4.1 : 3.42+.32*Math.sin(n*1.72);
  const x0 = (hero ? -4.85 : side<0 ? 3.8 : -5.75)+.86*Math.sin(n*12.23);
  const z0 = (hero ? 3.7 : 3.15)+1.2*Math.sin(n*9.72);
  const x = x0+dx*speed*age, z = z0+dz*speed*age;
  // The surface current moves with the crest, then accelerates over the
  // lip. Integrate in event time so pausing and replaying keep the phase.
  const travel = .26*age + .38*clamp(age+1.12,0,1.53)**2;
  const flowOrigin = [x+dx*travel, z+dz*travel];
  return {
    age, hero, dx, dz, x, z, speed, flowOrigin,
    seed: n*14.37, height: hero ? 5.4 : 4.4+.49*Math.sin(n*7.9),
    width: hero ? 9.5 : 8.15+.81*Math.sin(n*4.9),
  };
}

export function createBreaker() {
  let current = null, weight = 0;
  const field = new Float32Array(SIZE*SIZE*4);
  const frame = new Float32Array(4);
  // One strip of launch data alongside each saved displacement map.
  // Sampling the actual lip avoids a fixed curtain of drops below it.
  const launch = new Float32Array(SIZE*4);

  function evaluate(event, strength = 1) {
    current = event; weight = strength;
    const { age, seed, width, dx, dz } = event;
    frame.set([event.x,event.z,dx,dz]);
    for (let j=0;j<SIZE;j++) {
      const along = ((j+.5)/SIZE-.5)*EXTENT;
      const v = along/width;
      const front = .19*Math.sin(1.63*along+seed)+.38*Math.sin(.69*along-seed)-1.4*v*v;
      // The crest tears progressively along its length. The far shoulder
      // can already be churning while the near end is still pitching out.
      const clock = age + .113*along + .133*Math.sin(1.59*along-seed)
        + .065*Math.sin(4.7*along+seed) + .019*Math.sin(12.4*along-seed);
      const envelope = strength*smoothstep(-2.87,-1.23,age)*(1-smoothstep(1.02,2.85,age))
        *(1-smoothstep(.28,1,Math.abs(v)));
      // At the shoulders the blend with the open sea shortens the
      // overhang. Let the lip spill there before it can pierce the face.
      const fold = smoothstep(.34,.87,envelope);
      const curl = smoothstep(-1.48,-.65,clock)*fold;
      const height = event.height*(1-.33*v*v+.054*Math.sin(along*1.22+seed)+.028*Math.cos(along*3.4+age));
      const fingers = .54*Math.sin(6.7*along+age*2.7)+.32*Math.sin(11.9*along-age*3.5)+.21*Math.sin(16.3*along+seed);
      const ruffle = .11*Math.sin(5.3*along+age*3.1)+.058*Math.sin(14.5*along+age*6.6);
      const crest = Math.sin(2.84*along+1.86*age+seed);
      const flight = clamp(clock+1+.083*fingers,0,1.15);
      const plunge = smoothstep(.72,.99,envelope);
      const drop = plunge*Math.min(1.015,4.905*flight*flight/height);
      const reach = 1.02+curl*1.09+flight*1.42+.23*Math.sin(along*2.03+seed)+.26*fingers;
      const collapse = smoothstep(-.035,.61,clock);
      launch[4*j] = front;
      launch[4*j+1] = clock;
      launch[4*j+2] = event.speed + 1.42*curl*plunge;
      launch[4*j+3] = -9.81*flight*curl*plunge*(1-collapse);
      const foam = smoothstep(-.21,.17,clock);
      const residual = 1-smoothstep(.42,1.82,clock);
      for (let i=0;i<SIZE;i++) {
        const s = ((i+.5)/SIZE-.5)*EXTENT-front;
        const k = 4*(j*SIZE+i);
        const mask = envelope*smoothstep(-8,-3.6,s)*(1-smoothstep(6.7,9.5,s));
        if (mask<=0) {
          field[k]=field[k+1]=field[k+2]=field[k+3]=0;
          continue;
        }
        let x,y;
        if(s<0) {
          const u = (s+8)/8;
          x = cubic(-8,-4.5,-1.52,0,u);
          y = cubic(0,.09,.96,1,u);
        } else if(s<2.1) {
          const u = s/2.1;
          x = cubic(0,reach*.34,reach*.92,reach,u);
          y = cubic(1,1.01,.96-.31*drop,.81-drop,u);
        } else if(s<4.25) {
          const u = (s-2.1)/2.15;
          x = cubic(reach,reach*.89,-.21,.04,u);
          y = cubic(.81-drop,.61+.16*plunge-.78*drop,.45+.48*plunge,.38,u);
        } else if(s<6.7) {
          const u = (s-4.25)/2.45;
          x = cubic(.04,.19,1.12,3.55,u);
          y = cubic(.38,.09,-.14,-.14,u);
        } else {
          const u = (s-6.7)/2.8;
          x = cubic(3.55,5,8,9.5,u);
          y = cubic(-.14,-.14,0,0,u);
        }
        // Steepen first, then launch the lip. After impact a turbulent
        // bore runs ahead of the collapsing face and leaves a foam trail.
        const steep = Math.exp(-s*s*.071);
        x = lerp(lerp(s,x,curl),s+1.3*steep,collapse);
        const bore = Math.exp(-((s-2.85)**2)*.116);
        y = lerp(lerp(.72*steep,y,curl),bore*(.18+.32*residual),collapse);
        field[k] = x-s;
        const tear = Math.exp(-((s-2.08)**2)*2.1);
        const ridge = curl*steep*(1-collapse);
        const turbulent = .19*Math.sin(2.8*s+3.1*along-6.3*age)
          + .125*Math.sin(5.9*s-5.8*along-9.2*age) + .085*Math.sin(9.3*s+14.3*along-7.9*age);
        field[k+1] = y*height - .34*fingers*tear*curl*plunge*(1-collapse)
          + ridge*(ruffle+.15*crest+.31*turbulent)
          + collapse*(.26*fingers+turbulent)*bore;
        field[k+2] = mask;
        const edge = Math.exp(-((s-1.95)**2)*2.84)*(.24+.78*curl);
        const cap = Math.exp(-((s-.33)**2)*1.12)*curl*(.26+.16*crest+.12*fingers);
        const churn = foam*(.78+.18*fingers+.3*turbulent)*smoothstep(-4.4,-.17,s)*(1-smoothstep(5.5,9,s));
        field[k+3] = Math.max((edge+cap)*residual,churn);
      }
    }
  }

  // CPU counterpart to the bilinear sampling in the ocean and spray shaders.
  function sample(x,z) {
    const a=x-frame[0], b=z-frame[1], dx=frame[2], dz=frame[3];
    const u=((a*dx+b*dz)/EXTENT+.5)*SIZE-.5, v=((a*dz-b*dx)/EXTENT+.5)*SIZE-.5;
    if (u<0 || v<0 || u>=SIZE-1 || v>=SIZE-1) return [0,0,0,0];
    const i=Math.floor(u), j=Math.floor(v), base=4*(i+j*SIZE);
    return [0,1,2,3].map(c=>{
      const l=base+c, r=l+SIZE*4;
      return lerp(lerp(field[l],field[l+4],u-i),lerp(field[r],field[r+4],u-i),v-j);
    });
  }
  // Finite run-up ahead of the collapsing lip. Only a lens close to
  // the impact and in the path of the advancing foam gets washed over.
  function wash(x,z) {
    if(!current) return 0;
    const { age, width, dx, dz } = current;
    const along=(x-current.x)*dz-(z-current.z)*dx;
    const forward=(x-current.x)*dx+(z-current.z)*dz;
    const clock=age+.098*along;
    const front=forward-3.18-1.6*Math.max(0,clock);
    // The overturning face pulls the trough back underneath the lip.
    // Keep that pocket immersed until the bore has passed, even if the
    // parcel briefly moves away from the leading edge of the spray.
    const pocket=smoothstep(-1.6,-.18,forward)*(1-smoothstep(1.48,2.4,front));
    return weight*smoothstep(-.64,-.33,clock)*(1-smoothstep(.06,.68,clock))*
      (1-smoothstep(.60,1.1,Math.abs(along)/width))*pocket;
  }
  return { field, frame, launch, evaluate, sample, wash };
}
