import { mulberry32 } from "../../src/gl-utils.js";

// A repeatable source of value noise and foam cells. Only built once.
export function noiseTile(size) {
  const rand = mulberry32(1597);
  const cells = 16;
  const seeds = Float32Array.from({ length: 2 * cells * cells }, rand);
  const data = new Uint8ClampedArray(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) * cells / size, y = Math.floor(i / size) * cells / size;
    let near = 8, second = 8;
    for (let b = Math.floor(y) - 1; b <= Math.floor(y) + 1; b++) {
      for (let a = Math.floor(x) - 1; a <= Math.floor(x) + 1; a++) {
        const j = ((a & 15) + (b & 15) * cells) * 2;
        const d = (x - a - seeds[j]) ** 2 + (y - b - seeds[j + 1]) ** 2;
        if (d < near) { second = near; near = d; }
        else second = Math.min(d, second);
      }
    }
    data[4 * i] = rand() * 255;
    data[4 * i + 1] = (Math.sqrt(second) - Math.sqrt(near)) * 340;
    data[4 * i + 2] = rand() * 255;
    data[4 * i + 3] = rand() * 255;
  }
  return data;
}

// One interleaved mesh for the float, rubber fender, tower, rails and beacon.
// Vertex layout is position.xyz, normal.xyz, material index.
export function buoyMesh(chainLinks=96, detailed=false) {
  const vertices = [];
  const red = 0, white = 1, rubber = 2, steel = 3, light = 4;
  const tau = 2 * Math.PI;
  function sleeve(y, top, r, upper, mat, x = 0, z = 0, sides = 48) {
    const slope = Math.atan2(r - upper, top - y);
    const point = (i, h, radius) => {
      const c = Math.cos(i * tau / sides), s = Math.sin(i * tau / sides);
      return [x + c * radius, h, z + s * radius,
        c * Math.cos(slope), Math.sin(slope), s * Math.cos(slope), mat];
    };
    for (let i = 0; i < sides; i++) {
      const a = point(i, y, r), b = point(i + 1, y, r);
      const c = point(i, top, upper), d = point(i + 1, top, upper);
      vertices.push(...a, ...c, ...b, ...b, ...c, ...d);
    }
  }
  function cylinder(y, top, r, mat) {
    sleeve(y, top, r, r, mat);
    sleeve(top, top, r, 0, mat);
    sleeve(y, y, 0, r, mat);
  }
  // Anti-fouling paint, ballast, shackle and alternating oval chain links.
  sleeve(-1.35, -0.57, 0.39, 1.008, red);
  sleeve(-0.57, -0.48, 1.008, 1.08, white);
  sleeve(-0.48, -0.25, 1.08, 1.24, red);
  cylinder(-1.46, -1.32, .44, steel);
  cylinder(-1.59, -1.44, .29, rubber);
  for (let link = 0; link < chainLinks; link++) {
    function ring(i, j) {
      const t = tau*i/14, a = tau*j/6;
      const radius = link === 0 ? .055 : .032;
      const h = (.112+radius*Math.cos(a))*Math.cos(t);
      const y = (.215+radius*Math.cos(a))*Math.sin(t);
      const w = radius*Math.sin(a);
      const nx = Math.cos(t)*Math.cos(a), nz = Math.sin(a);
      return [link%2 ? w : h, -1.72-.361*link+y, link%2 ? h : w,
        link%2 ? nz : nx, Math.sin(t)*Math.cos(a), link%2 ? nx : nz, 5];
    }
    for (let i=0; i<14; i++) for (let j=0; j<6; j++) {
      const a=ring(i,j), b=ring(i+1,j), c=ring(i,j+1), d=ring(i+1,j+1);
      vertices.push(...a,...b,...c,...b,...c,...d);
    }
  }
  sleeve(-0.25, 0.35, 1.24, 1.24, red);
  cylinder(0.30, 0.45, 1.29, rubber);
  sleeve(0.45, 0.68, 1.24, 1.11, red);
  sleeve(0.68, 0.70, 1.11, 0, red);
  cylinder(0.7, 0.84, 0.72, steel);
  sleeve(0.84, 1.40, 0.63, 0.54, red);
  sleeve(1.40, 1.91, 0.54, 0.46, white);
  sleeve(1.91, 2.45, 0.46, 0.38, red);
  cylinder(2.45, 2.56, 0.73, steel);
  for (let i = 0; i < 8; i++) {
    const x = Math.cos(tau * i / 8), z = Math.sin(tau * i / 8);
    sleeve(2.55, 3.03, 0.021, 0.021, steel, x * 0.65, z * 0.65, 8);
    sleeve(0.7, 0.78, 0.048, 0.042, steel, x * 0.92, z * 0.92, 8);
    if (i % 2 === 0) sleeve(2.58, 3.42, 0.021, 0.021, rubber, x * 0.275, z * 0.275, 8);
  }
  for (const y of [2.78, 3.01]) sleeve(y, y + 0.033, 0.67, 0.67, steel);
  cylinder(2.56, 2.76, 0.28, rubber);
  cylinder(2.76, 3.32, 0.238, light);
  cylinder(3.32, 3.42, 0.32, red);
  sleeve(3.42, 3.59, 0.32, 0.045, red);
  cylinder(3.59, 3.89, 0.033, steel);
  if (detailed) {
    // Radial welds, machined edges, ribs in the rubber fender, lens rings.
    for (const [y,r,m] of [[-.58,1.016,red],[-.26,1.254,red],[.29,1.26,red],
      [.7,1.12,red],[.84,.737,steel],[1.39,.552,red],[1.92,.47,red],
      [2.431,.401,steel],[2.55,.744,steel],[2.755,.296,steel],[3.32,.326,steel]]) {
      sleeve(y-.013,y,r-.021,r,m);
      sleeve(y,y+.013,r,r-.021,m);
    }
    for (const y of [.311,.357,.412]) cylinder(y,y+.022,1.303,rubber);
    for (let i=0;i<7;i++) cylinder(2.79+i*.078,2.799+i*.078,.245,steel);
    for (let i=0;i<16;i++) {
      const t=tau*i/16, x=Math.cos(t), z=Math.sin(t);
      for (const [y,r] of [[.84,.678],[2.56,.54]]) {
        sleeve(y,y+.036,.031,.031,steel,x*r,z*r,6);
        sleeve(y+.036,y+.036,.031,0,steel,x*r,z*r,6);
      }
      if (i%2===0) {
        sleeve(2.56,2.62,.054,.04,steel,.65*x,.65*z,8);
        sleeve(2.974,3.051,.032,.03,steel,.65*x,.65*z,8);
        sleeve(.78,.78,.043,0,steel,x*.92,z*.92,8);
      }
    }
    // Access ladder follows the taper on the port side. Rotate the
    // sleeve vertices and normals together for each horizontal rung.
    for (const x of [-.17,.17]) sleeve(.838,2.45,.019,.019,steel,x,-.65,10);
    for (let i=0;i<7;i++) {
      const first=vertices.length, y=1+i*.208;
      sleeve(-.185,.185,.021,.021,steel,0,0,10);
      for (let j=first;j<vertices.length;j+=7) {
        const a=vertices[j], nx=vertices[j+3];
        vertices[j]=vertices[j+1];
        vertices[j+1]=y-a;
        vertices[j+2]-=.65;
        vertices[j+3]=vertices[j+4];
        vertices[j+4]=-nx;
      }
    }
  }
  return new Float32Array(vertices);
}
