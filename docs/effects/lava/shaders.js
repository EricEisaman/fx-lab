// The same small set of pure vector math functions feeds GLSL and WGSL.
// Keep side effects, resource layouts and entry points in native shader code.
const types = { float: "f32", vec2: "vec2f", vec3: "vec3f", vec4: "vec4f" };
function math(source, gpu) {
  if (!gpu) return source;
  return source
    .replace(
      /^(float|vec[234]) (\w+)\(([^)]*)\)\s*\{/gm,
      (_, t, n, args) =>
        "fn " +
        n +
        "(" +
        args
          .split(",")
          .map((a) => {
            const [type, name] = a.trim().split(/\s+/);
            return name + ":" + types[type];
          })
          .join(",") +
        ")->" +
        types[t] +
        "{",
    )
    .replace(/\b(float|vec[234]) (\w+)\s*=/g, (_, t, n) => "var " + n + ":" + types[t] + "=")
    .replace(/\bvec([234])\(/g, "vec$1f(")
    .replace(/\bdFdx\(/g, "dpdx(")
    .replace(/\bdFdy\(/g, "dpdy(");
}
const names = [
  "eye",
  "right",
  "up",
  "fwd",
  "clock",
  "info",
  "bowl",
  "hot",
  "glow",
  "mouse",
  "nearBank",
  "farBank",
];
const uniforms = (gpu) =>
  gpu
    ? "struct Frame{" +
      names.map((k) => k + ":vec4f").join(",") +
      "}; @group(0) @binding(0) var<uniform> u:Frame;\n"
    : "#version 300 es\nprecision highp float;\nlayout(std140) uniform Frame{" +
      names.map((k) => "vec4 " + k + ";").join("") +
      "} u;\n";

const vsBody = `
  vec3 p=a.xyz*point.x+b.xyz*point.y+c.xyz*point.z+d.xyz;
  vec3 n=normalize(a.xyz*normal.x/max(dot(a.xyz,a.xyz),0.000001)+b.xyz*normal.y/max(dot(b.xyz,b.xyz),0.000001)+c.xyz*normal.z/max(dot(c.xyz,c.xyz),0.000001));
  vec4 props=vec4(a.w,b.w,c.w,d.w);
  vec2 flow=point.xy;
  if(a.w<0.5){
    p.y=(pack0.x*65280.0+pack0.y*255.0)/43253.1-0.25;
    vec2 g=(pack1.xy*255.0-vec2(127.0))/126.0;
    n=normalize(vec3(g.x,sqrt(max(0.001,1.0-dot(g,g))),g.y));
    float packedMask=floor(pack0.w*255.+.5);
    float cls=floor(packedMask/64.);
    float wet=fract(packedMask/16.)*(16./15.);
    props=vec4(0.,pack0.z*1.3,cls,wet);
    flow=pack1.zw;
    if(cls>1.5){flow=(pack1.zw*255.0-vec2(127.0))/205.0;}
  }
  if(a.w>5.5&&a.w<6.5&&c.w>.65){
    float angle=point.x*3.+point.z*2.;
    float scale=1.+.069*sin(angle*4.+d.w*13.)+.052*sin(7.*angle-d.w*9.);
    p=d.xyz+(p-d.xyz)*scale;
  }
  if(a.w>16.5){
    float index=floor((point.y+2.)*.25);
    vec3 loc=a.xyz;
    if(index>.5){loc=b.xyz;}
    if(index>1.5){loc=c.xyz;}
    if(index>2.5){loc=d.xyz;}
    p=loc+(point-vec3(0.,index*4.,0.))*.029;
    n=normal;props=vec4(5.,b.w,.3,1.);
  }else if(a.w>15.5){
    vec2 k=point.xz*.5+vec2(.5);
    vec2 g=vec2(1.)-k;
    vec3 U=vec3(g.x*g.x,2.*k.x*g.x,k.x*k.x);
    vec3 V=vec3(g.y*g.y,2.*k.y*g.y,k.y*k.y);
    vec3 H=vec3(dot(a.xyz,U),dot(b.xyz,U),dot(c.xyz,U));
    vec3 dU=vec3(-g.x,1.-2.*k.x,k.x);
    vec3 dV=vec3(-g.y,1.-2.*k.y,k.y);
    vec3 wx=u.right.xyz*cos(c.w)+vec3(0.,sin(c.w),0.);
    vec3 wy=vec3(0.,cos(c.w),0.)-u.right.xyz*sin(c.w);
    vec3 wz=cross(wx,wy);
    float h=dot(V,H)+.007*pow(length(point.xz),8.);
    float slopeX=dot(V,vec3(dot(a.xyz,dU),dot(b.xyz,dU),dot(c.xyz,dU)));
    float slopeZ=dot(H,dV);
    p=d.xyz+d.w*(point.x*wx+point.z*wz)+h*wy;
    n=normalize(wy*d.w-wx*slopeX-wz*slopeZ);
    props=vec4(5.,b.w,.99,0.);
  }else if(a.w>13.5){
    float f=point.y;
    vec3 e=0.5*(c.xyz-a.xyz);
    vec3 g=0.5*(d.xyz-b.xyz);
    vec3 A=2.0*(b.xyz-c.xyz)+e+g;
    vec3 B=3.0*(c.xyz-b.xyz)-2.0*e-g;
    vec3 dir=normalize(e+(2.0*B+3.0*A*f)*f+vec3(0.,.00001,0.));
    vec3 axis=normalize(cross(dir,vec3(1.,.003,.002)));
    vec3 radial=axis*point.z+cross(axis,dir)*point.x;
    float radius=mix(c.w,d.w,f);
    p=b.xyz+f*(e+f*(B+f*A))+radius*radial;
    n=normalize(radial-dir*((d.w-c.w)/max(.01,distance(c.xyz,b.xyz))));
    props=vec4(a.w-9.,b.w,.83,0.);
  }
  vec3 diff=p-u.eye.xyz;
  float dz=dot(diff,u.fwd.xyz);
  vec4 clip=vec4(dot(diff,u.right.xyz)*u.right.w,dot(diff,u.up.xyz)*u.up.w,dz*1.003-0.033,dz);
`;
const attrs = ["point", "normal", "pack0", "pack1", "a", "b", "c", "d"];
export function vertex(gpu) {
  if (gpu)
    return (
      uniforms(true) +
      `
struct V { @builtin(position) clip:vec4f, @location(0) p:vec3f, @location(1) n:vec3f, @location(2) props:vec4f, @location(3) flow:vec2f };
@vertex fn vertex(` +
      attrs.map((a, i) => "@location(" + i + ") " + a + ":vec" + (i < 2 ? 3 : 4) + "f").join(",") +
      ") -> V {\n" +
      math(vsBody, true) +
      "return V(clip,p,n,props,flow);}"
    );
  return (
    uniforms(false) +
    attrs.map((a, i) => "layout(location=" + i + ") in vec" + (i < 2 ? 3 : 4) + " " + a + ";").join("\n") +
    `
out vec3 wp; out vec3 wn; out vec4 m; out vec2 uv;
void main(){` +
    vsBody +
    `
  gl_Position=vec4(clip.xy,clip.z*2.0-clip.w,clip.w);
  wp=p; wn=n; m=props; uv=flow;
}`
  );
}

const noise = `
float sat(float v){return clamp(v,0.0,1.0);}
float hash(vec2 p){
  vec3 a=fract(vec3(p.x,p.y,p.x)*vec3(0.1031,0.1030,0.0973));
  a=a+vec3(dot(a,a.yzx+vec3(33.33)));
  return fract((a.x+a.y)*a.z);
}
float noise2(vec2 p){
  vec2 i=floor(p);
  vec2 f=fract(p);
  vec2 a=f*f*(vec2(3.0)-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),a.x),
     mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0)),a.x),a.y);
}
vec2 rotate2(vec2 p){return vec2(0.82*p.x+0.57*p.y,0.82*p.y-0.57*p.x);}
float fbm(vec2 p){
  vec2 q=rotate2(p)*2.12;
  vec2 r=rotate2(q)*2.05;
  return noise2(p)*0.54+noise2(q)*0.265+noise2(r)*0.13+noise2(rotate2(r)*2.19)*0.065;
}
vec3 fire(float t){
  vec3 c=vec3(0.016,0.005,0.008);
  c+=vec3(0.69,0.014,0.001)*smoothstep(0.25,0.68,t);
  c+=vec3(1.4,0.26,0.006)*smoothstep(0.55,0.91,t);
  c+=vec3(1.8,1.06,0.078)*smoothstep(0.84,1.12,t);
  c+=vec3(0.39,1.31,0.8)*smoothstep(1.04,1.36,t);
  return c;
}
vec3 thermal(float t){
  return mix(mix(vec3(0.034,0.016,0.14),vec3(0.045,0.42,0.82),smoothstep(0.0,0.37,t)),
    vec3(1.0,0.065,0.006),smoothstep(0.34,0.78,t))+vec3(1.1,1.35,0.36)*smoothstep(0.73,1.13,t);
}
float shadow(vec3 p,vec3 ray,vec3 center,float radius){
  vec3 d=center-p;
  float t=clamp(dot(d,ray)/max(dot(ray,ray),0.00001),0.0,1.0);
  float e=length(d-ray*t);
  return 1.0-(1.0-smoothstep(radius*0.56,radius+t*0.135,e))*smoothstep(0.0,0.11,t)*(1.0-smoothstep(0.81,1.0,t))*0.74;
}
float lamp(vec3 p,vec3 n,vec4 center){
  vec3 delta=center.xyz-p;
  float visibility=shadow(p,delta,u.bowl.xyz,0.19)*shadow(p,delta,vec3(1.05,0.14,0.0),0.21);
  return visibility*center.w*(0.23+0.77*max(dot(n,normalize(delta)),0.0))/(0.064+dot(delta,delta));
}
`;
// Water never uses the stone bump. Omitting its screen derivatives here
// allows empty or occluded water pixels to return before shading.
const materialBody = (waterOverlay = false) => `
  float stage=max(0.0,u.clock.y-step(sx,u.clock.z));
  float t=u.clock.x;
  vec3 p=wp;
  vec3 n=normalize(wn);
  vec3 view=normalize(u.eye.xyz-p);
  float heat=m.y;
  float alpha=1.0;
  vec3 color=vec3(0.0);
  vec2 st=p.xz+p.y*vec2(0.57,0.83);
  float fine=noise2(st*370.0);
  float grain=fbm(st*26.0);
  vec2 stone=st*8.0+vec2(grain*0.52);
  float splitRock=abs(noise2(stone)-0.48);
${
  waterOverlay
    ? "  vec3 bump=n;"
    : `  float relief=0.022*grain+0.003*fine-0.007*exp(-splitRock*64.0);
  vec3 tangent=cross(dFdy(p),n);
  vec3 bitangent=cross(n,dFdx(p));
  float det=dot(dFdx(p),tangent);
  vec3 grad=dFdx(relief)*tangent+dFdy(relief)*bitangent;
  vec3 bump=normalize(n-sign(det)*grad/max(abs(det),0.0000001)*0.32);
`
}
  float radius=length((p.xz+vec2(0.42,0.0))*vec2(0.88,1.0));
  vec3 lavaDir=vec3(-0.42,0.01,0.0)-p;
  float lake=sat(1.57-radius*0.78)*max(0.08,0.5+0.5*dot(n,normalize(lavaDir)));
  float light=lamp(p,n,u.bowl)+lamp(p,n,u.hot)+lamp(p,n,u.glow)+lamp(p,n,u.nearBank)+lamp(p,n,u.farBank);
  float ao=1.0-0.64*exp(-17.0*distance(p.xz,u.mouse.xz))*min(1.0,abs(u.mouse.w));
  float shade=shadow(p,vec3(-0.74,1.76,-0.73),u.bowl.xyz,0.23);
  float tool=shadow(p,vec3(-0.74,1.76,-0.73),u.mouse.xyz+vec3(0.0,0.21,0.0),0.085);
  if(m.x<1.5){ao*=mix(1.0,shade,step(0.0001,u.bowl.w))*mix(1.0,tool,min(1.0,abs(u.mouse.w)));}
  vec3 firelight=vec3(1.0,0.207,0.037)*(0.58*lake+light);
  float coverage=0.0;
  if(m.x<1.5){
    // Cool moonlit facets on columnar basalt with warm, grazing lake light.
    float fissure=smoothstep(0.003,0.049,splitRock);
    float strata=0.55+0.45*noise2(st*vec2(24.0,4.0)+vec2(p.y*26.0));
    float stoneLight=0.19+0.81*sat(dot(bump,vec3(-0.51,0.69,-0.51)));
    float rim=pow(1.0-abs(dot(view,bump)),3.0);
    color=(vec3(0.051,0.067,0.103)*stoneLight+firelight*(0.30+0.66*grain))*
        (0.32+0.8*grain)*strata*(0.44+0.56*fissure)*ao;
    float minerals=smoothstep(.64,.77,grain)*smoothstep(.48,.75,fine);
    color+=vec3(.11,.18,.24)*minerals*stoneLight;
    color+=vec3(.044,.075,.119)*rim*stoneLight;
    color+=vec3(.86,.153,.015)*smoothstep(1.13,1.37,radius)*(1.0-smoothstep(1.37,1.61,radius))*exp(-splitRock*143.0)*grain;
    vec2 md=abs(p.xz-vec2(1.06,0.02))-vec2(0.26,0.47);
    float contact=length(max(md,vec2(0.0)));
    color*=1.0-0.8*exp(-contact*21.0);
    float longShadow=dot(p.xz-u.bowl.xz,p.xz-u.bowl.xz);
    color*=1.0-0.46*exp(-longShadow*12.0)*step(0.0001,u.bowl.w);
    if(m.x<0.5){coverage=smoothstep(0.14,0.81,m.z);}
  }else if(m.x<4.5){
    vec3 steel=vec3(0.14,0.162,0.196);
    if(m.x>2.5){steel=vec3(0.57,0.28,0.096);}
    if(m.x>3.5){steel=vec3(0.19,0.057,0.023);}
    vec3 metalN=normalize(mix(n,bump,0.083+0.13*step(3.5,m.x)));
    vec3 refl=reflect(-view,metalN);
    float fresnel=pow(1.0-abs(dot(view,metalN)),3.0);
    float env=smoothstep(0.16,0.85,refl.y);
    float strip=pow(sat(dot(refl,normalize(vec3(-0.52,0.76,-0.48)))),27.0);
    float rust=0.72+0.36*grain+0.09*fine;
    if(m.x<3.5){alpha=.47;}
    color=steel*(vec3(0.062)+env*vec3(0.19,0.245,0.33)+firelight*(1.15+fresnel))*rust;
    color+=vec3(1.0,0.212,0.025)*(0.18+0.85*lake)*(1.0-smoothstep(-0.55,0.04,refl.y))*rust;
    color+=vec3(0.86,0.98,1.0)*(strip+fresnel*0.27)*(1.0-0.84*step(3.5,m.x));
    color+=fire(heat*0.84)*0.64;
    float scale=0.67+0.38*smoothstep(0.0,0.40,grain)+0.06*fine;
    color*=scale;
    float edge=max(abs(p.x-1.06)-0.219,abs(p.z-0.02)-0.428);
    if(m.x<2.5&&p.y<0.24&&edge<0.055){
      float distress=smoothstep(0.32,0.83,noise2(st*47.0));
      color*=0.43+0.28*distress+0.23*fine;
      color+=vec3(0.39,0.17,0.05)*smoothstep(0.021,0.038,abs(edge))*step(0.218,p.y);
    }
  }else if(m.x<5.5){
    coverage=1.0;
    if(stage<1.0&&m.z>0.6){discard;}
    if(stage>=1.0&&m.w>.5){discard;}
  }else if(m.x<6.5){
    float ripple=noise2(vec2(p.y*26.+t*9.,p.x*81.+p.z*73.));
    float edge=pow(1.-sat(abs(dot(view,n))),1.8);
    vec3 shine=reflect(-view,normalize(n+vec3(ripple-.5,grain-.5,.0)*.26));
    float sky=smoothstep(.18,.72,shine.y);
    float glint=pow(sat(dot(shine,normalize(vec3(-.6,.52,.45)))),12.);
    color=mix(vec3(.016,.052,.09),vec3(.39,.66,.89),sky)*(.48+ripple*.37);
    color+=vec3(.95,.29,.067)*max(0.,-shine.y)*(.24+lake);
    color+=vec3(.68,.87,1.)*(glint*1.57+edge*.51+.1*ripple);
    alpha=.66;
    if(m.z>.62&&m.z<.78){
      if(fine*.16+grain<.28+m.w*.92){discard;}
      color*=1.1-m.w*2.;
    }
  }else if(m.x<8.5){
    if(stage<6.0){discard;}
    float a=fbm(uv*2.7+vec2(m.w*0.44,-m.w*1.12)+p.xz*1.2);
    // Integrate an advected density field through the local smoke volume.
    float density=0.0;
    for(float k=-.8;k<1.;k+=.4){
      vec3 v=vec3(uv,k);
      float depthWeight=max(0.0,1.0-dot(v,v));
      density+=depthWeight*noise2(p.xz*4.3+vec2(k*1.1,p.y*5.0-t*.5)+v.xy*2.9)*.54;
    }
    float fade=smoothstep(0.0,0.12,m.w)*(1.0-smoothstep(0.35,2.4,m.w));
    alpha=(1.0-exp(-density*(.51+a)))*fade;
    color=vec3(0.24,0.144,0.114)+firelight*0.78;
    if(m.x>7.5){color=vec3(0.44,0.52,0.59)+firelight;alpha*=.169*(.36+.64*m.z)*smoothstep(.22,1.67,distance(u.eye.xyz,p));}
    else{alpha*=0.47;}
  }else if(m.x<9.5){
    if(stage<6.0){discard;}
    color=fire(0.58+heat*0.66)*2.0;
  }else if(m.x<10.5){
    float crack=1.0-smoothstep(.001,.036,splitRock);
    color=mix(vec3(0.052,0.059,0.085)*(0.32+grain)+firelight*0.37,fire(heat+grain*0.15),sat(heat*1.8));
    color+=vec3(.32,.058,.012)*crack*heat;
    if(m.z>.5){
      color+=vec3(.043,.058,.077)*(.55+.45*grain)+firelight*.19;
      color+=vec3(.113,.066,.049)*pow(1.-abs(dot(n,view)),2.);
    }
  }else if(m.x<11.5){color=vec3(0.33,2.6,2.45);}
  else if(m.x<12.5){
    float edge=pow(1.0-sat(abs(dot(n,view))),2.);
    color=vec3(.39,.68,.77)+firelight;
    alpha=.062+.39*edge;
  }else{
    float wood=noise2(st*vec2(156.,6.5)+vec2(grain*2.));
    color=vec3(.28,.11,.041)*(.41+wood)*(1.-heat)+firelight*.52+fire(heat*wood)*.64;
  }
  if(coverage>0.0){
    vec2 drift=uv;
    float liquid=smoothstep(0.19,0.66,heat);
    if(m.x>4.5||m.z<1.5){drift=vec2(0.0);}
    vec2 plane=st+drift*0.73;
    float clock=t*0.14*liquid;
    vec2 warp=vec2(fbm(plane*2.9+vec2(clock,0.0)),fbm(plane*2.6+vec2(5.5,clock)));
    vec2 coord=plane*3.1+warp*1.65;
    if(m.x>4.5&&m.z>.79&&p.z<-.98){coord+=vec2(.0,t*1.54);}
    float noiseL=fbm(coord+vec2(0.0,clock));
    float seams=abs(noiseL-0.486);
    float seam=1.0-smoothstep(0.003,0.048,seams);
    float micro=fbm(coord*6.2+warp);
    float crust=smoothstep(0.025,0.099,seams+(micro-0.48)*0.15-(heat-0.72)*0.18);
    float temp=heat+(0.56-micro)*0.33+(seam*0.31+noiseL*0.13-0.09)*liquid;
    if(m.x>4.5){crust*=0.34;temp-=0.02;temp+=.062*sin(p.y*27.+t*9.3+grain*3.);temp-=.091*(1.-abs(dot(n,view)));}
    vec3 fluid=fire(temp);
    vec3 plates=vec3(0.034,0.020,0.024)*(0.18+grain+fine*0.28)+fire(max(0.0,temp-0.47))*0.25;
    float fold=noise2(vec2(coord.x*5.,coord.y*31.+noiseL*34.));
    float pores=smoothstep(.69,.86,noise2(plane*182.));
    plates*=.65+.72*fold;
    plates+=vec3(.135,.057,.032)*smoothstep(.54,.87,fold)*grain;
    plates*=1.0-.71*pores;
    float fissures=exp(-92.0*abs(micro-.48));
    plates+=fire(heat*.91)*fissures*(.13+.25*fold)*liquid;
    vec3 col=mix(fluid,plates,crust);
    if(m.x<.5){
      float shell=1.-smoothstep(.24,.51,heat);
      float fractures=1.-smoothstep(.001,.036,abs(noise2(st*17.+vec2(grain*.68))-.51));
      float buried=.65;
      if(m.z<1.5){buried=uv.x*1.3;fractures*=.24+uv.y*1.27;}
      vec3 dark=vec3(.039,.042,.053)*(.26+fold*.53+fine*.22)+vec3(.051,.042,.033)*grain;
      dark+=fire(buried)*fractures*(.16+.42*grain)*smoothstep(.1,.79,grain);
      col=mix(col,dark,shell);
    }
    if(u.info.z>.5&&m.x<.5&&m.z<1.5&&p.x>.874&&p.x<1.244&&abs(p.z-.02)<.397){
      if(p.z>.02){heat=uv.x*1.3;col=fire(heat)*(.7+.38*grain);}
      if(abs(p.z-.02)<.005){col=vec3(.32,1.29,1.2);}
    }
    if(stage<1.0){
      float grid=length(fract(p.xz*20.0+vec2(0.5))-vec2(0.5));
      col=mix(vec3(0.003,0.015,0.035),vec3(0.12,0.89,1.45)*(0.5+heat),1.0-smoothstep(0.154,0.23,grid));
      if(m.x>4.5){col=vec3(0.22,0.77,1.4);}
    }else if(stage<2.0){
      col=vec3(0.056,0.49,0.78)*(0.35+0.65*n.y)+vec3(0.19*sin(p.y*188.0));
    }else if(stage<3.0){
      col=vec3(0.03,0.16,0.26)+vec3(0.13,0.81,0.95)*(0.2+0.72*noiseL+0.36*seam);
    }else if(stage<4.0){col=thermal(heat);}
    else if(stage<5.0){col=mix(vec3(0.96,0.25,0.04),vec3(0.039,0.05,0.066),max(crust,1.0-liquid));}
    else{
      float gleam=pow(sat(dot(reflect(-view,bump),normalize(vec3(-0.3,0.6,-0.7)))),12.0);
      col+=vec3(0.082,0.043,0.021)*gleam;
      if(stage>6.5){col+=firelight*(0.047*crust+0.021);}
    }
    color=mix(color,col*ao,coverage);
  }
  if(m.x<.5&&m.w>.005&&stage>=4.0&&u.clock.w<.5){
    float wet=smoothstep(.015,.39,m.w+.085*(grain-.5));
    float pool=smoothstep(.25,.91,m.w);
    vec3 wn2=normalize(mix(bump,n,.78)+vec3(.08,-.013,.115)*(noise2(st*49.+vec2(t*.54,-t*.77))-.5));
    vec3 reflection=reflect(-view,wn2);
    float streak=pow(sat(dot(reflection,normalize(vec3(-.24,.81,-.55)))),19.);
    float sideLight=pow(1.-sat(abs(dot(wn2,view))),2.);
    vec3 coat=vec3(.009,.021,.036)+.51*color+vec3(.015,.029,.052)*smoothstep(.1,.92,reflection.y);
    coat+=vec3(.58,.78,1.)*(.39*streak*streak*streak+.54*sideLight)*(.06+.94*pool);
    coat+=vec3(.28,.067,.013)*(.24+lake)*(1.-smoothstep(-.4,.51,reflection.y));
    color=mix(color,coat,wet*(1.-smoothstep(.36,.77,heat)));
  }
  if(stage<7.0&&coverage<0.1&&m.x<6.0){color*=0.71;}
  if(u.clock.w>0.5&&m.x<10.5){
    color=thermal(heat);
    if(m.x>6.5&&m.x<8.5){color=thermal(0.39*(1.0-m.w/2.5));}
  }
  float depth=length(p-u.eye.xyz);
  float shaft=exp(-5.4*abs(p.x+p.y*.59+.33*p.z+1.01));
  if(stage>5.5&&u.clock.w<.5){
    color+=vec3(.062,.077,.108)*shaft*smoothstep(.04,1.55,depth)*(.58+.42*grain);
  }
  float fog=smoothstep(3.5,8.0,depth);
  color=mix(color,vec3(0.066,0.026,0.029),fog*0.56);
  vec4 result=vec4(sqrt(clamp(color*0.18,vec3(0.0),vec3(1.0))),alpha);
`;
export function fragment(gpu) {
  const body = materialBody();
  if (gpu)
    return (
      uniforms(true) +
      math(noise, true) +
      `
@fragment fn fragment(@builtin(position) coord:vec4f,@location(0) wp:vec3f,@location(1) wn:vec3f,@location(2) m:vec4f,@location(3) uv:vec2f)->@location(0) vec4f{
let sx=coord.x/u.info.x;
` +
      math(body, true) +
      `
if(m.x<.5&&m.z<.5&&stage>4.5&&u.clock.w<.5){
 let light=uv.x*uv.x*(.27+.62*grain);
 let bounce=result.xyz*result.xyz*(1.-.52*uv.y)+vec3f(.079,.012,.0013)*light;
 return vec4f(sqrt(bounce),result.w);
}
return result;}`
    );
  return (
    uniforms(false) +
    noise +
    `
in vec3 wp;in vec3 wn;in vec4 m;in vec2 uv;out vec4 outColor;
void main(){float sx=gl_FragCoord.x/u.info.x;` +
    body +
    "outColor=result;}"
  );
}

// Square-root encoded linear radiance keeps the GL fallback independent of
// floating point framebuffer extensions. Bloom reads a mip pyramid.
const postBody = `
  vec2 texel=1.0/u.info.xy;
  float stage=max(0.0,u.clock.y-step(uv.x,u.clock.z));
  vec2 q=uv;
  vec3 halo=readScene(uv,4.0);
  float energy=clamp(halo.x*2.0-0.18,0.0,1.0);
  if(stage>=6.0&&u.clock.w<0.5){
    float shimmer=sin(uv.y*91.0+3.1*u.clock.x+sin(uv.x*84.0))*sin(uv.y*61.0-u.clock.x*4.2);
    q+=vec2(shimmer,shimmer*0.19)*texel*energy*1.27;
  }
  vec3 c=readScene(q,0.0);
  vec2 slope=(uv*2.0-vec2(1.0))*vec2(1.0/u.right.w,screenSign()/u.up.w);
  vec3 ray=u.fwd.xyz+u.right.xyz*slope.x+u.up.xyz*slope.y;
  vec3 start=ray*linearZ(uv);
  vec3 normal=normalize(cross(dFdx(start),dFdy(start)));
  if(stage>4.5&&u.clock.w<.5&&abs(tag(uv)-.66)<.009){
    vec2 bend=vec2(dot(normal,u.right.xyz),dot(normal,u.up.xyz)*screenSign());
    vec2 walk=bend*texel*(7.+4.*sin(uv.y*109.+u.clock.x*8.));
    vec3 transmitted=readScene(clamp(uv+walk,vec2(.001),vec2(.999)),.6);
    c=c*.86+transmitted*vec3(.38,.47,.54);
  }
  if(stage>6.5&&u.clock.w<.5&&abs(tag(uv)-.47)<.014){
    vec3 bounce=reflect(normalize(ray),normal);
    for(float k=1.;k<10.;k+=1.){
      vec3 hit=start+bounce*(.024*k*k);
      float z=dot(hit,u.fwd.xyz);
      vec2 at=vec2(.5)+vec2(dot(hit,u.right.xyz)*u.right.w,dot(hit,u.up.xyz)*u.up.w*screenSign())*(.5/max(.01,z));
      if(abs(at.x-.5)>.49||abs(at.y-.5)>.49||z<.02){break;}
      float diff=z-linearZ(at);
      if(diff>0.0&&diff<.07+.039*k){c+=readScene(at,1.0)*(.23-.011*k);break;}
    }
  }
  if(stage>=5.0&&u.clock.w<0.5){
    vec3 wide=readScene(q,6.0);
    vec3 nearGlow=readScene(q,2.0);
    c+=nearGlow*0.11+halo*0.082+wide*0.076;
  }
  if(stage>=6.0&&u.clock.w<.5){c=scatter(c,start);}
  float vignette=1.0-0.74*dot(uv-vec2(0.5),uv-vec2(0.5));
  c=max(vec3(0.0),c*vec3(0.87,0.695,0.77)*vignette*u.eye.w-vec3(0.005,0.003,0.003));
  vec3 mapped=c*(c*1.79+vec3(0.086))/(c*(c*1.64+vec3(0.62))+vec3(0.24));
  vec3 display=pow(max(mapped,vec3(0.0)),vec3(0.4545));
  vec4 result=vec4(display,1.0);
`;
export function post(gpu) {
  if (gpu)
    return (
      uniforms(true) +
      `
@group(0) @binding(1) var src:texture_2d<f32>;
@group(0) @binding(2) var linearSampler:sampler;
@group(0) @binding(3) var depthTex:texture_depth_2d;
@group(0) @binding(4) var air:texture_3d<f32>;
fn scatter(c:vec3f,start:vec3f)->vec3f{
  var light=vec3f(0.);var trans=1.;
  let delta=clamp(length(start)*.115,.027,.265);
  let ray=normalize(start);
  for(var k=0;k<8;k++){
    let p=u.eye.xyz+start-ray*(f32(k)+.45)*delta;
    let v=(p+vec3f(2.4,.15,2.))/vec3f(4.8,2.,4.);
    if(v.y>.99){break;}
    if(any(v<vec3f(0.))||any(v>vec3f(1.))){continue;}
    let cell=textureSampleLevel(air,linearSampler,v,0.);
    let scatterAmount=(cell.x*.69+cell.y*.78+.015)*cell.w*delta;
    let beam=exp(-5.4*abs(p.x+p.y*.59+.33*p.z+1.01));
    light+=trans*scatterAmount*(vec3f(.26,.26,.34)+vec3f(1.27,.28,.044)*cell.z+vec3f(.37,.45,.6)*beam);
    trans*=1.-scatterAmount;
  }
  return c*trans+light;
}
fn linearZ(p:vec2f)->f32{return .033/(1.003-textureLoad(depthTex,vec2i(p*u.info.xy),0));}
fn tag(p:vec2f)->f32{return textureSampleLevel(src,linearSampler,p,0.).w;}
fn screenSign()->f32{return -1.;}
struct Screen { @builtin(position) pos:vec4f, @location(0) uv:vec2f };
@vertex fn vertex(@builtin(vertex_index) id:u32)->Screen{
  let uv=vec2f(f32((id<<1u)&2u),f32(id&2u));
  return Screen(vec4f(uv*vec2f(2.0,-2.0)+vec2f(-1.0,1.0),0.0,1.0),uv);
}
fn readScene(uv:vec2f,lod:f32)->vec3f{
  let c=textureSampleLevel(src,linearSampler,uv,lod).xyz;
  return c*c/0.18;
}
@fragment fn fragment(@location(0) uv:vec2f)->@location(0) vec4f{
` +
      math(
        postBody
          .replace("abs(tag(uv)-.66)<.009", "abs(tag(uv)-.63)<.114")
          .replace("c=c*.86+transmitted*vec3(.38,.47,.54);", "c=c*.74+transmitted*vec3(.23,.27,.31);"),
        true,
      ) +
      "return result;}"
    );
  return (
    uniforms(false) +
    `
in vec2 uv;out vec4 outColor;uniform sampler2D src;uniform highp sampler2D depthTex;
float linearZ(vec2 p){return .033/(1.003-textureLod(depthTex,p,0.).x);}
float tag(vec2 p){return textureLod(src,p,0.).w;}
float screenSign(){return 1.;}
vec3 scatter(vec3 c,vec3 p){return c;}
vec3 readScene(vec2 p,float lod){vec3 c=textureLod(src,p,lod).xyz;return c*c/0.18;}
void main(){` +
    postBody +
    "outColor=result;}"
  );
}
export const screenVS = `#version 300 es
out vec2 uv;
void main(){
  uv=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));
  gl_Position=vec4(uv*2.0-1.0,0.0,1.0);
}`;

// Apply the same basalt, HDR and water materials to the reconstructed
// intersection. Neighbours across silhouettes must not bend the normal.
export function fluidMaterial(overlay = false) {
  return (
    uniforms(true) +
    math(noise, true) +
    `
@group(0) @binding(1) var fluidTex:texture_2d<f32>;
${
  overlay
    ? `
@group(0) @binding(2) var underlying:texture_2d<f32>;
@group(0) @binding(3) var opaqueDepth:texture_depth_2d;
@group(0) @binding(4) var pathLength:texture_2d<f32>;`
    : ""
}
@vertex fn full(@builtin(vertex_index) i:u32)->@builtin(position) vec4f{
 return vec4f(vec2f(f32((i<<1u)&2u),f32(i&2u))*2.-1.,0.,1.);
}
struct OutPixel{@location(0) value:vec4f,@builtin(frag_depth) depth:f32}
fn deltaZ(xy:vec2i,axis:vec2i,z:f32)->f32{
 let a=textureLoad(fluidTex,xy+axis,0).x-z;
 let b=z-textureLoad(fluidTex,xy-axis,0).x;
 return clamp(select(select(b,a,abs(a)<abs(b)),(a+b)*.5,abs(a-b)<.016),-.016,.016);
}
@fragment fn fluid(@builtin(position) coord:vec4f)->OutPixel{
 let ij=vec2i(coord.xy);
 let s=textureLoad(fluidTex,ij,0);
 let z=max(.01,s.x);
${
  overlay
    ? `
 let previous=textureLoad(opaqueDepth,ij,0);
 if(s.x<=.01||1.003-.033/z>=previous){
   return OutPixel(textureLoad(underlying,ij,0),previous);
 }`
    : "if(s.x<=.01){discard;}"
}
 let sx=coord.x/u.info.x;
 let slopes=(coord.xy/u.info.xy*2.-1.)/vec2f(u.right.w,-u.up.w);
 let dir=u.fwd.xyz+slopes.x*u.right.xyz+slopes.y*u.up.xyz;
 let wp=u.eye.xyz+dir*z;
 let du=u.right.xyz*(2.*z/(u.info.x*u.right.w))+dir*deltaZ(ij,vec2i(1,0),z);
 let dv=u.up.xyz*(2.*z/(u.info.y*u.up.w))-dir*deltaZ(ij,vec2i(0,1),z);
 let wn=normalize(cross(du,dv));
 let isWater=${overlay};
 let m=select(vec4f(0.,max(.01,s.y),2.,0.),vec4f(6.,clamp((-1.-s.y)*.27,.025,.27),.83,0.),isWater);
 let bankDrop=s.z< -1.;
 let uv=select(vec2f(s.z,select(s.w,0.,s.w>.74)),vec2f(0.),bankDrop);
` +
    math(materialBody(overlay), true) +
    `
 if(bankDrop&&stage>=4.&&u.clock.w<.5){
   // Cooler, basalt-rich contact line and a thicker incandescent centre.
   let top=sat(-s.z-2.);
   let flow=wp.xz*63.+vec2f(wp.y*26.,wp.y*43.);
   let scale=noise2(flow*.71);
   let detail=noise2(flow*2.7);
   let pool=smoothstep(.07,.82,s.w);
   let crest=mix(top,.94,pool);
   let core=smoothstep(.04,.93,crest+.23*(scale-.5));
   let skin=smoothstep(.26,.64,heat+.16*(detail-.5)+.32*(scale-.52));
   let crack=1.-smoothstep(.006,.074,abs(fbm(flow)-.5));
   let ripple=fbm(wp.xz*vec2f(12.,17.)+.23*vec2f(grain,scale));
   let veins=1.-smoothstep(.011,.136,abs(ripple-.49));
   let inner=heat+.19*(scale-.48)+.09*(detail-.5)-.42*(1.-core)+pool*(.33*veins-.19);
   let shine=pow(sat(dot(reflect(-view,n),normalize(vec3f(-.47,.73,-.49)))),12.);
   let rock=vec3f(.032,.024,.029)*(.24+.78*grain+.31*detail)+.047*firelight;
   let glow=fire(inner)*skin+fire(heat+.07)*crack*(.36+.44*core)*smoothstep(.16,.47,heat);
   let colour=(rock+glow+vec3f(.18,.126,.073)*shine)*(.32+.68*crest);
   return OutPixel(vec4f(sqrt(clamp(.18*colour,vec3f(0.),vec3f(1.))),1.),1.003-.033/z);
 }
 if(!bankDrop&&!isWater&&s.w>.74&&stage>=4.&&u.clock.w<.5){
   let damage=sat(s.w-1.6);
   let split=1.-smoothstep(.006,.052,abs(fbm(wp.xz*26.+vec2f(wp.y*4.))-.5));
   let glow=vec3f(.46,.104,.026)*max(.12,s.y);
   return OutPixel(vec4f(mix(result.xyz,glow,split*damage),1.),1.003-.033/z);
 }
 if(!isWater&&stage<1.){
   let intensity=(.32+.68*sat(dot(view,n)))*(.48+.52*smoothstep(-.26,.06,wp.y));
   let grainColor=mix(vec3f(.09,.40,.56),vec3f(.73,.42,.13),smoothstep(.1,.45,wp.y));
   return OutPixel(vec4f(grainColor*intensity,1.),1.003-.033/z);
 }
 if(!isWater&&u.info.z>.5&&abs(wp.z-.02)<.04&&stage>2.&&u.clock.w<.5){
   return OutPixel(vec4f(sqrt(thermal(heat)*.18),1.),1.003-.033/z);
 }
${
  overlay
    ? `
 if(isWater&&u.clock.w<.5&&stage>0.&&stage!=3.){
   let rim=pow(1.-clamp(abs(dot(view,n)),0.,1.),2.);
   let reflected=reflect(-view,n);
   let fireSide=pow(sat(dot(reflected,normalize(vec3f(-.94,.04,-.24)))),4.);
   let gloss=pow(sat(dot(reflected,normalize(vec3f(.21,.56,-.44)))),22.);
   let spray=smoothstep(.15,.32,wp.y);
   let shade=result.xyz*mix(vec3f(.56,.59,.65),vec3f(.77,.95,1.),spray)
     +vec3f(.37,.13,.022)*fireSide+vec3f(.42,.52,.62)*gloss;
   let thickness=clamp(textureLoad(pathLength,ij,0).x,0.,.39);
   let bend=refract(-view,n,.7519);
   let delta=vec2f(dot(bend,u.right.xyz),-dot(bend,u.up.xyz));
   let ray=clamp(ij+vec2i(delta*min(29.,thickness*u.info.y*.57/z)),vec2i(0),vec2i(u.info.xy)-1);
   let safe=select(ij,ray,textureLoad(opaqueDepth,ray,0)>1.003-.033/z);
   let behind=textureLoad(underlying,safe,0).xyz;
   let transmission=exp(-thickness*vec3f(6.7,2.38,1.42));
   let tint=vec3f(.033,.099,.127);
   let refracted=sqrt(mix(tint*tint,behind*behind,transmission));
   let fresnel=clamp(.19+.62*rim+.17*spray+.19*gloss,.18,.91);
   let sheen=mix(refracted,shade,fresnel)+vec3f(.05,.085,.12)*smoothstep(.003,.04,thickness);
   return OutPixel(vec4f(sheen,.89),1.003-.033/z);
 }`
    : ""
}
 return OutPixel(result,1.003-.033/z);
}`
  );
}
