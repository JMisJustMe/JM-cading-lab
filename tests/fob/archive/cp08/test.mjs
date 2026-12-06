import assert from 'node:assert/strict';
import {admit} from './fob.mjs';
const r={revoked:false,issuedAt:100,expiresAt:200,grants:[{resource:'release:fourfold',action:'play'}]};
const cases=[[r,'release:fourfold','play',150,true],[null,'release:fourfold','play',150,false],[{...r,revoked:true},'release:fourfold','play',150,false],[r,'release:fourfold','play',200,false],[r,'release:fourfold','play',99,false],[r,'release:other','play',150,false],[r,'release:fourfold','download',150,false],[r,'owner:vault','play',150,false],[r,'release:fourfold','admin',150,false],[{...r,expiresAt:NaN},'release:fourfold','play',150,false],[{...r,revoked:undefined},'release:fourfold','play',150,false],[r,'release:fourfold/../vault','play',150,false]];
for(const [a,b,c,d,e] of cases) assert.equal(admit(a,b,c,d),e);
console.log(`${cases.length}/${cases.length} policy tests passed`);
