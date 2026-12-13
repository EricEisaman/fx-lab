import { clamp, mulberry32, smoothstep } from "../../src/gl-utils.js";
import { lensClearance } from "./camera.js";

// Small CPU maps stay in lens coordinates when the camera turns. Record
// contact on a coarse grid, and rasterize moving beads into a finer relief
// map. The final pass bends the live scene using gradients of this map.
export const FILM_W = 64, FILM_H = 36;
export const BEAD_W = 640, BEAD_H = 360;
const COUNT = FILM_W*FILM_H;
export function createGlass() {
  const film = new Uint8Array(COUNT);
  const relief = new Uint8ClampedArray(BEAD_W*BEAD_H);
  const lastWet = new Float32Array(COUNT);
  let beads, random, lastTime, lastStage, splash, rain, pulses;
  function reset() {
    beads = [];
    random = mulberry32(749);
    lastTime = -1;
    lastStage = -1;
    rain = splash = pulses = 0;
    lastWet.fill(-100);
    film.fill(0);
    relief.fill(0);
  }
  reset();

  function bead(x,y,r,life,speed=0) {
    if (beads.length>=320) return;
    beads.push({ x,y,r,life, speed, phase:random()*6.28, age:0 });
  }

  function stamp(x,y,r,amount,aspect,stretch) {
    const sy = r*BEAD_H*stretch, sx = r*BEAD_W/aspect;
    const cx = x*BEAD_W-.5, cy = y*BEAD_H-.5;
    for(let j=Math.max(0,Math.ceil(cy-sy));j<=Math.min(BEAD_H-1,cy+sy);j++) {
      const v = (j-cy)/sy;
      const rx = sx*(1-.054*v);
      for(let i=Math.max(0,Math.ceil(cx-rx));i<=Math.min(BEAD_W-1,cx+rx);i++) {
        const d = 1-v*v-((i-cx)/rx)**2;
        if(d>0) relief[j*BEAD_W+i] += amount*d*d;
      }
    }
  }

  function update(time,camera,stage,aspect) {
    if (stage!==lastStage || time<lastTime) reset();
    // Extra renders of a paused/director frame must not add rain or move drops.
    if (time===lastTime) return;
    const dt = lastTime<0 ? 0 : time-lastTime;
    lastTime=time;
    lastStage=stage;
    const up=camera.view[4];
    const hit=camera.impact || 0;
    const exposed = camera.patch || camera.pos[1]>0;
    const wet = (x,y) => lensClearance(camera,2*x-1,2*y-1)<0;
    for(let j=0;j<FILM_H;j++) for(let i=0;i<FILM_W;i++) {
      const index=i+j*FILM_W, x=(i+.5)/FILM_W, y=(j+.5)/FILM_H;
      const soaked = !exposed || (camera.patch && wet(x,y));
      const age = time-lastWet[index];
      if(soaked) lastWet[index]=time;
      else if(age<=dt+.0001 && random()<.058) {
        // Surface tension leaves a mix of pinned drops and heavy runners.
        const r=.004+.021*random()**3;
        bead(x+(random()-.5)/FILM_W,y+(random()-.5)/FILM_H,r,1.1+random()*3.2);
      }
      film[index]=soaked ? 255 : Math.round(255*Math.max(0,1-age/1.26));
    }

    // Only the leading spray of a nearby impact reaches the glass.
    const burst = Math.max(0,hit-splash);
    splash = hit;
    if (exposed && burst>0) {
      pulses+=burst*95;
      while(pulses>=1) {
        const x=random(), y=random();
        if(!wet(x,y)) bead(x,y,.003+.019*random()**2,1.3+random()*2.9,random()*.071);
        pulses--;
      }
    }
    if(stage===7 && exposed) {
      rain+=Math.min(.25,dt)*(2.3+6*camera.follow);
      while(rain>=1){
        const x=random(), y=random();
        if(!wet(x,y)) bead(x,y,.003+.010*random()**2,1.2+random()*1.8);
        rain--;
      }
    }

    relief.fill(0);
    const alive=[];
    for(const drop of beads) {
      drop.age+=dt;
      if(drop.age>=drop.life || drop.y<-.05 || drop.y>1.05 || wet(drop.x,drop.y)) continue;
      const fall = smoothstep(.007,.026,drop.r);
      drop.speed += (.61*fall-drop.speed)*(1-Math.exp(-3.1*dt));
      drop.y -= dt*drop.speed*up;
      drop.x += dt*drop.speed*.13*Math.sin(drop.phase+drop.age*12)/aspect;
      const fade = 1-smoothstep(.57,1,drop.age/drop.life);
      const r=drop.r*(.75+.25*fade);
      const tail=drop.speed*up*(.141+.079*Math.cos(drop.phase));
      // The thinning trail clings to the glass after the bead runs down.
      if(Math.abs(tail)>.004) {
        for(let k=1;k<=8;k++) {
          const t=k/8;
          const path=drop.x-.008*t*Math.sin(drop.phase+drop.age*12-t*3)/aspect;
          stamp(path,drop.y+t*tail,r*(.41-.19*t),34*fade*(1-t),aspect,1.48);
        }
      }
      stamp(drop.x,drop.y,r,fade*195,aspect,1+.11*Math.cos(drop.phase)+drop.speed*.74);
      alive.push(drop);
    }
    beads=alive;
  }
  return { film, relief, update, reset, count: () => beads.length };
}
