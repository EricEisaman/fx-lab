// Metres, seconds and m/s. Positions in GPU storage are in cell units.
export const tank = Object.freeze({ nx:128, ny:52, nz:60, depth:16, h:0.14, dt:1/90 });
export const stride = 8;
export const durationSteps = 288;
// Alternate two sets of material coordinates every ten physical steps.
export const refreshSteps = 10;
const lattice = [[1,1,1],[3,3,1],[1,3,3],[3,1,3]];

// Distances from the centre of the tank in metres. Start the open
// ocean farther upstream, with a gentler slope and a wider trough.
// The isolated section still starts just before the lip overturns.
export const swellSeed=Object.freeze({
  upstream:5.17, face:2.39, tip:1.42, amplitude:2.36, troughAt:3.23, pulseWidth:2.52,
});
const labSeed={
  upstream:3.56, face:1.34, tip:.52, amplitude:2.58, troughAt:2.16, pulseWidth:2.14,
};

// Keep every incident wave, including the first one, within a cell
// of travel on launch. Apply the same bound after steering each packet.
function limitLaunch(points,i) {
  const max=.99*tank.h/tank.dt;
  const speed2=points[i+4]**2+points[i+5]**2+points[i+6]**2;
  if(speed2>max*max) {
    const gain=max/Math.sqrt(speed2);
    points[i+4]*=gain;
    points[i+5]*=gain;
    points[i+6]*=gain;
  }
}

// Integer cycles along the crest make the ends of the periodic tank agree.
export function seedWave(incoming=false) {
  const {nx, ny, nz, depth, h} = tank;
  const {upstream,face,tip,amplitude,troughAt,pulseWidth}=incoming ? swellSeed : labSeed;
  const points = new Float32Array(nx * ny * nz * lattice.length * stride);
  let seed = 924876, i = 0;
  function jitter() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 4294967296 - .5) * .33;
  }
  const top = Math.min(ny, depth+Math.ceil(3.5/h));
  for (let k=0; k<nz; k++) for (let j=0; j<top; j++) for (let l=0; l<nx; l++) {
    for (const [a,b,c] of lattice) {
      const px=l+a*.25+jitter(), py=j+b*.25+jitter(), pz=k+c*.25+jitter();
      const f=2*Math.PI*pz/nz;
      const x=(px-nx*.5)*h + upstream + .61*(1-Math.cos(f)) - .21*Math.sin(f)
        - .17*Math.sin(2*f) - .085*Math.sin(4*f+.8) + .043*Math.cos(9*f);
      const y=(py-depth)*h;
      const bank = (.5-.5*Math.cos(f))**3;
      const focus = 1.008+.063*Math.cos(f-1.08)+.041*Math.cos(3*f)+.025*Math.cos(7*f)
        +.016*Math.sin(13*f) - .78*bank;
      // A broad rising shoulder and a narrower band of fast water at the
      // top seed the overturn without prescribing a trajectory for the lip.
      const shoulder = Math.exp(-((x/(x<0 ? 2.86 : face))**2));
      const lip = Math.exp(-((x/(x<0 ? 1.21 : tip))**2));
      const mound = .62*shoulder + .38*lip;
      const trough = Math.exp(-(((x-troughAt)/1.49)**2));
      const eta = amplitude*focus*mound - .48*trough*focus
        + .049*Math.sin(3*x+2*f) + .038*Math.cos(4*x-5*f)
        + .026*Math.sin(7*x+9*f) + .014*Math.cos(11*x-17*f);
      if (y >= eta) continue;
      const pulse = Math.exp(-((x/pulseWidth)**2)) * focus;
      // Break at slightly different times along the front. Start the free
      // surface with a sum of transverse eddies, strongest at the lip.
      const crest = Math.min(1,Math.max(0,y-.92));
      const eddy = crest*(.29*Math.sin(9*f+4.4*x-5*y)+.21*Math.sin(16*f-8*x-6*y)
        + .18*Math.cos(19*f+10*x+8*y)+.14*Math.sin(27*f+18*x-9*y));
      const turn = .68*Math.sin(f+.1)+.46*Math.cos(3*f-.54)+.24*Math.sin(6*f);
      const shear = Math.exp(.66*Math.min(y,0));
      points[i++] = px; points[i++] = py; points[i++] = pz;
      points[i++] = Math.max(0,1-(eta-y)*4)*Math.max(0,Math.min(.94,(y-1.74)*(.9+eddy))); // Initial whitecap
      // Faster water near the top overtakes the foot. The vertical
      // velocity changes across the crest so the leading edge falls.
      const drive=incoming
        ? 2.28+3.78*Math.max(0,y-.68)+.17*x*crest+crest*turn*.29+eddy
        : 1.93+3.27*Math.max(0,y-.71)+crest*turn*.26+eddy;
      const lift=incoming
        ? 1.36*x+1.57*y-2.85*Math.max(0,y-1.66)-3.17*x*Math.max(0,y-1.11)+.41*turn*crest-.61*eddy
        : 1.42*x+1.49*y-4.23*Math.max(0,y-1.69)-3.05*x*Math.max(0,y-1.27)+.48*turn*crest-.68*eddy;
      points[i++] = shear*(pulse*drive - .48*trough*focus);
      points[i++] = shear*(pulse*lift - .12*trough)*(1-Math.exp(-py*.4));
      points[i++] = shear*pulse*(.21*Math.cos(f) + .17*Math.sin(4*f+.6*x) + .36*crest*Math.sin(7*f+5*x+3*y) + .37*eddy);
      if(incoming && y>-.94) {
        // Cross two short gravity waves obliquely through the main face.
        // Orbital speeds decay below the surface. The two sets of crests
        // travel in +X with opposite transverse components.
        const d=Math.min(0,y-eta);
        const first=.49*Math.exp(2.42*d);
        const second=.34*Math.exp(4.21*d);
        const phase=1.94*x+2*f+.53, cross=3.08*x-4*f+1.63;
        const u=first*Math.cos(phase), w=second*Math.cos(cross);
        points[i-3]+=.79*u+.72*w;
        points[i-2]+=first*Math.sin(phase)+second*Math.sin(cross);
        points[i-1]+=.61*u-.70*w;
      }
      if(incoming && crest>0) {
        // Corrugate only the fast surface layer. Neighbouring ribs of
        // water subsequently separate under their own forward momentum.
        const layer=crest*pulse*Math.max(0,1-(eta-y)*2.65);
        const strand=Math.sin(11*f+3*x+.5*Math.sin(7*f))+.54*Math.cos(23*f-5*x);
        // Release one shoulder before the other, while the central
        // filament continues to overtake the foot without a hold.
        const peel=crest*pulse*(.68*Math.sin(2*f+.32)+.37*Math.sin(5*f-1.42));
        points[i-3]+=.82*layer*strand+peel;
        points[i-2]-=.64*peel;
        points[i-1]+=.31*peel;
        points[i-2]+=.51*layer*(Math.cos(14*f+4*x)-.48*strand);
        points[i-1]+=.64*layer*Math.cos(11*f+3*x);
      }
      points[i++] = 0; // Energy of recent impacts
      if(incoming && crest>0) limitLaunch(points,i-stride);
    }
  }
  return points.slice(0,i);
}

