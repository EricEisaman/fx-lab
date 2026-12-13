// The automatic cycle starts at golden hour. Presets hold a lighting
// regime, while gusts, cloud shadows and the rain keep moving.
export const climates=["auto","sunset","storm","night","day"];
export function weatherAt(time,mode="auto") {
  const phase=time%72;
  function fade(start,end) {
    const x=Math.min(1,Math.max(0,(phase-start)/(end-start)));
    return x*x*(3-2*x);
  }
  const auto=mode==="auto";
  const storm=auto ? fade(6,12)*(1-fade(19,26)) : +(mode==="storm");
  const night=auto ? fade(17,29)*(1-fade(35,45)) : +(mode==="night");
  const day=auto ? fade(42,53)*(1-fade(61,72)) : +(mode==="day");
  const gust=.54+.25*Math.sin(.82*time)+.14*Math.sin(1.54*time)+.07*Math.sin(4.2*time);
  const wind=.72+.41*gust+storm*(.77+.85*gust);
  const age=(time+2.35)%6.46;
  const flash=storm**3*Math.exp(-age*7.7);
  const ambient=(1-.92*night)*(1-.68*storm)+day*.13;
  const y=.186+.61*day+.24*night;
  const azimuth=-.653+.32*day+.25*night;
  const horizontal=Math.sqrt(1-y*y);
  const sun=[Math.sin(azimuth)*horizontal,y,Math.cos(azimuth)*horizontal];
  return {ambient,storm,wind,flash,day,night,sun,age};
}
