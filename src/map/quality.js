// Picks graphics settings for the device. "auto" also adapts the drawing resolution while the map moves.
export function deviceTier(){
  const n=navigator,mobile=n.userAgentData?.mobile??(/Android|iPhone|iPad|Mobile/i.test(n.userAgent)||n.maxTouchPoints>1&&/Mac/.test(n.platform)),mem=n.deviceMemory||4,cores=n.hardwareConcurrency||4;
  const save=n.connection?.saveData||/(^|-)2g$/.test(n.connection?.effectiveType||'');
  if(save||mem<=2||cores<=2)return 'low';
  return mobile?(mem>=6&&cores>=8?'medium':'low'):(mem>=8&&cores>=8?'high':'medium');
}
/** marks, near, full: largest metres-per-pixel at which each detail is drawn; budget: MB of tiles kept on the GPU */
export const LEVELS={
  low:{dpr:1,aa:false,shadow:0,marks:.45,near:.45,full:.05,walls:.7,small:4,budget:110,jobs:4},
  medium:{dpr:1.5,aa:true,shadow:1.2,marks:.75,near:.75,full:.09,walls:1.1,small:7,budget:220,jobs:6},
  high:{dpr:2,aa:true,shadow:2.2,marks:.95,near:.95,full:.14,walls:1.7,small:9,budget:420,jobs:10}};