// Shear the packet periodically along the crest. Keep the particle
// count and fade the change of shape before the tank boundaries.
// Steering acts on the incident velocity, never on the camera or wake.
export function shapePacket(source,out,{heading,energy,offset,bend,spread,index=0},start=0,end=source.length) {
  const {nx,nz,h,depth}=tank;
  const normalX=Math.cos(heading), normalZ=Math.sin(heading);
  const period=nz*h/(2*Math.PI);
  out.set(source.subarray(start,end),start);
  for(let i=start;i<end;i+=stride) {
    const z=source[i+2];
    const x=(source[i]-nx*.5)*h+swellSeed.upstream;
    const a=2*Math.PI*z/nz;
    const shift=bend-period*Math.tan(heading)*Math.sin(a)
      +.46*bend*Math.sin(2*a+.6);
    const mask=Math.max(0,Math.min(1,(3.66-Math.abs(x-1.04))*.78));
    const surface=Math.max(0,Math.min(1,(source[i+1]-depth)*h-.6));
    const vx=source[i+4],vz=source[i+6];
    out[i]=source[i]+mask*(shift+(spread-1)*x)/h;
    out[i+2]=(z+offset+nz)%nz;
    out[i+4]=energy*(normalX*vx-normalZ*vz);
    out[i+5]=source[i+5]*(1.55-.55*energy)+surface*bend*Math.cos(5*a)*.85;
    out[i+6]=energy*(normalZ*vx+normalX*vz);
    if(surface>0){
      const cross=surface*(.53*Math.sin(3*a+index*1.76)+.24*Math.sin(7*a-index*2.83));
      out[i+4]+=cross;
      out[i+5]-=.65*cross;
      out[i+6]+=.42*cross;
    }
    limitLaunch(out,i);
  }
}
