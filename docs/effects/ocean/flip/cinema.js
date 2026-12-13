// Metres in world space. Keys are relative to the release of each
// breaker. Keep the eye on one smooth path through air, jet and water.
// Each row contains time, eye, aim, bank and vertical half-angle tangent.
const path=[
  [-2.07,5.7,3.8,-8,  .28,.67,.23, 0,.446],
  [-1.22,4.2,2.14,-6.8,  .12,.74,.15, -.017,.44],
  [-.33,2.41,1.16,-5.27, -.6,.94,.33, -.035,.457],
  [.24,1.04,.78,-3.3, -1.55,1.08,.46, -.069,.497],
  [.56,.20,.64,-1.73, -1.54,1.07,.42, -.085,.543],
  [.82,-.67,.24,-.86, .04,.55,.49, -.04,.564],
  [1.18,-.93,-.95,-.57, 1.57,.14,.56, .046,.543],
  [1.58,-.38,-1.26,-.96, 2.14,.18,.51, .082,.513],
  [2.12,.88,-.56,-1.82, 2.43,.34,.38, .063,.51],
  [2.58,2.05,.48,-2.16, 2.45,.73,.32, .021,.49],
  [3.28,3.85,1.41,-2.52, 1.73,.65,.26, -.033,.48],
  [4.3,5.23,2.43,-4.88, 1.1,.42,.26, -.032,.46],
  [5.43,5.7,3.8,-8, .28,.67,.23, 0,.446],
];

export function flight(age,yaw=0,pitch=0,zoom=1) {
  const end=path.length-1;
  let i=0;
  while(i<end-1 && path[i+1][0]<age)i++;
  const a=path[Math.max(0,i-1)], b=path[i], c=path[i+1], d=path[Math.min(end,i+2)];
  const dt=c[0]-b[0], s=Math.max(0,Math.min(1,(age-b[0])/dt));
  const values=b.map((value,k)=>{
    const u=i===0 ? 0 : (c[k]-a[k])*dt/(c[0]-a[0]);
    const v=i+1===end ? 0 : (d[k]-b[k])*dt/(d[0]-b[0]);
    return value+(c[k]-value)*s*s*(3-2*s)+s*(1-s)*((1-s)*u-s*v);
  });
  const [,x,y,z,tx,ty,tz,roll,fov]=values;
  const heading=Math.atan2(x-tx,tz-z)+yaw;
  const elevation=Math.atan2(y-ty,Math.hypot(tx-x,tz-z))+pitch;
  const h=Math.sin(heading),k=Math.cos(heading), u=Math.cos(elevation),v=Math.sin(elevation);
  const a0=Math.cos(roll),b0=Math.sin(roll);
  return {eye:[x,y,z],forward:[-h*u,-v,k*u],tangent:Math.max(.25,Math.min(.8,fov*zoom)),
    right:[-k*a0-h*v*b0,u*b0,-h*a0+k*v*b0],
    up:[-h*v*a0+k*b0,u*a0,k*v*a0+h*b0]};
}
