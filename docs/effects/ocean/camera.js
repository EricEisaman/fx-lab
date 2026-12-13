import { lerp, smoothstep } from "../../src/gl-utils.js";
import { PATCH, CHOP_PATCH, SIZE } from "./spectrum.js";

// Direction, wave number, height, phase, horizontal displacement, storm gain.
// Also used to generate the vertex shader so the floating lens rides the mesh.
export const SIMPLE = [
  [.6,.8,.35,.92,.35,0,0],
  [-.8,.6,.61,.39,1.1,0,0],
  [.96,-.28,1.1,.18,2.2,0,0],
];
export const SWELLS = [
  [.28,.96,.084,.69,1.94,.76,.26],
  [-.83205,.55470,.126,.40,-1.15,.84,.21],
  [.981,.194,.071,.32,2.77,.8,.16],
];

export const VIEWS = {
  above: { pitch: .165, dist: 16, lookY: 1.68 },
  surface: { pitch: -.075, dist: 9.5, lookY: 9.5 * Math.sin(.075) },
  under: { pitch: -.79, dist: 8.2, lookY: -.38 },
};

export function orbitAxes(yaw, pitch) {
  // Avoid the cross product with world up. It degenerates at either pole
  // and flips the horizon when continuing around the vertical circle.
  const s = Math.sin(yaw), c = Math.cos(yaw);
  const a = Math.sin(pitch), b = Math.cos(pitch);
  return { right: [c, 0, -s], up: [-s*a, b, -c*a], fwd: [-s*b, -a, -c*b] };
}

function sample(data, size, x, z) {
  const u = x * SIZE / size, v = z * SIZE / size;
  const i = Math.floor(u), j = Math.floor(v);
  const at = (col, row) => 4 * ((col & (SIZE-1)) + (row & (SIZE-1)) * SIZE);
  const l = at(i,j), r = at(i+1,j), t = at(i,j+1), b = at(i+1,j+1);
  return [0,1,2,3].map(k => lerp(lerp(data[l+k],data[r+k],u-i),
    lerp(data[t+k],data[b+k],u-i),v-j));
}

// Track a water parcel at the centre of the lens, in the same coordinates
// as the displaced mesh. This avoids inverting a folded height field.
export function lensParcel(x, z, time, stage, swell, chop, response = 1, breaker = null) {
  const storm = stage === 7 ? 1 : 0;
  let dx = 0, y = 0, dz = 0, steep = 0, w;
  if (stage >= 3) {
    const d = sample(swell, PATCH, x, z);
    w = sample(chop, CHOP_PATCH, x, z).map(v => v*response);
    d[3] *= response;
    const strength = stage < 4 ? 0 : .76+.45*storm;
    dx = d[0]*(1+.09*storm)+strength*w[0];
    y = d[1]*(1+.31*storm)+strength*w[1];
    dz = d[2]*(1+.09*storm)+strength*w[2];
    steep = d[3]*(.87+w[1]*.96)+w[3]*.51;
  }
  const waves = stage >= 3 ? SWELLS : SIMPLE;
  for (let i=0; i<waves.length; i++) {
    if (stage < 0 || (stage === 0 && i)) break;
    const [sx,sz,k,h,phase,amount,extra] = waves[i];
    const a = k*(sx*x+sz*z)-Math.sqrt(9.81*k)*time+phase;
    const amplitude = h+extra*storm;
    const shift = Math.sin(a)*amplitude*(stage === 2 ? 1.48 : amount);
    dx -= sx*shift;
    dz -= sz*shift;
    y += Math.cos(a)*amplitude;
  }
  if (stage >= 6) {
    steep += .32*smoothstep(1.25,2.9,y)*smoothstep(-.2,.23,w[1]);
    const lip = smoothstep(.22,.96,steep)*smoothstep(-.4,1.1,y);
    const push = lip*(.28+.18*storm);
    const a = .6+1.52*w[0], b = .8+1.52*w[2];
    const length = Math.hypot(a,b) || 1;
    dx += push*a/length;
    dz += push*b/length;
    y += push*(.57-.29*lip);
    if (y > 2.65) y = 2.65+1.25*(1-Math.exp(-.8*(y-2.65)));
    if (y < -1.85) y = -1.85-1.6*(1-Math.exp(.625*(y+1.85)));
    if (breaker) {
      const [shift,height,amount] = breaker.sample(x,z);
      const scale = stage === 7 ? 1 : .82;
      dx = lerp(dx,.09*dx+shift*breaker.frame[2],amount);
      dz = lerp(dz,.09*dz+shift*breaker.frame[3],amount);
      y = lerp(y,.16*y+scale*height+.35*w[1],amount);
    }
  }
  return [dx, y, dz];
}

// Sample the five points once for the hull, contact patch, light and camera.
// Attenuate the short chop so the heavy buoy rides the underlying swell.
export function buoyPose(time, stage, swell, chop, breaker) {
  const point = (x,z) => lensParcel(x,z,time,stage,swell,chop,.34,breaker);
  const middle = point(0,0), east = point(1,0), west = point(-1,0);
  const north = point(0,1), south = point(0,-1);
  const average = middle.map((_,k) => (east[k]+west[k]+north[k]+south[k])*.25);
  const center = middle.map((v,k) => lerp(v,average[k],.67));
  center[1] -= .09+.45*Math.max(0,middle[1]-average[1]);
  const up = [west[1]-east[1],3.8,south[1]-north[1]];
  const length = Math.hypot(...up);
  return { center, up: up.map(v => v/length) };
}

