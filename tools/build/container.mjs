// Reads and writes the .bin map files, and works out the data version used in tile addresses.
import fs from 'fs';import path from 'path';import zlib from 'zlib';import crypto from 'crypto';
export const open=f=>{const raw=zlib.gunzipSync(fs.readFileSync(f)),n=raw.readUInt32LE(4);return {head:JSON.parse(raw.subarray(8,8+n)),data:raw.subarray(8+n)}};
export class Pack{constructor(){this.blobs=[];this.at=0}add(u){const b=Buffer.from(u.buffer,u.byteOffset,u.byteLength),p=(4-b.length%4)%4,o=this.at;this.blobs.push(b,Buffer.alloc(p));this.at+=b.length+p;return [o,b.length]}}
export const save=(f,head,pack)=>{const j=Buffer.from(JSON.stringify(head)),pad=(4-(j.length+8)%4)%4,h=Buffer.alloc(8);h.write('PPT5',0);h.writeUInt32LE(j.length+pad,4);const z=zlib.gzipSync(Buffer.concat([h,j,Buffer.alloc(pad,32),...pack.blobs]),{level:9});fs.writeFileSync(f,z);return z.length};
export const version=dir=>{const s=crypto.createHash('sha256');for(const d of ['','g','h','d','x','o','p'])for(const f of (fs.existsSync(path.join(dir,d))?fs.readdirSync(path.join(dir,d)):[]).sort())if(f.endsWith('.bin'))s.update(f).update(fs.readFileSync(path.join(dir,d,f)));return s.digest('hex').slice(0,10)};
