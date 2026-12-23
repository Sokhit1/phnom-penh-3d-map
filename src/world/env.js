// Sun, sky and light for any time of day in Phnom Penh (UTC+7). All colours are linear light.
export const PLACE={lat:11.5564,lon:104.9282,zone:7};
const rad=Math.PI/180,clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),mix=(a,b,t)=>Array.isArray(a)?a.map((v,i)=>v+(b[i]-v)*t):a+(b-a)*t;
/** Minutes after midnight in Phnom Penh, whatever the clock of the device says */
export const localMinutes=(d=new Date())=>(d.getUTCHours()*60+d.getUTCMinutes()+d.getUTCSeconds()/60+PLACE.zone*60)%1440;
/** Direction to the sun (x east, y north, z up) from the date and the local time in minutes. NOAA formulas, good to about 0.2 degrees. */
export function sunAt(min,date=new Date()){
  const day=Math.floor((Date.UTC(date.getUTCFullYear(),date.getUTCMonth(),date.getUTCDate())-Date.UTC(date.getUTCFullYear(),0,0))/864e5),g=2*Math.PI/365*(day-1+(min/60-12)/24);
  const eq=229.18*(.000075+.001868*Math.cos(g)-.032077*Math.sin(g)-.014615*Math.cos(2*g)-.040849*Math.sin(2*g)),dec=.006918-.399912*Math.cos(g)+.070257*Math.sin(g)-.006758*Math.cos(2*g)+.000907*Math.sin(2*g)-.002697*Math.cos(3*g)+.00148*Math.sin(3*g);
  const ha=((min+eq+4*PLACE.lon-60*PLACE.zone)/4-180)*rad,la=PLACE.lat*rad;
  return [-Math.cos(dec)*Math.sin(ha),Math.cos(la)*Math.sin(dec)-Math.sin(la)*Math.cos(dec)*Math.cos(ha),Math.sin(la)*Math.sin(dec)+Math.cos(la)*Math.cos(dec)*Math.cos(ha)]}
// height of the sun in degrees -> sun light, sky overhead, sky at the horizon, glow around the sun, light from the sky, light from the ground, exposure, night
const KEYS=[
 [-19,[.040,.052,.085],[.0045,.0075,.018],[.020,.028,.050],[0,0,0],[.030,.040,.070],[.020,.019,.020],1.55,1],
 [-12,[.045,.060,.105],[.013,.028,.085],[.115,.080,.105],[.16,.06,.03],[.062,.080,.140],[.031,.029,.032],1.45,1],
 [-7,[.050,.056,.085],[.010,.020,.055],[.085,.070,.095],[.10,.04,.02],[.050,.062,.100],[.028,.025,.026],1.35,1],
 [-2,[.10,.065,.05],[.045,.085,.19],[.38,.26,.22],[.75,.30,.09],[.125,.145,.215],[.055,.045,.042],1.25,.75],
 [2,[1.75,.95,.45],[.095,.175,.33],[.80,.55,.37],[1.5,.70,.24],[.235,.225,.255],[.12,.092,.070],1.32,.10],
 [9,[2.4,1.60,.92],[.115,.235,.47],[.74,.62,.49],[.9,.55,.26],[.27,.315,.40],[.13,.105,.080],.84,0],
 [22,[2.9,2.32,1.62],[.120,.265,.56],[.66,.72,.75],[.50,.42,.30],[.34,.42,.53],[.17,.15,.12],.62,0],
 [50,[3.2,2.90,2.36],[.105,.260,.58],[.62,.74,.83],[.30,.28,.24],[.38,.48,.61],[.21,.19,.155],.53,0]];
export function light(min,date){const s=sunAt(min,date),el=Math.asin(s[2])/rad;let i=0;while(i<KEYS.length-2&&el>KEYS[i+1][0])i++;const a=KEYS[i],b=KEYS[i+1],t=clamp((el-a[0])/(b[0]-a[0])),k=a.map((v,n)=>mix(v,b[n],t));
  // below the horizon the light comes from a high, faint moon
  const moon=[-.42,-.30,.86],m=clamp((1.2-el)/3.5),L=Math.hypot(...moon),d=el>0?[s[0],s[1],Math.max(s[2],.045)]:mix([s[0],s[1],.045],moon.map(v=>v/L),m),n=Math.hypot(...d);
  return {el,sun:s,dir:d.map(v=>v/n),color:k[1],zenith:k[2],horizon:k[3],glow:k[4],sky:k[5],ground:k[6],exposure:k[7],night:k[8],min}}