// Distance from the pinhole to the port. At 52° the window spans
// roughly 14 cm vertically. This scale is independent of the far clip.
export const NEAR = .14;

// Centimetre-scale ripples at the lens, in radians/metre and metres.
// Use the same phases for the local mesh, optical edge and sound.
export const RIPPLES = [[29,16,.0018], [-54,49,.00074]];

// Fit the water touching the port, not a possibly inverted triangle on
// a distant breaker. Follow a displaced parcel and sample its neighbours
// in material space so a folded crest cannot turn the local film inside out.
function lensPatch(x,z,delta,time,stage,swell,chop,breaker) {
  const radius = .28;
  const height = (i,j) => lensParcel(x+radius*i,z+radius*j,time,stage,swell,chop,1,breaker)[1];
  const l = height(-1,0), r = height(1,0), b = height(0,-1), t = height(0,1);
  const cross = (height(1,1)-height(1,-1)-height(-1,1)+height(-1,-1))/4;
  const slope = [(r-l)/(2*radius), (t-b)/(2*radius)];
  const bend = [(l+r)*.5-delta[1], (t+b)*.5-delta[1], cross];
  const ripples = RIPPLES.flatMap(([kx,kz,amplitude]) => {
    const phase = kx*x+kz*z-Math.sqrt(9.81*Math.hypot(kx,kz))*time;
    const gain = stage < 4 ? 0 : amplitude*(stage === 7 ? 1 : .6);
    return [gain*Math.cos(phase),gain*Math.sin(phase)];
  });
  return {
    center: [x+delta[0],delta[1],z+delta[2]],
    shift: [delta[0],delta[2]], ripples, slope,
    bend: bend.map(v => v/(radius*radius)),
  };
}

export function oceanCamera(cam, anchor, aspect, comparing, time, stage, swell, chop, breaker) {
  const portrait = Math.max(0, 1-aspect);
  const dist = anchor?.dist ?? cam.dist;
  const zoom = Math.max(.45,Math.min(2.4,cam.dist/dist));
  const lensY = Math.tan(cam.fovDeg*Math.PI/360)*(1+portrait*.53)*zoom;
  const lensX = lensY*aspect;
  const pose = buoyPose(time,stage,swell,chop,breaker);
  const { yaw, pitch } = anchor || cam;
  const orbit = orbitAxes(yaw,pitch);
  const elevation = cam.lookY - orbit.fwd[1]*dist;
  const follow = 1-smoothstep(.15,3.8,Math.abs(elevation));
  const framing = comparing ? .28+.36*portrait : Math.max(.03,.28-portrait*.5);
  const offset = dist*Math.min(.25,lensX/zoom*framing)*(comparing ? 1 : lerp(.34,1,smoothstep(-6,4,elevation)));
  const pos = orbit.fwd.map((v,i) => -dist*v-offset*orbit.right[i]);
  pos[1] = elevation;
  let tilt = 0, patch = null, impact = 0;
  if (follow > 0) {
    const x = pos[0]+NEAR*orbit.fwd[0], z = pos[2]+NEAR*orbit.fwd[2];
    const delta = lensParcel(x,z,time,stage,swell,chop,1,breaker);
    patch = lensPatch(x,z,delta,time,stage,swell,chop,breaker);
    // Share the height change between camera pitch and movement in the
    // frame. Keep the centre of the near plane on the same water parcel.
    const relative = delta[1]-pose.center[1]-.46;
    tilt = .62*follow*Math.cos(pitch)*Math.atan2(relative,dist);
    const tracked = orbitAxes(yaw,pitch+tilt).fwd;
    if (stage>=6 && breaker) {
      impact=follow*breaker.wash(x+delta[0],z+delta[2])*(1-smoothstep(.15,1.65,Math.abs(elevation)));
    }
    delta[1] += NEAR*.10*Math.sin(time*1.94)-.43*impact - NEAR*orbit.fwd[1];
    for (let i=0; i<3; i++) {
      pos[i] += follow*delta[i] + NEAR*(orbit.fwd[i]-tracked[i]);
    }
  }
  const { right, up, fwd } = orbitAxes(cam.yaw, cam.pitch+(anchor?.tilt ?? tilt));
  const view = [...right,...up,...fwd];
  return { pos, view, lensX, lensY, elevation, follow, tilt, pose, patch, impact };
}

// Same signed height as the shader. Coordinates in [-1,1], y up.
export function lensClearance(camera, x = 0, y = 0) {
  const { patch, pos, view, lensX, lensY } = camera;
  if (!patch) return pos[1];
  const [dx,dy,dz] = pos.map((v,k) => v - patch.center[k] +
    NEAR*(view[k+6]+view[k]*lensX*x+view[k+3]*lensY*y));
  const [a,b,c] = patch.bend;
  let ripple = 0;
  RIPPLES.forEach(([kx,kz],i) => {
    const phase = dx*kx+dz*kz;
    const a = patch.ripples[2*i], b = patch.ripples[2*i+1];
    ripple += a*Math.sin(phase)+b*(Math.cos(phase)-1);
  });
  const local = dy - dx*patch.slope[0] - dz*patch.slope[1] - ripple -
    (a*dx*dx+b*dz*dz+c*dx*dz)/(1+8*(dx*dx+dz*dz));
  return lerp(pos[1],local,camera.follow);
}
