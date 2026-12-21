// Places where later phases can plug in. Nothing here is implemented yet: these are only the agreed shapes.
// A module is an object: {id, start(world), step(dt, world), things(), stop()}. All parts except id are optional.
//   start  is called once; world gives {view, ground(x,y,z), blocked(x0,y0,x1,y1,z), time(), camera, emit}
//   step   is called before each picture, with the seconds since the last one
//   things returns rows {shape,x,y,z,scale,turn} for models that are drawn with instancing
// Planned kinds: character, vehicle (tuk-tuk, bus), pedestrians, traffic, signals, weather, multiplayer.
export const KINDS=['character','vehicle','pedestrians','traffic','signals','weather','multiplayer'];
export class Modules{
  constructor(view){this.v=view;this.list=new Map()}
  /** what a module may use of the map */
  get world(){const v=this.v,S=v.cams.solids;return {view:v,ground:(x,y,z=2)=>S.floor(x,y,z),blocked:(...a)=>S.crosses(...a),load:(x,y)=>v.cams.need(x,y),time:()=>v.world?.time,camera:v.cams,emit:(k,d)=>v.emit(k,d)}}
  add(m){if(!m?.id)throw Error('A module needs an id');if(m.kind&&!KINDS.includes(m.kind))throw Error('Unknown kind: '+m.kind);this.list.set(m.id,m);m.start?.(this.world);this.v.draw();return ()=>this.remove(m.id)}
  remove(id){this.list.get(id)?.stop?.();this.list.delete(id);this.v.draw()}
  /** true while a module wants more pictures */
  step(dt){let live=false;for(const m of this.list.values())if(m.step?.(dt,this.world))live=true;return live}
}
